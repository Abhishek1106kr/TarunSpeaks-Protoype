import { cmsDoc } from './cms'
// The site's navigation, defined once. The header, the phone menu and the footer all read this.
export type PagePath = '/' | '/hall-of-fame'

export type Section = { id: string; label: string }

export const pages: { path: PagePath; label: string; sections: Section[] }[] = cmsDoc('pages', [
  {
    path: '/',
    label: 'Portfolio',
    sections: [
      { id: 'clients', label: 'Clients' },
      { id: 'topics', label: 'Topics' },
      { id: 'stage', label: 'On stage' },
      { id: 'story', label: 'Story' },
      { id: 'consulting', label: 'Consulting' },
    ],
  },
  {
    path: '/hall-of-fame',
    label: 'Hall of fame',
    sections: [
      { id: 'honours', label: 'Recognition' },
      { id: 'moments', label: 'Stages' },
      { id: 'films', label: 'Films' },
      { id: 'wall', label: 'Photo wall' },
    ],
  },
])

// The one main action, on every page.
export const invite = cmsDoc('invite', { id: 'invite', label: 'Invite me' })
