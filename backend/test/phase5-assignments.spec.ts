import {
  BadRequestException,
  PayloadTooLargeException,
} from '@nestjs/common';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  DOCX_MIME,
  MAX_ASSIGNMENT_FILE_BYTES,
  PDF_MIME,
  sanitizeDownloadFilename,
  validateUploadedAssignmentFile,
} from '../src/assignments/assignment-file-validator';
import { AssignmentStorageService } from '../src/assignments/assignment-storage.service';
import {
  buildValidDocxBuffer,
  buildValidPdfBuffer,
  buildZipBuffer,
} from './helpers/assignment-fixtures';

describe('Phase 5: Server-Side Assignment File Validation & Storage Security', () => {
  it('accepts valid PDF and DOCX files and sanitizes download filenames', () => {
    const pdfBuf = buildValidPdfBuffer();
    const pdfValidated = validateUploadedAssignmentFile({
      originalname: '../../..\\lab;report.pdf',
      mimetype: PDF_MIME,
      size: pdfBuf.length,
      buffer: pdfBuf,
    });
    expect(pdfValidated.fileType).toBe('pdf');
    expect(pdfValidated.mimeType).toBe(PDF_MIME);
    expect(pdfValidated.sanitizedName).toBe('lab_report.pdf');

    const docxBuf = buildValidDocxBuffer();
    const docxValidated = validateUploadedAssignmentFile({
      originalname: 'submission.docx',
      mimetype: DOCX_MIME,
      size: docxBuf.length,
      buffer: docxBuf,
    });
    expect(docxValidated.fileType).toBe('docx');
    expect(docxValidated.mimeType).toBe(DOCX_MIME);

    expect(sanitizeDownloadFilename('../../../.hidden.pdf')).toBe('hidden.pdf');
  });

  it('rejects invalid extensions, forged MIME types, and oversized uploads', () => {
    const pdfBuf = buildValidPdfBuffer();

    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'payload.exe',
        mimetype: 'application/x-msdownload',
        size: pdfBuf.length,
        buffer: pdfBuf,
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'script.pdf.html',
        mimetype: 'text/html',
        size: pdfBuf.length,
        buffer: pdfBuf,
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'fake.pdf',
        mimetype: 'text/html',
        size: pdfBuf.length,
        buffer: pdfBuf,
      }),
    ).toThrow(BadRequestException);

    const docxBuf = buildValidDocxBuffer();
    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'fake.docx',
        mimetype: PDF_MIME,
        size: docxBuf.length,
        buffer: docxBuf,
      }),
    ).toThrow(BadRequestException);

    const overBuf = Buffer.alloc(MAX_ASSIGNMENT_FILE_BYTES + 1, 0x41);
    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'huge.pdf',
        mimetype: PDF_MIME,
        size: overBuf.length,
        buffer: overBuf,
      }),
    ).toThrow(PayloadTooLargeException);
  });

  it('rejects malformed PDFs and PDFs containing active /JavaScript or /Launch actions', () => {
    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'bad.pdf',
        mimetype: PDF_MIME,
        size: 16,
        buffer: Buffer.from('<html>alert(1)</html>'),
      }),
    ).toThrow(BadRequestException);

    const noEof = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'noeof.pdf',
        mimetype: PDF_MIME,
        size: noEof.length,
        buffer: noEof,
      }),
    ).toThrow(BadRequestException);

    const jsPdf = buildValidPdfBuffer('2 0 obj\n<< /S /JavaScript /JS (app.alert(1)) >>\nendobj');
    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'active.pdf',
        mimetype: PDF_MIME,
        size: jsPdf.length,
        buffer: jsPdf,
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects malformed DOCX, ZIP path traversal, macro docs, and ZIP bombs', () => {
    const notZip = Buffer.from('not a zip archive at all');
    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'bad.docx',
        mimetype: DOCX_MIME,
        size: notZip.length,
        buffer: notZip,
      }),
    ).toThrow(BadRequestException);

    const missingWord = buildZipBuffer([
      {
        name: '[Content_Types].xml',
        content: Buffer.from('<Types/>'),
      },
      {
        name: '_rels/.rels',
        content: Buffer.from('<Relationships/>'),
      },
    ]);
    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'missing-word.docx',
        mimetype: DOCX_MIME,
        size: missingWord.length,
        buffer: missingWord,
      }),
    ).toThrow(BadRequestException);

    const traversalZip = buildZipBuffer([
      {
        name: '../../evil.xml',
        content: Buffer.from('<evil/>'),
      },
      {
        name: '[Content_Types].xml',
        content: Buffer.from('<Types/>'),
      },
      {
        name: '_rels/.rels',
        content: Buffer.from('<Relationships/>'),
      },
      {
        name: 'word/document.xml',
        content: Buffer.from('<w:document/>'),
      },
    ]);
    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'traversal.docx',
        mimetype: DOCX_MIME,
        size: traversalZip.length,
        buffer: traversalZip,
      }),
    ).toThrow(BadRequestException);

    const zipBomb = buildZipBuffer([
      {
        name: '[Content_Types].xml',
        content: Buffer.from('<Types/>'),
      },
      {
        name: '_rels/.rels',
        content: Buffer.from('<Relationships/>'),
      },
      {
        name: 'word/document.xml',
        content: Buffer.from('<w:document/>'),
        overrideUncompressedSize: 60 * 1024 * 1024,
      },
    ]);
    expect(() =>
      validateUploadedAssignmentFile({
        originalname: 'bomb.docx',
        mimetype: DOCX_MIME,
        size: zipBomb.length,
        buffer: zipBomb,
      }),
    ).toThrow(BadRequestException);
  });

  it('stores files under UUID keys outside webroot and blocks path traversal', async () => {
    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'erp-asgn-'));
    try {
      const storage = new AssignmentStorageService({
        get: () => tmpDir,
      } as any);
      const pdf = validateUploadedAssignmentFile({
        originalname: '../../secret.pdf',
        mimetype: PDF_MIME,
        size: buildValidPdfBuffer().length,
        buffer: buildValidPdfBuffer(),
      });

      const key = await storage.saveValidatedFile(pdf);
      expect(key).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/,
      );
      const resolved = storage.resolveSafePath(key);
      expect(resolved.startsWith(path.resolve(tmpDir) + path.sep)).toBe(true);

      expect(() => storage.resolveSafePath('../../etc/passwd')).toThrow(
        BadRequestException,
      );
      expect(() => storage.resolveSafePath('not-a-uuid.pdf')).toThrow(
        BadRequestException,
      );

      await storage.deleteStoredFile(key);
    } finally {
      await fs.promises.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
