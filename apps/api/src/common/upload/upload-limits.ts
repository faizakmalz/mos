import { BadRequestException } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'

/**
 * Upload limits for the whole API.
 *
 * These used to live inline in the docs controller as a 25 MB cap, so any other
 * endpoint that later accepted a file would have had no size limit at all and a
 * single request could exhaust the heap. Keeping the limits here means every
 * upload route inherits them by default; a route may add its own `fileFilter`
 * for content validation.
 */

/** The options object FileInterceptor accepts, derived rather than re-declared. */
type FileInterceptorOptions = NonNullable<Parameters<typeof FileInterceptor>[1]>

/** Content-validation hook a route may add on top of the shared limits. */
export type UploadFileFilter = NonNullable<FileInterceptorOptions['fileFilter']>

export const UPLOAD_LIMITS: FileInterceptorOptions['limits'] = {
  fileSize: 25 * 1024 * 1024,
  files: 1,
  fields: 20,
}

/**
 * Build a file interceptor that always applies UPLOAD_LIMITS.
 *
 * The size limit is never something a route has to remember to add.
 */
export function limitedFileInterceptor(field = 'file', fileFilter?: UploadFileFilter) {
  return FileInterceptor(field, {
    limits: UPLOAD_LIMITS,
    ...(fileFilter ? { fileFilter } : {}),
  })
}

/** Convenience: reject with a 400 rather than multer's default error shape. */
export function badUploadRequest(message: string): BadRequestException {
  return new BadRequestException(message)
}