import path from 'node:path'
import type { NextConfig } from 'next'

const renamed: Record<string, string> = { participation: 'attendance', questions: 'question-bank', communication: 'announcements' }

const nextConfig: NextConfig = {
  // The Docker image sets this; hosted platforms such as Vercel bundle themselves.
  ...(process.env.BUILD_STANDALONE === '1' ? { output: 'standalone' as const, outputFileTracingRoot: path.join(__dirname, '../..') } : {}),
  poweredByHeader: false,
  allowedDevOrigins: ['127.0.0.1'],

  async headers() {
    // No CORS headers: the website calls its own origin, and native apps do not need them.
    return [{
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)' },
      ],
    }]
  },

  // Addresses used by earlier versions.
  async redirects() {
    return [
      ...Object.entries(renamed).map(([from, to]) => ({ source: `/placement-rep/${from}`, destination: `/admin/${to}`, permanent: false })),
      { source: '/placement-rep/:path*', destination: '/admin/:path*', permanent: false },
      { source: '/join-alumni', destination: '/login', permanent: false },
      { source: '/api/download/android', destination: '/install', permanent: false },
      { source: '/download', destination: '/install', permanent: false },
    ]
  },

  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
    // The compiler API is more reliable across npm/CI environments.
    useTypeScriptCli: false,
  },
}

export default nextConfig
