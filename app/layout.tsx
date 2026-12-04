import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Oumoney',
  description: 'Catatan keuangan keluarga',
  applicationName: 'Oumoney',
  appleWebApp: { capable: true, title: 'Oumoney', statusBarStyle: 'default' },
  icons: { icon: '/app-icon.svg', apple: '/app-icon-192.png' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FFFFFF',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="antialiased">{children}</body>
    </html>
  )
}
