# Storage

## Purpose

Manages binary document storage (`.docx`, `.xlsx`, and future attachments) behind a driver-agnostic abstraction (`AbstractStorageService`) so application services do not depend on local disk or object-storage specifics.

---

## Driver Selection (Boot-Time)

Configured via environment variables (see [.env.example](../../.env.example)):

- **S3 / Cloudflare R2 (`S3StorageService`)**: Selected automatically when `R2_BUCKET`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY` are all set. Uses `@aws-sdk/client-s3` with `R2_ENDPOINT`, `R2_REGION` (default `auto`), and `forcePathStyle: true`.
- **Local Disk (`LocalStorageService`)**: Fallback when R2 credentials are absent. Stores files under `STORAGE_LOCAL_ROOT` (default `./storage`), enforcing path-traversal checks against the root directory.

---

## Contract (`AbstractStorageService`)

Located in `apps/api/src/common/storage/`:

- `upload(key: string, body: Buffer, contentType?: string): Promise<void>`
- `getStream(key: string): Promise<{ stream: Readable; size?: number; contentType?: string }>`
- `delete(key: string): Promise<void>`

---

## Operational Rules

- **Streamed downloads:** `DocService.download()` streams objects via `getStream()` rather than buffering whole files into heap memory, paired with sanitized `Content-Disposition` headers.
- **Soft-delete binary retention:** `DocService.delete()` soft-removes only the database row and deliberately retains the stored object so deleted documents remain recoverable until a scheduled retention purge is implemented.
- **Upload limits & filtering:** Enforced via `apps/api/src/common/upload/upload-limits.ts` (25 MB limit) and module-specific MIME/extension filters.
- **Git hygiene:** Root `.gitignore` must ignore `/storage/` and `apps/api/storage/` (runtime upload directories), never `storage/` unanchored, so `apps/api/src/common/storage/` remains tracked in git.
