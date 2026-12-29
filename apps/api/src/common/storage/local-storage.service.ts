import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { AbstractStorageService, type StorageStreamResult } from './storage.types'

@Injectable()
export class LocalStorageService extends AbstractStorageService {
  private readonly rootDir: string

  constructor(localRoot = './storage') {
    super()
    this.rootDir = path.resolve(localRoot)
  }

  private resolveSafePath(key: string): string {
    const normalized = key.replace(/\\/g, '/').replace(/^\/+/, '')
    if (!normalized || normalized.includes('\0')) {
      throw new BadRequestException('Invalid storage key')
    }
    const target = path.resolve(this.rootDir, normalized)
    if (target !== this.rootDir && !target.startsWith(this.rootDir + path.sep)) {
      throw new BadRequestException('Invalid storage key')
    }
    return target
  }

  async upload(key: string, body: Buffer): Promise<void> {
    const target = this.resolveSafePath(key)
    await fs.promises.mkdir(path.dirname(target), { recursive: true })
    await fs.promises.writeFile(target, body)
  }

  async getStream(key: string): Promise<StorageStreamResult> {
    const target = this.resolveSafePath(key)
    let stat: fs.Stats
    try {
      stat = await fs.promises.stat(target)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new NotFoundException('Stored file not found')
      }
      throw err
    }
    return {
      stream: fs.createReadStream(target),
      size: stat.size,
    }
  }

  async delete(key: string): Promise<void> {
    const target = this.resolveSafePath(key)
    try {
      await fs.promises.unlink(target)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err
      }
    }
  }
}
