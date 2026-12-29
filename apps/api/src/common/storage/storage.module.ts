import { Global, Logger, Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { AbstractStorageService } from './storage.types'
import { LocalStorageService } from './local-storage.service'
import { S3StorageService } from './s3-storage.service'

@Global()
@Module({
  providers: [
    {
      provide: AbstractStorageService,
      inject: [ConfigService],
      useFactory: (config: ConfigService): AbstractStorageService => {
        const logger = new Logger(StorageModule.name)
        const bucket = config.get<string>('R2_BUCKET', '').trim()
        const accessKeyId = config.get<string>('R2_ACCESS_KEY_ID', '').trim()
        const secretAccessKey = config.get<string>('R2_SECRET_ACCESS_KEY', '').trim()

        if (bucket && accessKeyId && secretAccessKey) {
          const endpoint = config.get<string>('R2_ENDPOINT', '').trim()
          const region = config.get<string>('R2_REGION', 'auto').trim() || 'auto'
          logger.log(`Storage driver: S3/R2 (bucket=${bucket})`)
          return new S3StorageService({
            endpoint,
            region,
            bucket,
            accessKeyId,
            secretAccessKey,
          })
        }

        const localRoot = config.get<string>('STORAGE_LOCAL_ROOT', './storage').trim() || './storage'
        logger.log(`Storage driver: LocalStorageService (root=${localRoot})`)
        return new LocalStorageService(localRoot)
      },
    },
  ],
  exports: [AbstractStorageService],
})
export class StorageModule {}
