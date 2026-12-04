import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Keep visited screens in the client router cache, so moving between them
    // (for example back to Beranda after saving) still works without signal.
    staleTimes: { dynamic: 300, static: 300 },
  },
  async headers() {
    return [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }]
  },
}

export default nextConfig
