import path from 'node:path'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Native and heavy server-only packages stay out of the bundle and load from node_modules.
  serverExternalPackages: ['@huggingface/transformers', 'onnxruntime-node', 'typescript', 'unpdf', 'postgres'],
  // admin/ is its own app inside the repo; pin the root so the repo-root lockfile is not picked up.
  turbopack: { root: path.join(__dirname) },
  outputFileTracingRoot: path.join(__dirname),
  poweredByHeader: false,
  devIndicators: { position: 'bottom-right' },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ]
  },
}

export default nextConfig
