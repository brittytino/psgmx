'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const STYLES = [
  'min-w-0 space-y-3 break-words text-[15px] leading-7 text-text-main',
  '[&_h1]:pt-2 [&_h1]:text-xl [&_h2]:pt-2 [&_h2]:text-lg [&_h3]:pt-1 [&_h3]:text-base',
  '[&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5',
  '[&_a]:font-semibold [&_a]:text-brand-800 [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-brand-200 [&_blockquote]:pl-4',
  '[&_code]:rounded [&_code]:bg-black/[.06] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[13px]',
  '[&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-black/[.05] [&_pre]:p-4 [&_pre]:leading-6 [&_pre_code]:bg-transparent [&_pre_code]:p-0',
  '[&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-border-light [&_td]:px-3 [&_td]:py-2 [&_th]:border [&_th]:border-border-light [&_th]:px-3 [&_th]:py-2 [&_th]:text-left',
].join(' ')

/** Text written by people or by the AI. */
export function Markdown({ children }: { children: string }) {
  return <div className={STYLES}><ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown></div>
}
