import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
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

  /**
   * Same-origin API proxy.
   *
   * The browser only ever calls a relative `/api/...`, so the app works
   * unchanged at localhost:3000, on the tailnet (https://mos.<tailnet>:8443),
   * and later on a VPS. Without this, the API origin has to be baked into the
   * client bundle at build time, which meant editing .env.local every time the
   * app was reached from a different host.
   *
   * The rewrite is evaluated server-side, so `API_INTERNAL_URL` is never sent to
   * the browser:
   *   - local dev  -> http://localhost:8000
   *   - compose    -> http://api:8000
   * Requests therefore stay same-origin and the API's CORS policy never applies.
   */
  async rewrites() {
    const apiInternalUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:8000'
    return [
      {
        source: '/api/:path*',
        destination: `${apiInternalUrl}/api/:path*`,
      },
    ]
  },
}


export default nextConfig
