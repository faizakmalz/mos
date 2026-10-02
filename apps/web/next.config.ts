import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,

  // next.config.ts is natively supported in Next.js 15.1+
  // No additional setup needed

  env: {
    NEXT_PUBLIC_APP_NAME: 'ManagementOS',
  },

  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },

  // No dev proxy: the browser calls the API cross-origin on NEXT_PUBLIC_API_URL
  // (see src/lib/api/client.ts) and relies on the API's CORS policy. Do not add
  // an `/api/*` rewrite here — the client would never route through it.
}


export default nextConfig
