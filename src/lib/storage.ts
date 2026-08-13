import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

/**
 * Minimal storage abstraction. Defaults to writing into /public/uploads.
 * When STORAGE_DRIVER=s3 (and S3_* env vars are set) this can be swapped for
 * an S3-compatible implementation without changing call sites.
 */
export interface StorageDriver {
  save(file: File): Promise<{ url: string; fileName: string }>;
}

class LocalStorageDriver implements StorageDriver {
  async save(file: File): Promise<{ url: string; fileName: string }> {
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadsDir, { recursive: true });

    const ext = path.extname(file.name);
    const safeName = `${randomUUID()}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadsDir, safeName), buffer);

    return { url: `/uploads/${safeName}`, fileName: file.name };
  }
}

class S3StorageDriver implements StorageDriver {
  async save(): Promise<{ url: string; fileName: string }> {
    throw new Error(
      "S3 storage driver is not implemented yet. Set STORAGE_DRIVER=local or implement S3StorageDriver in src/lib/storage.ts."
    );
  }
}

export function getStorageDriver(): StorageDriver {
  return process.env.STORAGE_DRIVER === "s3" ? new S3StorageDriver() : new LocalStorageDriver();
}
