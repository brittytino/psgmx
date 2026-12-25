import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

const VERSION = 'v1'

function encryptionKey(): Buffer | null {
  const secret = process.env.APP_ENCRYPTION_KEY?.trim()
  if (!secret || secret.length < 32) return null
  return createHash('sha256').update(secret).digest()
}

export const canStoreSecrets = () => encryptionKey() !== null

/** AES-256-GCM. The field name is authenticated, so values cannot be swapped between fields. */
export function encryptValue(field: string, value: string): string {
  const key = encryptionKey()
  if (!key) throw new Error('APP_ENCRYPTION_KEY must be set (at least 32 characters) before settings can be saved here.')
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(Buffer.from(field))
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return [VERSION, iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join('.')
}

/** Null when the value cannot be read, for example after APP_ENCRYPTION_KEY changed. */
export function decryptValue(field: string, stored: string): string | null {
  const key = encryptionKey()
  const [version, iv, tag, data] = stored.split('.')
  if (!key || version !== VERSION || !iv || !tag || data === undefined) return null
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'))
    decipher.setAAD(Buffer.from(field))
    decipher.setAuthTag(Buffer.from(tag, 'base64url'))
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}
