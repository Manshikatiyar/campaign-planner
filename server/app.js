import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'
import { randomUUID, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { recommend, check } from './domain.js'
import { generator } from './generate.js'

const users = {
  'marketing@example.edu': 'marketing',
  'advisor@example.edu': 'advisor'
}

const fail = (status, message) => { throw Object.assign(new Error(message), { status }) }

export function createApp(store) {
  const secret = process.env.JWT_SECRET || randomBytes(32).toString('hex')
  const password = process.env.DEMO_PASSWORD || 'demo123'
  const log = (user, action, campaign) => store.log({ user, action, campaign, time: new Date() })
  const view = c => ({ ...c, assets: c.assets.map(a => ({ ...a, problems: check(a) })) })

  const open = async id => {
    const c = await store.get(id) || fail(404, 'Campaign not found')
    if (c.launched) fail(409, 'This campaign is already live')
    return c
  }

  async function createCampaign(body, user) {
    const brief = {}
    for (const key of ['eventType', 'program', 'title', 'date', 'audience'])
      brief[key] = String(body[key] ?? '').trim().slice(0, 120) || fail(400, `${key} is required`)
    for (const key of ['goal', 'budget']) {
      brief[key] = Number(body[key])
      if (!(brief[key] > 0)) fail(400, `${key} must be a positive number`)
    }
    const c = { _id: randomUUID(), brief, options: recommend(brief), assets: [], launched: null }
    await store.save(c)
    await log(user, 'created brief', c._id)
    return c
  }

  async function approvePlan(c, { selected }, user) {
    if (!Array.isArray(selected) || !selected.length) fail(400, 'Pick at least one option')
    const picked = selected.map(s => {
      const option = c.options.find(o => o.id === s.id) || fail(400, 'Unknown option')
      const budget = Number(s.budget)
      if (!(budget >= 0)) fail(400, 'Budgets cannot be negative')
      return { ...option, budget }
    })
    if (new Set(picked.map(p => p.id)).size !== picked.length) fail(400, 'Duplicate option')
    if (picked.reduce((sum, p) => sum + p.budget, 0) > c.brief.budget) fail(409, 'Selected budgets exceed the paid budget')
    const specs = [...picked.map(p => ({ type: 'ad', channel: p.id })), { type: 'landing' }, { type: 'form' }]
    const assets = await Promise.all(specs.map(async s => ({ ...s, id: randomUUID(), variant: 0, approved: false, content: await generator().generate(s, c.brief, 0) })))
    await open(c._id)
    c.options = c.options.map(o => ({ ...o, ...picked.find(p => p.id === o.id), selected: picked.some(p => p.id === o.id) }))
    c.assets = assets
    await store.save(c)
    await log(user, 'approved plan', c._id)
    return c
  }

  async function changeAsset(c, assetId, action, body, user) {
    const asset = c.assets.find(a => a.id === assetId) || fail(404, 'Asset not found')
    const label = `${asset.type}${asset.channel ? ` (${asset.channel})` : ''}`
    if (action === 'approve') {
      const problems = check(asset)
      if (problems.length) fail(422, problems.join('; '))
      asset.approved = true
    } else if (action === 'edit') {
      const content = {}
      for (const key of Object.keys(asset.content)) {
        const value = body.content?.[key]
        const valid = key === 'fields' ? Array.isArray(value) && value.every(f => f && typeof f.name === 'string') : typeof value === 'string'
        if (!valid) fail(400, `Invalid ${key}`)
        content[key] = value
      }
      Object.assign(asset, { content, approved: false })
    } else {
      const content = await generator().generate(asset, c.brief, asset.variant + 1)
      await open(c._id)
      Object.assign(asset, { content, variant: asset.variant + 1, approved: false })
    }
    await store.save(c)
    await log(user, `${{ approve: 'approved', edit: 'edited', regenerate: 'regenerated' }[action]} ${label}`, c._id)
    return c
  }

  async function launch(c, { confirm }, user) {
    if (confirm !== true) fail(400, 'Confirm the launch')
    if (!c.assets.length || c.assets.some(a => !a.approved || check(a).length)) fail(409, 'Every asset must be approved first')
    c.launched = { time: new Date().toISOString(), items: c.options.filter(o => o.selected).map(o => `${o.name}: $${o.budget}`).concat('Landing page', 'Registration form') }
    await store.save(c)
    await log(user, 'launched', c._id)
    return c
  }

  const app = express()
  app.use(express.json({ limit: '50kb' }), cookieParser())
  app.use(express.static(fileURLToPath(new URL('../dist', import.meta.url))))

  app.post('/api/login', (req, res) => {
    const { email, password: given } = req.body ?? {}
    if (!Object.hasOwn(users, email) || given !== password) fail(401, 'Wrong email or password')
    res.cookie('session', jwt.sign({ email }, secret, { expiresIn: '8h' }), { httpOnly: true, sameSite: 'strict' })
    res.json({ role: users[email] })
  })

  app.use('/api', (req, res, next) => {
    try { req.user = jwt.verify(req.cookies.session, secret).email } catch { fail(401, 'Sign in first') }
    if (users[req.user] !== 'marketing') fail(403, 'Admissions advisors cannot use the planner')
    next()
  })

  app.get('/api/state', async (req, res) => {
    const c = await store.latest()
    res.json({ campaign: c ? view(c) : null, audit: await store.audit() })
  })

  app.post('/api/campaigns', async (req, res) => res.json(view(await createCampaign(req.body ?? {}, req.user))))

  app.post('/api/campaigns/:id/plan', async (req, res) =>
    res.json(view(await approvePlan(await open(req.params.id), req.body ?? {}, req.user))))

  app.post('/api/campaigns/:id/launch', async (req, res) =>
    res.json(view(await launch(await open(req.params.id), req.body ?? {}, req.user))))

  app.post('/api/campaigns/:id/assets/:assetId/:action', async (req, res) => {
    const { id, assetId, action } = req.params
    if (!['approve', 'edit', 'regenerate'].includes(action)) fail(404, 'Not found')
    res.json(view(await changeAsset(await open(id), assetId, action, req.body ?? {}, req.user)))
  })

  app.use((e, req, res, next) =>
    res.status(e.status || 500).json({ error: e.status ? e.message : 'Something went wrong' }))

  return app
}
