import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

/**
 * Tiny, safe Markdown renderer for assistant answers.
 * It builds React nodes directly: no HTML is injected, links are shown as text,
 * and only bold, inline code, headings, paragraphs and bullet lists are styled.
 */
function inline(text: string, key: string): ReactNode[] {
  const parts: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let last = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index))
    const token = match[0]
    if (token.startsWith('**')) {
      parts.push(<strong key={`${key}-b-${match.index}`}>{token.slice(2, -2)}</strong>)
    } else {
      parts.push(
        <code
          key={`${key}-c-${match.index}`}
          className="rounded bg-ink-900/5 px-1 py-0.5 text-[0.9em]"
        >
          {token.slice(1, -1)}
        </code>,
      )
    }
    last = match.index + token.length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let list: string[] = []

  const flushList = () => {
    if (!list.length) return
    const items = list
    list = []
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="space-y-1 pl-4">
        {items.map((item, index) => (
          <li key={`li-${blocks.length}-${index}`} className="list-disc">
            {inline(item, `li-${blocks.length}-${index}`)}
          </li>
        ))}
      </ul>,
    )
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    const bullet = line.match(/^\s*[-*]\s+(.*)$/)
    if (bullet) {
      list.push(bullet[1])
      continue
    }
    flushList()
    if (!line.trim()) continue
    const heading = line.match(/^#{1,4}\s+(.*)$/)
    if (heading) {
      blocks.push(
        <p key={`h-${blocks.length}`} className="font-semibold">
          {inline(heading[1], `h-${blocks.length}`)}
        </p>,
      )
      continue
    }
    blocks.push(
      <p key={`p-${blocks.length}`}>{inline(line, `p-${blocks.length}`)}</p>,
    )
  }
  flushList()

  return <div className={cn('space-y-2', className)}>{blocks}</div>
}
