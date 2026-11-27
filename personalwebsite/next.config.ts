import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // This app is nested in a repo that has other lockfiles.
  turbopack: { root: __dirname },
}

export default nextConfig
