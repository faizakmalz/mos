import type { VerticalMode } from './vertical-presets'
import type { TaskRecurrenceRule } from './api/tasks'

export interface StarterTaskTemplate {
  title: string
  description: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  dueOffsetDays: number
  recurrenceRule?: TaskRecurrenceRule
  checklist?: string[]
}

export interface ProjectTemplatePreset {
  id: string
  mode: VerticalMode | 'all'
  label: string
  badge?: string
  description: string
  defaultStatus: 'active' | 'planned' | 'draft'
  defaultPriority: 'low' | 'medium' | 'high' | 'critical'
  isClientProject: boolean
  suggestPortal?: boolean
  defaultRevisionLimit?: number
  suggestStarterRabDoc?: boolean
  starterTasks: StarterTaskTemplate[]
}

export const PROJECT_TEMPLATES: ProjectTemplatePreset[] = [
  {
    id: 'blank',
    mode: 'all',
    label: 'Proyek Kosong',
    description: 'Mulai bersih tanpa tugas awal, langsung siap atur sesuai kebutuhan.',
    defaultStatus: 'active',
    defaultPriority: 'medium',
    isClientProject: true,
    starterTasks: [],
  },
  // Mode 1: Agensi & Software House
  {
    id: 'agency-retainer',
    mode: 'agency',
    label: 'Retainer Social Media / Marketing',
    badge: 'Populer',
    description: 'Ritme bulanan otomatis: Content Plan, Produksi Konten, & Laporan Klien.',
    defaultStatus: 'active',
    defaultPriority: 'medium',
    isClientProject: true,
    suggestPortal: true,
    defaultRevisionLimit: 2,
    starterTasks: [
      {
        title: 'Kickoff Brief & Kalender Konten Bulanan',
        description: 'Susun editorial plan, pilar konten, dan jadwal tayang bulan ini.',
        priority: 'high',
        dueOffsetDays: 5,
        recurrenceRule: 'monthly',
        checklist: ['Brand guideline klien', 'Editorial calendar disetujui'],
      },
      {
        title: 'Produksi Desain & Copywriting Batch 1',
        description: 'Buat materi visual, caption, dan ajukan ke Client Portal untuk review.',
        priority: 'medium',
        dueOffsetDays: 12,
        recurrenceRule: 'monthly',
      },
      {
        title: 'Laporan Performa & Evaluasi Bulanan',
        description: 'Rekap insight metrik engagement dan rencana optimasi bulan berikutnya.',
        priority: 'medium',
        dueOffsetDays: 28,
        recurrenceRule: 'monthly',
      },
    ],
  },
  {
    id: 'agency-delivery',
    mode: 'agency',
    label: 'Website / Software Delivery',
    description: 'Fase terstruktur dari Discovery, Desain UI/UX, Development, hingga QA & BAST.',
    defaultStatus: 'active',
    defaultPriority: 'high',
    isClientProject: true,
    suggestPortal: true,
    defaultRevisionLimit: 3,
    starterTasks: [
      {
        title: 'Discovery & Scope Dokumen',
        description: 'Finalisasi kebutuhan fungsional, sitemap, dan timeline bersama klien.',
        priority: 'high',
        dueOffsetDays: 4,
        checklist: ['MoM Kickoff ditandatangani', 'Akses aset / domain diterima'],
      },
      {
        title: 'Desain Wireframe & UI Mockup',
        description: 'Susun desain utama lalu kirim ke Client Portal untuk persetujuan.',
        priority: 'medium',
        dueOffsetDays: 12,
      },
      {
        title: 'Development, QA & Serah Terima',
        description: 'Implementasi fitur, uji coba UAT bersama klien, dan terbitkan BAST.',
        priority: 'high',
        dueOffsetDays: 25,
      },
    ],
  },
  // Mode 2: Konsultan Pajak & KJA
  {
    id: 'tax-monthly',
    mode: 'tax',
    label: 'Kepatuhan Pajak Bulanan (PPh & PPN)',
    badge: 'Berulang',
    description: 'Otomatis buat jadwal bulanan: Minta Data (H+5), Rekonsiliasi, & Lapor SPT Masa.',
    defaultStatus: 'active',
    defaultPriority: 'high',
    isClientProject: true,
    starterTasks: [
      {
        title: 'Tagih Data Rekening Koran & Faktur Pajak Klien',
        description: 'Follow-up dokumen sumber bulan berjalan dari PIC keuangan wajib pajak.',
        priority: 'high',
        dueOffsetDays: 5,
        recurrenceRule: 'monthly',
        checklist: ['Rekening koran lengkap', 'Daftar faktur pajak masukan/keluaran', 'Bukti potong diterima'],
      },
      {
        title: 'Hitung PPh/PPN & Rekonsiliasi Pembukuan',
        description: 'Susun kertas kerja perhitungan pajak dan verifikasi selisih dengan laporan keuangan.',
        priority: 'high',
        dueOffsetDays: 12,
        recurrenceRule: 'monthly',
      },
      {
        title: 'Kirim ID Billing, Lapor SPT Masa & Arsip BPE',
        description: 'Konfirmasi pembayaran pajak oleh klien lalu unggah BPE ke berkas proyek.',
        priority: 'critical',
        dueOffsetDays: 20,
        recurrenceRule: 'monthly',
        checklist: ['Kode billing disetor', 'BPE / NTTE tersimpan di Berkas'],
      },
    ],
  },
  {
    id: 'tax-annual',
    mode: 'tax',
    label: 'SPT Tahunan Badan / OP & KJA',
    description: 'Checklist laporan laba rugi, neraca, koreksi fiskal, dan pelaporan tahunan.',
    defaultStatus: 'active',
    defaultPriority: 'high',
    isClientProject: true,
    starterTasks: [
      {
        title: 'Kompilasi Laporan Keuangan & Daftar Aktiva',
        description: 'Review neraca percobaan, daftar penyusutan, dan bukti potong setahun penuh.',
        priority: 'high',
        dueOffsetDays: 10,
        recurrenceRule: 'yearly',
        checklist: ['Neraca & Laba Rugi final', 'Daftar penyusutan fiskal', 'Rekap PPh 21/23/4(2)'],
      },
      {
        title: 'Kertas Kerja Koreksi Fiskal & Draft SPT Tahunan',
        description: 'Hitung beda tetap/temporer dan review draft SPT dengan Partner.',
        priority: 'high',
        dueOffsetDays: 20,
        recurrenceRule: 'yearly',
      },
      {
        title: 'Asistensi Lapor SPT Tahunan & Serah Terima BPE',
        description: 'Laporkan SPT melalui sistem DJP dan serahkan arsip PDF kepada klien.',
        priority: 'critical',
        dueOffsetDays: 30,
        recurrenceRule: 'yearly',
      },
    ],
  },
  // Mode 3: Arsitek, Interior & Kontraktor
  {
    id: 'construction-renovation',
    mode: 'construction',
    label: 'Pelaksanaan Konstruksi / Renovasi',
    badge: 'Dengan RAB',
    description: 'Tahap Survei, RAB (.xlsx), Pengadaan, Progres Lapangan, hingga BAST.',
    defaultStatus: 'active',
    defaultPriority: 'high',
    isClientProject: true,
    suggestPortal: true,
    defaultRevisionLimit: 2,
    suggestStarterRabDoc: true,
    starterTasks: [
      {
        title: 'Survei Site, Ukur Lapangan & Finalisasi RAB',
        description: 'Verifikasi dimensi site serta kunci harga satuan material di dokumen RAB.',
        priority: 'high',
        dueOffsetDays: 5,
        checklist: ['Foto dokumentasi awal', 'RAB disetujui pemilik proyek', 'Termin DP 1 diterima'],
      },
      {
        title: 'Pengadaan Material & Pekerjaan Sipil/MEP',
        description: 'Koordinasi tukang/vendor lapangan serta update laporan mingguan ke Client Portal.',
        priority: 'high',
        dueOffsetDays: 20,
      },
      {
        title: 'Finishing, Ceklist Cacat Mutu & BAST',
        description: 'Inspeksi akhir bersama owner, perbaikan minor, dan penandatanganan BAST.',
        priority: 'medium',
        dueOffsetDays: 35,
        checklist: ['Berita Acara Serah Terima ditandatangani'],
      },
    ],
  },
  {
    id: 'construction-design',
    mode: 'construction',
    label: 'Desain Arsitektur & Interior',
    description: 'Survei & Moodboard, Konsep 3D, Gambar Kerja (DED), hingga Estimasi BoQ.',
    defaultStatus: 'active',
    defaultPriority: 'medium',
    isClientProject: true,
    suggestPortal: true,
    defaultRevisionLimit: 3,
    suggestStarterRabDoc: true,
    starterTasks: [
      {
        title: 'Survei Lokasi & Moodboard Konsep',
        description: 'Pengumpulan data eksisting dan referensi gaya ruang bersama klien.',
        priority: 'medium',
        dueOffsetDays: 5,
      },
      {
        title: 'Pemodelan 3D Visualisasi & Review Klien',
        description: 'Unggah hasil render ke Client Portal untuk review dan revisi maksimal sesuai kuota.',
        priority: 'high',
        dueOffsetDays: 14,
      },
      {
        title: 'Gambar Kerja (DED) & Estimasi BoQ/RAB',
        description: 'Susun detail teknis ukuran, titik lampu/MEP, serta estimasi biaya di RAB Excel.',
        priority: 'high',
        dueOffsetDays: 24,
      },
    ],
  },
]

export function getTemplatesForMode(mode: VerticalMode): ProjectTemplatePreset[] {
  return PROJECT_TEMPLATES.filter((t) => t.mode === 'all' || t.mode === mode)
}

export function formatIdr(amount?: number | string | null): string {
  const numeric = typeof amount === 'string' ? Number(amount) : amount
  if (numeric === undefined || numeric === null || !Number.isFinite(numeric)) return 'Rp 0'
  return `Rp ${Math.round(numeric).toLocaleString('id-ID')}`
}

export function computeDatePlusDays(baseIso: string, offsetDays: number): string {
  const normalized = baseIso || new Date().toISOString().slice(0, 10)
  const base = new Date(`${normalized}T00:00:00Z`)
  if (Number.isNaN(base.getTime())) return ''
  base.setUTCDate(base.getUTCDate() + offsetDays)
  return base.toISOString().slice(0, 10)
}
