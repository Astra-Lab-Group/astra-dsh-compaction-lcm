import { defineTool } from '@deepseek-ai/dsh-tools'
import type { Session } from '@astra-lab-group/astra-dsh-session'

type Seq = Parameters<Session['eventAt']>[0]

interface ReplaceOp {
  startSeq?: Seq
  endSeq?: Seq
}

function shadowedRanges(session: Session): { start: Seq; end: Seq }[] {
  const ranges: { start: Seq; end: Seq }[] = []
  for (const seq of session.surface.nodes) {
    const event = session.eventAt(seq) as
      | { type?: string; surfaceOp?: { op?: string } & ReplaceOp }
      | undefined
    if (event?.type !== 'user/message' || event.surfaceOp?.op !== 'replace') continue
    const { startSeq, endSeq } = event.surfaceOp
    if (startSeq !== undefined && endSeq !== undefined) ranges.push({ start: startSeq, end: endSeq })
  }
  return ranges
}

function eventText(session: Session, seq: Seq): string | undefined {
  const event = session.eventAt(seq)
  if (event === undefined) return undefined
  const message = session.deriveEventMessage(event)
  const blocks = (message?.content ?? []) as { type?: string; text?: string }[]
  const text = blocks
    .map((block) => (block.type === 'text' && block.text ? block.text : `[${block.type ?? 'block'}]`))
    .join('\n')
  return text.length === 0 ? undefined : text
}

/**
 * Find text inside what compaction removed. Reading only: the session log is
 * the store, this module never keeps its own index.
 */
export function buildLcmFindTool() {
  return defineTool({
    name: 'lcm_find',
    description:
      'Search the compacted-away part of this conversation for a substring. Returns the event sequence numbers that match; read one in full with lcm_expand.',
    parameters: {
      query: { type: 'string', description: 'substring to look for (case-insensitive)', required: true },
      limit: { type: 'number', description: 'maximum matches to report (default 10)' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args: unknown, value: string) => [{ type: 'text', text: value }],
    },
    execute: async (args: { query?: string; limit?: number }, exec: unknown) => {
      const query = (args.query ?? '').trim()
      if (query.length === 0) return 'lcm_find needs a query'
      const session = (exec as { agent?: { session?: Session } }).agent?.session
      if (session === undefined) return 'no session in this context'
      const needle = query.toLowerCase()
      const limit = typeof args.limit === 'number' && args.limit > 0 ? args.limit : 10
      const hits: string[] = []
      for (const range of shadowedRanges(session)) {
        for (let seq = Number(range.start); seq <= Number(range.end); seq += 1) {
          const text = eventText(session, seq as Seq)
          if (text === undefined) continue
          const at = text.toLowerCase().indexOf(needle)
          if (at < 0) continue
          const from = Math.max(0, at - 40)
          const to = Math.min(text.length, at + query.length + 40)
          const snippet = text.slice(from, to).replace(/\s+/g, ' ')
          hits.push(`seq ${seq}: …${snippet}…`)
          if (hits.length >= limit) return hits.join('\n')
        }
      }
      return hits.length === 0
        ? `nothing in the compacted ranges matches ${JSON.stringify(query)}`
        : hits.join('\n')
    },
  })
}

/** Return one compacted-away event in full, by sequence number. */
export function buildLcmExpandTool() {
  return defineTool({
    name: 'lcm_expand',
    description:
      'Return the original content of one event that compaction removed, by sequence number (find candidates with lcm_find).',
    parameters: {
      seq: { type: 'number', description: 'event sequence number', required: true },
    },
    output: {
      schema: { type: 'string' },
      render: (_args: unknown, value: string) => [{ type: 'text', text: value }],
    },
    execute: async (args: { seq?: number }, exec: unknown) => {
      if (typeof args.seq !== 'number') return 'lcm_expand needs a seq'
      const session = (exec as { agent?: { session?: Session } }).agent?.session
      if (session === undefined) return 'no session in this context'
      const text = eventText(session, args.seq as Seq)
      return text ?? `no readable event at seq ${args.seq}`
    },
  })
}
