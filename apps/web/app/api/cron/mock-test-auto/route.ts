import { NextRequest, NextResponse } from 'next/server'
import { askAI, isAIConfigured, parseJsonAnswer } from '@/lib/ai'
import { isAuthorizedCron } from '@/lib/cron-auth'
import { getSettings } from '@/lib/settings/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const maxDuration = 120

const QUESTIONS = 10
const DOMAINS = {
  aptitude: ['Aptitude', 'number systems, percentages, profit and loss, time, speed and distance, work'],
  coding: ['Data structures and algorithms', 'arrays, strings, recursion, trees, graphs, sorting'],
  dbms: ['Databases', 'SQL joins, normalization, transactions, ACID, indexing'],
  os: ['Operating systems', 'scheduling, deadlocks, memory management, paging, semaphores'],
  networks: ['Computer networks', 'OSI model, TCP/IP, HTTP, DNS, subnetting, routing'],
  core_cs: ['Computer science basics', 'object orientation, design patterns, software life cycle, version control'],
  general: ['General reasoning', 'logic, verbal reasoning, basic programming concepts'],
} as const
type Domain = keyof typeof DOMAINS

interface Question { question_text: string; options: string[]; correct_option: 'A' | 'B' | 'C' | 'D'; explanation?: string; difficulty: 'easy' | 'medium' | 'hard'; topic_tag?: string }

function readQuestions(answer: string): Question[] {
  const questions = (parseJsonAnswer(answer) as { questions?: unknown } | null)?.questions
  const valid = Array.isArray(questions) && questions.length === QUESTIONS && questions.every((question) =>
    typeof question?.question_text === 'string' && question.question_text.trim().length >= 10
    && Array.isArray(question.options) && question.options.length === 4
    && new Set(question.options.map((option: unknown) => (typeof option === 'string' ? option.trim() : ''))).size === 4
    && question.options.every((option: unknown) => typeof option === 'string' && option.trim())
    && ['A', 'B', 'C', 'D'].includes(question.correct_option)
    && ['easy', 'medium', 'hard'].includes(question.difficulty))
  if (!valid) throw new Error('The AI model did not return ten usable questions.')
  return questions as Question[]
}

/** ISO week, so that a year's last days count to the right year. */
function isoWeek(date: Date) {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7))
  const year = day.getUTCFullYear()
  return { year, week: Math.ceil(((day.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7) }
}

/** Writes one practice exam per active batch and week. It opens three days later, so faculty can check it first. */
export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const skip = (reason: string) => NextResponse.json({ skipped: true, reason })
  const { features } = await getSettings()
  if (!features.mock_exams || !features.auto_mock_exams) return skip('Switched off in the settings.')
  if (!(await isAIConfigured())) return skip('No AI model is set up.')

  try {
    const now = new Date()
    const { week, year } = isoWeek(now)
    const names = Object.keys(DOMAINS) as Domain[]
    const domain = names[week % names.length]
    const [title, topics] = DOMAINS[domain]

    const [{ data: batches, error: batchError }, { data: existing, error: existingError }] = await Promise.all([
      supabaseAdmin.from('batches').select('id, batch_code').in('status', ['active_junior', 'active_senior']),
      supabaseAdmin.from('ai_generated_tests').select('batch_id').eq('week_number', week).eq('year', year).eq('domain', domain).neq('status', 'cancelled'),
    ])
    if (batchError || existingError) throw batchError ?? existingError
    const have = new Set((existing ?? []).map((row) => row.batch_id))
    const targets = (batches ?? []).filter((batch) => !have.has(batch.id))
    if (!targets.length) return skip('Every active batch already has this week’s exam.')

    const { text, model } = await askAI(`Write exactly ${QUESTIONS} multiple-choice questions for a placement practice exam. Subject: ${title} (${topics}).

- Four different options, exactly one of them right. Work out the answer before you choose the letter.
- 3 easy, 5 medium and 2 hard questions, like those in written rounds of IT companies.
- Nothing about current events or opinions.

Answer only with JSON:
{"questions":[{"question_text":"...","options":["...","...","...","..."],"correct_option":"A","explanation":"why it is right","difficulty":"easy","topic_tag":"..."}]}`,
    { system: 'You write clear, unambiguous exam questions.', maxTokens: 5000, timeoutMs: 100_000 })
    const questions = readQuestions(text)
    const marks = (question: Question) => (question.difficulty === 'hard' ? 2 : 1)

    const created: string[] = []
    const failed: string[] = []
    for (const batch of targets) {
      const { data: exam, error } = await supabaseAdmin.from('mock_exams').insert({
        title: `${title}, week ${week}`,
        description: `Practice exam: ${topics}. The questions were written by an AI model.`,
        exam_date: new Date(now.getTime() + 3 * 86_400_000).toISOString(),
        duration_minutes: 20,
        total_marks: questions.reduce((sum, question) => sum + marks(question), 0),
        batch_id: batch.id, ai_generated: true, domain,
      }).select('id').single()
      if (error) { failed.push(`${batch.batch_code}: ${error.message}`); continue }
      const { error: questionError } = await supabaseAdmin.from('mock_exam_questions').insert(questions.map((question, index) => ({
        exam_id: exam.id, question_text: question.question_text.trim(),
        option_a: question.options[0], option_b: question.options[1], option_c: question.options[2], option_d: question.options[3],
        correct_option: question.correct_option, explanation: question.explanation || null, difficulty: question.difficulty,
        marks: marks(question), order_index: index + 1, topic_tag: question.topic_tag || domain,
      })))
      const { error: recordError } = questionError ? { error: questionError } : await supabaseAdmin.from('ai_generated_tests').insert({
        batch_id: batch.id, exam_id: exam.id, week_number: week, year, domain, question_count: QUESTIONS, status: 'published', model_used: model, published_at: now.toISOString(),
      })
      if (recordError) {
        await supabaseAdmin.from('mock_exams').delete().eq('id', exam.id)
        failed.push(`${batch.batch_code}: ${recordError.message}`)
      } else created.push(batch.batch_code)
    }
    return NextResponse.json({ success: created.length > 0, domain, week, year, model, created, failed }, { status: created.length ? 200 : 503 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('[mock-test-auto]', message)
    return NextResponse.json({ error: message }, { status: 503 })
  }
}
