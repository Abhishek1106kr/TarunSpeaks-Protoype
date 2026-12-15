import { cmsDoc } from './cms'

// Policy pages: /terms, /refund-policy, /privacy-policy, /delivery-policy. Edited in the admin (Website > Policies).
// Sources: the policies published on tarunmakhija.in until the site moved (refund_policy, privacy-policy,
// shipping_policy; archived copies of Jul and Sep 2026), updated to describe what this site actually does
// (forms, accounts, Razorpay and Topmate checkout, the services listed below). The refund and cancellation terms
// are the published ones, unchanged. Have these reviewed before relying on them; they are not legal advice.
//
// Body format: each string is a paragraph; a string starting with "- " is a bullet point.

export type LegalSection = { heading: string; body: string[] }
export type LegalDoc = { title: string; summary: string; updated: string; intro: string[]; sections: LegalSection[] }

const operator = 'Tarun Makhija (TarunSpeaks)'
const address = '2nd Floor, AIC-NMIMS, Vile Parle West, Mumbai 400056, India'
const contactLine = 'Email teamtarunspeaks@gmail.com or call +91 97702 23646 (Monday to Friday, 11:00 to 18:00 IST).'

export const refundPolicy: LegalDoc = cmsDoc('legalRefund', {
  title: 'Refund and cancellation policy',
  summary: 'How to cancel a course or service you bought, and how refunds are paid.',
  updated: '2026-12-14',
  intro: [`This policy explains how you can cancel, or ask for a refund on, a course or service you bought from ${operator}, on tarunspeaks.in or through Tarun Makhija's booking page on Topmate.`],
  sections: [
    {
      heading: 'Cancellations',
      body: ['- A cancellation is considered only if you ask for it within 1 day of placing your order.', 'To ask, write to teamtarunspeaks@gmail.com from the email address you used to pay, with your name, the course and the payment or order ID.'],
    },
    {
      heading: 'Refunds',
      body: ['- When a refund is approved by TarunSpeaks, it is credited to your original payment method within 14 days.', '- Refunds are made in Indian rupees, to the same card, UPI ID, bank account or wallet you paid with.'],
    },
    {
      heading: 'Discount codes',
      body: ['If you paid with a discount or scholarship code, the refund is the amount you actually paid. The code is not refunded as cash.'],
    },
    { heading: 'Questions', body: [contactLine] },
  ],
})

export const termsOfUse: LegalDoc = cmsDoc('legalTerms', {
  title: 'Terms and conditions',
  summary: 'The terms for using tarunspeaks.in and buying a course or service.',
  updated: '2026-12-14',
  intro: [
    `tarunspeaks.in is run by ${operator}, ${address} ("TarunSpeaks", "we", "us"). By using this website, creating an account or buying a course or service, you agree to these terms and to our Privacy policy and Refund and cancellation policy.`,
  ],
  sections: [
    {
      heading: 'What we offer',
      body: ['TarunSpeaks offers corporate training, keynotes, consulting and live online courses. Each course page states its schedule, format, start date, number of seats and price. Those details are part of what you buy.'],
    },
    {
      heading: 'Courses and enrolment',
      body: [
        '- Your seat is confirmed once your payment succeeds. Seats are limited and are given in the order payments are completed.',
        '- Live courses are taught live online. Where a course page says there are no recordings, sessions are not recorded and are not shared afterwards.',
        '- Joining links and course materials are for you alone. Please do not share them, or record, copy or redistribute sessions or materials.',
        '- If we have to change a session date or time, we will tell you by email as early as we can.',
      ],
    },
    {
      heading: 'Prices and payment',
      body: [
        '- Prices are in Indian rupees and are as shown on the course page at the time you pay.',
        '- Payments on this website are processed by Razorpay. Payments through Topmate are processed on Topmate. We never see or store your full card, UPI or bank details.',
        '- Topmate may add its own platform fee at its checkout. This website adds none.',
      ],
    },
    {
      heading: 'Discount and scholarship codes',
      body: [
        '- A code works only on the course it was issued for, and only one code can be used per order.',
        '- A code sent to a named person works only with that person\'s email address.',
        '- Codes may have an expiry date or a limited number of uses, have no cash value, and cannot be exchanged or transferred.',
      ],
    },
    { heading: 'Cancellations and refunds', body: ['Cancellations and refunds follow our Refund and cancellation policy.'] },
    {
      heading: 'Your account',
      body: ['If you create an account, keep your password private and tell us straight away if you think someone else has used it. You are responsible for activity on your account.'],
    },
    {
      heading: 'Behaviour in sessions',
      body: ['Please treat other participants and the instructor with respect. We may remove anyone who disrupts a session, harasses others or breaks these terms, without a refund.'],
    },
    {
      heading: 'Content and intellectual property',
      body: ['The content of this website and of our courses, including text, videos, slides, templates and frameworks, belongs to TarunSpeaks or its licensors. You may use course materials for your own learning only.'],
    },
    {
      heading: 'Results',
      body: ['Our courses and programmes teach skills and methods. What you achieve depends on how you apply them, so we do not promise any particular result, income, job or following.'],
    },
    {
      heading: 'Other websites',
      body: ['This website links to other services, such as Topmate, Razorpay, WhatsApp and social networks. Their own terms and privacy policies apply when you use them.'],
    },
    {
      heading: 'Liability',
      body: ['To the extent the law allows, our total liability for any claim about a course or service is limited to the amount you paid for it. We are not liable for indirect or consequential loss.'],
    },
    {
      heading: 'Law and disputes',
      body: ['These terms are governed by the laws of India. Disputes are subject to the courts at Mumbai, Maharashtra. Please contact us first: most issues can be settled by a conversation.'],
    },
    { heading: 'Changes to these terms', body: ['We may update these terms. The date at the top shows the latest version, and the version in force when you paid applies to that purchase.'] },
    { heading: 'Contact', body: [`${operator}, ${address}.`, contactLine] },
  ],
})

export const privacyPolicy: LegalDoc = cmsDoc('legalPrivacy', {
  title: 'Privacy policy',
  summary: 'What personal data this website collects, why, who processes it, and your rights.',
  updated: '2026-12-14',
  intro: [
    `This policy explains how ${operator} ("TarunSpeaks", "we", "us") collects and uses your personal data when you use tarunspeaks.in or tarunmakhija.in, send an enquiry, create an account or buy a course. We process personal data under India's Digital Personal Data Protection Act, 2023 and other applicable law.`,
    'You can browse this website without giving us any personal data.',
  ],
  sections: [
    {
      heading: 'What we collect',
      body: [
        '- Enquiries and consultation requests: your name, work email, organisation, role, phone number, and what you tell us in the form.',
        '- Course checkout: your name, email, phone number, the course, and any discount code you enter.',
        '- Accounts: your name, email and password (stored only as a secure hash by our sign-in provider), or your Google name and email if you sign in with Google.',
        '- Payments: the payment ID, amount and status from Razorpay. We never receive your full card, UPI or bank details.',
      ],
    },
    {
      heading: 'How we use it',
      body: [
        '- To reply to your enquiry or arrange the call you asked for.',
        '- To enrol you in a course, send joining details and confirm your payment.',
        '- To check discount codes, prevent fraud, and keep records the law requires, such as tax records.',
        '- To tell you about courses and offers, only where you have agreed. You can opt out at any time.',
      ],
    },
    {
      heading: 'Who processes it for us',
      body: [
        'We use these service providers to run the website. Each handles your data only to provide its service:',
        '- Vercel (website hosting) and Supabase (database and sign-in).',
        '- Razorpay (payments on this website). Topmate runs its own checkout and privacy policy when you book through Topmate.',
        '- Resend (sending emails), Google (if you choose Google sign-in) and WhatsApp (if you message us there).',
        '- Google Analytics, to count visits and see which pages people use.',
        'Some of these providers store or process data outside India. We do not sell your personal data.',
      ],
    },
    {
      heading: 'Cookies and storage in your browser',
      body: [
        '- Sign-in cookies, to keep you signed in to your account.',
        '- A small note in your browser that remembers if you closed the message bar at the top of the page.',
        '- Google Analytics cookies, to count visits and see which pages and steps people use. They record pages visited, the device type and an approximate location. We never send your name, email, phone or messages to Google Analytics.',
        'We do not use advertising cookies. You can block analytics cookies in your browser settings, or with Google\'s opt-out add-on, and the site keeps working.',
      ],
    },
    {
      heading: 'How long we keep it',
      body: ['We keep enquiry and course records for as long as we need them to serve you, and payment records for as long as tax and accounting law requires. You can ask us to delete the rest.'],
    },
    {
      heading: 'Your rights',
      body: [
        'You can ask to see the personal data we hold about you, correct or update it, have it erased, or withdraw your consent to marketing. Write to the Grievance Officer below. We reply within the time the law requires.',
        'We will never ask you for your card PIN, OTP or banking password. If someone claiming to be TarunSpeaks asks for these, do not share them and report it to the police.',
      ],
    },
    { heading: 'Security', body: ['We use reasonable security practices, including encrypted connections (HTTPS) and restricted access to our records. No method of sending data over the internet is completely secure.'] },
    { heading: 'Changes to this policy', body: ['We may update this policy. The date at the top shows the latest version. We will tell you about significant changes where the law requires.'] },
    { heading: 'Grievance Officer', body: ['Tarun Makhija, Founder, TarunSpeaks', address, contactLine] },
  ],
})

export const deliveryPolicy: LegalDoc = cmsDoc('legalDelivery', {
  title: 'Delivery policy',
  summary: 'How courses and services are delivered. We do not ship physical goods.',
  updated: '2026-12-14',
  intro: ['TarunSpeaks sells courses and services, not physical goods, so nothing is shipped by courier or post.'],
  sections: [
    {
      heading: 'Live online courses',
      body: [
        '- Your seat is confirmed on screen as soon as your payment succeeds.',
        '- The team sends your joining details to the email address you used at checkout before the course starts.',
        '- Sessions are taught live online, on the dates shown on the course page.',
      ],
    },
    { heading: 'Training, keynotes and consulting', body: ['These are delivered on the dates, at the places and in the format agreed with you in writing before the engagement.'] },
    { heading: 'Not received your details?', body: ['Check your spam folder first, then contact us.', contactLine] },
  ],
})

export const legalPages = [
  { path: '/terms', doc: termsOfUse },
  { path: '/refund-policy', doc: refundPolicy },
  { path: '/privacy-policy', doc: privacyPolicy },
  { path: '/delivery-policy', doc: deliveryPolicy },
] as const
