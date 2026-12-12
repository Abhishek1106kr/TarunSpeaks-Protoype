import { HashScroll } from '../components/HashScroll'
import { ImageReady } from '../components/ImageReady'
import type { Metadata } from 'next'
import { Fragment, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { GridSpotlight } from '../components/GridSpotlight'
import { Clients } from '../components/Clients'
import { Clip } from '../components/Clip'
import { CompanyFeature } from '../components/CompanyFeature'
import { FormatVisual } from '../components/FormatVisual'
import { Footer } from '../components/Footer'
import { GalleryStrip } from '../components/GalleryStrip'
import { InviteForm } from '../components/InviteForm'
import { Motion } from '../components/Motion'
import { SiteHeader } from '../components/SiteHeader'
import { StructuredData } from '../components/StructuredData'
import { TinyGrid } from '../components/TinyGrid'
import { advisory, contact, formats, recognitions, stats, story, testimonials, topics } from '../data/content'
import { pageLayout, type SectionId } from '../data/layouts'
import { pageMetadata } from '../data/seo'

// Captions name a client or place only where the photo's origin is documented.
const gallery = [
  { src: '/images/photo-session-audience.webp', width: 1800, height: 1200, alt: 'Tarun speaking into a microphone beside a seated audience', caption: 'Close to the audience' },
  { src: '/images/motilal-kochi-stage.webp', width: 800, height: 1067, alt: 'Tarun on a low stage in a banquet room with participants at round tables', caption: 'Motilal Oswal, Kochi' },
  { src: '/images/photo-auditorium-floor.webp', width: 1800, height: 1019, alt: 'Tarun talking with a crowd gathered at the front of an auditorium', caption: 'On the auditorium floor' },
  { src: '/images/tarun-google-1108.webp', width: 1108, height: 1478, alt: 'Tarun standing under the Google sign in an office lounge', caption: 'Google office, Mumbai' },
  { src: '/images/photo-personal-brand-session.webp', width: 1800, height: 1350, alt: 'Tarun presenting a personal branding slide to participants at round tables', caption: 'A personal branding session' },
  { src: '/images/photo-keynote-hall.webp', width: 1800, height: 1020, alt: 'Tarun on a wide auditorium stage in front of three screens', caption: 'Keynote stage' },
]

export const metadata: Metadata = pageMetadata('/')

export default function Page() {
  const sections: Record<SectionId<'home'>, ReactNode> = {
    hero: (
      <section className="hero" id="top">
        <div className="hero-copy">
          <h1>
            <span className="line"><span>Tarun</span></span>{' '}
            <span className="line"><span>Makhija</span></span>
          </h1>
          <p>I’m an IT engineer turned educator. I train, speak and consult, and I lead <a className="brand-link" href={contact.companySite}>TarunSpeaks</a>.</p>
          <div className="actions">
            <a className="button button-brand" href="#invite">Invite me to speak</a>
            <a className="button button-line" href="#consulting">Work with me</a>
          </div>
        </div>
        <div className="hero-photo">
          <Image src="/images/photo-founder-blue.webp" alt="Portrait of Tarun Makhija in a blue jacket" fill preload fetchPriority="high" sizes="(max-width: 860px) 100vw, 45vw" />
        </div>
      </section>
    ),
    proof: (
      <section className="proof" aria-label="Experience in numbers">
        <dl data-reveal="stagger">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    ),
    company: (
      <CompanyFeature />
    ),
    room: (
      <figure className="room" data-tiny-grid>
        <Image src="/images/session-hands-raised.webp" alt="A speaker with both arms raised, facing an auditorium of people with their hands up" width={800} height={533} sizes="100vw" />
        <TinyGrid />
        <figcaption data-reveal="rise">A good session is something the room does together.</figcaption>
      </figure>
    ),
    clients: (
      <section className="section clients" id="clients" aria-labelledby="clients-title">
        <div className="heading wrap" data-reveal="rise">
          <h2 id="clients-title">Organisations I’ve worked with</h2>
          <p>Through training, consulting and <a className="brand-link" href={contact.companySite}>TarunSpeaks</a>.</p>
        </div>
        <Clients />
      </section>
    ),
    topics: (
      <section className="section wrap" id="topics" aria-labelledby="topics-title">
        <div className="heading" data-reveal="rise">
          <h2 id="topics-title">What I talk about</h2>
        </div>
        <div className="topics">
          {topics.map((topic, index) => (
            <details key={topic.title} name="topic" open={index === 0}>
              <summary><h3>{topic.title}</h3></summary>
              <div className="topic-body">
                <p className="topic-question">{topic.question}</p>
                <div>
                  <p>{topic.takeaway}</p>
                  <dl>
                    <dt>For</dt>
                    <dd>{topic.audience}</dd>
                    {topic.deliveredAt.length > 0 && (
                      <>
                        <dt>Delivered at</dt>
                        {topic.deliveredAt.map((place) => <dd key={place}>{place}</dd>)}
                      </>
                    )}
                  </dl>
                </div>
              </div>
            </details>
          ))}
        </div>
        <ul className="formats" data-reveal="stagger">
          {formats.map((format) => (
            /* Focusable so that keyboard users can play the drawing too. */
            <li key={format.title} tabIndex={0}>
              <FormatVisual title={format.title} />
              <h3>{format.title}</h3>
              <p>{format.body}</p>
            </li>
          ))}
        </ul>
      </section>
    ),
    stage: (
      <section className="stage" id="stage" aria-labelledby="stage-title">
        <div className="heading wrap" data-reveal="rise">
          <h2 id="stage-title">On stage and in the room</h2>
        </div>
        <div className="clips wrap" data-reveal="stagger">
          <Clip className="clip-wide" src="/videos/hero-session-loop.mp4" poster="/videos/hero-session-loop-poster.jpg" label="Tarun leading a session in front of a seated audience. No sound." caption="Leading a live session" />
          <Clip className="clip-tall" src="/videos/founder-intro.mp4" poster="/videos/founder-intro-poster.jpg" label="Tarun talking to the camera and gesturing with both hands. No sound." caption="Making a point" />
        </div>
        <GalleryStrip>
          {gallery.map((photo) => (
            <figure key={photo.src}>
              <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 640px) 90vw, 60vw" />
              <figcaption>{photo.caption}</figcaption>
            </figure>
          ))}
        </GalleryStrip>
      </section>
    ),
    story: (
      <section className="section wrap story" id="story" aria-labelledby="story-title">
        <div className="story-side">
          <h2 id="story-title">From writing code to holding a room</h2>
          <div className="story-photo">
            <Image src="/images/about-audience.webp" alt="Tarun leaning in with a microphone to hear someone in the audience" width={800} height={482} sizes="(max-width: 860px) 100vw, 40vw" />
          </div>
        </div>
        <ol className="timeline">
          {story.map((chapter) => (
            <li key={chapter.title} data-chapter className={chapter.href ? 'chapter-company' : undefined}>
              <p className="marker">{chapter.marker}</p>
              <h3>{chapter.href ? <a href={chapter.href}>{chapter.title}</a> : chapter.title}</h3>
              <p>{chapter.body}</p>
              {chapter.href && <a className="button button-brand button-small" href={chapter.href}>Visit tarunspeaks.in <span aria-hidden="true">↗</span></a>}
            </li>
          ))}
        </ol>
      </section>
    ),
    honours: (
      <section className="honours on-paper" aria-labelledby="honours-title">
        <div className="wrap">
          <h2 id="honours-title" data-reveal="rise">Recognition</h2>
          <ul data-reveal="stagger">
            {recognitions.map((item) => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.detail}</p>
                <p className="year">{item.year}</p>
              </li>
            ))}
          </ul>
          <Link className="button button-brand hall-link" href="/hall-of-fame">See the hall of fame</Link>
        </div>
      </section>
    ),
    words: (
      <section className="section words" aria-labelledby="words-title">
        <div className="wrap">
          <h2 id="words-title" data-reveal="rise">In their words</h2>
          <div className="quotes" data-reveal="stagger">
            {testimonials.map((item) => (
              <figure key={item.name}>
                <figcaption>
                  {item.avatar
                    ? <Image className="quote-face" src={item.avatar} alt="" width={96} height={96} />
                    : <span className="quote-face quote-initials" aria-hidden="true">{item.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span>}
                  <div className="quote-who"><strong>{item.name}</strong>{item.role}</div>
                </figcaption>
                <blockquote><p>{item.quote}</p></blockquote>
              </figure>
            ))}
          </div>
        </div>
      </section>
    ),
    consulting: (
      <section className="consulting" id="consulting" aria-labelledby="consulting-title">
        <div className="consulting-photo">
          <Image src="/images/photo-consultation-table.webp" alt="Tarun in discussion with two people across a wooden table" fill sizes="(max-width: 860px) 100vw, 50vw" />
        </div>
        <div className="consulting-copy" data-reveal="rise">
          <h2 id="consulting-title">Work with me, one table at a time</h2>
          <p>I consult with businesses, founders and leaders on these areas.</p>
          <ul>
            {advisory.map((area) => <li key={area}>{area}</li>)}
          </ul>
          <div className="actions">
            <a className="button button-brand" href={`mailto:${contact.email}?subject=${encodeURIComponent('Consultation request')}`}>Email me about consulting</a>
            <a className="button button-line" href={contact.companySite}>Team training at TarunSpeaks</a>
          </div>
        </div>
      </section>
    ),
    invite: (
      <section className="invite" id="invite" aria-labelledby="invite-title">
        <div className="wrap invite-grid">
          <div>
            <h2 id="invite-title">Invite me to your stage</h2>
            <p>Tell me about your audience. You can also reach my team directly.</p>
            <p className="direct">
              <a href={`mailto:${contact.email}`}>{contact.email}</a>
              <a href={contact.phone.href}>{contact.phone.label}</a>
            </p>
            {contact.booking && (
              <div className="book">
                <p>Prefer to talk it through first?</p>
                <a className="button" href={contact.booking} target="_blank" rel="noopener">Book a call with me on Topmate</a>
              </div>
            )}
          </div>
          <InviteForm />
        </div>
      </section>
    ),
  }

  return (
    <>
      <Motion />
      <ImageReady />
      <HashScroll />
      <GridSpotlight />
      <a className="skip" href="#main">Skip to content</a>

      <SiteHeader path="/" />

      <main id="main">
        {pageLayout('home').map((id) => <Fragment key={id}>{sections[id]}</Fragment>)}
      </main>

      <Footer />
      {/* Last in the page: a script first in the tree stops the router scrolling a new page to its top. */}
      <StructuredData path="/" />
    </>
  )
}
