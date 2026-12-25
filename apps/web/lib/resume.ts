export interface ResumeEntry { title: string; place: string; dates: string; link: string; points: string }
export interface Resume {
  name: string
  headline: string
  email: string
  phone: string
  city: string
  links: string[]
  summary: string
  education: ResumeEntry[]
  skills: Array<{ group: string; items: string }>
  projects: ResumeEntry[]
  experience: ResumeEntry[]
  achievements: string
}

export const emptyEntry = (): ResumeEntry => ({ title: '', place: '', dates: '', link: '', points: '' })
export const emptyResume = (): Resume => ({
  name: '', headline: '', email: '', phone: '', city: '', links: [], summary: '', education: [], skills: [], projects: [], experience: [], achievements: '',
})

const text = (value: unknown, max = 2000) => (typeof value === 'string' ? value.slice(0, max) : '')
const list = (value: unknown) => (Array.isArray(value) ? value.slice(0, 12) : []) as Array<Record<string, unknown> | null>
const entries = (value: unknown): ResumeEntry[] => list(value).map((entry) => ({
  title: text(entry?.title, 200), place: text(entry?.place, 200), dates: text(entry?.dates, 60), link: text(entry?.link, 300), points: text(entry?.points),
}))

/** Reads a stored resume; missing or damaged parts become empty. */
export function readResume(stored: unknown): Resume {
  const from = (stored && typeof stored === 'object' ? stored : {}) as Record<string, unknown>
  return {
    name: text(from.name, 120), headline: text(from.headline, 160), email: text(from.email, 200), phone: text(from.phone, 40), city: text(from.city, 120),
    links: list(from.links).map((link) => text(link, 300)).filter(Boolean), summary: text(from.summary),
    education: entries(from.education), projects: entries(from.projects), experience: entries(from.experience),
    skills: list(from.skills).map((skill) => ({ group: text(skill?.group, 60), items: text(skill?.items, 400) })), achievements: text(from.achievements),
  }
}

export const lines = (value: string) => value.split('\n').map((line) => line.replace(/^[\s•*-]+/, '').trim()).filter(Boolean)

/** A link as people write it on paper: github.com/asha. */
export const shortLink = (link: string) => link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
/** Only web addresses become links; anything else stays text. */
export const safeLink = (link: string): string | undefined => {
  const url = /^https?:\/\//i.test(link) ? link : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(link) ? `https://${link}` : ''
  return url || undefined
}

const VERBS = /^(built|made|wrote|designed|created|developed|led|reduced|improved|increased|fixed|tested|deployed|automated|added|organi[sz]ed|won|taught|trained|managed|analy[sz]ed|implemented|integrated|migrated|optimi[sz]ed|launched|researched|collected|planned|ran|set up|solved|cut|saved|handled|supported|published|presented|coordinated|mentored|documented|worked|used|learned|connected|replaced|introduced|secured|configured|refactored|contributed|collaborated|measured|modelled|modeled|trained|scraped|processed|visuali[sz]ed|tracked)\b/i

export interface Check { id: string; label: string; done: boolean; hint: string }

/** The things recruiters and screening software look for on a first resume. */
export function checkResume(resume: Resume): Check[] {
  const points = [...resume.projects, ...resume.experience].flatMap((entry) => lines(entry.points))
  const words = [resume.summary, resume.achievements, ...points, ...resume.skills.map((skill) => skill.items)].join(' ').split(/\s+/).filter(Boolean).length
  return [
    { id: 'contact', label: 'Name, email and phone', done: Boolean(resume.name && /@/.test(resume.email) && resume.phone.replace(/\D/g, '').length >= 7), hint: 'A recruiter must be able to reach you.' },
    { id: 'link', label: 'A link to your work', done: resume.links.some((link) => safeLink(link)), hint: 'Add your GitHub, LinkedIn or a website.' },
    { id: 'education', label: 'Education with years and marks', done: resume.education.some((entry) => entry.title && entry.place && /\d{4}/.test(entry.dates)), hint: 'Start with your latest course.' },
    { id: 'skills', label: 'At least six skills, in groups', done: resume.skills.flatMap((skill) => skill.items.split(',')).filter((item) => item.trim()).length >= 6, hint: 'For example Languages: Java, Python, SQL. Use the words from the job description, and only what you can explain.' },
    { id: 'projects', label: 'Two projects or jobs, each with two points', done: [...resume.projects, ...resume.experience].filter((entry) => entry.title && lines(entry.points).length >= 2).length >= 2, hint: 'Say what you built, with what, and what came out of it.' },
    { id: 'verbs', label: 'Points start with what you did', done: points.length > 0 && points.filter((point) => VERBS.test(point)).length >= points.length * 0.7, hint: 'Begin with a word like Built, Wrote, Tested or Reduced, not “I was responsible for”.' },
    { id: 'numbers', label: 'At least one number', done: points.some((point) => /\d/.test(point)) || /\d/.test(resume.achievements), hint: 'Users, records, seconds saved, rank: a number is remembered.' },
    { id: 'length', label: 'Fits on one page', done: words >= 60 && words <= 480, hint: words > 480 ? 'Too long for a first resume. Keep your best points.' : 'Still short. Add projects and points.' },
  ]
}
