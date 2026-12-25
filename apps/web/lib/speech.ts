import { getIntegrations } from '@/lib/integrations/server'

const DEFAULT_URL = 'https://router.huggingface.co/hf-inference/models/openai/whisper-large-v3-turbo'

async function config() {
  const values = await getIntegrations()
  return { url: values.stt_api_url || (values.stt_api_key ? DEFAULT_URL : ''), key: values.stt_api_key }
}

export const isSpeechConfigured = async () => Boolean((await config()).url)

/** Text of a recording, or null when the service gives none. */
export async function transcribe(audio: Blob): Promise<string | null> {
  const { url, key } = await config()
  if (!url) return null
  const type = audio.type.split(';')[0] || 'audio/webm'
  // OpenAI-compatible servers (whisper.cpp, faster-whisper, Groq …) take a form; Hugging Face takes the bare file.
  const form = /\/audio\/transcriptions$/.test(url)
  let body: BodyInit = audio
  if (form) {
    const data = new FormData()
    data.set('file', audio, `recording.${type.split('/')[1]}`)
    data.set('model', 'whisper-1')
    body = data
  }
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { ...(key ? { Authorization: `Bearer ${key}` } : {}), ...(form ? {} : { 'Content-Type': type }) },
      body,
      signal: AbortSignal.timeout(30_000),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const { text } = await response.json() as { text?: unknown }
    return typeof text === 'string' && text.trim() ? text.trim() : null
  } catch (error) {
    console.warn('[speech]', error)
    return null
  }
}
