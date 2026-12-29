import type { Readable } from 'node:stream'

export interface StorageStreamResult {
  stream: Readable
  size?: number
  contentType?: string
}

/**
 * Storage abstraction injected across domain modules (e.g. DocService).
 * Concrete driver (R2/S3 or local disk) is chosen at boot by StorageModule.
 */
export abstract class AbstractStorageService {
  abstract upload(key: string, body: Buffer, contentType?: string): Promise<void>
  abstract getStream(key: string): Promise<StorageStreamResult>
  abstract delete(key: string): Promise<void>
}
