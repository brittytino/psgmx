// Prints a sign-in code for someone already on the roster. For the server's
// operator, when email does not work.
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
const email = process.argv[2]?.trim().toLowerCase()
if (!email) {
  console.error('Usage: login-code EMAIL')
  process.exit(2)
}
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

const roster = await fetch(`${SUPABASE_URL}/rest/v1/whitelist_email_aliases?select=email&email=eq.${encodeURIComponent(email)}`, { headers })
const rows = await roster.json()
if (!roster.ok || !rows.length) {
  console.error(roster.ok ? `${email} is not on the roster.` : `The database answered: ${JSON.stringify(rows)}`)
  process.exit(1)
}
// Fails harmlessly when the account exists already.
await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, { method: 'POST', headers, body: JSON.stringify({ email, email_confirm: true }) })
const answer = await fetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, { method: 'POST', headers, body: JSON.stringify({ type: 'magiclink', email }) })
const link = await answer.json()
if (!answer.ok) {
  console.error(`The auth server answered: ${JSON.stringify(link)}`)
  process.exit(1)
}
console.log(link.email_otp ?? link.properties?.email_otp)
