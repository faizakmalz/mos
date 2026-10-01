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

  // Proxy API calls in development
  async rewrites() {
    return process.env.NODE_ENV === 'development'
      ? [
          {
            source: '/api/:path*',
            destination: `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/:path*`,
          },
        ]
      : []
  },
}

export default nextConfig
