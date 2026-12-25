import { lines, safeLink, shortLink, type Resume, type ResumeEntry } from '@/lib/resume'

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-[1.1em]"><h3 className="border-b border-black pb-[.15em] font-sans text-[1.08em] font-bold">{title}</h3><div className="mt-[.45em] space-y-[.6em]">{children}</div></section>
)

const Link = ({ to }: { to: string }) => (safeLink(to) ? <a href={safeLink(to)} target="_blank" rel="noreferrer">{shortLink(to)}</a> : <>{to}</>)

function Entry({ entry }: { entry: ResumeEntry }) {
  const points = lines(entry.points)
  return (
    <div className="break-inside-avoid">
      <div className="flex justify-between gap-[1em]"><p className="min-w-0"><strong>{entry.title}</strong>{entry.place && `, ${entry.place}`}</p>{entry.dates && <p className="shrink-0">{entry.dates}</p>}</div>
      {entry.link && <p><Link to={entry.link} /></p>}
      {points.length > 0 && <ul className="ml-[1.2em] mt-[.15em] list-disc">{points.map((point, index) => <li key={index}>{point}</li>)}</ul>}
    </div>
  )
}

/**
 * The printed page: one column, real text, plain headings. Screening software
 * reads that without mistakes. Everything scales with the font size.
 */
export function ResumeSheet({ resume, className = '' }: { resume: Resume; className?: string }) {
  const filled = (entries: ResumeEntry[]) => entries.filter((entry) => entry.title.trim())
  const contact = [resume.email, resume.phone, resume.city].filter(Boolean)
  const skills = resume.skills.filter((skill) => skill.items.trim())
  const blocks: Array<[string, ResumeEntry[]]> = [['Education', filled(resume.education)], ['Projects', filled(resume.projects)], ['Experience', filled(resume.experience)]]
  return (
    <article className={`resume-sheet break-words bg-white font-sans leading-[1.42] text-black ${className}`}>
      <header className="text-center">
        <h2 className="font-sans text-[2em] font-bold leading-tight text-black">{resume.name || 'Your name'}</h2>
        {resume.headline && <p className="text-[1.05em]">{resume.headline}</p>}
        <p>{contact.join(' | ')}</p>
        {resume.links.length > 0 && <p>{resume.links.map((link, index) => <span key={index}>{index > 0 && ' | '}<Link to={link} /></span>)}</p>}
      </header>
      {resume.summary.trim() && <Section title="Summary"><p>{resume.summary}</p></Section>}
      {blocks.slice(0, 1).map(([title, entries]) => entries.length > 0 && <Section key={title} title={title}>{entries.map((entry, index) => <Entry key={index} entry={entry} />)}</Section>)}
      {skills.length > 0 && <Section title="Skills"><div>{skills.map((skill, index) => <p key={index}>{skill.group && <strong>{skill.group}: </strong>}{skill.items}</p>)}</div></Section>}
      {blocks.slice(1).map(([title, entries]) => entries.length > 0 && <Section key={title} title={title}>{entries.map((entry, index) => <Entry key={index} entry={entry} />)}</Section>)}
      {lines(resume.achievements).length > 0 && <Section title="Achievements"><ul className="ml-[1.2em] list-disc">{lines(resume.achievements).map((line, index) => <li key={index}>{line}</li>)}</ul></Section>}
    </article>
  )
}

/** Prints only the sheet; the browser's print dialog can save it as a PDF. */
export function printResume(name: string) {
  const title = document.title
  document.title = `${name || 'Resume'} - Resume` // becomes the file name
  document.documentElement.classList.add('printing-resume')
  window.addEventListener('afterprint', () => {
    document.title = title
    document.documentElement.classList.remove('printing-resume')
  }, { once: true })
  window.print()
}
