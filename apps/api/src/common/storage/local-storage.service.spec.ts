import { BadRequestException, NotFoundException } from '@nestjs/common'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { LocalStorageService } from './local-storage.service'

async function readStreamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

describe('LocalStorageService', () => {
  let tmpDir: string
  let service: LocalStorageService

  beforeEach(async () => {
    tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'mos-storage-test-'))
    service = new LocalStorageService(tmpDir)
  })

  afterEach(async () => {
    await fs.promises.rm(tmpDir, { recursive: true, force: true })
  })

  it('uploads, streams back, and deletes a file', async () => {
    const payload = Buffer.from('hello managementos')
    await service.upload('docs/ws-1/doc-1.docx', payload)

    const { stream, size } = await service.getStream('docs/ws-1/doc-1.docx')
    expect(size).toBe(payload.length)
    expect(await readStreamToBuffer(stream)).toEqual(payload)

    await service.delete('docs/ws-1/doc-1.docx')
    await expect(service.getStream('docs/ws-1/doc-1.docx')).rejects.toBeInstanceOf(
      NotFoundException,
    )
  })

  it('ignores missing keys on delete', async () => {
    await expect(service.delete('docs/ws-1/missing.docx')).resolves.toBeUndefined()
  })

  it('rejects path traversal keys', async () => {
    await expect(service.upload('../escape.txt', Buffer.from('x'))).rejects.toBeInstanceOf(
      BadRequestException,
    )
    await expect(service.getStream('..\\escape.txt')).rejects.toBeInstanceOf(BadRequestException)
    await expect(service.delete('')).rejects.toBeInstanceOf(BadRequestException)
  })
})
