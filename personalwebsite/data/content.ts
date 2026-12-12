import { cmsDoc } from './cms'
// Every fact on the site lives here. Sources are the company site's verified data (nextjs/data/*)
// and the saved copy of tarunmakhija.in. Never add a figure, quote or credential without a source.
// First-person wording around these facts is a draft that needs the owner's approval.

export const contact = cmsDoc('contact', {
  email: 'teamtarunspeaks@gmail.com',
  phone: { label: '+91 97702 23646', href: 'tel:+919770223646' },
  companySite: 'https://tarunspeaks.in',
  // Tarun's booking page (Topmate). Left empty until the owner confirms the exact link; the
  // "Book a call" option appears on the page only once it is set.
  booking: '' as string,
})

// nextjs/data/company.ts
export const socials = cmsDoc('socials', [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/tarunmakhija01/' },
  { label: 'Instagram', href: 'https://www.instagram.com/tarunmakhija01/' },
  { label: 'YouTube', href: 'https://www.youtube.com/@tarunmakhija01' },
  { label: 'X (Twitter)', href: 'https://twitter.com/tarunmakhija01' },
])

// nextjs/data/company.ts: proofStats (owner-confirmed, Oct 2026) and keynoteStat (tarunmakhija.in)
export const stats = cmsDoc('stats', [
  { value: '30,000+', label: 'people trained' },
  { value: '2,700+', label: 'training sessions' },
  { value: '100+', label: 'keynotes' },
  { value: '10+', label: 'years of experience' },
])

// nextjs/data/speaking.ts
export const topics = cmsDoc('topics', [
  {
    title: 'Personal branding and LinkedIn growth',
    question: 'Why should clients trust you before they have met you?',
    audience: 'Sales leaders, entrepreneurs, client-facing professionals',
    takeaway: 'A clear personal brand narrative and the LinkedIn habits that make credibility visible.',
    deliveredAt: ['Motilal Oswal, city tour for entrepreneurs', 'Reliance Entertainment, keynote for employees'],
  },
  {
    title: 'The future of work: AI, branding and digital skills',
    question: 'What should professionals learn now so AI works for them, not around them?',
    audience: 'Corporate teams, leadership offsites, institutions',
    takeaway: 'A practical view of which AI and digital skills matter, and how to start building them.',
    deliveredAt: [],
  },
  {
    title: 'Digital marketing trends and innovations',
    question: 'What is actually changing in how brands grow online?',
    audience: 'Marketing teams, business schools, industry events',
    takeaway: 'The trends worth acting on, illustrated with campaigns and platform shifts.',
    deliveredAt: ['NMIMS, Mumbai, keynote', 'Google HQ, Mumbai, meet for Mumbai’s Top 50 digital marketing agencies'],
  },
  {
    title: 'Entrepreneurship and business growth',
    question: 'How do founders turn digital visibility into business?',
    audience: 'Founders, business owners, entrepreneurship programmes',
    takeaway: 'Storytelling, digital presence and client acquisition practices founders can apply immediately.',
    deliveredAt: ['APCA, Mumbai, entrepreneurship and content marketing for chefs', 'Masters’ Union, Gurgaon, keynote and Marketing Hackathon judge'],
  },
  {
    title: 'Storytelling for sales',
    question: 'How do teams sell value, not just product?',
    audience: 'Retail and sales teams, store managers',
    takeaway: 'Story-led selling aligned with the brand’s purpose, practised on real scenarios.',
    deliveredAt: ['Sansaar by D’Decor, 42-city retail program'],
  },
  {
    title: 'Communication and public speaking',
    question: 'How do you present, pitch and handle objections with clarity?',
    audience: 'Professionals at every level',
    takeaway: 'Frameworks for presentations, elevator pitches and high-stakes conversations.',
    deliveredAt: ['Bentley Systems, interview communication through roleplay'],
  },
])

export const formats = cmsDoc('formats', [
  { title: 'Keynote', body: 'A single session for a conference, offsite or leadership gathering.' },
  { title: 'Masterclass', body: 'A deeper, practical session with frameworks the audience applies in the room.' },
  { title: 'Workshop', body: 'Hands-on, scenario-based work for teams: profile reviews, live exercises and role-play.' },
])

// nextjs/data/journey.ts. Only 2015 and 2016 are published dates; other chapters stay undated.
export const story = cmsDoc('story', [
  {
    marker: '2015',
    title: 'I started as an IT engineer',
    body: 'After a degree in IT engineering I worked at L&T Infotech, Tech Mahindra and Zensar Technologies, then Tata Consultancy Services from 2015. Marketing, branding and education kept pulling me away.',
  },
  {
    marker: '2016',
    title: 'I co-founded an agency',
    body: 'I co-founded Big Mouth Digital & Media, a branding and digital marketing agency in Mumbai. We went on to run more than 750 digital campaigns.',
  },
  {
    marker: 'Then',
    title: 'I found my real work',
    body: 'Running the agency showed me what I enjoy most: mentoring and teaching people about digital growth, in companies and on campuses.',
  },
  {
    marker: 'Now',
    title: 'I lead TarunSpeaks',
    href: contact.companySite,
    body: 'As Chief Educator and Founder, I train and consult with teams. The work now includes helping them put AI tools to use.',
  },
])

// nextjs/data/journey.ts: recognitions
export const recognitions = cmsDoc('recognitions', [
  { year: '2023', title: 'Featured on Times Square, New York', detail: 'By Topmate, as one of the Top 10 Global Creators' },
  { year: '2023', title: 'BW Marketing 30 Under 30', detail: 'Recognised as a top marketing professional under 30' },
  { year: '2021', title: 'Top 50 Upcoming Podcasters in India', detail: 'Host of the BE LIMITLESS podcast' },
  { year: '2021', title: 'Captain of the Year, top 3', detail: 'Recognised as a top mentor' },
  { year: '', title: 'Unacademy Top 50 Educators in India', detail: 'Ranked 38th on the list' },
])

// Verbatim from tarunmakhija.in (nextjs/data/testimonials.ts). Do not edit the wording.
export const testimonials = cmsDoc('testimonials', [
  {
    name: 'Ram Raju',
    role: 'Entrepreneur, Motilal Oswal Franchise',
    avatar: '/images/avatar-ram-raju-160.webp',
    quote: 'Today I was in your session with Motilal Oswal at Cochin. It was really a beautiful session. I really had serious thoughts when you talk about the need building a personal brand. I believe today\'s session helped me get to think about techniques to build audience, consistency. Thank you so much sir for coming and giving us a wonderful session.',
  },
  {
    name: 'Shivani Sahay',
    role: 'Marketing Specialist, Canada Mentors',
    avatar: '/images/avatar-shivani-sahay-160.webp',
    quote: 'Enthusiastic, Cheerful, highly skilled at what he does, that\'s how I would introduce Captain Tarun to anyone. He was my mentor in My Captain\'s Social media content creation course. The way he delivers his learnings to his mentees is entirely different from the rest. His passion is what makes him a great teacher.',
  },
  {
    name: 'Alan Paul',
    role: 'Digital marketing consultation',
    quote: 'Tarun help me scale my business at an amazing pace. I love how quickly he understands your business',
  },
])

// nextjs/data/consulting.ts
export const advisory = cmsDoc('advisory', [
  'Branding and digital marketing',
  'Business growth',
  'Campaign-led advertising consulting',
  'Personal branding for CXOs and founders',
  'AI tools and agent deployment',
  'Generative and agentic AI implementation',
])
