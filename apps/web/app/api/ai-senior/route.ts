import { NextRequest, NextResponse } from 'next/server'
import { AIUnavailableError, askAI, isAIConfigured } from '@/lib/ai'
import { findKnowledge, formatKnowledge, mentorPersona } from '@/lib/ai/knowledge'
import { getUserFromRequest } from '@/lib/auth'
import { checkRateLimit } from '@/lib/limiter'
import { getSettings } from '@/lib/settings/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const maxDuration = 60

const MAX_ANSWER = 12_000 // limit of ai_messages.content

async function ownedConversation(id: string, userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data } = await supabaseAdmin.from('ai_conversations').select('*').eq('id', id).eq('user_id', userId).maybeSingle()
  return data
}

/** The latest conversation (or a given one), and what the assistant can draw on. */
export async function GET(request: NextRequest) {
  const user = await getUserFromRequest(request)
  if (!user) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 })

  const conversation = await ownedConversation(request.nextUrl.searchParams.get('conversation_id') ?? '', user.id)
  const count = { count: 'exact', head: true } as const
  const [available, articles, patterns, alumni, messages] = await Promise.all([
    isAIConfigured(),
    supabaseAdmin.from('knowledge_brain_articles').select('id', count).eq('approval_status', 'approved'),
    supabaseAdmin.from('interview_patterns').select('id', count).eq('approval_status', 'approved'),
    supabaseAdmin.from('users').select('id', count).eq('role_label', 'Alumni'),
    conversation
      ? supabaseAdmin.from('ai_messages').select('role, content, created_at').eq('conversation_id', conversation.id).order('created_at', { ascending: false }).limit(40)
      : null,
  ])
  return NextResponse.json({
    available,
    conversation_id: conversation?.id ?? null,
    messages: (messages?.data ?? []).reverse(),
    knowledge_stats: { articles: articles.count ?? 0, interview_patterns: patterns.count ?? 0, alumni_contributors: alumni.count ?? 0 },
  })
}

/** What the assistant may know about the student: progress, but no contact details. */
async function studentProgress(userId: string, name: string) {
  const [{ data: readiness }, { data: streak }, { data: profile }] = await Promise.all([
    supabaseAdmin.from('current_readiness_scores').select('score, components_json').eq('user_id', userId).maybeSingle(),
    supabaseAdmin.from('daily_five_streaks').select('current_streak, longest_streak, last_accuracy_rate').eq('user_id', userId).maybeSingle(),
    supabaseAdmin.from('users').select('leetcode_username').eq('id', userId).maybeSingle(),
  ])
  const { data: leetcode } = profile?.leetcode_username
    ? await supabaseAdmin.from('leetcode_stats').select('total_solved, easy_solved, medium_solved, hard_solved').ilike('username', profile.leetcode_username).maybeSingle()
    : { data: null }
  return JSON.stringify({ first_name: name.split(' ')[0], readiness, daily_five: streak, leetcode })
}

export async function POST(request: NextRequest) {
  const user = await getUserFromRequest(request)
  if (!user) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 })
  if (!checkRateLimit(`ai-senior:${user.id}`).success) {
    return NextResponse.json({ error: 'Please wait a moment before asking again.' }, { status: 429 })
  }
  const body = await request.json().catch(() => null) as { query?: unknown; conversation_id?: unknown } | null
  const query = typeof body?.query === 'string' ? body.query.trim() : ''
  if (!query || query.length > 2000) return NextResponse.json({ error: 'Enter a question of up to 2,000 characters.' }, { status: 400 })

  const requestedId = typeof body?.conversation_id === 'string' ? body.conversation_id : ''
  const existing = requestedId ? await ownedConversation(requestedId, user.id) : null
  if (requestedId && !existing) return NextResponse.json({ error: 'This conversation does not exist any more.' }, { status: 404 })

  const [settings, sources, progress, history] = await Promise.all([
    getSettings(),
    findKnowledge(query),
    studentProgress(user.id, user.name),
    existing ? supabaseAdmin.from('ai_messages').select('role, content').eq('conversation_id', existing.id).order('created_at', { ascending: false }).limit(8) : null,
  ])
  const recent = (history?.data ?? []).reverse().map((message) => `${message.role === 'assistant' ? 'You' : 'Student'}: ${message.content.slice(0, 2000)}`).join('\n')
  const prompt = `Student data:\n${progress}\n\nEarlier topics:\n${existing?.context_summary || '(none)'}\n\nConversation so far:\n${recent || '(new)'}\n\nArticles:\n${formatKnowledge(sources)}\n\nQuestion:\n${query}`

  let answer
  try {
    answer = await askAI(prompt, { system: mentorPersona(settings) })
  } catch (error) {
    if (!(error instanceof AIUnavailableError)) throw error
    return NextResponse.json({
      error: error.configured ? 'The assistant is busy right now. Please try again in a moment.' : 'The assistant is not set up yet.',
    }, { status: 503 })
  }

  const now = new Date().toISOString()
  const summary = `${existing?.context_summary ?? ''}\n${query.slice(0, 220)}`.trim().slice(-1200)
  const state = { context_summary: summary, last_model_used: answer.model, last_message_at: now, updated_at: now }
  const { data: conversation, error } = existing
    ? await supabaseAdmin.from('ai_conversations').update(state).eq('id', existing.id).select('id').single()
    : await supabaseAdmin.from('ai_conversations').insert({ ...state, user_id: user.id, title: query.slice(0, 80) }).select('id').single()
  const text = answer.text.slice(0, MAX_ANSWER)
  if (conversation) {
    const { error: saveError } = await supabaseAdmin.from('ai_messages').insert([
      { conversation_id: conversation.id, role: 'user', content: query, created_at: now },
      { conversation_id: conversation.id, role: 'assistant', content: text, model_used: answer.model, created_at: new Date(Date.parse(now) + 1).toISOString() },
    ])
    if (saveError) console.error('[ai-senior]', saveError.message)
  } else console.error('[ai-senior]', error?.message)

  return NextResponse.json({
    success: true,
    answer: text,
    conversation_id: conversation?.id ?? null,
    model_used: answer.model,
    sources: sources.map((source) => source.title),
  })
}
