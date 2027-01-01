// Not *.test.ts on purpose: `claude plugin test` runs those inside the engine, which cannot read
// files. `pnpm test` runs this one with Node.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseRegRec } from '../hooks/registry.ts'

// sundial's tests/test_spawn.py asserts the same hash: a change to the record format changes both repos.
const SHA = 'a40fc09154fe5f0bca5185d760f0f7b5a9f423049a3d8e79fd8d504d4dc517eb'
const path = decodeURIComponent(import.meta.url.replace(/^file:\/\//, '')).replace(/[^/]*$/, '') + 'fixtures/registry-v1.json'

test('registry-v1.json is byte for byte the one sundial writes, and parses', () => {
  // sha256sum, not node:crypto: types/node.d.ts declares no crypto module
  assert.equal(execFileSync('sha256sum', [path], { encoding: 'utf8' }).split(' ')[0], SHA)
  const rec = parseRegRec(readFileSync(path, 'utf8'))
  assert.equal(rec?.agent_id, 'a3f9c2d17b4e8a01')
  assert.equal(rec?.deadline, '2027-01-01T00:42:00+02:00')
  assert.equal(rec?.predicted_s, 240)
})
