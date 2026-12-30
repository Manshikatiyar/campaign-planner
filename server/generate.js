import { channels } from './domain.js'

const fit = (text, max) => {
  if (text.length <= max) return text
  const cut = text.slice(0, max + 1)
  return cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : max).trim()
}

const template = {
  async generate({ type, channel }, brief, variant) {
    const { title, program, eventType, date, audience } = brief
    const when = date.replace('T', ' at ')
    if (type === 'ad') {
      const heads = [title, `Join our ${eventType}`, `Explore the ${program}`]
      const lines = [`${eventType} on ${when}. Save your spot.`, `Meet the ${program} team on ${when}.`, `Bring your questions. Register for ${when}.`]
      return { headline: fit(heads[variant % 3], channels[channel].headline), description: fit(lines[variant % 3], channels[channel].description) }
    }
    if (type === 'landing')
      return { title, body: `Connected University invites ${audience} to a ${eventType} about the ${program} on ${when}.\n\n${['Hear from faculty and ask questions.', 'Learn about the curriculum, fees and how to apply.', 'See how classes work and meet the team.'][variant % 3]}` }
    return { fields: [
      { name: 'full_name', label: 'Full name', type: 'text', required: true },
      { name: 'email', label: 'Email', type: 'email', required: true },
      ...(variant % 2 ? [{ name: 'question', label: 'Your question', type: 'text', required: false }] : []),
      { name: 'email_consent', label: 'I agree to receive emails from Connected University', type: 'checkbox', required: true }
    ] }
  }
}

const llm = key => ({
  async generate(asset, brief, variant) {
    const base = await template.generate(asset, brief, variant)
    if (asset.type === 'form') return base
    const limits = asset.type === 'ad' ? `Headline max ${channels[asset.channel].headline} characters, description max ${channels[asset.channel].description}.` : ''
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: AbortSignal.timeout(20000),
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model: process.env.LLM_MODEL || 'claude-haiku-5-5',
          max_tokens: 500,
          messages: [{ role: 'user', content: `Write ${asset.type} copy for ${asset.channel || 'the web'}. ${limits} Never promise admission or outcomes. Brief: ${JSON.stringify(brief)}. Reply only with JSON shaped like ${JSON.stringify(base)}` }]
        })
      })
      const data = await res.json()
      const out = JSON.parse(data.content.find(b => b.type === 'text').text.replace(/```(json)?/g, ''))
      return Object.fromEntries(Object.keys(base).map(k => [k, String(out[k] ?? base[k])]))
    } catch {
      return base
    }
  }
})

export const generator = () => process.env.LLM_API_KEY ? llm(process.env.LLM_API_KEY) : template
