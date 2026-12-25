/** Dates as people here write them; the browser's own language decides the format. */
export const formatDate = (value: string | Date) => new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' })
export const formatDateTime = (value: string | Date) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

/** A calendar day (YYYY-MM-DD) without time zone shifts. */
export const formatDay = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

const pad = (value: number) => String(value).padStart(2, '0')

/** Today as YYYY-MM-DD where the user is. `toISOString()` would give yesterday until 5:30 in India. */
export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** For `<input type="datetime-local">`. */
export const toDateTimeInput = (value: string | Date) => {
  const date = new Date(value)
  return `${localDay(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
