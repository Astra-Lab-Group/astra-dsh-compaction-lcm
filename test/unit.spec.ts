import { describe, expect, it } from 'vitest'
import LcmCompactionEngine, { capabilities } from '../src/index.ts'
import BasicCompactionEngine from '@astra-lab-group/astra-dsh-compaction'

// The digest is deterministic and model-free: we call the prototype hook
// directly. Full range replacement is exercised by the distribution baseline.

type Summarize = (
  input: { messages: readonly { role: string; content: readonly { type: string; text?: string }[] }[] },
  agent: unknown,
  signal?: AbortSignal,
) => Promise<{ summary: { type: string; text?: string }[]; provider: string; model: string }>

describe('lcm backend', () => {
  it('extends the distribution engine', () => {
    expect(Object.getPrototypeOf(LcmCompactionEngine.prototype)).toBe(BasicCompactionEngine.prototype)
  })

  it('declares lossless, auditable, model-independent capabilities', () => {
    expect(capabilities).toEqual({ lossless: true, auditable: true, modelDependent: false })
  })

  it('produces a deterministic structured digest without a model call', async () => {
    const summarize = (LcmCompactionEngine.prototype as unknown as { summarize: Summarize }).summarize
    const result = await summarize.call({}, {
      messages: [
        { role: 'user', content: [{ type: 'text', text: 'hello' }] },
        { role: 'tool', content: [{ type: 'text', text: 'abcdef' }] },
      ],
    }, {}, undefined)
    expect(result.provider).toBe('lcm')
    expect(result.model).toBe('deterministic')
    const text = result.summary[0]?.text ?? ''
    expect(text).toContain('Structured digest')
    expect(text).toContain('1. user — 5 chars')
    expect(text).toContain('2. tool — 6 chars')
  })

  it('is byte-identical across runs', async () => {
    const summarize = (LcmCompactionEngine.prototype as unknown as { summarize: Summarize }).summarize
    const input = { messages: [{ role: 'user', content: [{ type: 'text', text: 'same' }] }] }
    const first = await summarize.call({}, input, {}, undefined)
    const second = await summarize.call({}, input, {}, undefined)
    expect(JSON.stringify(first)).toBe(JSON.stringify(second))
  })
})
