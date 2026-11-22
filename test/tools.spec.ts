import { describe, expect, it } from 'vitest'
import { buildLcmExpandTool, buildLcmFindTool } from '../src/tools.ts'

/** A session stub: one compaction summary shadowing seqs 1..3. */
function sessionStub() {
  const texts = new Map<number, string>([
    [1, 'alpha beta'],
    [2, 'gamma needle delta'],
    [3, 'omega'],
  ])
  const events = new Map<
    number,
    { type: string; text?: string; surfaceOp?: Record<string, number | string> }
  >([
    [10, { type: 'user/message', surfaceOp: { op: 'replace', startSeq: 1, endSeq: 3 } }],
    [1, { type: 'user/message', text: texts.get(1) }],
    [2, { type: 'tool/result', text: texts.get(2) }],
    [3, { type: 'assistant/message', text: texts.get(3) }],
  ])
  return {
    surface: { nodes: [10] },
    eventAt: (seq: number) => events.get(seq),
    deriveEventMessage: (event: { text?: string }) => ({ content: [{ type: 'text', text: event.text }] }),
  }
}

function exec(session: unknown) {
  return { agent: { session } }
}

describe('the LCM retrieval tools', () => {
  it('finds a substring inside a shadowed range and reports the sequence number', async () => {
    const tool = buildLcmFindTool() as unknown as {
      execute: (a: unknown, e: unknown) => Promise<string>
    }
    const out = await tool.execute({ query: 'needle' }, exec(sessionStub()))
    expect(out).toContain('seq 2')
    expect(out).toContain('needle')
  })

  it('reports a miss without pretending the range is empty', async () => {
    const tool = buildLcmFindTool() as unknown as {
      execute: (a: unknown, e: unknown) => Promise<string>
    }
    const out = await tool.execute({ query: 'absent' }, exec(sessionStub()))
    expect(out).toContain('nothing in the compacted ranges matches')
  })

  it('expands one shadowed event by sequence number', async () => {
    const tool = buildLcmExpandTool() as unknown as {
      execute: (a: unknown, e: unknown) => Promise<string>
    }
    expect(await tool.execute({ seq: 2 }, exec(sessionStub()))).toBe('gamma needle delta')
    expect(await tool.execute({ seq: 99 }, exec(sessionStub()))).toContain('no readable event at seq 99')
  })
})
