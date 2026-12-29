import type { OptionalModuleKey } from './nav'

export type VerticalMode = 'agency' | 'tax' | 'construction'

export interface VerticalPreset {
  id: VerticalMode
  name: string
  subtitle: string
  brandColor: string
  hex: string
  disabledModules: OptionalModuleKey[]
  navLabels: {
    dashboard: string
    tasks: string
    projects: string
    timeline: string
    docs: string
    members: string
  }
}

export const VERTICAL_PRESETS: Record<VerticalMode, VerticalPreset> = {
  agency: {
    id: 'agency',
    name: 'Agensi & Software House',
    subtitle: 'Fokus proyek klien, Client Portal, Kanban, & deteksi risiko tim.',
    brandColor: '243 75% 58%',
    hex: '#4F46E5',
    disabledModules: ['organization', 'workflows'],
    navLabels: {
      dashboard: 'Ringkasan',
      tasks: 'Tugas',
      projects: 'Proyek',
      timeline: 'Jadwal',
      docs: 'Dokumen',
      members: 'Tim',
    },
  },
  tax: {
    id: 'tax',
    name: 'Konsultan Pajak & KJA',
    subtitle: 'Kalender tenggat SPT, tugas berulang bulanan/tahunan, AI nonaktif default.',
    brandColor: '195 62% 28%',
    hex: '#1B5E75',
    disabledModules: ['organization', 'ai', 'finance'],
    navLabels: {
      dashboard: 'Ringkasan',
      tasks: 'Tugas & SPT',
      projects: 'Klien & Pajak',
      timeline: 'Kalender SPT',
      docs: 'Berkas',
      members: 'Tim',
    },
  },
  construction: {
    id: 'construction',
    name: 'Arsitek, Interior & Kontraktor',
    subtitle: 'Kanvas hangat, tracking RAB XLSX, timeline serah terima, & progres lapangan.',
    brandColor: '23 76% 43%',
    hex: '#C2591A',
    disabledModules: ['organization', 'workflows', 'ai'],
    navLabels: {
      dashboard: 'Ringkasan',
      tasks: 'Tugas Proyek',
      projects: 'Proyek',
      timeline: 'Timeline',
      docs: 'RAB & Berkas',
      members: 'Tim',
    },
  },
}

export function resolveVerticalMode(industry?: string | null): VerticalMode {
  if (industry === 'tax' || industry === 'construction' || industry === 'agency') {
    return industry
  }
  return 'agency'
}

export function getVerticalPreset(industry?: string | null): VerticalPreset {
  return VERTICAL_PRESETS[resolveVerticalMode(industry)]
}
