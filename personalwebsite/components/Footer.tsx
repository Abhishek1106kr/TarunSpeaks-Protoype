import Image from 'next/image'
import Link from 'next/link'
import { contact, socials } from '../data/content'
import { invite, pages } from '../data/nav'

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <nav className="footer-nav" aria-label="Footer">
          {pages.map((page) => (
            <div key={page.path}>
              <h2><Link href={page.path}>{page.label}</Link></h2>
              <ul>
                {page.sections.map((section) => <li key={section.id}><Link href={`${page.path}#${section.id}`}>{section.label}</Link></li>)}
              </ul>
            </div>
          ))}
          <div>
            <h2>Contact</h2>
            <ul>
              <li><Link href={`/#${invite.id}`}>Invite me to speak</Link></li>
              <li><a href={`mailto:${contact.email}`}>Email</a></li>
              <li><a href={contact.phone.href}>{contact.phone.label}</a></li>
              <li><a href={contact.companySite}>TarunSpeaks</a></li>
            </ul>
          </div>
          <div>
            <h2>Follow</h2>
            <ul>
              {socials.map((social) => <li key={social.label}><a href={social.href} rel="me noopener">{social.label}</a></li>)}
            </ul>
          </div>
        </nav>
        <p className="footer-name">Tarun Makhija</p>
        <div className="footer-end">
          <a className="footer-brand" href={contact.companySite}>
            <span>Founder of</span>
            <Image src="/images/tarunspeaks-logo.webp" alt="TarunSpeaks" width={235} height={37} />
            <strong>tarunspeaks.in <span aria-hidden="true">↗</span></strong>
          </a>
          <a href="#main">Back to top <span aria-hidden="true">↑</span></a>
        </div>
        <p className="footer-note">
          This site uses Google Analytics cookies to count visits. <a href={`${contact.companySite}/privacy-policy`}>Privacy policy</a>
        </p>
      </div>
    </footer>
  )
}
