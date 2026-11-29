import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { Clip } from '../../components/Clip'
import { Footer } from '../../components/Footer'
import { GridSpotlight } from '../../components/GridSpotlight'
import { Motion } from '../../components/Motion'
import { PhotoWall } from '../../components/PhotoWall'
import { SiteHeader } from '../../components/SiteHeader'
import { StructuredData } from '../../components/StructuredData'
import { TinyGrid } from '../../components/TinyGrid'
import { recognitions, stats, testimonials } from '../../data/content'
import { wall } from '../../data/hall'
import { pageMetadata } from '../../data/seo'
import './hall.css'

export const metadata: Metadata = pageMetadata('/hall-of-fame')

const photo = (source: string) => {
  const found = wall.find((item) => item.source === source)
  if (!found) throw new Error(`Unknown hall photograph: ${source}`)
  return found
}

// The opening mosaic is decoration; every photograph appears again, with a description, further down.
const mosaic = [
  ['motilal-kochi-stage', 'photo-session-aisle', 'program-group'],
  ['godrej-tarun', 'photo-auditorium-floor', 'sophos-speaker'],
  ['program-leadership', 'hdfc-partnership-meet-speaking', 'motilal-stage'],
  ['photo-consultation-pair', 'photo-ai-session-lectern', 'nawany-workshop'],
].map((column) => column.map(photo))

// Only the large originals are shown edge to edge.
const scenes = [
  { source: 'photo-keynote-hall', title: 'The big stage' },
  { source: 'photo-auditorium-floor', title: 'Off the stage, onto the floor' },
  { source: 'photo-session-audience', title: 'Close enough to hear the questions' },
].map((scene) => ({ ...photo(scene.source), title: scene.title }))

export default function HallOfFame() {
  return (
    <>
      <StructuredData path="/hall-of-fame" />
      <Motion />
      <GridSpotlight />
      <a className="skip" href="#main">Skip to content</a>

      <SiteHeader path="/hall-of-fame" />

      <main id="main">
        <section className="hall-hero" aria-labelledby="hall-title">
          <div className="mosaic" aria-hidden="true">
            {mosaic.map((column, c) => (
              <div className="mosaic-column" key={c}>
                {column.map((item, r) => (
                  <span key={item.source} style={{ '--order': r * 4 + c } as React.CSSProperties}>
                    <Image src={item.src} alt="" fill sizes="(max-width: 640px) 50vw, 25vw" loading="eager" />
                  </span>
                ))}
              </div>
            ))}
          </div>
          <div className="hall-title">
            <h1 id="hall-title">
              <span className="line"><span>Hall of</span></span>{' '}
              <span className="line"><span>fame</span></span>
            </h1>
            <p>Recognition, stages and session rooms from my work so far.</p>
            <a className="button button-brand" href="#honours">Start the tour</a>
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

        <section className="section wrap" id="honours" aria-labelledby="honours-heading">
          <div className="heading" data-reveal="rise">
            <h2 id="honours-heading">Recognition</h2>
          </div>
          {/* Cards stack as you scroll. No photographs of these awards are held, so they are set in type. */}
          <ol className="plaques">
            {recognitions.map((item, index) => (
              <li key={item.title} style={{ '--order': index } as React.CSSProperties}>
                <div className="plaque" data-reveal="plaque">
                  {/* The one undated entry shows its published rank instead of a year. */}
                  <p className="plaque-year" aria-hidden={item.year ? undefined : true}>{item.year || 'No. 38'}</p>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="scenes" id="moments" aria-label="On stage">
          {scenes.map((scene, index) => (
            <figure className="scene" key={scene.source} data-tiny-grid={index === 0 ? true : undefined}>
              <div className="scene-frame">
                <Image src={scene.src} alt={scene.alt} fill sizes="100vw" />
                {index === 0 && <TinyGrid />}
              </div>
              <figcaption data-reveal="rise">
                <h2>{scene.title}</h2>
                <p>{scene.caption}</p>
              </figcaption>
            </figure>
          ))}
        </section>

        <section className="section wrap" id="films" aria-labelledby="films-title">
          <div className="heading" data-reveal="rise">
            <h2 id="films-title">In motion</h2>
          </div>
          <div className="clips" data-reveal="stagger">
            <Clip className="clip-wide" src="/videos/hero-session-loop.mp4" poster="/videos/hero-session-loop-poster.jpg" label="Tarun leading a session in front of a seated audience. No sound." caption="Leading a live session" />
            <Clip className="clip-tall" src="/videos/founder-intro.mp4" poster="/videos/founder-intro-poster.jpg" label="Tarun talking to the camera and gesturing with both hands. No sound." caption="Making a point" />
          </div>
        </section>

        <section className="wall-section" id="wall" aria-labelledby="wall-title">
          <div className="heading wrap" data-reveal="rise">
            <h2 id="wall-title">The photo wall</h2>
          </div>
          <PhotoWall />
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

        <section className="invite" aria-labelledby="next-title">
          <div className="wrap hall-next" data-reveal="rise">
            <h2 id="next-title">Add your stage to the wall</h2>
            <p>Tell me about your audience.</p>
            <Link className="button button-light" href="/#invite">Invite me to speak</Link>
          </div>
        </section>
      </main>

      <Footer />
    </>
  )
}
