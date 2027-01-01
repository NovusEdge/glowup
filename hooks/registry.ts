import type { Host } from './host.ts'

// The sundial time-panel mod writes one file per subagent; the format is pinned by test/fixtures/registry-v1.json.
export type RegRec = { agent_id: string; label: string; start: string; deadline: string | null; predicted_s: number | null }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const LABEL_MAX = 40

// Labels come from briefs and reach the status line raw: a newline or escape sequence would break or restyle it.
const cleanLabel = (s: string) => [...s.replace(/\p{Cc}+/gu, ' ').trim()].slice(0, LABEL_MAX).join('')

export function parseRegRec(text: string): RegRec | undefined {
  try {
    const r = JSON.parse(text)
    if (r?.v !== 1 || typeof r.agent_id !== 'string' || typeof r.start !== 'string') return undefined
    return { agent_id: r.agent_id, label: cleanLabel(String(r.label ?? '')),start: r.start, deadline: typeof r.deadline === 'string' ? r.deadline : null, predicted_s: typeof r.predicted_s === 'number' ? r.predicted_s : null }
  } catch {
    return undefined
  }
}

export async function readRegistry(host: Host, sessionId: string): Promise<RegRec[]> {
  if (!UUID.test(sessionId)) return []
  const dir = `${host.home}/.local/state/sundial/registry/${sessionId}`
  const names = await host.listDir(dir).catch(() => [] as string[])
  // Dot files are the writer's temp names before the rename.
  const texts = await Promise.all(names.filter(n => n.endsWith('.json') && !n.startsWith('.')).map(n => host.readFile(`${dir}/${n}`).catch(() => '')))
  return texts.map(parseRegRec).filter((r): r is RegRec => r !== undefined)
}

const mins = (s: number) => `${Math.max(0, Math.floor(s / 60))}m`
const clock = (ms: number, tzOffset: number) => new Date(ms + tzOffset * 60_000).toISOString().slice(11, 16)

// Time not yet passed counts as 0, or an agent inside its deadline would outrank one over its prediction.
const past = (s: number) => (s > 0 ? s : 0)

export function worst(records: readonly RegRec[], running: ReadonlySet<string>, now: number, tzOffset: number): string | undefined {
  const scored = records.filter(r => running.has(r.agent_id)).map(r => {
    const elapsed = (now - Date.parse(r.start)) / 1000
    return { r, elapsed, late: r.deadline ? past((now - Date.parse(r.deadline)) / 1000) : 0, over: r.predicted_s !== null ? past(elapsed - r.predicted_s) : 0 }
  })
  scored.sort((a, b) => b.late - a.late || b.over - a.over)
  const top = scored[0]
  if (!top || (!top.late && !top.over)) return undefined
  if (top.late > 0) return `${top.r.label} late ${clock(Date.parse(top.r.deadline!), tzOffset)}`
  return `${top.r.label} ${mins(top.elapsed)}/~${mins(top.r.predicted_s!)} over`
}
