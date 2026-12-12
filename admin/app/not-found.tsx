import Image from 'next/image'
import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="auth-plain">
      <div className="state-screen">
        <Image className="logo state-logo" src="/brand/tarunspeaks-logo.webp" alt="TarunSpeaks" width={235} height={37} />
        <h1>Not found</h1>
        <p>That record or page does not exist, or it was removed. Search with Ctrl K from any page, or start from Home.</p>
        <div className="state-actions">
          <Link className="btn btn-primary" href="/">
            Go home
          </Link>
          <Link className="btn btn-quiet" href="/leads">
            Open leads
          </Link>
        </div>
      </div>
    </main>
  )
}
