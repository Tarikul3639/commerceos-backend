import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class DocumentStorageService {
  private readonly root = resolve(
    process.env.DOCUMENT_STORAGE_PATH ??
      join(process.cwd(), 'storage', 'documents'),
  );

  async save(
    documentId: string,
    content: Buffer,
  ): Promise<{ storageKey: string; fileSize: bigint; checksum: string }> {
    const storageKey = `${documentId}.pdf`;
    const target = this.resolveKey(storageKey);

    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content, { flag: 'wx' });

    return {
      storageKey,
      fileSize: BigInt(content.byteLength),
      checksum: createHash('sha256').update(content).digest('hex'),
    };
  }

  async read(storageKey: string): Promise<Buffer> {
    try {
      return await readFile(this.resolveKey(storageKey));
    } catch {
      throw new NotFoundException('Document file not found');
    }
  }

  private resolveKey(storageKey: string): string {
    const target = resolve(this.root, storageKey);
    if (
      isAbsolute(storageKey) ||
      target === this.root ||
      !target.startsWith(`${this.root}/`)
    ) {
      throw new NotFoundException('Document file not found');
    }
    return target;
  }
}
