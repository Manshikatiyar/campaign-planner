export const channels = {
  meta: { name: 'Meta', cpr: 40, share: 0.3, headline: 40, description: 125, reason: 'Broad reach with interest targeting' },
  linkedin: { name: 'LinkedIn', cpr: 90, share: 0.25, headline: 70, description: 150, reason: 'Targets working professionals by role' },
  google: { name: 'Google Search', cpr: 55, share: 0.25, headline: 30, description: 90, reason: 'Catches people already searching' },
  retargeting: { name: 'Retargeting', cpr: 25, share: 0.1, headline: 40, description: 90, reason: 'Brings back program page visitors' },
  email: { name: 'Email', cpr: 10, share: 0.07, headline: 60, description: 300, reason: 'Cheapest route to known prospects' },
  organic: { name: 'Organic social', cpr: 20, share: 0.03, headline: 70, description: 280, reason: 'Builds trust at low cost' }
}

export const recommend = brief => Object.entries(channels).map(([id, c]) => ({
  id, name: c.name, reason: c.reason, cpr: c.cpr,
  audience: id === 'retargeting' ? `Past visitors to the ${brief.program} page`
    : id === 'email' ? `Inquiry list for ${brief.program}` : brief.audience,
  budget: Math.floor(brief.budget * c.share)
}))

const promise = /guarantee|assured|you(['’]ll| will) (be admitted|get|land|earn)|(admission|job|placement|salary)\s+(is\s+)?(promised|certain)|100%/i

export function check(asset) {
  const problems = []
  const c = asset.content
  if (asset.type === 'ad') {
    const limit = channels[asset.channel]
    for (const key of ['headline', 'description']) {
      if (!c[key]?.trim()) problems.push(`${key} is empty`)
      else if ([...c[key]].length > limit[key]) problems.push(`${key} is over ${limit[key]} characters`)
    }
  }
  if (promise.test(JSON.stringify(c))) problems.push('text promises admission or an outcome')
  if (asset.type === 'form' && !c.fields?.some(f => f.name === 'email_consent' && f.type === 'checkbox' && f.required))
    problems.push('form needs a required email_consent checkbox')
  return problems
}
