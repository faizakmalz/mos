/**
 * Client-side validation for document uploads.
 *
 * The previous check was `file.name.endsWith('.xlsx')`, which is case-sensitive:
 * "REPORT.XLSX" was classified as a docx and rejected by the server as the wrong
 * type, and there was no size or MIME check at all, so the failure only surfaced
 * as a generic request error with no feedback.
 */

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024

export type DocUploadKind = 'docx' | 'xlsx'

/**
 * Discriminated so a successful result always carries `kind` and `title`,
 * rather than making callers cast or default a possibly-undefined title.
 */
export type UploadValidation =
  | { ok: true; kind: DocUploadKind; title: string }
  | { ok: false; error: string }

const EXT_BY_KIND: Record<DocUploadKind, string> = { docx: '.docx', xlsx: '.xlsx' }

/** MIME types browsers report for the OOXML formats. */
const ACCEPTED_MIME = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  // Reported for some files by older browsers / odd OS registrations.
  'application/octet-stream',
  'application/zip',
  '',
])

export function validateDocUpload(file: File): UploadValidation {
  const name = file.name ?? ''
  const lower = name.toLowerCase()

  let kind: DocUploadKind | null = null
  if (lower.endsWith(EXT_BY_KIND.xlsx)) kind = 'xlsx'
  else if (lower.endsWith(EXT_BY_KIND.docx)) kind = 'docx'

  if (!kind) {
    return { ok: false, error: 'Only .docx and .xlsx files can be uploaded.' }
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `"${name}" is ${formatBytes(file.size)}. The maximum file size is ${formatBytes(MAX_UPLOAD_BYTES)}.`,
    }
  }

  if (file.size === 0) {
    return { ok: false, error: `"${name}" is empty.` }
  }

  // An unexpected MIME is worth flagging, but some environments report a generic
  // type for OOXML, so those are tolerated rather than blocked.
  if (!ACCEPTED_MIME.has(file.type)) {
    return {
      ok: false,
      error: `"${name}" is not a Word or Excel file (detected type: ${file.type || 'unknown'}).`,
    }
  }

  return {
    ok: true,
    kind,
    title: name.replace(/\.[^.]+$/, ''),
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const mb = bytes / (1024 * 1024)
  if (mb >= 1) return `${mb.toFixed(1)} MB`
  return `${(bytes / 1024).toFixed(1)} KB`
}