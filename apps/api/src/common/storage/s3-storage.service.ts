import { Injectable, NotFoundException } from '@nestjs/common'
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { Readable } from 'node:stream'
import { AbstractStorageService, type StorageStreamResult } from './storage.types'

export interface S3StorageConfig {
  endpoint?: string
  region: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
}

@Injectable()
export class S3StorageService extends AbstractStorageService {
  private readonly client: S3Client
  private readonly bucket: string

  constructor(config: S3StorageConfig) {
    super()
    this.bucket = config.bucket
    this.client = new S3Client({
      region: config.region || 'auto',
      endpoint: config.endpoint || undefined,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: true,
    })
  }

  async upload(key: string, body: Buffer, contentType?: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType ?? 'application/octet-stream',
      }),
    )
  }

  async getStream(key: string): Promise<StorageStreamResult> {
    try {
      const response = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      )
      if (!response.Body) {
        throw new NotFoundException('Stored file not found')
      }
      const stream =
        response.Body instanceof Readable
          ? response.Body
          : Readable.fromWeb(response.Body.transformToWebStream() as never)

      return {
        stream,
        size: response.ContentLength,
        contentType: response.ContentType,
      }
    } catch (err) {
      const status = (err as { $metadata?: { httpStatusCode?: number }; name?: string })
        .$metadata?.httpStatusCode
      const name = (err as { name?: string }).name
      if (status === 404 || name === 'NoSuchKey') {
        throw new NotFoundException('Stored file not found')
      }
      throw err
    }
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    )
  }
}
