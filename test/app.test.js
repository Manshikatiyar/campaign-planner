import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../server/app.js'
import { check } from '../server/domain.js'
import { memoryStore } from '../server/store.js'

delete process.env.LLM_API_KEY
delete process.env.DEMO_PASSWORD
delete process.env.JWT_SECRET
const brief = { eventType: 'Webinar', program: 'Online MBA', title: 'MBA info session', date: '2027-01-14T18:00', audience: 'professionals', goal: 100, budget: 4000 }
let server, url, marketing, advisor

const call = async (path, body, cookie) => {
  const res = await fetch(url + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(cookie && { cookie }) }, body: body && JSON.stringify(body) })
  return { status: res.status, data: await res.json(), cookie: res.headers.get('set-cookie')?.split(';')[0] }
}
const planned = async () => {
  const c = (await call('/api/campaigns', brief, marketing)).data
  return (await call(`/api/campaigns/${c._id}/plan`, { selected: [{ id: 'google', budget: 1000 }] }, marketing)).data
}

before(async () => {
  server = createApp(memoryStore()).listen(0)
  url = `http://localhost:${server.address().port}`
  const login = email => call('/api/login', { email, password: 'demo123' })
  marketing = (await login('marketing@example.edu')).cookie
  advisor = (await login('advisor@example.edu')).cookie
})
after(() => { server.close() })

const ad = (headline, description) => ({ type: 'ad', channel: 'google', content: { headline, description } })

test('google headline limit is 30', () => {
  assert.equal(check(ad('a'.repeat(30), 'ok')).length, 0)
  assert.equal(check(ad('a'.repeat(31), 'ok')).length, 1)
})
test('google description limit is 90', () => {
  assert.equal(check(ad('ok', 'a'.repeat(90))).length, 0)
  assert.equal(check(ad('ok', 'a'.repeat(91))).length, 1)
})
test('promises are blocked', () => {
  assert.equal(check(ad('Guaranteed admission', 'ok')).length, 1)
  assert.equal(check(ad('ok', 'You will get a job')).length, 1)
})
test('form requires consent', () => {
  assert.equal(check({ type: 'form', content: { fields: [] } }).length, 1)
})
test('api rejects anonymous users and advisors', async () => {
  assert.equal((await call('/api/state')).status, 401)
  assert.equal((await call('/api/state', null, advisor)).status, 403)
  assert.equal((await call('/api/campaigns', brief, advisor)).status, 403)
})
test('forged session is rejected', async () => {
  assert.equal((await call('/api/state', null, 'session=marketing@example.edu|abc')).status, 401)
})
test('plan cannot exceed the paid budget', async () => {
  const c = (await call('/api/campaigns', brief, marketing)).data
  assert.equal((await call(`/api/campaigns/${c._id}/plan`, { selected: [{ id: 'meta', budget: 5000 }] }, marketing)).status, 409)
})
test('failing copy cannot be approved', async () => {
  const c = await planned()
  const path = `/api/campaigns/${c._id}/assets/${c.assets[0].id}`
  await call(`${path}/edit`, { content: { headline: 'a'.repeat(31), description: 'ok' } }, marketing)
  assert.equal((await call(`${path}/approve`, {}, marketing)).status, 422)
})
test('launch needs every approval and a confirmation, and edits revoke approval', async () => {
  const c = await planned()
  const base = `/api/campaigns/${c._id}`
  assert.equal((await call(`${base}/launch`, { confirm: true }, marketing)).status, 409)
  for (const a of c.assets) assert.equal((await call(`${base}/assets/${a.id}/approve`, {}, marketing)).status, 200)
  const first = c.assets[0]
  await call(`${base}/assets/${first.id}/edit`, { content: first.content }, marketing)
  assert.equal((await call(`${base}/launch`, { confirm: true }, marketing)).status, 409)
  await call(`${base}/assets/${first.id}/approve`, {}, marketing)
  assert.equal((await call(`${base}/launch`, {}, marketing)).status, 400)
  assert.equal((await call(`${base}/launch`, { confirm: true }, marketing)).status, 200)
  const { audit } = (await call('/api/state', null, marketing)).data
  assert.equal(audit[0].action, 'launched')
  assert.equal(audit[0].user, 'marketing@example.edu')
})
