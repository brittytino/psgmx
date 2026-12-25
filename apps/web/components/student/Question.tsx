'use client'

import { Check, X } from 'lucide-react'
import { Badge } from '@/components/kit'
import { answerOrder } from '@/lib/shuffle'

export interface PracticeQuestion { id: string; question_text: string; options: string[]; topic: string; difficulty: string }

const SHORT = new Set(['dbms', 'sql', 'dsa', 'os', 'oop', 'cn', 'hr'])

/** "data_structures" reads better as "Data structures", and "dbms" as "DBMS". */
export function topicName(topic: string): string {
  if (topic === 'hr_behavioral') return 'HR questions'
  const words = topic.replace(/[_-]+/g, ' ').trim()
  return SHORT.has(words.toLowerCase()) ? words.toUpperCase() : words.charAt(0).toUpperCase() + words.slice(1)
}

interface QuestionProps {
  question: PracticeQuestion
  selected?: number | null
  onSelect?: (option: number) => void
  /** Once known, the right answer is marked and nothing can be changed. */
  correct?: number
}

/** One multiple-choice question, for answering or for review. */
export function Question({ question, selected, onSelect, correct }: QuestionProps) {
  const review = correct !== undefined
  return (
    <fieldset className="min-w-0">
      <div className="flex flex-wrap gap-2"><Badge>{topicName(question.topic)}</Badge><Badge>{topicName(question.difficulty)}</Badge></div>
      <legend className="float-left mb-3 mt-3 w-full whitespace-pre-line text-lg font-semibold leading-7 text-text-main">{question.question_text}</legend>
      <div className="clear-both grid gap-2.5">
        {answerOrder(question.id, question.options).map((index, place) => {
          const option = question.options[index]
          const chosen = selected === index
          const right = review && index === correct
          const wrong = review && chosen && !right
          const tone = right ? 'border-emerald-600 bg-emerald-50' : wrong ? 'border-red-500 bg-red-50' : chosen ? 'border-brand bg-brand-50' : 'border-border-light bg-white'
          return (
            <label key={index} className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-[15px] font-medium text-text-main has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${tone} ${review ? '' : 'cursor-pointer hover:border-brand-300'}`}>
              <input type="radio" className="sr-only" name={question.id} checked={chosen} disabled={review} onChange={() => onSelect?.(index)} />
              <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${right ? 'bg-emerald-600 text-white' : wrong ? 'bg-red-500 text-white' : chosen ? 'bg-brand text-on-brand' : 'bg-black/[.05]'}`}>
                {right ? <Check className="h-4 w-4" /> : wrong ? <X className="h-4 w-4" /> : String.fromCharCode(65 + place)}
              </span>
              <span className="min-w-0 break-words">{option}{right && <span className="sr-only"> (right answer)</span>}{wrong && <span className="sr-only"> (your answer)</span>}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
