import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { ValidatedAssignmentFile } from './assignment-file-validator';

const SAFE_STORAGE_KEY_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|docx)$/i;

@Injectable()
export class AssignmentStorageService {
  private readonly rootDir: string;

  constructor(private readonly configService?: ConfigService) {
    const configured =
      this.configService?.get<string>('ASSIGNMENT_STORAGE_DIR') ??
      process.env.ASSIGNMENT_STORAGE_DIR;
    this.rootDir = path.resolve(
      configured && configured.trim().length > 0
        ? configured.trim()
        : path.join(process.cwd(), 'storage', 'assignments'),
    );
  }

  getStorageRoot(): string {
    return this.rootDir;
  }

  resolveSafePath(storageKey: string): string {
    if (!SAFE_STORAGE_KEY_REGEX.test(storageKey)) {
      throw new BadRequestException('Invalid storage key');
    }
    const resolved = path.resolve(this.rootDir, storageKey);
    const rootWithSep = this.rootDir.endsWith(path.sep)
      ? this.rootDir
      : `${this.rootDir}${path.sep}`;
    if (!resolved.startsWith(rootWithSep)) {
      throw new BadRequestException('Path traversal attempt rejected');
    }
    return resolved;
  }

  async saveValidatedFile(
    validated: ValidatedAssignmentFile,
  ): Promise<string> {
    await fs.promises.mkdir(this.rootDir, { recursive: true, mode: 0o750 });
    const storageKey = `${randomUUID()}.${validated.fileType}`;
    const targetPath = this.resolveSafePath(storageKey);

    await fs.promises.writeFile(targetPath, validated.buffer, {
      flag: 'wx',
      mode: 0o640,
    });
    return storageKey;
  }

  async openReadStream(storageKey: string): Promise<fs.ReadStream> {
    const filePath = this.resolveSafePath(storageKey);
    let stat: fs.Stats;
    try {
      stat = await fs.promises.stat(filePath);
    } catch {
      throw new NotFoundException('Stored file not found');
    }
    if (!stat.isFile()) {
      throw new NotFoundException('Stored file not found');
    }
    return fs.createReadStream(filePath);
  }

  async deleteStoredFile(storageKey: string): Promise<void> {
    try {
      const filePath = this.resolveSafePath(storageKey);
      await fs.promises.unlink(filePath);
    } catch {
      // File may already be absent; ignore cleanup errors.
    }
  }
}
