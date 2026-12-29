import type { DocType } from '@/lib/api/docs'
import { snapshotToXlsxBlob } from '@/lib/xlsx-convert'

export interface DocTemplateItem {
  id: string
  type: DocType
  name: string
  description: string
  defaultTitle: string
  content?: Record<string, unknown>[]
  sheetKey?: 'blank' | 'rab' | 'cashflow'
}

export const DOC_TEMPLATES: DocTemplateItem[] = [
  {
    id: 'docx-blank',
    type: 'docx',
    name: 'Dokumen Kosong',
    description: 'Kertas A4 bersih siap tulis ala Google Docs.',
    defaultTitle: 'Untitled document',
  },
  {
    id: 'docx-mom',
    type: 'docx',
    name: 'Notulen Rapat (MoM)',
    description: 'Agenda rapat, peserta, keputusan, dan tabel action items.',
    defaultTitle: 'Notulen Rapat Proyek',
    content: [
      {
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'text', text: 'Notulen Rapat (Minutes of Meeting)' }],
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Tanggal: ', marks: [{ type: 'bold' }] },
          { type: 'text', text: new Date().toLocaleDateString('id-ID') },
          { type: 'text', text: '   |   ' },
          { type: 'text', text: 'Peserta: ', marks: [{ type: 'bold' }] },
          { type: 'text', text: 'Tim Inti & Klien' },
        ],
      },
      {
        type: 'callout',
        attrs: { variant: 'info' },
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Ringkasan Utama: ', marks: [{ type: 'bold' }] },
              { type: 'text', text: 'Tulis kesimpulan rapat atau keputusan strategis di sini.' },
            ],
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: '1. Poin Pembahasan' }],
      },
      {
        type: 'bulletList',
        content: [
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Status progres deliverables minggu ini' }] }] },
          { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Kendala & eskalasi kebutuhan klien' }] }] },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: '2. Tindak Lanjut (Action Items)' }],
      },
      {
        type: 'table',
        content: [
          {
            type: 'tableRow',
            content: [
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Tugas / Aksi' }] }] },
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'PIC' }] }] },
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Tenggat' }] }] },
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Status' }] }] },
            ],
          },
          {
            type: 'tableRow',
            content: [
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Kirim revisi proposal final' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Project Manager' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Jumat' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'In Progress' }] }] },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'docx-sop',
    type: 'docx',
    name: 'SOP Perusahaan',
    description: 'Standar Operasional Prosedur lengkap dengan checklist pelaksana.',
    defaultTitle: 'SOP Operasional Tim',
    content: [
      {
        type: 'heading',
        attrs: { level: 1, textAlign: 'center' },
        content: [{ type: 'text', text: 'STANDAR OPERASIONAL PROSEDUR (SOP)' }],
      },
      {
        type: 'paragraph',
        attrs: { textAlign: 'center' },
        content: [{ type: 'text', text: 'Nomor Dokumen: SOP-OPS-001 · Versi 1.0', marks: [{ type: 'italic' }] }],
      },
      { type: 'horizontalRule' },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: '1. Tujuan & Ruang Lingkup' }],
      },
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Menjelaskan standar alur kerja, kontrol kualitas, dan persetujuan tim sebelum serah terima ke klien.' }],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: '2. Checklist Kepatuhan' }],
      },
      {
        type: 'taskList',
        content: [
          { type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Review internal oleh Lead / PIC' }] }] },
          { type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Verifikasi kelengkapan lampiran dokumen' }] }] },
          { type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Publikasi tautan Client Portal untuk persetujuan' }] }] },
        ],
      },
      {
        type: 'signatureBlock',
        attrs: {
          leftRole: 'Disusun Oleh',
          leftName: '( Operations Lead )',
          rightRole: 'Disetujui Oleh',
          rightName: '( Direktur )',
        },
      },
    ],
  },
  {
    id: 'docx-bast',
    type: 'docx',
    name: 'Berita Acara / Surat Resmi (BAST)',
    description: 'Format surat resmi perusahaan dengan tabel pekerjaan & blok tanda tangan.',
    defaultTitle: 'Berita Acara Serah Terima',
    content: [
      {
        type: 'heading',
        attrs: { level: 1, textAlign: 'center' },
        content: [{ type: 'text', text: 'BERITA ACARA SERAH TERIMA PEKERJAAN' }],
      },
      {
        type: 'paragraph',
        attrs: { textAlign: 'center' },
        content: [{ type: 'text', text: 'No: BAST/2026/001' }],
      },
      { type: 'horizontalRule' },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Pada hari ini, kedua belah pihak menyatakan bahwa pekerjaan berikut telah diselesaikan dan diperiksa sesuai spesifikasi:' },
        ],
      },
      {
        type: 'table',
        content: [
          {
            type: 'tableRow',
            content: [
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'No' }] }] },
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Uraian Deliverable' }] }] },
              { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Keterangan' }] }] },
            ],
          },
          {
            type: 'tableRow',
            content: [
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: '1' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Paket Pekerjaan Utama Tahap 1' }] }] },
              { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Diterima Baik' }] }] },
            ],
          },
        ],
      },
      {
        type: 'signatureBlock',
        attrs: {
          leftRole: 'Pihak Pertama (Klien)',
          leftName: '( Nama & Jabatan )',
          rightRole: 'Pihak Kedua (Pelaksana)',
          rightName: '( Nama & Jabatan )',
        },
      },
    ],
  },
  {
    id: 'xlsx-blank',
    type: 'xlsx',
    name: 'Spreadsheet Kosong',
    description: 'Workbook Excel kosong siap formula dan format.',
    defaultTitle: 'Untitled spreadsheet',
    sheetKey: 'blank',
  },
  {
    id: 'xlsx-rab',
    type: 'xlsx',
    name: 'Template RAB Proyek',
    description: 'Rencana Anggaran Biaya lengkap dengan rumus =C*D, =SUM, dan format Rupiah.',
    defaultTitle: 'RAB Proyek',
    sheetKey: 'rab',
  },
  {
    id: 'xlsx-cashflow',
    type: 'xlsx',
    name: 'Tracker Cashflow & Termin',
    description: 'Catatan pemasukan termin, pengeluaran, dan saldo otomatis.',
    defaultTitle: 'Cashflow & Termin Proyek',
    sheetKey: 'cashflow',
  },
]

export async function buildTemplateXlsxFile(template: DocTemplateItem): Promise<File | null> {
  if (template.type !== 'xlsx' || !template.sheetKey || template.sheetKey === 'blank') {
    return null
  }

  const styles = {
    title: { ff: 'Arial', fs: 14, bl: 1, cl: { rgb: '#1E293B' } },
    header: {
      ff: 'Arial',
      fs: 11,
      bl: 1,
      bg: { rgb: '#4F46E5' },
      cl: { rgb: '#FFFFFF' },
      ht: 2,
      vt: 2,
      bd: { t: { s: 1 }, b: { s: 1 }, l: { s: 1 }, r: { s: 1 } },
    },
    text: { ff: 'Arial', fs: 10, bd: { t: { s: 1 }, b: { s: 1 }, l: { s: 1 }, r: { s: 1 } } },
    num: { ff: 'Arial', fs: 10, ht: 3, bd: { t: { s: 1 }, b: { s: 1 }, l: { s: 1 }, r: { s: 1 } } },
    idr: {
      ff: 'Arial',
      fs: 10,
      ht: 3,
      n: { pattern: '"Rp" #,##0' },
      bd: { t: { s: 1 }, b: { s: 1 }, l: { s: 1 }, r: { s: 1 } },
    },
    totalLabel: {
      ff: 'Arial',
      fs: 11,
      bl: 1,
      bg: { rgb: '#F1F5F9' },
      bd: { t: { s: 1 }, b: { s: 1 }, l: { s: 1 }, r: { s: 1 } },
    },
    totalIdr: {
      ff: 'Arial',
      fs: 11,
      bl: 1,
      ht: 3,
      bg: { rgb: '#F1F5F9' },
      n: { pattern: '"Rp" #,##0' },
      bd: { t: { s: 1 }, b: { s: 1 }, l: { s: 1 }, r: { s: 1 } },
    },
  }

  const snapshot =
    template.sheetKey === 'rab'
      ? {
          sheetOrder: ['sheet-0'],
          styles,
          sheets: {
            'sheet-0': {
              name: 'RAB Proyek',
              columnData: { 0: { w: 50 }, 1: { w: 260 }, 2: { w: 80 }, 3: { w: 90 }, 4: { w: 140 }, 5: { w: 150 } },
              freeze: { xSplit: 0, ySplit: 3 },
              mergeData: [{ startRow: 0, endRow: 0, startColumn: 0, endColumn: 5 }],
              cellData: {
                0: { 0: { v: 'RENCANA ANGGARAN BIAYA (RAB) PROYEK', s: 'title' } },
                2: {
                  0: { v: 'No', s: 'header' },
                  1: { v: 'Uraian Pekerjaan', s: 'header' },
                  2: { v: 'Vol', s: 'header' },
                  3: { v: 'Satuan', s: 'header' },
                  4: { v: 'Harga Satuan', s: 'header' },
                  5: { v: 'Jumlah Harga', s: 'header' },
                },
                3: {
                  0: { v: 1, s: 'num' },
                  1: { v: 'Pekerjaan Persiapan & Desain', s: 'text' },
                  2: { v: 1, s: 'num' },
                  3: { v: 'Ls', s: 'text' },
                  4: { v: 15000000, s: 'idr' },
                  5: { v: 15000000, f: '=C4*E4', s: 'idr' },
                },
                4: {
                  0: { v: 2, s: 'num' },
                  1: { v: 'Pekerjaan Utama Tahap 1', s: 'text' },
                  2: { v: 2, s: 'num' },
                  3: { v: 'Unit', s: 'text' },
                  4: { v: 25000000, s: 'idr' },
                  5: { v: 50000000, f: '=C5*E5', s: 'idr' },
                },
                5: {
                  0: { v: '', s: 'totalLabel' },
                  1: { v: 'TOTAL NILAI RAB', s: 'totalLabel' },
                  2: { v: '', s: 'totalLabel' },
                  3: { v: '', s: 'totalLabel' },
                  4: { v: '', s: 'totalLabel' },
                  5: { v: 65000000, f: '=SUM(F4:F5)', s: 'totalIdr' },
                },
              },
            },
          },
        }
      : {
          sheetOrder: ['sheet-0'],
          styles,
          sheets: {
            'sheet-0': {
              name: 'Cashflow',
              columnData: { 0: { w: 110 }, 1: { w: 260 }, 2: { w: 140 }, 3: { w: 140 }, 4: { w: 150 } },
              freeze: { xSplit: 0, ySplit: 3 },
              mergeData: [{ startRow: 0, endRow: 0, startColumn: 0, endColumn: 4 }],
              cellData: {
                0: { 0: { v: 'TRACKER CASHFLOW & TERMIN PROYEK', s: 'title' } },
                2: {
                  0: { v: 'Tanggal', s: 'header' },
                  1: { v: 'Keterangan', s: 'header' },
                  2: { v: 'Masuk (Rp)', s: 'header' },
                  3: { v: 'Keluar (Rp)', s: 'header' },
                  4: { v: 'Saldo (Rp)', s: 'header' },
                },
                3: {
                  0: { v: '2026-01-05', s: 'text' },
                  1: { v: 'Pembayaran DP Termin 1', s: 'text' },
                  2: { v: 75000000, s: 'idr' },
                  3: { v: 0, s: 'idr' },
                  4: { v: 75000000, f: '=C4-D4', s: 'idr' },
                },
                4: {
                  0: { v: '2026-01-12', s: 'text' },
                  1: { v: 'Pembelian Material & Operasional', s: 'text' },
                  2: { v: 0, s: 'idr' },
                  3: { v: 22500000, s: 'idr' },
                  4: { v: 52500000, f: '=E4+C5-D5', s: 'idr' },
                },
              },
            },
          },
        }

  const blob = await snapshotToXlsxBlob(snapshot as never)
  return new File([blob], `${template.defaultTitle}.xlsx`, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}
