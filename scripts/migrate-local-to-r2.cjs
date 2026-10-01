const fs = require('fs')
const path = require('path')
const { S3Client, PutObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3')

require('dotenv').config({ path: path.join(__dirname, '..', 'apps', 'api', '.env') })

const client = new S3Client({
  region: process.env.R2_REGION || 'auto',
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
  forcePathStyle: true,
})

const MIME = {
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

async function main() {
  const root = path.join(__dirname, '..', 'apps', 'api', 'storage')
  let count = 0
  await walk(root)
  console.log('migrated:', count)

  async function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) { await walk(full); continue }
      const key = path.relative(root, full).replace(/\\/g, '/')
      try {
        await client.send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }))
        console.log('skip (exists):', key)
        continue
      } catch { /* not in R2 yet */ }
      const body = fs.readFileSync(full)
      await client.send(new PutObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: key,
        Body: body,
        ContentType: MIME[path.extname(full).toLowerCase()] || 'application/octet-stream',
      }))
      count++
      console.log('uploaded:', key, body.length + 'b')
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1) })
