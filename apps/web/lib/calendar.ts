export interface CalendarEvent { id: string; title: string; at: string; minutes?: number; place?: string | null; details?: string }

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '')
const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

/** A calendar file (RFC 5545) with a reminder two hours before each event. */
export function calendarFile(events: CalendarEvent[], now = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Placement Platform//EN', ...events.flatMap((event) => {
    const start = new Date(event.at)
    return [
      'BEGIN:VEVENT', `UID:${event.id}@placement-platform`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(new Date(start.getTime() + (event.minutes ?? 60) * 60_000))}`, `SUMMARY:${escape(event.title)}`,
      ...(event.place ? [`LOCATION:${escape(event.place)}`] : []), ...(event.details ? [`DESCRIPTION:${escape(event.details)}`] : []),
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(event.title)}`, 'TRIGGER:-PT2H', 'END:VALARM', 'END:VEVENT',
    ]
  }), 'END:VCALENDAR']
  // Lines may hold 75 bytes; longer ones continue after a space.
  const encoder = new TextEncoder()
  return lines.map((line) => {
    const parts: string[] = []
    let part = ''
    for (const character of line) {
      if (encoder.encode(part + character).length > 73) { parts.push(part); part = '' }
      part += character
    }
    return [...parts, part].join('\r\n ')
  }).join('\r\n') + '\r\n'
}

export function downloadCalendar(filename: string, events: CalendarEvent[]) {
  const url = URL.createObjectURL(new Blob([calendarFile(events)], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
