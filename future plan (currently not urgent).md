# 🚀 Advanced Automation Setup Guide (Future Improvement)

Panduan arsitektur & integrasi tingkat lanjut untuk menambahkan **n8n** sebagai *Automation & Intelligence Engine* yang terhubung dengan **Aplikasi Management**, **WhatsApp Bridge** (multi-session), dan **OpenCode Development Environment**.

> Dokumen ini adalah lanjutan dari `setup-guide.md` (integrasi dasar Aplikasi Management + WA Bridge + Ngrok). Pastikan setup dasar sudah berjalan sebelum lanjut ke sini.

## Daftar Isi

1. [System Architecture & Topology](#-1-system-architecture--topology)
2. [Konfigurasi AI Engine](#-2-konfigurasi-ai-engine-cheap--lightweight-llm)
3. [Setup n8n (Docker)](#-3-setup-n8n-docker)
4. [Desain Workflow n8n Step-by-Step](#-4-desain-workflow-n8n-step-by-step)
5. [Konfigurasi Tunneling Ngrok Multi-Port](#-5-konfigurasi-tunneling-ngrok-multi-port-ngrokyml)
6. [Testing & Maintenance Checklist](#-6-testing--maintenance-checklist)

---

## 🏗️ 1. System Architecture & Topology

### 1.1 Komponen

| Komponen | Peran | Port (contoh) |
|---|---|---|
| Aplikasi Management | Aplikasi utama (dev via OpenCode) | `3000` |
| WhatsApp Bridge | Multi-session: Session 1 `app-ops`, Session 2 `ai-bot` | `8080` |
| n8n | Workflow automation + orkestrasi LLM | `5678` |
| LLM API | OpenRouter (DeepSeek/Llama/Gemini) atau Gemini API langsung | - |
| Ngrok | Tunnel publik (static domain) | - |

### 1.2 Diagram Alur (ASCII)

```text
[ User / Team WA ]
       │
       ├─► [ WA Session 1 (App Ops) ] ──► [ WA Bridge ] ──► [ Aplikasi Management ]
       │
       └─► [ WA Session 2 (AI Bot) ]  ──► [ WA Bridge ] ──► [ n8n Engine ] ◄──► [ LLM API (OpenRouter/Gemini) ]
                                                                   │
                                                                   ▼
                                                       [ OpenCode Dev Metrics / DB ]
```

### 1.3 Diagram Alur (Mermaid)

```mermaid
flowchart TD
    U["User / Team WA"]
    S1["WA Session 1 (App Ops)"]
    S2["WA Session 2 (AI Bot)"]
    B["WA Bridge :8080"]
    APP["Aplikasi Management :3000"]
    N8N["n8n Engine :5678"]
    LLM["LLM API (OpenRouter / Gemini)"]
    DEV["OpenCode Dev Metrics / DB / Git"]

    U --> S1 --> B --> APP
    U --> S2 --> B --> N8N
    N8N <--> LLM
    N8N --> DEV
    N8N -- "Cron: daily report" --> APP
    N8N -- "Kirim pesan (POST /send)" --> B
```

### 1.4 Pembagian Tugas Session

| Session | Nomor | Fungsi | Dikonsumsi oleh |
|---|---|---|---|
| `app-ops` | WA #1 | Operasional Aplikasi Management (notifikasi, perintah bisnis) | Aplikasi Management |
| `ai-bot` | WA #2 | Dedicated AI Assistant (digest, saran dev, tanya-jawab) | n8n |

> Asumsi: WA Bridge kamu mendukung multi-session dan menerima parameter `session` pada API kirim pesan. Kalau bridge-nya beda (misal tiap session = instance/port berbeda), sesuaikan URL & payload di workflow.

---

## 🤖 2. Konfigurasi AI Engine (Cheap & Lightweight LLM)

Pilih **salah satu** provider. Keduanya cukup murah untuk kebutuhan ringkasan harian.

### 2.1 Opsi A: OpenRouter

1. Daftar di <https://openrouter.ai> dan buat API key di **Keys**.
2. Top-up kredit kecil dulu, lalu set **credit limit** pada key untuk mencegah tagihan membengkak.
3. Pilih model murah, contoh:
   - `deepseek/deepseek-chat`
   - model Gemini Flash (cek slug tepatnya di <https://openrouter.ai/models>, slug bisa berubah antar versi)
4. Endpoint (kompatibel format OpenAI):

```text
POST https://openrouter.ai/api/v1/chat/completions
Authorization: Bearer <OPENROUTER_API_KEY>
```

Uji dengan curl:

```bash
curl https://openrouter.ai/api/v1/chat/completions \
  -H "Authorization: Bearer $OPENROUTER_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek/deepseek-chat",
    "messages": [{"role":"user","content":"Balas: OK"}],
    "max_tokens": 20
  }'
```

### 2.2 Opsi B: Google Gemini API (Flash)

1. Buat API key di <https://aistudio.google.com/apikey>.
2. Pakai model Flash (cek nama model terbaru di dokumentasi Gemini API, contoh `gemini-2.5-flash`).
3. Endpoint:

```text
POST https://generativelanguage.googleapis.com/v1beta/models/<MODEL>:generateContent
x-goog-api-key: <GEMINI_API_KEY>
```

Uji dengan curl:

```bash
curl "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent" \
  -H "x-goog-api-key: $GEMINI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"parts":[{"text":"Balas: OK"}]}]}'
```

> Workflow di bawah memakai format OpenRouter (OpenAI-compatible). Kalau pakai Gemini langsung, ganti node HTTP LLM dan node ekstraksi hasil (`candidates[0].content.parts[0].text`).

### 2.3 System Prompt (dipakai di node LLM n8n)

**Tech & AI Digest**

```text
Kamu adalah asisten yang meringkas berita teknologi untuk tim developer.
Dari daftar judul + link berikut, pilih maksimal 7 yang paling relevan untuk
AI, Software Engineering, dan Project Management.
Format WhatsApp (tanpa markdown heading, pakai *bold* ala WA):
*📰 Tech Digest <tanggal>*
1. *Judul singkat* - ringkasan 1 kalimat
   link
Tutup dengan 1 kalimat "Takeaway hari ini". Bahasa Indonesia, ringkas.
```

**Management Report**

```text
Kamu adalah analis operasional. Dari data JSON harian berikut, buat laporan singkat:
total transaksi/aktivitas, perubahan dibanding kemarin (jika ada), anomali, dan
1-2 tindak lanjut. Format WhatsApp, maksimal 12 baris. Jangan mengarang angka
yang tidak ada di data. Bahasa Indonesia.
```

**Dev Recommendation**

```text
Kamu adalah senior engineer reviewer. Dari daftar commit 24 jam terakhir berikut,
berikan maksimal 3 saran konkret (optimasi, refactoring, risiko teknis, test yang
kurang). Setiap saran: 1 kalimat masalah + 1 kalimat tindakan. Jika data terlalu
sedikit, katakan itu, jangan mengarang. Format WhatsApp, Bahasa Indonesia.
```

---

## 🐳 3. Setup n8n (Docker)

### 3.1 `docker-compose.yml`

```yaml
services:
  n8n:
    image: docker.n8n.io/n8nio/n8n:latest
    container_name: n8n
    restart: unless-stopped
    ports:
      - "5678:5678"
    environment:
      - GENERIC_TIMEZONE=Asia/Jakarta
      - TZ=Asia/Jakarta
      - N8N_ENCRYPTION_KEY=${N8N_ENCRYPTION_KEY}
      # Isi jika n8n diekspos lewat Ngrok (lihat bagian 5)
      - WEBHOOK_URL=https://n8n-yourdomain.ngrok-free.app/
      # Izinkan akses $env di expression/Code node (dipakai workflow di bawah)
      - N8N_BLOCK_ENV_ACCESS_IN_NODE=false
      # Variabel yang dipakai workflow
      - OPENROUTER_API_KEY=${OPENROUTER_API_KEY}
      - LLM_MODEL=deepseek/deepseek-chat
      - WA_BRIDGE_URL=http://host.docker.internal:8080
      - WA_BRIDGE_API_KEY=${WA_BRIDGE_API_KEY}
      - WA_TARGET=${WA_TARGET}
      - APP_URL=http://host.docker.internal:3000
      - APP_API_KEY=${APP_API_KEY}
      - GITHUB_REPO=owner/repo
      - GITHUB_TOKEN=${GITHUB_TOKEN}
    extra_hosts:
      - "host.docker.internal:host-gateway"   # perlu di Linux
    volumes:
      - n8n_data:/home/n8n/.n8n

volumes:
  n8n_data:
```

> Catatan path volume: pada image n8n resmi, data disimpan di `/home/node/.n8n`. Kalau data tidak persisten setelah restart, cek dokumentasi n8n untuk path volume yang dipakai versi image kamu.

### 3.2 `.env` (di folder yang sama dengan compose)

```env
N8N_ENCRYPTION_KEY=isi-string-acak-panjang
OPENROUTER_API_KEY=sk-or-xxxxxxxx
WA_BRIDGE_API_KEY=ganti-dengan-secret-key
WA_TARGET=628123456789
APP_API_KEY=ganti-dengan-api-key-app
GITHUB_TOKEN=ghp_xxxxxxxx
```

Jangan commit `.env` ke repository.

### 3.3 Jalankan

```bash
docker compose up -d
docker compose logs -f n8n
```

Buka <http://localhost:5678>, buat akun owner, lalu import workflow di bagian berikut (**Workflows -> Import from File / paste JSON**).

> Kenapa `host.docker.internal`? n8n berjalan di dalam container, jadi `localhost` mengarah ke container itu sendiri, bukan ke WA Bridge/Aplikasi Management di host.

---

## 🔄 4. Desain Workflow n8n Step-by-Step

Semua template memakai `$env.*` dari bagian 3. JSON di bawah dibuat sederhana agar mudah di-import dan dimodifikasi. Setelah import, buka tiap node dan cek tidak ada error/warning merah.

### 4.1 Workflow 1: Daily Tech & AI Digest

**Alur:** Cron 07:00 -> daftar RSS -> RSS Feed Read -> gabung & susun prompt -> LLM -> ekstrak teks -> WA Bridge.

```text
[Cron 07:00] → [Code: daftar feed] → [RSS Feed Read] → [Code: susun prompt] → [HTTP: LLM] → [Code: ambil teks] → [HTTP: WA Bridge]
```

Langkah:
1. **Cron** jalan tiap hari 07:00 (timezone dari `GENERIC_TIMEZONE`).
2. **Code** mengeluarkan satu item per URL feed, sehingga RSS node jalan per feed. Ganti/tambah feed sesuai kebutuhan (AI, SE, PM).
3. **RSS Feed Read** (`onError: continue`) supaya satu feed mati tidak menggagalkan semua.
4. **Code** menggabung judul+link, dibatasi 30 item agar token hemat.
5. **HTTP Request** ke OpenRouter dengan system prompt Tech Digest.
6. **HTTP Request** ke WA Bridge memakai session `ai-bot`.

```json
{
  "name": "Daily Tech & AI Digest",
  "nodes": [
    {
      "parameters": { "rule": { "interval": [ { "field": "cronExpression", "expression": "0 7 * * *" } ] } },
      "name": "Cron 07:00",
      "type": "n8n-nodes-base.scheduleTrigger",
      "typeVersion": 1.2,
      "position": [0, 0]
    },
    {
      "parameters": {
        "jsCode": "return [\n  { json: { url: 'https://hnrss.org/frontpage' } },\n  { json: { url: 'https://github.blog/feed/' } },\n  { json: { url: 'https://martinfowler.com/feed.atom' } }\n  // tambahkan feed AI / Project Management lain di sini\n];"
      },
      "name": "Daftar Feed",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
      "position": [220, 0]
    },
    {
      "parameters": { "url": "={{ $json.url }}" },
      "name": "RSS Feed Read",
      "type": "n8n-nodes-base.rssFeedRead",
      "typeVersion": 1.2,
      "position": [440, 0],
      "onError": "continueRegularOutput"
    },
    {
      "parameters": {
        "jsCode": "const items = $input.all().map(i => i.json).filter(i => i.title).slice(0, 30);\nconst list = items.map(i => '- ' + i.title + ' (' + i.link + ')').join('\\n');\nreturn [{ json: { prompt: list, date: new Date().toLocaleDateString('id-ID') } }];"
      },
      "name": "Susun Prompt",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
      "position": [660, 0]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "Authorization", "value": "=Bearer {{ $env.OPENROUTER_API_KEY }}" } ] },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ model: $env.LLM_MODEL, max_tokens: 700, messages: [ { role: 'system', content: 'Kamu adalah asisten yang meringkas berita teknologi untuk tim developer. Dari daftar judul + link, pilih maksimal 7 yang paling relevan untuk AI, Software Engineering, dan Project Management. Format WhatsApp: judul bold ala WA (*teks*), ringkasan 1 kalimat, lalu link. Tutup dengan 1 kalimat Takeaway hari ini. Bahasa Indonesia, ringkas.' }, { role: 'user', content: 'Tanggal: ' + $json.date + '\\n' + $json.prompt } ] }) }}",
        "options": {}
      },
      "name": "LLM Summarizer",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [880, 0],
      "retryOnFail": true,
      "maxTries": 3,
      "waitBetweenTries": 5000
    },
    {
      "parameters": {
        "jsCode": "const text = $json.choices?.[0]?.message?.content;\nif (!text) throw new Error('LLM response kosong');\nreturn [{ json: { message: text } }];"
      },
      "name": "Ambil Teks",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
      "position": [1100, 0]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "={{ $env.WA_BRIDGE_URL }}/send",
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "Authorization", "value": "=Bearer {{ $env.WA_BRIDGE_API_KEY }}" } ] },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ session: 'ai-bot', to: $env.WA_TARGET, message: $json.message }) }}",
        "options": {}
      },
      "name": "Kirim ke WA Bridge",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [1320, 0],
      "retryOnFail": true,
      "maxTries": 3,
      "waitBetweenTries": 5000
    }
  ],
  "connections": {
    "Cron 07:00": { "main": [ [ { "node": "Daftar Feed", "type": "main", "index": 0 } ] ] },
    "Daftar Feed": { "main": [ [ { "node": "RSS Feed Read", "type": "main", "index": 0 } ] ] },
    "RSS Feed Read": { "main": [ [ { "node": "Susun Prompt", "type": "main", "index": 0 } ] ] },
    "Susun Prompt": { "main": [ [ { "node": "LLM Summarizer", "type": "main", "index": 0 } ] ] },
    "LLM Summarizer": { "main": [ [ { "node": "Ambil Teks", "type": "main", "index": 0 } ] ] },
    "Ambil Teks": { "main": [ [ { "node": "Kirim ke WA Bridge", "type": "main", "index": 0 } ] ] }
  },
  "settings": { "executionOrder": "v1" }
}
```

### 4.2 Workflow 2: Automated Management Report

**Alur:** Cron 17:00 (atau Webhook) -> ambil data agregat harian dari Aplikasi Management -> LLM Formatter -> WA Bridge.

Prasyarat di Aplikasi Management: sediakan endpoint read-only, contoh `GET /api/reports/daily`, yang mengembalikan agregat (jumlah, total, status) dan dilindungi API key. **Jangan** beri n8n akses langsung ke database production kalau endpoint agregat cukup.

```text
[Cron 17:00] → [HTTP: GET /api/reports/daily] → [Code: susun prompt] → [HTTP: LLM] → [Code: ambil teks] → [HTTP: WA Bridge]
```

```json
{
  "name": "Automated Management Report",
  "nodes": [
    {
      "parameters": { "rule": { "interval": [ { "field": "cronExpression", "expression": "0 17 * * *" } ] } },
      "name": "Cron 17:00",
      "type": "n8n-nodes-base.scheduleTrigger",
      "typeVersion": 1.2,
      "position": [0, 0]
    },
    {
      "parameters": {
        "url": "={{ $env.APP_URL }}/api/reports/daily",
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "X-API-Key", "value": "={{ $env.APP_API_KEY }}" } ] },
        "options": {}
      },
      "name": "Fetch Data App",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [220, 0],
      "retryOnFail": true,
      "maxTries": 3,
      "waitBetweenTries": 5000
    },
    {
      "parameters": {
        "jsCode": "const data = JSON.stringify($json).slice(0, 6000);\nreturn [{ json: { prompt: data, date: new Date().toLocaleDateString('id-ID') } }];"
      },
      "name": "Susun Prompt",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
      "position": [440, 0]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "Authorization", "value": "=Bearer {{ $env.OPENROUTER_API_KEY }}" } ] },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ model: $env.LLM_MODEL, max_tokens: 500, messages: [ { role: 'system', content: 'Kamu adalah analis operasional. Dari data JSON harian, buat laporan singkat: total aktivitas, perubahan dibanding kemarin (jika ada), anomali, dan 1-2 tindak lanjut. Format WhatsApp, maksimal 12 baris. Jangan mengarang angka yang tidak ada di data. Bahasa Indonesia.' }, { role: 'user', content: 'Tanggal: ' + $json.date + '\\nData: ' + $json.prompt } ] }) }}",
        "options": {}
      },
      "name": "LLM Formatter",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [660, 0],
      "retryOnFail": true,
      "maxTries": 3,
      "waitBetweenTries": 5000
    },
    {
      "parameters": {
        "jsCode": "const text = $json.choices?.[0]?.message?.content;\nif (!text) throw new Error('LLM response kosong');\nreturn [{ json: { message: text } }];"
      },
      "name": "Ambil Teks",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
      "position": [880, 0]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "={{ $env.WA_BRIDGE_URL }}/send",
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "Authorization", "value": "=Bearer {{ $env.WA_BRIDGE_API_KEY }}" } ] },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ session: 'app-ops', to: $env.WA_TARGET, message: $json.message }) }}",
        "options": {}
      },
      "name": "Kirim ke WA Bridge",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [1100, 0],
      "retryOnFail": true,
      "maxTries": 3,
      "waitBetweenTries": 5000
    }
  ],
  "connections": {
    "Cron 17:00": { "main": [ [ { "node": "Fetch Data App", "type": "main", "index": 0 } ] ] },
    "Fetch Data App": { "main": [ [ { "node": "Susun Prompt", "type": "main", "index": 0 } ] ] },
    "Susun Prompt": { "main": [ [ { "node": "LLM Formatter", "type": "main", "index": 0 } ] ] },
    "LLM Formatter": { "main": [ [ { "node": "Ambil Teks", "type": "main", "index": 0 } ] ] },
    "Ambil Teks": { "main": [ [ { "node": "Kirim ke WA Bridge", "type": "main", "index": 0 } ] ] }
  },
  "settings": { "executionOrder": "v1" }
}
```

> Ingin trigger on-demand (misal ketik `/report` di WA)? Ganti node Cron dengan node **Webhook**, atau gabungkan dengan Workflow 4 (AI Assistant) di bawah.

### 4.3 Workflow 3: Dev Suggestions Pipeline

**Sumber data:** riwayat commit di Git (GitHub API) sebagai sumber utama karena stabil dan mudah diakses n8n. Hasil kerja OpenCode yang di-commit ke repo otomatis ikut terbaca.

Opsional untuk insight tambahan dari OpenCode: buat script kecil di mesin dev yang mengekspor ringkasan aktivitas (misal file/JSON metrik) ke endpoint Aplikasi Management, lalu tambahkan node HTTP kedua di workflow ini. Format log lokal OpenCode bisa berbeda antar versi, jadi cek dokumentasinya sebelum membuat parser.

```text
[Cron 08:00] → [HTTP: GitHub commits 24 jam] → [Code: susun prompt] → [HTTP: LLM] → [Code: ambil teks] → [HTTP: WA Bridge]
```

```json
{
  "name": "Dev Suggestions Pipeline",
  "nodes": [
    {
      "parameters": { "rule": { "interval": [ { "field": "cronExpression", "expression": "0 8 * * *" } ] } },
      "name": "Cron 08:00",
      "type": "n8n-nodes-base.scheduleTrigger",
      "typeVersion": 1.2,
      "position": [0, 0]
    },
    {
      "parameters": {
        "url": "=https://api.github.com/repos/{{ $env.GITHUB_REPO }}/commits",
        "sendQuery": true,
        "queryParameters": { "parameters": [ { "name": "since", "value": "={{ $now.minus({ days: 1 }).toISO() }}" }, { "name": "per_page", "value": "50" } ] },
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "Authorization", "value": "=Bearer {{ $env.GITHUB_TOKEN }}" }, { "name": "Accept", "value": "application/vnd.github+json" } ] },
        "options": {}
      },
      "name": "Fetch Commits",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [220, 0],
      "retryOnFail": true,
      "maxTries": 3,
      "waitBetweenTries": 5000
    },
    {
      "parameters": {
        "jsCode": "const commits = $input.all().map(i => i.json).filter(c => c.commit);\nif (commits.length === 0) return [{ json: { prompt: 'TIDAK ADA COMMIT dalam 24 jam terakhir.' } }];\nconst list = commits.map(c => '- ' + c.sha.slice(0, 7) + ' ' + c.commit.message.split('\\n')[0]).join('\\n');\nreturn [{ json: { prompt: list.slice(0, 6000) } }];"
      },
      "name": "Susun Prompt",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
      "position": [440, 0]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "Authorization", "value": "=Bearer {{ $env.OPENROUTER_API_KEY }}" } ] },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ model: $env.LLM_MODEL, max_tokens: 500, messages: [ { role: 'system', content: 'Kamu adalah senior engineer reviewer. Dari daftar commit 24 jam terakhir, berikan maksimal 3 saran konkret (optimasi, refactoring, risiko teknis, test yang kurang). Tiap saran: 1 kalimat masalah + 1 kalimat tindakan. Jika data terlalu sedikit, katakan itu, jangan mengarang. Format WhatsApp, Bahasa Indonesia.' }, { role: 'user', content: $json.prompt } ] }) }}",
        "options": {}
      },
      "name": "LLM Analysis",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [660, 0],
      "retryOnFail": true,
      "maxTries": 3,
      "waitBetweenTries": 5000
    },
    {
      "parameters": {
        "jsCode": "const text = $json.choices?.[0]?.message?.content;\nif (!text) throw new Error('LLM response kosong');\nreturn [{ json: { message: '*🛠️ Dev Suggestions*\\n' + text } }];"
      },
      "name": "Ambil Teks",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
      "position": [880, 0]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "={{ $env.WA_BRIDGE_URL }}/send",
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "Authorization", "value": "=Bearer {{ $env.WA_BRIDGE_API_KEY }}" } ] },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ session: 'ai-bot', to: $env.WA_TARGET, message: $json.message }) }}",
        "options": {}
      },
      "name": "Kirim ke WA Bridge",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [1100, 0],
      "retryOnFail": true,
      "maxTries": 3,
      "waitBetweenTries": 5000
    }
  ],
  "connections": {
    "Cron 08:00": { "main": [ [ { "node": "Fetch Commits", "type": "main", "index": 0 } ] ] },
    "Fetch Commits": { "main": [ [ { "node": "Susun Prompt", "type": "main", "index": 0 } ] ] },
    "Susun Prompt": { "main": [ [ { "node": "LLM Analysis", "type": "main", "index": 0 } ] ] },
    "LLM Analysis": { "main": [ [ { "node": "Ambil Teks", "type": "main", "index": 0 } ] ] },
    "Ambil Teks": { "main": [ [ { "node": "Kirim ke WA Bridge", "type": "main", "index": 0 } ] ] }
  },
  "settings": { "executionOrder": "v1" }
}
```

> Catatan privasi: isi commit message dikirim ke LLM provider eksternal. Kalau repo private/sensitif, pastikan kamu nyaman dengan itu, atau kirim hanya pesan commit tanpa diff (seperti template di atas).

### 4.4 (Opsional) Workflow 4: AI Assistant via Session 2

Ini yang menghidupkan jalur `WA Session 2 -> WA Bridge -> n8n` di diagram. WA Bridge mem-forward pesan masuk session `ai-bot` ke webhook n8n, n8n tanya ke LLM, lalu balas lewat WA Bridge.

Atur di WA Bridge (session `ai-bot`): forward ke `http://host.docker.internal:5678/webhook/ai-bot` (jika bridge berjalan di host, gunakan `http://localhost:5678/webhook/ai-bot`).

> Payload dari bridge berbeda-beda. Template ini mengasumsikan body `{ "from": "628...", "message": "teks" }`. Sesuaikan expression jika formatnya lain. Tambahkan whitelist nomor pengirim agar bot tidak bisa dipakai orang asing dan menghabiskan kredit LLM.

```json
{
  "name": "AI Assistant (Session 2)",
  "nodes": [
    {
      "parameters": { "httpMethod": "POST", "path": "ai-bot", "responseMode": "onReceived", "options": {} },
      "name": "Webhook ai-bot",
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 2,
      "position": [0, 0],
      "webhookId": "ai-bot-webhook"
    },
    {
      "parameters": {
        "jsCode": "const allowed = ($env.WA_ALLOWED || '').split(',').map(s => s.trim()).filter(Boolean);\nconst body = $json.body || {};\nif (allowed.length && !allowed.includes(body.from)) return [];\nreturn [{ json: { from: body.from, text: body.message } }];"
      },
      "name": "Whitelist Pengirim",
      "type": "n8n-nodes-base.code",
      "typeVersion": 2,
      "position": [220, 0]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "Authorization", "value": "=Bearer {{ $env.OPENROUTER_API_KEY }}" } ] },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ model: $env.LLM_MODEL, max_tokens: 400, messages: [ { role: 'system', content: 'Kamu adalah asisten AI tim developer. Jawab singkat, jelas, Bahasa Indonesia, format WhatsApp.' }, { role: 'user', content: $json.text } ] }) }}",
        "options": {}
      },
      "name": "LLM Chat",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [440, 0],
      "retryOnFail": true,
      "maxTries": 2,
      "waitBetweenTries": 3000
    },
    {
      "parameters": {
        "method": "POST",
        "url": "={{ $env.WA_BRIDGE_URL }}/send",
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "Authorization", "value": "=Bearer {{ $env.WA_BRIDGE_API_KEY }}" } ] },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ session: 'ai-bot', to: $('Whitelist Pengirim').item.json.from, message: $json.choices[0].message.content }) }}",
        "options": {}
      },
      "name": "Balas via WA Bridge",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [660, 0]
    }
  ],
  "connections": {
    "Webhook ai-bot": { "main": [ [ { "node": "Whitelist Pengirim", "type": "main", "index": 0 } ] ] },
    "Whitelist Pengirim": { "main": [ [ { "node": "LLM Chat", "type": "main", "index": 0 } ] ] },
    "LLM Chat": { "main": [ [ { "node": "Balas via WA Bridge", "type": "main", "index": 0 } ] ] }
  },
  "settings": { "executionOrder": "v1" }
}
```

Tambahkan `WA_ALLOWED=628111111111,628222222222` pada environment n8n (bagian 3.1).

---

## 🌐 5. Konfigurasi Tunneling Ngrok Multi-Port (`ngrok.yml`)

### 5.1 Konfigurasi Target (2 Static Domain)

```yaml
version: "3"
agent:
  authtoken: <YOUR_AUTHTOKEN>
tunnels:
  wa_bridge:
    proto: http
    addr: 8080
    domain: wa-bridge-yourdomain.ngrok-free.app
  n8n_automation:
    proto: http
    addr: 5678
    domain: n8n-yourdomain.ngrok-free.app
```

Jalankan:

```bash
ngrok start --all
# atau salah satu saja
ngrok start wa_bridge
```

Lokasi file config: `ngrok config check`.

### 5.2 ⚠️ Batasan Free Plan: Hanya 1 Static Domain

Akun gratis Ngrok mendapat **1 static domain**, jadi konfigurasi 2 domain di atas baru jalan jika akunmu punya 2 domain (misal plan berbayar). Cek kuota terbaru di dashboard Ngrok. Opsi untuk akun free:

| Opsi | Cara | Kelebihan / Kekurangan |
|---|---|---|
| A. 1 static domain saja | Static untuk service yang paling butuh URL tetap, service lain pakai domain acak (hapus baris `domain:`) | Paling simpel; URL service kedua berubah tiap restart |
| B. 1 domain + reverse proxy | Jalankan Caddy/Nginx di host, route `/n8n/*` -> `:5678` dan `/wa/*` -> `:8080`, lalu Ngrok ekspos 1 port proxy | URL tetap untuk semuanya; n8n butuh penyesuaian path (`N8N_PATH`) |
| C. Tidak ekspos n8n | n8n tidak dibuka ke publik sama sekali | Paling aman, lihat catatan di bawah |

### 5.3 Apakah n8n Perlu Diekspos ke Publik?

Belum tentu. Dalam arsitektur ini:

- Cron workflow (1-3) hanya memanggil API keluar (LLM, RSS, GitHub, WA Bridge). **Tidak perlu** tunnel.
- WA Bridge dan n8n berada di mesin yang sama, jadi bridge cukup mem-forward ke `localhost:5678` (Workflow 4), tanpa Ngrok.
- Tunnel untuk n8n baru dibutuhkan jika ada layanan **eksternal** yang harus memanggil n8n (misal GitHub webhook, atau mengakses UI n8n dari luar).

Dengan begitu, 1 static domain gratis biasanya sudah cukup. Jika n8n diekspos, lindungi webhook dengan secret/header auth, dan jangan biarkan UI editor terbuka tanpa login.

Jika n8n diekspos lewat Ngrok, pastikan `WEBHOOK_URL` di compose sama dengan domain publiknya, lalu restart container.

---

## 🧪 6. Testing & Maintenance Checklist

### 6.1 Verifikasi Trigger Cron n8n

- [ ] Timezone benar: `GENERIC_TIMEZONE=Asia/Jakarta` dan `TZ=Asia/Jakarta` di container.
- [ ] Workflow dalam status **Active** (toggle di pojok kanan atas editor). Cron tidak jalan pada workflow yang belum aktif.
- [ ] Tes manual: klik **Execute Workflow** dan cek output tiap node.
- [ ] Tes jadwal cepat: sementara ubah cron ke `*/2 * * * *`, aktifkan, tunggu 2 menit, lalu kembalikan.
- [ ] Cek hasil di tab **Executions** (status success/error + waktu mulai).
- [ ] Pastikan container tidak mati: `docker compose ps` dan `restart: unless-stopped` aktif.
- [ ] Ingat: cron hanya jalan jika mesin & Docker menyala. Kalau laptop sleep jam 07:00, eksekusi terlewat. Pertimbangkan VPS kecil jika butuh jadwal andal.

### 6.2 Monitoring Biaya & Token LLM

- [ ] OpenRouter: pantau halaman **Activity**/**Credits**, dan set **credit limit** per API key.
- [ ] Gemini API: pantau kuota & penggunaan di Google AI Studio / Google Cloud console.
- [ ] Batasi `max_tokens` di setiap request (template sudah memakai 400-700).
- [ ] Batasi input: potong data (`slice(0, 6000)`), batasi jumlah item RSS.
- [ ] Respons OpenRouter memuat field `usage` (prompt/completion tokens). Opsional: simpan ke Google Sheets/DB lewat node tambahan untuk rekap mingguan.
- [ ] Pilih model murah untuk tugas ringkasan; model besar hanya jika kualitas kurang.
- [ ] Whitelist nomor pengirim di Workflow 4 agar kredit tidak habis dipakai pihak lain.

### 6.3 Error Handling

| Skenario | Penanganan |
|---|---|
| WA Bridge offline | Aktifkan **Retry On Fail** di node WA (sudah di template: 3x, jeda 5 detik). Tambahkan fallback notifikasi (email/Telegram) lewat Error Workflow |
| LLM rate-limited (HTTP 429) | Retry dengan jeda lebih panjang (misal `waitBetweenTries: 15000`), turunkan frekuensi, atau ganti model/provider cadangan |
| LLM balasan kosong | Node "Ambil Teks" melempar error eksplisit agar workflow tercatat gagal, bukan mengirim pesan kosong |
| RSS feed mati | `onError: continueRegularOutput` pada node RSS, feed lain tetap diproses |
| Aplikasi Management down | Retry node Fetch; jika tetap gagal, Error Workflow mengirim alert |
| Session WA terputus | Cek status session di WA Bridge (scan QR ulang bila perlu) |

**Error Workflow (disarankan):**

1. Buat workflow baru dengan node **Error Trigger**.
2. Tambahkan node HTTP/Email yang mengirim notifikasi: nama workflow + pesan error.
3. Di tiap workflow utama: **Settings -> Error Workflow** -> pilih workflow tadi.

Template minimal:

```json
{
  "name": "Error Alert",
  "nodes": [
    {
      "parameters": {},
      "name": "Error Trigger",
      "type": "n8n-nodes-base.errorTrigger",
      "typeVersion": 1,
      "position": [0, 0]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "={{ $env.WA_BRIDGE_URL }}/send",
        "sendHeaders": true,
        "headerParameters": { "parameters": [ { "name": "Authorization", "value": "=Bearer {{ $env.WA_BRIDGE_API_KEY }}" } ] },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({ session: 'ai-bot', to: $env.WA_TARGET, message: '⚠️ Workflow gagal: ' + $json.workflow.name + '\\n' + ($json.execution.error.message || 'unknown error') }) }}",
        "options": {}
      },
      "name": "Alert WA",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [220, 0]
    }
  ],
  "connections": {
    "Error Trigger": { "main": [ [ { "node": "Alert WA", "type": "main", "index": 0 } ] ] }
  },
  "settings": { "executionOrder": "v1" }
 }
```

> Kalau WA Bridge sendiri yang offline, alert via WA ikut gagal. Untuk itu siapkan kanal cadangan (email/Telegram).

### 6.4 Maintenance Rutin

- [ ] Backup volume `n8n_data` dan simpan `N8N_ENCRYPTION_KEY` (tanpa key ini credential tidak bisa didekripsi saat restore).
- [ ] Update image n8n secara berkala: `docker compose pull && docker compose up -d`.
- [ ] Rotasi API key (LLM, GitHub, WA Bridge) secara berkala.
- [ ] Review daftar RSS tiap beberapa bulan, buang feed yang tidak relevan.
- [ ] Export workflow ke repo (tanpa credential) sebagai versi/backup.

---

## ✅ Ringkasan Quick Start

```bash
# 1. Siapkan env & jalankan n8n
docker compose up -d

# 2. Buka http://localhost:5678 -> Import 3 workflow (Digest, Report, Dev Suggestions)
# 3. Tes manual tiap workflow -> aktifkan (toggle Active)
# 4. (Opsional) ngrok start --all  jika n8n/WA Bridge perlu diekspos
```








