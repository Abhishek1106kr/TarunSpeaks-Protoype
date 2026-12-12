import path from 'node:path'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Native and heavy server-only packages stay out of the bundle and load from node_modules.
  serverExternalPackages: ['@huggingface/transformers', 'onnxruntime-node', 'typescript', 'unpdf', 'postgres'],
  // admin/ is its own app inside the repo; pin the root so the repo-root lockfile is not picked up.
  turbopack: { root: path.join(__dirname) },
  outputFileTracingRoot: path.join(__dirname),
  // @huggingface/transformers loads the native ONNX runtime dynamically, so the tracer misses it: add the Linux x64
  // build (what Vercel runs) to every server function, since search, Ask, the fact checker and agents all embed text.
  outputFileTracingIncludes: {
    '**': ['./node_modules/onnxruntime-node/package.json', './node_modules/onnxruntime-node/dist/**/*', './node_modules/onnxruntime-node/bin/napi-v*/linux/x64/**/*'],
  },
  // Keep server functions under Vercel's 250 MB limit: only the Linux x64 ONNX runtime is needed there, the
  // browser build of ONNX is never used on the server, and local model caches are downloaded at run time.
  outputFileTracingExcludes: {
    '**': [
      'node_modules/onnxruntime-node/bin/napi-v*/darwin/**',
      'node_modules/onnxruntime-node/bin/napi-v*/win32/**',
      'node_modules/onnxruntime-node/bin/napi-v*/linux/arm64/**',
      'node_modules/onnxruntime-web/**',
      '.cache/**',
      'design-reference/**',
    ],
  },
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
