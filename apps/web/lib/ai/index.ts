import { appUrl } from '@/lib/env'
import { getIntegrations } from '@/lib/integrations/server'
import { getSettings } from '@/lib/settings/server'

/** No model is set up, or none of the configured ones answered. */
export class AIUnavailableError extends Error {
  constructor(readonly configured: boolean, detail = '') {
    super(configured ? `No AI model answered. ${detail}`.trim() : 'No AI model is set up.')
    this.name = 'AIUnavailableError'
  }
}

export interface AIAnswer {
  text: string
  model: string
}

interface AskOptions {
  system?: string
  maxTokens?: number
  timeoutMs?: number
}

const DEFAULT_BASE_URL = 'https://openrouter.ai/api/v1'

async function config() {
  const values = await getIntegrations()
  // A key without an address means OpenRouter; an address without a key is a local server.
  const baseUrl = (values.ai_base_url || (values.ai_api_key ? DEFAULT_BASE_URL : '')).replace(/\/+$/, '')
  const models = [values.ai_model, ...values.ai_fallback_models.split(',')].map((model) => model.trim()).filter(Boolean)
  return { baseUrl, apiKey: values.ai_api_key, models: [...new Set(models)] }
}

export async function isAIConfigured(): Promise<boolean> {
  const { baseUrl, models } = await config()
  return Boolean(baseUrl && models.length)
}

/** Asks the configured model, then the fallbacks, through an OpenAI-compatible API. */
export async function askAI(prompt: string, { system, maxTokens = 1200, timeoutMs = 45_000 }: AskOptions = {}): Promise<AIAnswer> {
  const { baseUrl, apiKey, models } = await config()
  if (!baseUrl || !models.length) throw new AIUnavailableError(false)

  const { branding } = await getSettings()
  const deadline = Date.now() + timeoutMs
  let problem = ''
  for (const model of models) {
    const remaining = deadline - Date.now()
    if (remaining < 1000) break
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          // OpenRouter lists its callers by these.
          'HTTP-Referer': appUrl(),
          'X-Title': encodeURIComponent(branding.app_name),
        },
        body: JSON.stringify({
          model,
          messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }],
          max_tokens: maxTokens,
          temperature: 0.25,
        }),
        signal: AbortSignal.timeout(remaining),
        cache: 'no-store',
      })
      if (!response.ok) {
        problem = `${model}: HTTP ${response.status}`
        continue
      }
      const answer = await response.json() as { model?: string; choices?: Array<{ message?: { content?: unknown } }> }
      const text = answer.choices?.[0]?.message?.content
      if (typeof text === 'string' && text.trim()) return { text: text.trim(), model: answer.model || model }
      problem = `${model}: empty answer`
    } catch (error) {
      problem = `${model}: ${error instanceof Error ? error.message : String(error)}`
    }
  }
  console.warn('[ai]', problem)
  throw new AIUnavailableError(true, problem)
}

/** The first JSON object in an answer; models like to wrap it in prose. */
export function parseJsonAnswer(text: string): Record<string, unknown> {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('The answer contains no JSON.')
  const value: unknown = JSON.parse(text.slice(start, end + 1))
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The answer is not a JSON object.')
  return value as Record<string, unknown>
}

/** A 0–10 score, or an error: a missing score must never turn into a made-up one. */
export function parseScore(value: unknown): number {
  const score = typeof value === 'string' ? Number.parseFloat(value) : value
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 10) throw new Error('The answer has no valid score.')
  return Math.round(score)
}
