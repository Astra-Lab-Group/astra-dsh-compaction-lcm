import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import type { Agent } from '@deepseek-ai/dsh-agent'
import BasicCompactionEngine from 'astra-dsh-compaction'
import type { SummarizationInput, SummaryResult } from 'astra-dsh-compaction/summary'

/**
 * Declared capabilities (see the distribution contract): deterministic
 * structure, human-readable digest, no model dependence.
 */
export const capabilities = {
  lossless: true,
  auditable: true,
  modelDependent: false,
} as const

function countChars(blocks: readonly ContentBlock[]): number {
  let total = 0
  for (const block of blocks) {
    if (block.type === 'text' && typeof block.text === 'string') total += block.text.length
  }
  return total
}

/**
 * Lossless compaction: replace a range with a deterministic structured digest
 * instead of a prose summary. Every node keeps its position and size; the
 * original content stays reconstructable from the session log by sequence, so
 * nothing is lost. No model call is made.
 */
export class LcmCompactionEngine extends BasicCompactionEngine {
  protected override async summarize(
    input: SummarizationInput,
    _agent: Agent,
    _signal?: AbortSignal,
  ): Promise<SummaryResult> {
    const lines = input.messages.map((message, index) => {
      const tool = (message as { toolName?: string }).toolName
      const chars = countChars(message.content as readonly ContentBlock[])
      const role = String(message.role)
      return `${index + 1}. ${role}${tool === undefined ? '' : ` (${tool})`} — ${chars} chars`
    })
    const digest = [
      'Structured digest (deterministic; every node is reconstructable from the session log by sequence):',
      ...lines,
    ].join('\n')
    return {
      summary: [{ type: 'text', text: digest }],
      provider: 'lcm',
      model: 'deterministic',
    }
  }
}

export default LcmCompactionEngine
