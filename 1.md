Y# 📌 Setup Integrasi Aplikasi Management & WhatsApp Bridge

Panduan step-by-step untuk menghubungkan **Aplikasi Management** (dikembangkan dengan **OpenCode**) dengan **WhatsApp Bridge**, dengan **Ngrok Static Domain** sebagai tunnel publik.

## Overview

### Komponen

| Komponen | Peran | Port lokal (contoh) |
|---|---|---|
| Aplikasi Management | Aplikasi utama, pemroses logika bisnis | `3000` |
| WhatsApp Bridge | Penghubung WhatsApp <-> Aplikasi Management | `8080` |
| Ngrok | Tunnel publik HTTPS ke service lokal | - |
| OpenCode | Development tool untuk mengembangkan Aplikasi Management | - |

> Port di atas hanya contoh. Sesuaikan dengan port yang kamu pakai.

### Arsitektur Alur Data

```text
[ WhatsApp User ] <--> [ WA Server ] <--> [ Ngrok Static Tunnel ] <--> [ WA Bridge Lokal ] <--> [ Aplikasi Management (OpenCode Dev Env) ]
```

Detail alur dua arah:

```text
INCOMING (pesan masuk)
User WA -> WA Server -> Ngrok (https://your-custom-name.ngrok-free.app)
        -> WA Bridge :8080 -> POST webhook -> Aplikasi Management :3000

OUTGOING (pesan keluar)
Aplikasi Management :3000 -> POST /send -> WA Bridge :8080 -> WA Server -> User WA
```

### ❓ Apakah Ngrok bisa menggunakan domain tetap (Static Domain)?

**YA, BISA.**

Ngrok menyediakan **1 Static Domain gratis per akun** (format `xxxx.ngrok-free.app`). Dengan static domain ini, URL webhook WhatsApp Bridge / Aplikasi Management **tidak akan berubah** setiap kali server atau Ngrok di-restart, sehingga kamu tidak perlu update webhook berulang kali.

> Batasan free plan (jumlah domain, endpoint, bandwidth) bisa berubah. Cek selalu di dashboard Ngrok.

---

## 🔗 1. Integrasi Aplikasi Management & WhatsApp Bridge

### 1.1 Konfigurasi `.env` di Aplikasi Management

Buat/ubah file `.env` di root Aplikasi Management:

```env
# --- Aplikasi Management ---
APP_PORT=3000
APP_URL=http://localhost:3000

# --- WhatsApp Bridge (untuk Outgoing API) ---
WA_BRIDGE_URL=http://localhost:8080
WA_BRIDGE_SEND_ENDPOINT=/send
WA_BRIDGE_API_KEY=ganti-dengan-secret-key

# --- Webhook (Incoming dari WA Bridge) ---
WA_WEBHOOK_PATH=/api/whatsapp/incoming
WA_WEBHOOK_SECRET=ganti-dengan-secret-webhook

# --- Ngrok (referensi publik) ---
PUBLIC_BASE_URL=https://your-custom-name.ngrok-free.app
```

> Nama variabel dan endpoint (`/send`, `/api/whatsapp/incoming`) adalah contoh. Sesuaikan dengan implementasi WA Bridge dan Aplikasi Management kamu. Jangan commit `.env` ke repository; tambahkan ke `.gitignore`.

### 1.2 Alur Webhook Pesan Masuk (Incoming Message)

1. User mengirim pesan ke nomor WhatsApp yang terhubung.
2. WA Bridge menerima pesan tersebut (via koneksi ke WA Server).
3. WA Bridge meneruskan pesan sebagai **HTTP POST** ke endpoint webhook Aplikasi Management.
4. Aplikasi Management memvalidasi secret, memproses pesan, lalu merespons `200 OK`.

Contoh payload yang dikirim WA Bridge:

```json
{
  "event": "message.received",
  "from": "628123456789",
  "message": "Halo, cek status order saya",
  "timestamp": 1760000000
}
```

Contoh request:

```bash
curl -X POST http://localhost:3000/api/whatsapp/incoming \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Secret: ganti-dengan-secret-webhook" \
  -d '{"event":"message.received","from":"628123456789","message":"Halo"}'
```

### 1.3 Alur Pengiriman Pesan Keluar (Outgoing API)

1. Aplikasi Management memanggil API WA Bridge (`WA_BRIDGE_URL` + `WA_BRIDGE_SEND_ENDPOINT`).
2. WA Bridge meneruskan pesan ke WA Server.
3. Pesan sampai ke user WhatsApp.

Contoh request:

```bash
curl -X POST http://localhost:8080/send \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ganti-dengan-secret-key" \
  -d '{"to":"628123456789","message":"Pesanan kamu sedang diproses."}'
```

> Outgoing API cukup lewat `localhost` karena kedua service berjalan di mesin yang sama. Ngrok hanya dibutuhkan untuk trafik **dari luar ke dalam** (incoming).

---

## 🌐 2. Panduan Setup Ngrok Static Domain (Gratis)

### Step 1: Registrasi Akun & Klaim Free Static Domain

1. Daftar/login di <https://dashboard.ngrok.com>.
2. Buka menu **Universal Gateway -> Domains** (atau **Cloud Edge -> Domains** di dashboard versi lama).
3. Klik **Create Domain** / **New Domain**. Ngrok akan memberi 1 domain gratis, contoh:
   ```text
   your-custom-name.ngrok-free.app
   ```
4. Catat domain tersebut, akan dipakai di Step 3 dan konfigurasi webhook.

### Step 2: Instalasi Ngrok & Authtoken

Instalasi:

```bash
# macOS (Homebrew)
brew install ngrok

# Windows (Chocolatey)
choco install ngrok

# Linux (snap)
sudo snap install ngrok
```

Atau download manual dari <https://ngrok.com/download>.

Ambil authtoken di **Dashboard -> Your Authtoken**, lalu pasang:

```bash
ngrok config add-authtoken <TOKEN>
```

Cek instalasi:

```bash
ngrok version
```

### Step 3: Jalankan Tunnel dengan Static Domain

Ekspos **WA Bridge** (port `8080`):

```bash
ngrok http --domain=your-custom-name.ngrok-free.app 8080
```

Pada versi Ngrok yang lebih baru, flag `--url` juga bisa dipakai:

```bash
ngrok http --url=https://your-custom-name.ngrok-free.app 8080
```

Jika berhasil, terminal menampilkan:

```text
Forwarding  https://your-custom-name.ngrok-free.app -> http://localhost:8080
```

Web inspector tersedia di <http://127.0.0.1:4040> untuk melihat semua request yang lewat.

### Step 4 (Opsional): Multi-Tunnel via `ngrok.yml`

Gunakan jika ingin mengekspos WA Bridge dan Aplikasi Management sekaligus dalam satu agent.

Cek lokasi config:

```bash
ngrok config check
```

Contoh `ngrok.yml` (config versi 3):

```yaml
version: "3"
agent:
  authtoken: <TOKEN>

endpoints:
  # WA Bridge, pakai static domain
  - name: wa-bridge
    url: https://your-custom-name.ngrok-free.app
    upstream:
      url: 8080

  # Aplikasi Management, domain acak (free plan hanya 1 static domain)
  - name: management-app
    upstream:
      url: 3000
```

Jalankan semua endpoint:

```bash
ngrok start --all
```

> ⚠️ Free plan hanya mendapat **1 static domain**. Jika dua service butuh URL publik tetap, pilih salah satu: (a) static domain untuk WA Bridge saja (kebutuhan webhook umumnya cukup ini), atau (b) satu domain ke Aplikasi Management lalu routing ke WA Bridge lewat reverse proxy/path. Format config bisa berbeda antar versi Ngrok, cek dokumentasi resmi jika ada error.

---

## ⚙️ 3. Konfigurasi Webhook

Pasang Static Domain Ngrok sebagai alamat webhook di konfigurasi **WhatsApp Bridge**:

```text
https://your-custom-name.ngrok-free.app/webhook
```

Contoh konfigurasi di sisi WA Bridge (sesuaikan format dengan bridge yang dipakai):

```env
# .env WhatsApp Bridge
PORT=8080
WEBHOOK_URL=https://your-custom-name.ngrok-free.app/webhook
```

Atau jika WA Bridge mengirim event ke Aplikasi Management secara langsung:

```env
FORWARD_TO=http://localhost:3000/api/whatsapp/incoming
FORWARD_SECRET=ganti-dengan-secret-webhook
```

Verifikasi endpoint publik bisa dijangkau:

```bash
curl -i https://your-custom-name.ngrok-free.app/webhook
```

---

## 🧪 4. Langkah Pengujian (Testing Flow)

### 4.1 Urutan Menjalankan Service

Jalankan sesuai urutan berikut (di terminal terpisah):

```bash
# 1) Aplikasi Management (via OpenCode dev environment)
#    Jalankan dev server sesuai stack project, contoh:
npm run dev            # listen di :3000

# 2) WhatsApp Bridge
npm start              # listen di :8080

# 3) Ngrok
ngrok http --domain=your-custom-name.ngrok-free.app 8080
```

Checklist sebelum lanjut:

- [ ] Aplikasi Management merespons di `http://localhost:3000`
- [ ] WA Bridge merespons di `http://localhost:8080`
- [ ] Ngrok menampilkan status `online` dan `Forwarding` ke port 8080

### 4.2 Uji Terima Pesan (Incoming)

1. Dari HP lain, kirim pesan ke nomor WhatsApp yang terhubung ke WA Bridge.
2. Buka Ngrok inspector (<http://127.0.0.1:4040>) dan pastikan ada request masuk.
3. Cek log WA Bridge: pesan diterima dan di-forward.
4. Cek log Aplikasi Management: webhook diterima dan diproses (status `200`).

### 4.3 Uji Kirim Pesan (Outgoing)

```bash
curl -X POST http://localhost:8080/send \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ganti-dengan-secret-key" \
  -d '{"to":"628123456789","message":"Tes kirim dari Aplikasi Management"}'
```

Pesan harus masuk ke WhatsApp tujuan dalam beberapa detik.

### 4.4 Uji Tanpa WhatsApp (Simulasi Webhook)

```bash
curl -X POST https://your-custom-name.ngrok-free.app/webhook \
  -H "Content-Type: application/json" \
  -H "ngrok-skip-browser-warning: true" \
  -d '{"event":"message.received","from":"628123456789","message":"tes"}'
```

---

## 🛠️ 5. Troubleshooting

### 5.1 `ERR_NGROK_3004` / Connection Refused

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| `ERR_NGROK_3004` | Upstream mengirim response HTTP tidak valid/terputus | Cek log service di port tujuan, pastikan tidak crash dan memang berbicara HTTP (bukan HTTPS/TCP mentah) |
| `ERR_NGROK_8012` / `connection refused` | Service di port tujuan belum jalan atau port salah | Jalankan service dulu, lalu Ngrok. Pastikan port di perintah Ngrok sama dengan port service |
| `502 Bad Gateway` dari Ngrok | Service lokal mati / bind ke alamat berbeda | Pastikan service listen di `localhost`/`0.0.0.0` pada port yang benar |

Cek cepat apakah service hidup:

```bash
curl -i http://localhost:8080
```

Jika service hanya listen di IPv6 atau interface tertentu, coba arahkan Ngrok secara eksplisit:

```bash
ngrok http --domain=your-custom-name.ngrok-free.app http://127.0.0.1:8080
```

### 5.2 Ngrok Interstitial Warning Page

Free plan menampilkan halaman peringatan Ngrok untuk trafik **browser**. Request dari API client/webhook umumnya tidak terkena, tapi jika webhook atau test kamu tertahan halaman ini, tambahkan header:

```text
ngrok-skip-browser-warning: true
```

Contoh:

```bash
curl -H "ngrok-skip-browser-warning: true" https://your-custom-name.ngrok-free.app/webhook
```

Contoh di kode (Node.js):

```js
await fetch("https://your-custom-name.ngrok-free.app/webhook", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
  },
  body: JSON.stringify(payload),
});
```

Alternatif: set `User-Agent` custom (non-browser) pada client yang memanggil URL.

### 5.3 Port Conflict (Port Sudah Terpakai)

Error contoh: `EADDRINUSE: address already in use :::8080`.

Cari proses yang memakai port:

```bash
# macOS / Linux
lsof -i :8080

# Windows (PowerShell)
netstat -ano | findstr :8080
```

Hentikan prosesnya:

```bash
# macOS / Linux
kill -9 <PID>

# Windows
taskkill /PID <PID> /F
```

Atau ganti port service (dan sesuaikan `.env` + perintah Ngrok):

```env
PORT=8081
```

```bash
ngrok http --domain=your-custom-name.ngrok-free.app 8081
```

### 5.4 Error Lain yang Sering Muncul

| Masalah | Solusi |
|---|---|
| `ERR_NGROK_334` (endpoint already online) | Domain sedang dipakai sesi Ngrok lain. Hentikan sesi lama (`pkill ngrok` atau stop di dashboard -> Agents) |
| `ERR_NGROK_105` / authtoken invalid | Ulangi `ngrok config add-authtoken <TOKEN>` dengan token yang benar |
| Webhook tidak masuk padahal Ngrok online | Cek URL webhook di WA Bridge (harus `https://...ngrok-free.app/webhook`), lalu cek log di inspector `127.0.0.1:4040` |
| Domain tidak ditemukan | Pastikan domain sudah diklaim di dashboard dan ejaan sama persis |

---

## ✅ Ringkasan Cepat

```bash
# Sekali setup
ngrok config add-authtoken <TOKEN>

# Setiap kali development
npm run dev                                                    # Aplikasi Management :3000
npm start                                                      # WA Bridge :8080
ngrok http --domain=your-custom-name.ngrok-free.app 8080       # Tunnel
```

Webhook URL tetap: `https://your-custom-name.ngrok-free.app/webhook`
