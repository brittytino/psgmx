const TITLES = /^(dr|prof|professor|mr|mrs|ms|miss|er|shri|smt)\.?$/i

/** What to call someone: "Asha" for Asha Verma, but "Dr. Anand Rao" keeps the whole name. */
export function greetingName(name: string): string {
  const words = name.trim().split(/\s+/)
  return words.length > 1 && !TITLES.test(words[0]) ? words[0] : words.join(' ')
}
