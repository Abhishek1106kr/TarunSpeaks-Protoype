import { cmsDoc } from './cms'
// Photographs for the hall of fame, copied from nextjs/public/images. `source` is the key in
// nextjs/data/images.profile.ts, which records provenance. Name a client only where that manifest shows
// the photo belongs to that client alone. Photos with third-party watermarks are left out.

export type Group = 'stage' | 'rooms' | 'clients' | 'people'

export const groups: { id: Group; label: string }[] = cmsDoc('hallGroups', [
  { id: 'stage', label: 'Big stages' },
  { id: 'rooms', label: 'Session rooms' },
  { id: 'clients', label: 'With organisations' },
  { id: 'people', label: 'People' },
])

export type Photo = { source: string; src: string; width: number; height: number; group: Group; caption: string; alt: string }

export const wall: Photo[] = cmsDoc('hallPhotos', [
  { source: 'photo-keynote-hall', src: '/images/hall/photo-keynote-hall.webp', width: 1800, height: 1020, group: 'stage', caption: 'Keynote stage', alt: 'Tarun on a wide auditorium stage in front of three screens' },
  { source: 'motilal-kochi-stage', src: '/images/hall/motilal-kochi-stage.webp', width: 800, height: 1067, group: 'clients', caption: 'Motilal Oswal, Kochi', alt: 'Tarun on a low stage in a banquet room with participants at round tables' },
  { source: 'godrej-tarun', src: '/images/hall/godrej-tarun.webp', width: 600, height: 800, group: 'clients', caption: 'Godrej Properties', alt: 'Tarun standing beside a Godrej Properties reception desk' },
  { source: 'photo-auditorium-floor', src: '/images/hall/photo-auditorium-floor.webp', width: 1800, height: 1019, group: 'stage', caption: 'On the auditorium floor', alt: 'Tarun talking with a crowd gathered at the front of an auditorium' },
  { source: 'hdfc-partnership-meet-speaking', src: '/images/hall/hdfc-partnership-meet-speaking.webp', width: 800, height: 533, group: 'clients', caption: 'HDFC Bank, Business Growth Partnership Meet', alt: 'Tarun speaking into a microphone beside seated participants' },
  { source: 'program-leadership', src: '/images/hall/program-leadership.webp', width: 599, height: 800, group: 'stage', caption: 'Facing a full atrium', alt: 'A speaker seen from behind, facing an audience in a tall atrium' },
  { source: 'session-hands-raised', src: '/images/hall/session-hands-raised.webp', width: 800, height: 533, group: 'stage', caption: 'Hands up across the room', alt: 'A speaker with both arms raised, facing an auditorium of people with their hands up' },
  { source: 'motilal-stage', src: '/images/hall/motilal-stage.webp', width: 600, height: 800, group: 'clients', caption: 'Motilal Oswal', alt: 'Two people standing together on stage steps under a Motilal Oswal screen' },
  { source: 'photo-session-aisle', src: '/images/hall/photo-session-aisle.webp', width: 1800, height: 1200, group: 'rooms', caption: 'Taking it into the aisle', alt: 'Tarun speaking with a participant between rows of seats' },
  { source: 'bentley-cohort', src: '/images/hall/bentley-cohort.webp', width: 800, height: 600, group: 'clients', caption: 'Bentley Systems', alt: 'A large group photograph in a classroom' },
  { source: 'program-group', src: '/images/hall/program-group.webp', width: 720, height: 540, group: 'people', caption: 'After the session', alt: 'A smiling group crowded together for a photograph' },
  { source: 'photo-ai-session-lectern', src: '/images/hall/photo-ai-session-lectern.webp', width: 1800, height: 1200, group: 'rooms', caption: 'At the lectern', alt: 'Tarun speaking at a lectern with a microphone' },
  { source: 'godrej-cohort', src: '/images/hall/godrej-cohort.webp', width: 800, height: 600, group: 'clients', caption: 'Godrej Properties', alt: 'A group photograph in an office training space' },
  { source: 'photo-personal-brand-session', src: '/images/hall/photo-personal-brand-session.webp', width: 1800, height: 1350, group: 'rooms', caption: 'A personal branding session', alt: 'Tarun presenting a personal branding slide to participants at round tables' },
  { source: 'nawany-workshop', src: '/images/hall/nawany-workshop.webp', width: 600, height: 800, group: 'clients', caption: 'Nawany Corporation', alt: 'A presenter standing beside a flip chart with participants seated nearby' },
  { source: 'photo-session-audience', src: '/images/hall/photo-session-audience.webp', width: 1800, height: 1200, group: 'rooms', caption: 'Close to the audience', alt: 'Tarun speaking into a microphone beside a seated audience' },
  { source: 'about-audience', src: '/images/hall/about-audience.webp', width: 800, height: 482, group: 'stage', caption: 'Leaning in to listen', alt: 'Tarun leaning in with a microphone to hear someone in the audience' },
  { source: 'hdfc-partnership-meet-wide', src: '/images/hall/hdfc-partnership-meet-wide.webp', width: 800, height: 533, group: 'clients', caption: 'HDFC Bank, Business Growth Partnership Meet', alt: 'A presenter in front of a projection screen with an audience seated' },
  { source: 'photo-video-marketing', src: '/images/hall/photo-video-marketing.webp', width: 1800, height: 1350, group: 'rooms', caption: 'On video marketing', alt: 'Tarun gesturing at a slide about video marketing' },
  { source: 'bentley-session', src: '/images/hall/bentley-session.webp', width: 800, height: 600, group: 'clients', caption: 'Bentley Systems', alt: 'A presenter in front of a projected slide in a classroom' },
  { source: 'photo-full-hall', src: '/images/hall/photo-full-hall.webp', width: 1800, height: 1200, group: 'rooms', caption: 'A full room', alt: 'Tarun presenting to rows of seated participants' },
  { source: 'nawany-team', src: '/images/hall/nawany-team.webp', width: 800, height: 600, group: 'clients', caption: 'Nawany Corporation', alt: 'Four people standing together for a photograph' },
  { source: 'sophos-speaker', src: '/images/hall/sophos-speaker.webp', width: 451, height: 800, group: 'clients', caption: 'Project Sophos', alt: 'A speaker standing next to a presentation screen' },
  { source: 'godrej-session', src: '/images/hall/godrej-session.webp', width: 800, height: 600, group: 'clients', caption: 'Godrej Properties', alt: 'A presenter speaking beside a screen in a training room' },
  { source: 'photo-workshop-tables', src: '/images/hall/photo-workshop-tables.webp', width: 1800, height: 1350, group: 'rooms', caption: 'Table by table', alt: 'Tarun working with participants seated at workshop tables' },
  { source: 'newtech-workshop', src: '/images/hall/newtech-workshop.webp', width: 800, height: 600, group: 'clients', caption: 'NewTech Insurance Brokers', alt: 'A presenter facing participants working at desks' },
  { source: 'motilal-kochi-room', src: '/images/hall/motilal-kochi-room.webp', width: 800, height: 600, group: 'clients', caption: 'Motilal Oswal, Kochi', alt: 'Participants seated at round tables during a session' },
  { source: 'photo-consultation-table', src: '/images/hall/photo-consultation-table.webp', width: 1800, height: 1350, group: 'people', caption: 'One table at a time', alt: 'Tarun in discussion with two people across a wooden table' },
  { source: 'photo-consultation-pair', src: '/images/hall/photo-consultation-pair.webp', width: 1350, height: 1800, group: 'people', caption: 'A one to one consultation', alt: 'Tarun in conversation with one person at a small table' },
])
