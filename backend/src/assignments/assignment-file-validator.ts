import {
  BadRequestException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import * as path from 'node:path';
import * as zlib from 'node:zlib';

export const MAX_ASSIGNMENT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_ZIP_ENTRIES = 2048;
export const MAX_ZIP_UNCOMPRESSED_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_ZIP_COMPRESSION_RATIO = 100;
export const MAX_CONTENT_TYPES_XML_BYTES = 2 * 1024 * 1024;

export const PDF_MIME = 'application/pdf';
export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export interface UploadedBinaryFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface ValidatedAssignmentFile {
  fileType: 'pdf' | 'docx';
  mimeType: string;
  sanitizedName: string;
  sizeBytes: number;
  sha256: string;
  buffer: Buffer;
}

export function sanitizeDownloadFilename(
  rawName: string,
  fallbackExtension?: 'pdf' | 'docx',
): string {
  const base = path.posix.basename(
    String(rawName || 'attachment').replace(/\\/g, '/'),
  );
  const cleaned = base
    .split('')
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .replace(/^\.+/, '')
    .replace(/[<>:"/\\|?*;\r\n]/g, '_')
    .trim()
    .slice(0, 120);

  if (!cleaned) {
    return fallbackExtension ? `document.${fallbackExtension}` : 'document';
  }
  return cleaned;
}

function validatePdfBuffer(buffer: Buffer): void {
  if (buffer.length < 16) {
    throw new BadRequestException('Invalid PDF: file is too small');
  }
  const header = buffer.subarray(0, 8).toString('ascii');
  if (!/^%PDF-[12]\.\d/.test(header)) {
    throw new BadRequestException(
      'Invalid PDF: missing valid %PDF-1.x / %PDF-2.x signature',
    );
  }

  const tailStart = Math.max(0, buffer.length - 4096);
  const tail = buffer.subarray(tailStart).toString('latin1');
  if (!tail.includes('%%EOF')) {
    throw new BadRequestException('Invalid PDF: missing %%EOF trailer');
  }

  const bodyLatin1 = buffer.toString('latin1');
  if (!/\bobj\b/.test(bodyLatin1) || !/\bendobj\b/.test(bodyLatin1)) {
    throw new BadRequestException('Invalid PDF: missing PDF object structure');
  }

  // Reject dangerous active-content PDF actions.
  if (
    /(?:\/JavaScript|\/JS|\/Launch|\/SubmitForm|\/ImportData)\b/.test(
      bodyLatin1,
    )
  ) {
    throw new BadRequestException(
      'PDF contains disallowed active script or launch actions',
    );
  }
}

function hasPathTraversalEntry(entryName: string): boolean {
  if (!entryName || entryName.includes('\0')) return true;
  if (entryName.startsWith('/') || entryName.startsWith('\\')) return true;
  if (entryName.includes('\\')) return true;
  if (/^[A-Za-z]:/.test(entryName)) return true;
  const segments = entryName.split('/');
  return segments.some((seg) => seg === '..');
}

function validateDocxBuffer(buffer: Buffer): void {
  // ZIP local file header signature PK\x03\x04
  if (
    buffer.length < 30 ||
    buffer[0] !== 0x50 ||
    buffer[1] !== 0x4b ||
    buffer[2] !== 0x03 ||
    buffer[3] !== 0x04
  ) {
    throw new BadRequestException('Invalid DOCX: missing ZIP signature');
  }

  // Locate End of Central Directory (EOCD) 0x06054b50
  const minOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minOffset; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new BadRequestException('Invalid DOCX: missing ZIP central directory');
  }

  const diskNumber = buffer.readUInt16LE(eocdOffset + 4);
  const cdStartDisk = buffer.readUInt16LE(eocdOffset + 6);
  const entriesOnDisk = buffer.readUInt16LE(eocdOffset + 8);
  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const cdSize = buffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (diskNumber !== 0 || cdStartDisk !== 0 || entriesOnDisk !== totalEntries) {
    throw new BadRequestException('Invalid DOCX: multi-disk ZIP archives are not allowed');
  }
  if (totalEntries === 0 || totalEntries > MAX_ZIP_ENTRIES) {
    throw new BadRequestException(
      `Invalid DOCX: archive entry count (${totalEntries}) is out of bounds`,
    );
  }
  if (cdOffset + cdSize > buffer.length || cdOffset >= eocdOffset) {
    throw new BadRequestException('Invalid DOCX: corrupt central directory offsets');
  }

  let cursor = cdOffset;
  let totalUncompressed = 0;
  let foundContentTypes = false;
  let foundRels = false;
  let foundWordXml = false;
  let contentTypesMeta: {
    localHeaderOffset: number;
    compressionMethod: number;
    compressedSize: number;
    uncompressedSize: number;
  } | null = null;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== 0x02014b50) {
      throw new BadRequestException('Invalid DOCX: malformed central directory entry');
    }

    const flags = buffer.readUInt16LE(cursor + 8);
    if ((flags & 0x0001) !== 0) {
      throw new BadRequestException('Invalid DOCX: encrypted archives are not allowed');
    }

    const compressionMethod = buffer.readUInt16LE(cursor + 10);
    if (compressionMethod !== 0 && compressionMethod !== 8) {
      throw new BadRequestException('Invalid DOCX: unsupported ZIP compression method');
    }

    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);
    const localHeaderOffset = buffer.readUInt32LE(cursor + 42);

    const nameStart = cursor + 46;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > buffer.length) {
      throw new BadRequestException('Invalid DOCX: truncated entry name');
    }

    const entryName = buffer.subarray(nameStart, nameEnd).toString('utf8');
    if (hasPathTraversalEntry(entryName)) {
      throw new BadRequestException('Invalid DOCX: unsafe archive entry path');
    }

    if (
      uncompressedSize === 0xffffffff ||
      compressedSize === 0xffffffff ||
      uncompressedSize > MAX_ZIP_UNCOMPRESSED_BYTES
    ) {
      throw new BadRequestException('Invalid DOCX: entry exceeds uncompressed size limit');
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
      throw new BadRequestException(
        'Invalid DOCX: archive exceeds maximum decompressed size limit',
      );
    }

    if (
      uncompressedSize > 1024 * 1024 &&
      uncompressedSize / Math.max(1, compressedSize) > MAX_ZIP_COMPRESSION_RATIO
    ) {
      throw new BadRequestException('Invalid DOCX: suspicious compression ratio');
    }

    if (entryName.toLowerCase().includes('vbaproject.bin')) {
      throw new BadRequestException('Invalid DOCX: macro-enabled documents are not allowed');
    }

    if (entryName === '[Content_Types].xml') {
      foundContentTypes = true;
      contentTypesMeta = {
        localHeaderOffset,
        compressionMethod,
        compressedSize,
        uncompressedSize,
      };
    } else if (entryName === '_rels/.rels') {
      foundRels = true;
    } else if (entryName.startsWith('word/') && entryName.endsWith('.xml')) {
      foundWordXml = true;
    }

    cursor = nameEnd + extraLen + commentLen;
  }

  if (!foundContentTypes || !foundRels || !foundWordXml || !contentTypesMeta) {
    throw new BadRequestException(
      'Invalid DOCX: missing required [Content_Types].xml, _rels/.rels, or word/*.xml entries',
    );
  }

  // Decompress [Content_Types].xml with strict output cap to verify real deflate stream integrity.
  const lh = contentTypesMeta.localHeaderOffset;
  if (lh + 30 > buffer.length || buffer.readUInt32LE(lh) !== 0x04034b50) {
    throw new BadRequestException('Invalid DOCX: malformed local file header');
  }
  const lhNameLen = buffer.readUInt16LE(lh + 26);
  const lhExtraLen = buffer.readUInt16LE(lh + 28);
  const dataStart = lh + 30 + lhNameLen + lhExtraLen;
  const dataEnd = dataStart + contentTypesMeta.compressedSize;
  if (dataEnd > buffer.length) {
    throw new BadRequestException('Invalid DOCX: truncated [Content_Types].xml payload');
  }

  const rawSlice = buffer.subarray(dataStart, dataEnd);
  let xmlContent: Buffer;
  try {
    xmlContent =
      contentTypesMeta.compressionMethod === 0
        ? rawSlice
        : zlib.inflateRawSync(rawSlice, {
            maxOutputLength: MAX_CONTENT_TYPES_XML_BYTES,
          });
  } catch {
    throw new BadRequestException('Invalid DOCX: corrupt [Content_Types].xml stream');
  }

  if (xmlContent.length !== contentTypesMeta.uncompressedSize) {
    throw new BadRequestException('Invalid DOCX: [Content_Types].xml size mismatch');
  }

  const xmlText = xmlContent.toString('utf8');
  if (!xmlText.includes('<Types')) {
    throw new BadRequestException('Invalid DOCX: invalid [Content_Types].xml content');
  }
}

export function validateUploadedAssignmentFile(
  file?: UploadedBinaryFile,
): ValidatedAssignmentFile {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new BadRequestException('Uploaded file is required');
  }
  if (file.buffer.length === 0 || file.size === 0) {
    throw new BadRequestException('Uploaded file cannot be empty');
  }
  if (
    file.buffer.length > MAX_ASSIGNMENT_FILE_BYTES ||
    file.size > MAX_ASSIGNMENT_FILE_BYTES
  ) {
    throw new PayloadTooLargeException('File size exceeds the 10 MB limit');
  }

  const rawOriginal = String(file.originalname || '');
  if (rawOriginal.includes('\0')) {
    throw new BadRequestException('Invalid filename');
  }

  const sanitizedName = sanitizeDownloadFilename(rawOriginal);
  const ext = path.posix.extname(sanitizedName).toLowerCase();
  const sha256 = createHash('sha256').update(file.buffer).digest('hex');

  if (ext === '.pdf') {
    if (file.mimetype !== PDF_MIME) {
      throw new BadRequestException('Invalid MIME type for a PDF document');
    }
    validatePdfBuffer(file.buffer);
    return {
      fileType: 'pdf',
      mimeType: PDF_MIME,
      sanitizedName,
      sizeBytes: file.buffer.length,
      sha256,
      buffer: file.buffer,
    };
  }

  if (ext === '.docx') {
    if (
      file.mimetype !== DOCX_MIME &&
      file.mimetype !== 'application/octet-stream'
    ) {
      throw new BadRequestException('Invalid MIME type for a DOCX document');
    }
    validateDocxBuffer(file.buffer);
    return {
      fileType: 'docx',
      mimeType: DOCX_MIME,
      sanitizedName,
      sizeBytes: file.buffer.length,
      sha256,
      buffer: file.buffer,
    };
  }

  throw new BadRequestException(
    'Only PDF (.pdf) and Word (.docx) files are allowed',
  );
}
