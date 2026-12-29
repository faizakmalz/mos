import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <Card className="shadow-xs">
          <CardHeader>
            <CardTitle className="text-2xl">Kebijakan Privasi &amp; Perlindungan Data (UU PDP / PP No. 33 Tahun 2026)</CardTitle>
            <p className="text-sm text-muted-foreground">
              Terakhir diperbarui: 24 Desember 2026 · Berlaku untuk layanan ManagementOS Indonesia
            </p>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-foreground">
            <section className="space-y-1">
              <h2 className="font-semibold text-base">1. Lokasi Penyimpanan &amp; Isolasi Data</h2>
              <p className="text-muted-foreground">
                Data operasional workspace, proyek, tugas, catatan, dan dokumen disimpan di infrastruktur server di wilayah Indonesia (Jakarta) dengan isolasi multi-tenant per workspace.
              </p>
            </section>
            <section className="space-y-1">
              <h2 className="font-semibold text-base">2. Hak Subjek Data &amp; SLA 3×24 Jam</h2>
              <p className="text-muted-foreground">
                Sesuai PP No. 33 Tahun 2026 (pelaksana UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi), pemilik workspace dan pengguna berhak mengajukan permintaan akses, perbaikan, ekspor, atau penghapusan data pribadi yang diproses dalam batas waktu maksimal 3×24 jam kalender.
              </p>
            </section>
            <section className="space-y-1">
              <h2 className="font-semibold text-base">3. Notifikasi Insiden &amp; Keamanan</h2>
              <p className="text-muted-foreground">
                Sesi login dilindungi cookie httpOnly, pembatasan laju permintaan (rate limiting), dan pencatatan aktivitas. Apabila terjadi insiden kebocoran data pribadi, pemberitahuan resmi disampaikan kepada pihak terdampak dalam waktu maksimal 3×24 jam sejak insiden diketahui.
              </p>
            </section>
            <section className="space-y-1">
              <h2 className="font-semibold text-base">4. Penggunaan Fitur AI &amp; Client Portal</h2>
              <p className="text-muted-foreground">
                Modul AI dapat dinonaktifkan per workspace melalui pengaturan enabledModules. Tautan Client Portal menggunakan token acak berentropi tinggi dengan opsi proteksi PIN 4 digit serta dapat dicabut sewaktu-waktu oleh pengelola proyek.
              </p>
            </section>
            <div className="pt-2">
              <Link href="/login" className="text-sm font-medium text-primary hover:underline">
                Kembali ke halaman masuk
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
