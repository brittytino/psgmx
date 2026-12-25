// Outside services an installation can connect. Every field can come from an
// environment variable (same name, upper case) or be saved by a superadmin under
// Admin > Integrations; a saved value wins.

export interface IntegrationField {
  key: string
  label: string
  hint?: string
  placeholder?: string
  /** Never sent back to the browser. */
  secret?: boolean
  options?: Array<{ value: string; label: string }>
}

export interface IntegrationGroup {
  id: string
  title: string
  description: string
  test?: string
  fields: IntegrationField[]
}

export const INTEGRATIONS: IntegrationGroup[] = [
  {
    id: 'email',
    title: 'Email',
    description: 'Sign-in codes are sent by email, so nobody can sign in until this works. Use your college mail server or any SMTP provider.',
    test: 'Send me a test email',
    fields: [
      { key: 'smtp_host', label: 'SMTP server', placeholder: 'smtp.college.edu' },
      { key: 'smtp_port', label: 'Port', placeholder: '587', hint: '587 for STARTTLS, 465 for TLS.' },
      { key: 'smtp_user', label: 'User name' },
      { key: 'smtp_password', label: 'Password', secret: true },
      { key: 'email_from', label: 'Sender address', placeholder: 'placements@college.edu' },
      { key: 'resend_api_key', label: 'Resend API key', secret: true, hint: 'Only if you use resend.com instead of SMTP.' },
    ],
  },
  {
    id: 'ai',
    title: 'AI assistant',
    description: 'Used by AI Senior, code reviews and communication practice. Works with OpenRouter, OpenAI, Ollama or any other server with an OpenAI-compatible API. Everything else works without it.',
    test: 'Ask the model to reply',
    fields: [
      { key: 'ai_base_url', label: 'API address', placeholder: 'https://openrouter.ai/api/v1', hint: 'For Ollama on this server: http://host.docker.internal:11434/v1' },
      { key: 'ai_api_key', label: 'API key', secret: true, hint: 'Leave empty if your server needs none.' },
      { key: 'ai_model', label: 'Model', placeholder: 'provider/model-name' },
      { key: 'ai_fallback_models', label: 'Fallback models', hint: 'Tried in order when the first one fails. Separate with commas.' },
    ],
  },
  {
    id: 'speech',
    title: 'Speech to text',
    description: 'Turns communication practice recordings into text. Without it, recordings cannot be scored.',
    fields: [
      { key: 'stt_api_url', label: 'API address', placeholder: 'https://router.huggingface.co/hf-inference/models/openai/whisper-large-v3-turbo' },
      { key: 'stt_api_key', label: 'API key', secret: true },
    ],
  },
  {
    id: 'code_runner',
    title: 'Code runner',
    description: 'CodeBox runs student programs in a separate Piston server, never on this one. The Docker setup can start one for you.',
    test: 'Run a test program',
    fields: [
      { key: 'piston_api_url', label: 'Piston address', placeholder: 'http://piston:2000/api/v2/execute' },
    ],
  },
  {
    id: 'ecampus',
    title: 'Academic portal',
    description: 'Optional sync of attendance and marks from a college portal through the eCampus service. Also switch on the feature in Settings.',
    fields: [
      { key: 'ecampus_api_url', label: 'Service address', placeholder: 'http://ecampus:8000' },
      { key: 'ecampus_api_secret', label: 'Shared secret', secret: true },
    ],
  },
]

export const INTEGRATION_FIELDS = INTEGRATIONS.flatMap((group) => group.fields)
