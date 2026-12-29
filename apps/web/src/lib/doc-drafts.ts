'use client'

export type PaperSize = 'a4' | 'letter'
export type MarginPreset = 'normal' | 'narrow' | 'wide'

export interface DocPageSetup {
  paperSize: PaperSize
  margins: MarginPreset
  pageless: boolean
  zoom: number
}

export const DEFAULT_PAGE_SETUP: DocPageSetup = {
  paperSize: 'a4',
  margins: 'normal',
  pageless: false,
  zoom: 100,
}

export interface DocxLocalDraft {
  docId: string
  type: 'docx'
  baseVersion: number
  title: string
  content: Record<string, unknown>[]
  pageSetup: DocPageSetup
  updatedAt: string
}

export interface XlsxLocalDraft {
  docId: string
  type: 'xlsx'
  baseVersion: number
  title: string
  snapshot: Record<string, unknown>
  updatedAt: string
}

export type LocalDraft = DocxLocalDraft | XlsxLocalDraft

export type DraftAlignmentStatus = 'none' | 'aligned' | 'conflict'

export function resolveDraftAlignment(
  draft: Pick<LocalDraft, 'baseVersion'> | null | undefined,
  serverVersion: number,
): DraftAlignmentStatus {
  if (!draft) return 'none'
  return draft.baseVersion === serverVersion ? 'aligned' : 'conflict'
}

const DOCX_DRAFT_PREFIX = 'mos_doc_draft_v1:'
const PAGE_SETUP_PREFIX = 'mos_doc_pagesetup_v1:'

export function getPageSetupPref(docId: string): DocPageSetup {
  if (typeof window === 'undefined' || !docId) return DEFAULT_PAGE_SETUP
  try {
    const raw = window.localStorage.getItem(`${PAGE_SETUP_PREFIX}${docId}`)
    if (!raw) return DEFAULT_PAGE_SETUP
    const parsed = JSON.parse(raw) as Partial<DocPageSetup>
    return {
      paperSize: parsed.paperSize === 'letter' ? 'letter' : 'a4',
      margins:
        parsed.margins === 'narrow' || parsed.margins === 'wide' ? parsed.margins : 'normal',
      pageless: Boolean(parsed.pageless),
      zoom:
        typeof parsed.zoom === 'number' && parsed.zoom >= 50 && parsed.zoom <= 200
          ? parsed.zoom
          : 100,
    }
  } catch {
    return DEFAULT_PAGE_SETUP
  }
}

export function savePageSetupPref(docId: string, setup: DocPageSetup): void {
  if (typeof window === 'undefined' || !docId) return
  try {
    window.localStorage.setItem(`${PAGE_SETUP_PREFIX}${docId}`, JSON.stringify(setup))
  } catch {
    /* ignore quota errors */
  }
}

export function getDocxDraft(docId: string): DocxLocalDraft | null {
  if (typeof window === 'undefined' || !docId) return null
  try {
    const raw = window.localStorage.getItem(`${DOCX_DRAFT_PREFIX}${docId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as DocxLocalDraft
    if (!parsed || parsed.type !== 'docx' || !Array.isArray(parsed.content)) return null
    return parsed
  } catch {
    return null
  }
}

export function saveDocxDraft(draft: DocxLocalDraft): void {
  if (typeof window === 'undefined' || !draft.docId) return
  try {
    window.localStorage.setItem(`${DOCX_DRAFT_PREFIX}${draft.docId}`, JSON.stringify(draft))
  } catch {
    /* ignore storage quota errors */
  }
}

export function clearDocxDraft(docId: string): void {
  if (typeof window === 'undefined' || !docId) return
  try {
    window.localStorage.removeItem(`${DOCX_DRAFT_PREFIX}${docId}`)
  } catch {
    /* noop */
  }
}

// ─── IndexedDB store for large XLSX Univer snapshots ──────────────────────────

const IDB_NAME = 'mos_doc_drafts_db'
const IDB_VERSION = 1
const IDB_STORE = 'xlsx_drafts'

function openDraftDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'docId' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function getXlsxDraft(docId: string): Promise<XlsxLocalDraft | null> {
  if (!docId) return null
  const db = await openDraftDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly')
      const store = tx.objectStore(IDB_STORE)
      const req = store.get(docId)
      req.onsuccess = () => {
        const val = req.result as XlsxLocalDraft | undefined
        resolve(val && val.type === 'xlsx' && val.snapshot ? val : null)
      }
      req.onerror = () => resolve(null)
      tx.oncomplete = () => db.close()
    } catch {
      db.close()
      resolve(null)
    }
  })
}

export async function saveXlsxDraft(draft: XlsxLocalDraft): Promise<void> {
  if (!draft.docId) return
  const db = await openDraftDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite')
      tx.objectStore(IDB_STORE).put(draft)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

export async function clearXlsxDraft(docId: string): Promise<void> {
  if (!docId) return
  const db = await openDraftDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite')
      tx.objectStore(IDB_STORE).delete(docId)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}
