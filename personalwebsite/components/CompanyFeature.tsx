import Image from 'next/image'
import { contact } from '../data/content'

// The company Tarun leads. Wording follows the company profile: pp.1 and 2 (nextjs/data/company.ts).
export function CompanyFeature() {
  return (
    <section className="company" aria-labelledby="company-title">
      <div className="wrap company-grid" data-reveal="rise">
        <div>
          <a className="company-logo" href={contact.companySite}>
            <Image src="/images/tarunspeaks-logo.webp" alt="TarunSpeaks website" width={300} height={53} />
          </a>
          <h2 id="company-title">I lead TarunSpeaks</h2>
          <p>A corporate training and consulting company built to inspire action, drive growth and spark transformation.</p>
          <ul aria-label="What TarunSpeaks does">
            <li>Train</li>
            <li>Consult</li>
            <li>Empower</li>
          </ul>
        </div>
        <a className="company-link" href={contact.companySite}>
          <span className="company-link-label">Bring training to your team</span>
          <span className="company-link-domain">tarunspeaks.in <span aria-hidden="true">↗</span></span>
        </a>
      </div>
    </section>
  )
}
