// Starts the web server's recurring jobs. Times are in the TZ of the container.
const { WEB_URL = 'http://web:3000', CRON_SECRET, TZ = 'UTC' } = process.env

const JOBS = [
  { name: 'push', due: () => true, quiet: true },
  { name: 'daily-reminder', due: (t) => t.hour === 18 && t.minute === 45 },
  { name: 'daily-maintenance', due: (t) => t.hour === 0 && t.minute === 5 },
  { name: 'sync-leetcode', due: (t) => t.hour % 6 === 2 && t.minute === 20 },
  { name: 'knowledge-review', due: (t) => t.weekday === 'Mon' && t.hour === 9 && t.minute === 0 },
  { name: 'freshness', due: (t) => t.weekday === 'Sun' && t.hour === 10 && t.minute === 0 },
  { name: 'mock-test-auto', due: (t) => ['Mon', 'Thu'].includes(t.weekday) && t.hour === 9 && t.minute === 30 },
]

const clock = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
const now = () => {
  const parts = Object.fromEntries(clock.formatToParts(new Date()).map(({ type, value }) => [type, value]))
  return { weekday: parts.weekday, hour: Number(parts.hour), minute: Number(parts.minute) }
}

async function run(name, quiet = false) {
  const started = Date.now()
  try {
    const response = await fetch(`${WEB_URL}/api/cron/${name}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
      signal: AbortSignal.timeout(280_000),
    })
    const body = (await response.text()).slice(0, 500)
    if (!quiet || !response.ok) console.log(`${new Date().toISOString()} ${name}: HTTP ${response.status} after ${Date.now() - started} ms ${body}`)
    return response.ok
  } catch (error) {
    console.error(`${new Date().toISOString()} ${name}: ${error.cause?.message ?? error.message}`)
    return false
  }
}

const only = process.argv[2]
if (only) {
  if (!JOBS.some((job) => job.name === only)) {
    console.error(`Unknown job. Use one of: ${JOBS.map((job) => job.name).join(', ')}`)
    process.exit(2)
  }
  process.exit((await run(only)) ? 0 : 1)
}

for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => process.exit(0))
console.log(`Scheduler started, time zone ${TZ}`)
let last = ''
setInterval(() => {
  const time = now()
  const minute = `${time.weekday} ${time.hour}:${time.minute}`
  if (minute === last) return
  last = minute
  for (const job of JOBS) if (job.due(time)) void run(job.name, job.quiet)
}, 15_000)
