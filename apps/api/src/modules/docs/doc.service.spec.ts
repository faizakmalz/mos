import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { DocService } from './doc.service'
import type { DocEntity } from './entities/doc.entity'

/**
 * Covers the Phase 1 personal-doc isolation and the Phase 2 requirement that a
 * soft delete retains the stored binary.
 */

const WS = 'ws-1'
const USER = 'user-1'
const OTHER = 'user-2'

function docRow(overrides: Partial<DocEntity> = {}): DocEntity {
  return {
    id: 'doc-1',
    workspaceId: WS,
    profileId: null,
    projectId: null,
    fileKey: 'docs/ws-1/doc-1.docx',
    fileName: 'doc.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    title: 'Doc',
    type: 'docx',
    version: 1,
    fileSize: 100,
    ...overrides,
  } as DocEntity
}

describe('DocService.findOne', () => {
  let service: DocService
  let repo: { findOne: jest.Mock }
  let storage: { delete: jest.Mock; getStream: jest.Mock; upload: jest.Mock }
  let activity: { log: jest.Mock }

  beforeEach(() => {
    repo = { findOne: jest.fn() }
    storage = { delete: jest.fn(), getStream: jest.fn(), upload: jest.fn() }
    activity = { log: jest.fn() }
    service = new DocService(repo as never, activity as never, storage as never)
  })

  it('returns a shared doc to any member of the workspace', async () => {
    const row = docRow()
    repo.findOne.mockResolvedValue(row)
    await expect(service.findOne('doc-1', WS, USER)).resolves.toBe(row)
  })

  it('404s when the doc does not exist', async () => {
    repo.findOne.mockResolvedValue(null)
    await expect(service.findOne('nope', WS, USER)).rejects.toBeInstanceOf(NotFoundException)
  })

  it('403s when another user requests someone else\'s personal doc', async () => {
    repo.findOne.mockResolvedValue(docRow({ profileId: OTHER }))
    await expect(service.findOne('doc-1', WS, USER)).rejects.toBeInstanceOf(ForbiddenException)
  })

  it('allows the owner of a personal doc', async () => {
    const row = docRow({ profileId: USER })
    repo.findOne.mockResolvedValue(row)
    await expect(service.findOne('doc-1', WS, USER)).resolves.toBe(row)
  })
})

describe('DocService.delete', () => {
  let service: DocService
  let repo: { findOne: jest.Mock; softRemove: jest.Mock }
  let storage: { delete: jest.Mock }
  let activity: { log: jest.Mock }

  beforeEach(() => {
    repo = { findOne: jest.fn(), softRemove: jest.fn() }
    storage = { delete: jest.fn() }
    activity = { log: jest.fn().mockResolvedValue(undefined) }
    service = new DocService(repo as never, activity as never, storage as never)
  })

  /**
   * Regression: delete() used to call storage.delete() as well as softRemove(),
   * so the "soft" delete destroyed the file and was unrecoverable.
   */
  it('soft-removes the row but RETAINS the stored binary', async () => {
    const row = docRow()
    repo.findOne.mockResolvedValue(row)
    repo.softRemove.mockResolvedValue(row)

    await service.delete('doc-1', WS, USER)

    expect(repo.softRemove).toHaveBeenCalledWith(row)
    expect(storage.delete).not.toHaveBeenCalled()
  })

  it('logs the deletion', async () => {
    repo.findOne.mockResolvedValue(docRow())
    repo.softRemove.mockResolvedValue({})
    await service.delete('doc-1', WS, USER)
    expect(activity.log).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'doc.deleted', workspaceId: WS, entityId: 'doc-1' }),
    )
  })
})

describe('DocService.togglePin / archive', () => {
  let service: DocService
  let repo: { findOne: jest.Mock; save: jest.Mock }

  beforeEach(() => {
    repo = { findOne: jest.fn(), save: jest.fn().mockImplementation((r) => Promise.resolve(r)) }
    service = new DocService(repo as never, { log: jest.fn() } as never, {} as never)
  })

  it('pins when the caller explicitly asks to pin', async () => {
    const row = docRow()
    repo.findOne.mockResolvedValue(row)
    const out = await service.togglePin('doc-1', WS, USER, true)
    expect(out.isPinned).toBe(true)
  })

  it('unpins when the caller explicitly asks to unpin', async () => {
    const row = docRow({ isPinned: true })
    repo.findOne.mockResolvedValue(row)
    const out = await service.togglePin('doc-1', WS, USER, false)
    expect(out.isPinned).toBe(false)
  })

  it('archives explicitly', async () => {
    const row = docRow()
    repo.findOne.mockResolvedValue(row)
    expect((await service.archive('doc-1', WS, USER, true)).isArchived).toBe(true)
  })
})

describe('DocService.download', () => {
  let service: DocService
  let repo: { findOne: jest.Mock }
  let storage: { getStream: jest.Mock; getBuffer: jest.Mock }

  beforeEach(() => {
    repo = { findOne: jest.fn() }
    storage = { getStream: jest.fn(), getBuffer: jest.fn() }
    service = new DocService(repo as never, { log: jest.fn() } as never, storage as never)
  })

  it('streams rather than buffering the whole object', async () => {
    repo.findOne.mockResolvedValue(docRow())
    const stream = { pipe: jest.fn() }
    storage.getStream.mockResolvedValue({ stream, size: 4096 })

    const out = await service.download('doc-1', WS, USER)

    expect(storage.getStream).toHaveBeenCalledWith('docs/ws-1/doc-1.docx')
    expect(storage.getBuffer).not.toHaveBeenCalled()
    expect(out.stream).toBe(stream)
    expect(out.size).toBe(4096)
  })

  it('falls back to the stored file size when the backend reports none', async () => {
    repo.findOne.mockResolvedValue(docRow({ fileSize: 777 }))
    storage.getStream.mockResolvedValue({ stream: {} })
    expect((await service.download('doc-1', WS, USER)).size).toBe(777)
  })
})

describe('DocService linkable doc helpers', () => {
  let service: DocService
  let repo: { find: jest.Mock }

  beforeEach(() => {
    repo = { find: jest.fn() }
    service = new DocService(repo as never, { log: jest.fn() } as never, {} as never)
  })

  it('deduplicates valid shared workspace/project doc IDs', async () => {
    repo.find.mockResolvedValue([{ id: 'doc-1' }, { id: 'doc-2' }])
    await expect(service.validateLinkableDocIds(WS, ['doc-1', 'doc-2', 'doc-1'])).resolves.toEqual([
      'doc-1',
      'doc-2',
    ])
  })

  it('rejects linking private personal docs or missing workspace docs', async () => {
    repo.find.mockResolvedValue([{ id: 'doc-1' }])
    await expect(service.validateLinkableDocIds(WS, ['doc-1', 'personal-or-other'])).rejects.toBeInstanceOf(
      BadRequestException,
    )
  })

  it('resolves doc summaries into a lookup map cleanly', async () => {
    repo.find.mockResolvedValue([
      { id: 'doc-1', title: 'RAB', type: 'xlsx', projectId: 'p1' },
    ])
    const map = await service.resolveDocLinksMap(WS, ['doc-1'])
    expect(map.get('doc-1')).toEqual({
      id: 'doc-1',
      title: 'RAB',
      type: 'xlsx',
      projectId: 'p1',
    })
  })
})