import nodemailer from 'nodemailer'
import { Resend } from 'resend'
import { appUrl } from '@/lib/env'
import { getIntegrations } from '@/lib/integrations/server'
import { getSettings } from '@/lib/settings/server'
import type { OrgSettings } from '@/lib/settings/schema'
import { emailLayout, escapeHtml } from './layout'

interface Message {
  to: string
  subject: string
  html: string
  text: string
}

export class EmailNotConfiguredError extends Error {
  constructor() {
    super('Email is not configured. Add an SMTP server under Admin > Integrations or in the environment.')
    this.name = 'EmailNotConfiguredError'
  }
}

/** Development only: print emails instead of sending them. */
const printsEmails = () => process.env.EMAIL_TRANSPORT === 'console' && process.env.NODE_ENV !== 'production'

export async function isEmailConfigured(): Promise<boolean> {
  const config = await getIntegrations()
  return printsEmails() || Boolean(config.smtp_host || config.resend_api_key)
}

/** Throws when the message could not be handed over. */
export async function sendEmail(message: Message): Promise<void> {
  if (printsEmails()) {
    console.info(`[email] to ${message.to}: ${message.subject}\n${message.text}`)
    return
  }
  const [config, settings] = await Promise.all([getIntegrations(), getSettings()])
  const address = config.email_from || (config.smtp_user.includes('@') ? config.smtp_user : '')
  const name = settings.messages.email_from_name || settings.branding.app_name
  // Accept both "placements@college.edu" and "Placements <placements@college.edu>".
  const from = address.includes('<') ? address : { name, address }

  if (config.smtp_host) {
    if (!address) throw new Error('Set a sender address for outgoing email.')
    const port = Number(config.smtp_port) || 587
    const transport = nodemailer.createTransport({
      host: config.smtp_host,
      port,
      secure: port === 465,
      auth: config.smtp_user ? { user: config.smtp_user, pass: config.smtp_password } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })
    await transport.sendMail({ ...message, from })
    return
  }
  if (config.resend_api_key) {
    if (!address) throw new Error('Set a sender address for outgoing email.')
    const { error } = await new Resend(config.resend_api_key).emails.send({
      ...message,
      from: typeof from === 'string' ? from : `${from.name} <${from.address}>`,
    })
    if (error) throw new Error(error.message)
    return
  }
  throw new EmailNotConfiguredError()
}

const signature = (settings: OrgSettings) =>
  settings.messages.email_signature
  || [settings.institution.name, settings.institution.department].filter(Boolean).join(' · ')

export async function sendOtpEmail(to: string, code: string): Promise<void> {
  const settings = await getSettings()
  const app = settings.branding.app_name
  await sendEmail({
    to,
    subject: `${code} is your ${app} sign-in code`,
    text: `Your ${app} sign-in code is ${code}. It is valid for 10 minutes and works once.\n\nNever share this code. If you did not ask for it, ignore this email.\n\n${signature(settings)}`,
    html: emailLayout(settings, {
      title: 'Your sign-in code',
      body: `
        <p style="margin:0 0 20px">Enter this code on the sign-in page:</p>
        <p style="margin:0 0 20px;padding:20px;border-radius:12px;background:#f4f4f5;text-align:center;font:700 34px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.25em">${escapeHtml(code)}</p>
        <p style="margin:0">It is valid for 10 minutes and works once. Never share it: nobody from the placement team will ask for it.</p>`,
      footer: `${escapeHtml(signature(settings))}<br>If you did not ask for this code, ignore this email.`,
    }),
  })
}

export async function sendWelcomeEmail(to: string, name: string): Promise<void> {
  const settings = await getSettings()
  const app = settings.branding.app_name
  const link = `${appUrl()}/login`
  await sendEmail({
    to,
    subject: `Welcome to ${app}`,
    text: `Hello ${name},\n\nYou have been added to ${app}. Sign in at ${link} with this email address (${to}); you will receive a six-digit code.\n\n${signature(settings)}`,
    html: emailLayout(settings, {
      title: `Welcome, ${escapeHtml(name)}`,
      body: `
        <p style="margin:0 0 20px">You have been added to ${escapeHtml(app)}. Sign in with this email address (${escapeHtml(to)}); you will receive a six-digit code.</p>
        <p style="margin:0"><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:${settings.branding.primary_color};color:#fff;font-weight:600;text-decoration:none">Sign in</a></p>`,
      footer: escapeHtml(signature(settings)),
    }),
  })
}
