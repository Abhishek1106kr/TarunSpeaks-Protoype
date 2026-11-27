import Image from 'next/image'
import { GridSpotlight } from '../components/GridSpotlight'
import { Clients } from '../components/Clients'
import { Clip } from '../components/Clip'
import { InviteForm } from '../components/InviteForm'
import { Motion } from '../components/Motion'
import { advisory, contact, formats, recognitions, socials, stats, story, testimonials, topics } from '../data/content'

// Shown in pairs of the same shape. Captions name a client or place only where the photo's origin is documented.
const pairs = [
  {
    shape: 'tall',
    photos: [
      { src: '/images/motilal-kochi-stage.webp', width: 800, height: 1067, alt: 'Tarun on a low stage in a banquet room with participants at round tables', caption: 'Motilal Oswal, Kochi' },
      { src: '/images/tarun-google-1108.webp', width: 1108, height: 1478, alt: 'Tarun standing under the Google sign in an office lounge', caption: 'Google office, Mumbai' },
    ],
  },
  {
    shape: 'wide',
    photos: [
      { src: '/images/photo-auditorium-floor.webp', width: 1800, height: 1019, alt: 'Tarun talking with a crowd gathered at the front of an auditorium', caption: 'On the auditorium floor' },
      { src: '/images/photo-keynote-hall.webp', width: 1800, height: 1020, alt: 'Tarun on a wide auditorium stage in front of three screens', caption: 'Keynote stage' },
    ],
  },
  {
    shape: 'wide',
    photos: [
      { src: '/images/session-hands-raised.webp', width: 800, height: 533, alt: 'A speaker with both arms raised, facing an auditorium of people with their hands up', caption: 'A good session is something the room does together.' },
      { src: '/images/photo-personal-brand-session.webp', width: 1800, height: 1350, alt: 'Tarun presenting a personal branding slide to participants at round tables', caption: 'A personal branding session' },
    ],
  },
]

const nav = [
  { href: '#clients', label: 'Clients' },
  { href: '#topics', label: 'Topics' },
  { href: '#stage', label: 'On stage' },
  { href: '#story', label: 'Story' },
  { href: '#consulting', label: 'Consulting' },
]

export default function Page() {
  return (
    <>
      <Motion />
      <GridSpotlight />
      <a className="skip" href="#main">Skip to content</a>

      <header className="bar">
        <a className="wordmark" href="#top">Tarun Makhija</a>
        <nav aria-label="Sections">
          {nav.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
        </nav>
        <a className="button button-line button-small" href="#invite">Invite me <span aria-hidden="true">↗</span></a>
      </header>

      <main id="main">
        <section className="hero" id="top">
          <div className="hero-type">
            <h1>
              <span className="line"><span>Tarun</span></span>{' '}
              <span className="line line-end"><span>Makhija</span></span>
            </h1>
            <div className="hero-intro">
              <p>I’m an IT engineer turned educator.</p>
              <p className="hero-roles">I train, speak <span>&amp;</span> consult.</p>
              <div className="actions">
                <a className="button button-brand" href="#invite">Invite me to speak</a>
                <a className="arrow-link" href="#consulting">Work with me <span aria-hidden="true">↗</span></a>
              </div>
            </div>
          </div>
          <div className="hero-media">
            <Image src="/images/photo-session-audience.webp" alt="Tarun speaking into a microphone beside a seated audience" fill preload sizes="100vw" />
          </div>
        </section>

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

        <section className="section clients" id="clients" aria-labelledby="clients-title">
          <div className="heading wrap" data-reveal="rise">
            <h2 id="clients-title">Organisations I’ve worked with</h2>
            <p>Through training, consulting and TarunSpeaks.</p>
          </div>
          <Clients />
        </section>

        <section className="section wrap" id="topics" aria-labelledby="topics-title">
          <div className="heading" data-reveal="rise">
            <h2 id="topics-title">What I talk about</h2>
            <p>Open a topic to see who it is for.</p>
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
              <li key={format.title}>
                <h3>{format.title}</h3>
                <p>{format.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="stage" id="stage" aria-labelledby="stage-title">
          <div className="heading wrap" data-reveal="rise">
            <h2 id="stage-title">On stage and in the room</h2>
            <p>Two short clips without sound, then photographs.</p>
          </div>
          <div className="clips wrap" data-reveal="stagger">
            <Clip className="clip-wide" src="/videos/hero-session-loop.mp4" poster="/videos/hero-session-loop-poster.jpg" label="Tarun leading a session in front of a seated audience. No sound." caption="Leading a live session" />
            <Clip className="clip-tall" src="/videos/founder-intro.mp4" poster="/videos/founder-intro-poster.jpg" label="Tarun talking to the camera and gesturing with both hands. No sound." caption="Making a point" />
          </div>
          <div className="pairs">
            {pairs.map((pair) => (
              <div className={`pair pair-${pair.shape}`} key={pair.photos[0].src} data-reveal="stagger">
                {pair.photos.map((photo) => (
                  <figure key={photo.src}>
                    <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 640px) 100vw, 50vw" />
                    <figcaption>{photo.caption}</figcaption>
                  </figure>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="section wrap story" id="story" aria-labelledby="story-title">
          <div className="story-side">
            <h2 id="story-title">From writing code to holding a room</h2>
            <div className="story-photo">
              <Image src="/images/about-audience.webp" alt="Tarun leaning in with a microphone to hear someone in the audience" width={800} height={482} sizes="(max-width: 860px) 100vw, 40vw" />
            </div>
          </div>
          <ol className="timeline">
            {story.map((chapter) => (
              <li key={chapter.title} data-chapter>
                <p className="marker">{chapter.marker}</p>
                <h3>{chapter.title}</h3>
                <p>{chapter.body}</p>
              </li>
            ))}
          </ol>
        </section>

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
          </div>
        </section>

        <section className="section wrap" aria-labelledby="words-title">
          <h2 id="words-title" data-reveal="rise">In their words</h2>
          <div className="quotes" data-reveal="stagger">
            {testimonials.map((item) => (
              <figure key={item.name}>
                <blockquote><p>{item.quote}</p></blockquote>
                <figcaption>
                  {item.avatar && <Image src={item.avatar} alt="" width={56} height={56} />}
                  <span><strong>{item.name}</strong>{item.role}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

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
              <a className="arrow-link" href={contact.companySite}>Team training at TarunSpeaks <span aria-hidden="true">↗</span></a>
            </div>
          </div>
        </section>

        <section className="invite" id="invite" aria-labelledby="invite-title">
          <div className="wrap invite-grid" data-reveal="rise">
            <div>
              <h2 id="invite-title">Invite me to your stage</h2>
              <p>Tell me about your audience. You can also reach my team directly.</p>
              <p className="direct">
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
                <a href={contact.phone.href}>{contact.phone.label}</a>
              </p>
            </div>
            <InviteForm />
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap">
          <p className="footer-name">Tarun Makhija</p>
          <a className="footer-brand" href={contact.companySite}>
            <span>Founder of</span>
            <Image src="/images/tarunspeaks-logo.webp" alt="TarunSpeaks" width={300} height={53} />
          </a>
          <ul>
            {socials.map((social) => <li key={social.label}><a href={social.href} rel="me noopener">{social.label}</a></li>)}
            <li><a href={contact.companySite}>TarunSpeaks</a></li>
          </ul>
        </div>
      </footer>
    </>
  )
}
