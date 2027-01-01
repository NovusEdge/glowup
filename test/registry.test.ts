import { test, expect } from 'claude-code/testing'
import { parseRegRec, worst, type RegRec } from '../hooks/registry.ts'

const at = (hm: string) => Date.parse(`2027-01-01T${hm}:00+02:00`)
const rec = (o: Partial<RegRec>): RegRec => ({ agent_id: 'a', label: 'x', start: '2027-01-01T00:00:00.000+02:00', deadline: null, predicted_s: null, ...o })

test('the worst record is the one furthest past its deadline, then past its prediction', () => {
  const recs = [
    rec({ agent_id: 'a', label: 'slow', start: '2027-01-01T00:17:00.000+02:00', predicted_s: 240 }),
    rec({ agent_id: 'b', label: 'late', deadline: '2027-01-01T00:42:00+02:00' }),
  ]
  expect(worst(recs, new Set(['a', 'b']), at('00:45'), 120)).toBe('late late 00:42')
  expect(worst(recs, new Set(['a']), at('00:45'), 120)).toBe('slow 28m/~4m over')
})

test('records of agents no longer running are hidden', () => {
  const recs = [rec({ agent_id: 'b', label: 'late', deadline: '2027-01-01T00:42:00+02:00' })]
  expect(worst(recs, new Set(['c']), at('00:45'), 120)).toBeUndefined()
})

test('nothing past either mark shows nothing extra', () => {
  const recs = [rec({ agent_id: 'a', start: '2027-01-01T00:40:00.000+02:00', predicted_s: 600, deadline: '2027-01-01T01:00:00+02:00' })]
  expect(worst(recs, new Set(['a']), at('00:45'), 120)).toBeUndefined()
})

test('an agent still inside its deadline does not mask one over its prediction', () => {
  const recs = [
    rec({ agent_id: 'a', label: 'in time', deadline: '2027-01-01T01:00:00+02:00' }),
    rec({ agent_id: 'b', label: 'slow', start: '2027-01-01T00:17:00.000+02:00', predicted_s: 240 }),
  ]
  expect(worst(recs, new Set(['a', 'b']), at('00:45'), 120)).toBe('slow 28m/~4m over')
})

test('a label loses control characters and is capped', () => {
  const label = 'fix\n\u001b[31mred ' + 'x'.repeat(100)
  expect(parseRegRec(JSON.stringify({ v: 1, ...rec({ label }) }))!.label).toBe('fix [31mred ' + 'x'.repeat(28))
})

test('unknown v falls back', () => {
  expect(parseRegRec('{"v": 2, "agent_id": "a", "label": "x", "start": "2027-01-01T00:00:00+02:00"}')).toBeUndefined()
  expect(parseRegRec('not json')).toBeUndefined()
})
