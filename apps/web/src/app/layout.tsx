import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Providers } from '@/components/providers'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'ManagementOS',
    template: '%s | ManagementOS',
  },
  description: 'Organizational Intelligence Platform — understand, manage, and improve your organization.',
  keywords: ['management', 'organization', 'productivity', 'analytics', 'AI'],
  authors: [{ name: 'ManagementOS' }],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: 'ManagementOS',
    description: 'Organizational Intelligence Platform',
    siteName: 'ManagementOS',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
