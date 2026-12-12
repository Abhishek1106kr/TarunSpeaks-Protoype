import { cmsDoc } from './cms'
// RMDM course facts. Sources, read 3 Dec 2026: the owner's live RMDM page (rmdm.tarunspeaks.in) and the syllabus
// PDF it links (rmdm.tarunspeaks.in/syllabus.pdf, "Roadmap to Digital Marketing 2.0", Batch 12 edition).
// The PDF's 5 stages and the page's 4 modules describe the same 90 days from two angles; both are kept and labelled.
// Still left out: batch number and dates (the live page says "Batch 14, April 2026", now stale) and the
// seat-availability counters. Alumni are shown as names only; no logos are reproduced.

export const rmdm = cmsDoc('rmdm', {
  slug: 'rmdm',
  name: 'Roadmap to Digital Marketing 2.0',
  title: 'Real Marketing. Real Results. 90 Days.',
  summary: 'A 90-day, cohort-based, AI-first career accelerator in marketing, led by Tarun Makhija and built from real campaigns.',
  durationDays: 90,
  cohortCap: 30,
  format: 'Live weekend sessions',
  problems: [
    { title: 'The tactical dilemma', body: 'You know how to run a Meta ad, set up a HubSpot workflow or prompt an AI engine. You don’t know how they impact your balance sheet.' },
    { title: 'The attribution illusion', body: 'Isolated dashboard metrics mislead. If your blended CAC isn’t dropping while your scale increases, your marketing isn’t working.' },
    { title: 'The playbook obsolescence', body: 'Copying yesterday’s growth hacks keeps you one step behind. Frameworks endure; tactics expire in 6 months.' },
  ],
  audiences: [
    { who: 'Students and freshers', situation: 'Every job posting asks for 2 years of experience and you have none.', gain: 'Portfolio and campaign experience to get past that wall.' },
    { who: 'Working professionals', situation: 'You execute marketing tasks, but freeze when asked to build a strategy from scratch.', gain: 'A strategic framework to move from executor to owning the room.' },
    { who: 'Freelancers', situation: 'You win clients on instinct and can’t explain why your work works, so clients push back on rates.', gain: 'The language and system to charge what the work is worth.' },
    { who: 'Entrepreneurs', situation: 'You post, you boost, you try things and nothing compounds.', gain: 'To think like a CMO, not only a person who makes content.' },
  ],
  outcomes: [
    { title: 'Portfolio-ready projects', body: 'Content strategies, content calendars and full campaigns you built yourself, to show in an interview or to a client.' },
    { title: '1:1 mentorship and feedback', body: 'Direct access to Tarun and the team, with feedback on your actual work.' },
    { title: 'Job access and community', body: 'Job and internship support, and access to the TarunSpeaks Jobs Community.' },
  ],
  phases: [
    { label: 'Phase I', weeks: 'Weeks 1 to 4', name: 'Framework reconstruction', focus: 'Unit economics, first-party data and attribution tracking, rebuilt from the ground up.', output: 'A production-ready strategic tracking architecture.' },
    { label: 'Phase II', weeks: 'Weeks 5 to 8', name: 'The acquisition machinery', focus: 'Paid acquisition systems connected to content channels that feed high-intent performance.', output: 'Live distribution stress-tests on real channels.' },
    { label: 'Phase III', weeks: 'Weeks 9 to 12', name: 'System scale and optimisation', focus: 'Lifecycle retention models, product-led loops and the cross-functional management needed to direct execution.', output: 'A custom 90-day execution manual for your venture.' },
  ],
  modules: [
    { name: 'Performance marketing and data foundations', focus: 'Moving past basic platform setups into deep unit economics.', frameworks: ['Advanced attribution modelling', 'First-party data architecture', 'Cohort analysis and LTV forecasting'], output: 'A dashboard that tracks true profitability, not vanity metrics.' },
    { name: 'Content strategy and brand systems', focus: 'Structural storytelling engineered for modern distribution channels.', frameworks: ['The Narrative Hook framework', 'Content supply chain automation', 'Viral distribution mechanics'], output: 'A repeatable content engine that feeds your performance funnels organically.' },
    { name: 'Growth loops and product-led marketing', focus: 'Engineering loops where every user acquired naturally brings in the next.', frameworks: ['Acquisition vs. retention loops', 'Referral mechanics', 'Friction-reduction frameworks'], output: 'A self-sustaining growth model that lowers your reliance on paid media.' },
    { name: 'Marketing operations and leadership', focus: 'Managing the cross-functional machinery required to run an elite growth team.', frameworks: ['Growth team structuring', 'Budget allocation models', 'Tech stack orchestration'], output: 'A 90-day execution blueprint built for your company’s current scale.' },
  ],
  moduleCount: 4,
  tools: ['ChatGPT', 'Google Analytics', 'SEMrush', 'Ahrefs', 'Canva', 'NotJust Analytics', 'SimilarWeb', 'Pingdom', 'Meta Ads', 'HypeAuditor', 'SocialBlade', 'Google Ads', 'Yoast SEO', 'WordPress.com', 'Typeform', 'Copy.ai', 'Bitly', 'Pexels', 'NotebookLM', 'Meta'],
  pricing: {
    price: '₹97,000',
    was: '₹1,50,000',
    note: 'One-time payment, inclusive of all taxes.',
    emi: '0% interest EMI plans for 3, 6, 9 and 12 months, discussed during or after the interview call.',
    includes: [
      '70+ hours of live weekend sessions',
      '30+ hours of AI-powered recorded content',
      '1:1 guidance from Tarun and the team',
      'Access to 12 industry mentor masterclasses',
      'Portfolio projects: content strategies, calendars and campaigns',
      'Job and internship support',
      'TarunSpeaks Jobs Community with verified opportunities',
      'Lifetime access to all course materials',
    ],
    scholarships: [
      { tier: 'Tier 1', score: '85%+', off: '₹7,000' },
      { tier: 'Tier 2', score: '95%+', off: '₹12,000' },
      { tier: 'Tier 3', score: '100%', off: '₹17,000' },
    ],
    scholarshipNote: 'Merit-based, on the eligibility test score.',
    disclaimer: 'Previous achievements do not ensure future results. Securing employment or internships is contingent upon individual qualifications, experience and personal effort.',
  },
  faq: [
    { question: 'What does the application process involve?', answer: 'You fill a short form with your background and goals. Our team calls you within 48 hours for a 15 to 20 minute conversation to understand if the course is the right fit for you right now. If accepted, you receive a confirmation and payment details. Not every applicant is accepted: each cohort is meant to be the right mix of people.' },
    { question: 'Do I need prior experience in marketing?', answer: 'No. The course starts from first principles before building into strategy and execution. We’ve had students who had never run a single ad come out managing full campaigns. What matters more is your commitment and clarity of goal, which is why we have the interview.' },
    { question: 'I work full-time. Can I manage weekend sessions?', answer: 'Yes, that’s exactly what the weekend format is designed for. Live sessions happen only on Saturday and Sunday, typically 2 to 3 hours each. You also get 30 hours of recorded content to catch up at your own pace if you miss a session.' },
    { question: 'What makes this different from a ₹5,000 online course?', answer: 'The cohort size (30 people), the live format, the 1:1 feedback, the application process, and the fact that Tarun has worked with 300+ real brands. You’re not watching videos: you’re building real work with a practitioner in the room, alongside peers who were selected for the same reason you were.' },
    { question: 'Will I get a certificate?', answer: 'Yes. Upon completion you receive a TarunSpeaks certificate you can add to your LinkedIn profile and resume.' },
    { question: 'Is there a scholarship or EMI option?', answer: 'Yes to both. Merit-based scholarships up to ₹17,000 are available based on an eligibility test score. EMI plans at 0% interest are available for 3, 6, 9 and 12 months. Both are discussed during or after your interview call.' },
  ],
  mentors: [
    { name: 'Akshay Gurnani', role: 'Co-founder and former CEO, Schbang' },
    { name: 'Vanshikaa Oberoi', role: 'Founder and Chief Brand Strategist, The Fingerprint Labs' },
    { name: 'Bhawna Sethi', role: 'Founder, Letsinfluence.io' },
    { name: 'Pranita Bajoria', role: '@Mad.AdWoman, 76K+ on Instagram' },
    { name: 'Divyank Jain', role: 'Co-founder, The Wise Idiot' },
    { name: 'Nandikaa Sachdev', role: 'Brand Marketing, Pilgrim; ex-Nua, FCBKinnect' },
    { name: 'Deep Mehta', role: 'Co-founder, Digichefs' },
    { name: 'Apeksha Gupta', role: 'Co-founder, Foldr.studio' },
    { name: 'Piyush Kukreja', role: 'Podcast host and CEO, Piyush Kukreja Digital' },
    { name: 'Neel Mehra', role: 'Advisor-in-Chief, Avinser Advisory' },
    { name: 'Arpit Soni', role: 'Creative Director, Google, Disney+ Hotstar' },
    { name: 'Rishi Nagar', role: 'Founder and CEO, SuperShyft' },
  ],
  testimonials: [
    { quote: 'All students, freshers, small and medium size business owners and anyone interested in entering the digital marketing field, go ahead and take this course. His sessions are not only informative but also very power-packed. You will not regret it at all.', name: 'Ravi', org: 'Ad Factors PR' },
    { quote: 'It was all worth it. I would really recommend this course for all those who want to pursue or learn digital marketing. Anyone can join this course: businessmen, homemakers, students etc.', name: 'Ritika', org: 'Roongta Capital' },
    { quote: 'All sessions were interactive with insightful knowledge. Every topic was explained with great examples that one could easily understand. It’s an incredible course to kickstart your career in Digital Marketing.', name: 'Fenil', org: 'White Rivers Media' },
  ],
  alumniWork: ['Nykaa', 'ICICI Bank', 'ITC', 'Disney+ Hotstar', 'White Rivers Media', 'Pilgrim'],
  batchesCompleted: 13, // live page hero: "13 Batches Completed"
  syllabusUrl: 'https://rmdm.tarunspeaks.in/syllabus.pdf',
  why: {
    lead: 'Most courses teach marketing like it’s a textbook subject. We teach it like it’s a mindset: live, practical and built for execution.',
    body: 'Every session is 100% live, every concept is applied and every learner is guided personally. When you start doing, clarity turns into capability, and capability becomes your career.',
    pillars: ['Built by a practitioner', 'Powered by community', 'Designed for doers'],
  },
  hours: { total: 100, live: 70, recorded: 30 }, // syllabus p.8: a 100-hour program, 70 live + 30 recorded
  stages: [
    { name: 'Build your marketing foundation', lead: 'Understand the real principles behind great marketing and branding.', learn: ['What marketing really means, beyond buzzwords', '4Ps of marketing and the different types', 'The power of branding: colours, fonts, positioning', 'Build your own brand name, logo and tagline', 'Copywriting basics and design principles that convert'], end: 'You think like a strategist and create like a designer.' },
    { name: 'Master organic growth', lead: 'Learn how to grow using content, social media and storytelling.', learn: ['Instagram, Facebook and LinkedIn content strategies', 'Reels, Stories, Lives, Posts and platform algorithms', 'Influencer marketing, from strategy to execution', 'Video marketing: tools, frameworks and formats', 'Moment marketing and content repurposing', 'Social media tools and platform comparison'], end: 'You publish with confidence and consistency.' },
    { name: 'Run performance-driven campaigns', lead: 'Understand how to use paid marketing to reach, retarget and convert.', learn: ['SEO and SEM fundamentals: on-page, off-page, tools', 'Google Ads campaign creation', 'Paid ads on Facebook and Instagram', 'A/B testing, audience targeting and high-converting ad copy', 'Performance marketing metrics and dashboards'], end: 'You turn content into clicks, and clicks into results.' },
    { name: 'Control the conversation', lead: 'Master reputation management and content distribution strategy.', learn: ['Social listening vs monitoring', 'Tools like Brand24 and Google Alerts', 'Sentiment analysis and crisis response', 'Distributing content effectively, organic and paid', 'Funnel-based distribution systems', 'Creating repeatable visibility systems'], end: 'You have a full content strategy and a reputation game plan.' },
    { name: 'Go AI-first', lead: 'Integrate AI tools, scale content, and build your brand or agency.', learn: ['Using AI tools like ChatGPT and NotebookLM', 'Designing an AI-powered content engine', 'Creating your own personal brand strategy', 'Launching a lean, AI-first agency', 'Client outreach, proposal creation and landing pages', 'Turning followers into clients or career leads'], end: 'You have built your brand, your workflow and your confidence.' },
  ],
  outline: ['Branding and its significance', 'Marketing and its types', 'Introduction to digital marketing', 'Video marketing', 'Influencer marketing', 'Design fundamentals', 'Social media marketing I', 'Copy fundamentals', 'Moment marketing', 'Paid and performance marketing', 'Social listening and online reputation management', 'Content distribution strategy', 'AI-led strategy', 'Building a personal brand', '7 guest lecture sessions', 'Create an agency using AI', 'Bonus session: AI-powered content engine', 'Social media marketing II', 'SEO and SEM'],
  instructor: {
    name: 'Tarun Makhija',
    line: 'A marketing practitioner, not only a trainer. Chief Educator and CEO of TarunSpeaks, and co-founder of Big Mouth Digital & Media.',
    recognition: ['BW Marketing 30 Under 30, 2023', 'Unacademy Top 50 Educators in India (ranked 38th)', 'Top 50 Upcoming Podcasters in India, 2021'],
  },
} as const)

// The current batch, edited from the admin panel (Website > TarunSpeaks > rmdmCohort) as seats fill.
// Every value here must be real. A blank value hides its element on the course page: no countdown without a
// real deadline, no "seats left" without a real count. seatsTotal (30) and scholarshipsTotal (10) are from the
// syllabus (p.2 "30 exclusive seats", p.22 "10 deserving learners").
export type RmdmCohort = {
  batch: string // e.g. "Batch 15"
  startDate: string // YYYY-MM-DD (IST)
  applyBy: string // YYYY-MM-DD or YYYY-MM-DDTHH:mm (IST); applications close at the end of that day if no time
  seatsTotal: number
  seatsTaken: number | null
  scholarshipsTotal: number
  scholarshipsLeft: number | null
}
export const rmdmCohort: RmdmCohort = cmsDoc('rmdmCohort', {
  batch: '',
  startDate: '2027-01-11', // revised start date, confirmed by the owner on 12 Dec 2026
  applyBy: '',
  seatsTotal: 30,
  seatsTaken: null,
  scholarshipsTotal: 10,
  scholarshipsLeft: null,
} as RmdmCohort)

// Images extracted from the syllabus PDF into public/images/rmdm (Dec 2026).
export const rmdmImages = {
  mentor: (name: string) => `/images/rmdm/mentors/${slugify(name)}.webp`,
  alumnus: (name: string) => `/images/rmdm/alumni/${slugify(name)}.webp`,
  alumniWork: (name: string) => `/images/rmdm/alumni-work/${slugify(name)}.webp`,
  // Tool logos: from the syllabus (p.18), Simple Icons (CC0) and each company's own site icon. Paths under /images/rmdm/tools.
  toolLogos: {
    ChatGPT: 'chatgpt.webp', 'Google Analytics': 'google-analytics.webp', 'NotJust Analytics': 'notjust-analytics.webp', SimilarWeb: 'similarweb.webp',
    'Meta Ads': 'meta.webp', HypeAuditor: 'hypeauditor.webp', 'Google Ads': 'google-ads.webp', Pexels: 'pexels.webp', SEMrush: 'semrush.svg',
    Ahrefs: 'ahrefs.webp', Canva: 'canva.webp', Pingdom: 'pingdom.svg', SocialBlade: 'socialblade.svg', 'Yoast SEO': 'yoast.webp',
    'WordPress.com': 'wordpress.svg', Typeform: 'typeform.svg', 'Copy.ai': 'copy-ai.webp', Bitly: 'bitly.svg', NotebookLM: 'notebooklm.svg',
  } as Record<string, string>,
  // Recognition, cropped to each mark from the syllabus p.4; wording from the same page.
  awards: [
    { src: '/images/rmdm/awards/bw-mark.webp', w: 536, h: 92, title: 'Marketing 30 Under 30', by: 'BW Businessworld, 2023' },
    { src: '/images/rmdm/awards/unacademy-mark.webp', w: 284, h: 192, title: 'Top 50 Educators in India', by: 'Graphy by Unacademy, ranked 38th, 2021' },
    { src: '/images/rmdm/awards/spotify-mark.webp', w: 244, h: 184, title: 'Voice of Anchor', by: 'Spotify' },
  ],
}

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
