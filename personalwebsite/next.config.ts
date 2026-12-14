import type { NextConfig } from 'next'

// The old tarunmakhija.in (WordPress) published its policies at these addresses, and payment providers may
// still have them on file. They now live on tarunspeaks.in.
const policyRedirects = [
  ['/refund_policy', '/refund-policy'],
  ['/privacy-policy', '/privacy-policy'],
  ['/shipping_policy', '/delivery-policy'],
  ['/terms-and-conditions', '/terms'],
] as const

const nextConfig: NextConfig = {
  // This app is nested in a repo that has other lockfiles.
  turbopack: { root: __dirname },
  async redirects() {
    return policyRedirects.map(([from, to]) => ({ source: `${from}{/}?`, destination: `https://tarunspeaks.in${to}`, permanent: true }))
  },
}

export default nextConfig
