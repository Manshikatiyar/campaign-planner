import { useState } from 'react'

export default function Plan({ campaign, act }) {
  const planned = campaign.assets.length > 0
  const [rows, setRows] = useState(campaign.options.map(o => ({ ...o, selected: planned ? o.selected : true })))
  const change = (id, patch) => setRows(rows.map(r => r.id === id ? { ...r, ...patch } : r))
  const chosen = rows.filter(r => r.selected)
  const spend = chosen.reduce((sum, r) => sum + Number(r.budget), 0)
  const registrations = chosen.reduce((sum, r) => sum + Math.floor(r.budget / r.cpr), 0)

  const approve = () => {
    if (planned && !confirm('This replaces the current drafts. Continue?')) return
    act('plan', { selected: chosen.map(r => ({ id: r.id, budget: Number(r.budget) })) })
  }

  return (
    <fieldset disabled={Boolean(campaign.launched)}>
      <h2>Plan</h2>
      {rows.map(r => (
        <div className="row" key={r.id}>
          <label><input type="checkbox" checked={r.selected} onChange={e => change(r.id, { selected: e.target.checked })} /> <strong>{r.name}</strong></label>
          <div>{r.audience}. {r.reason}.</div>
          <label>Budget (USD, ${r.cpr} per registration)<input type="number" min="0" value={r.budget} onChange={e => change(r.id, { budget: e.target.value })} /></label>
          About {Math.floor(r.budget / r.cpr)} registrations
        </div>
      ))}
      <p>Selected: ${spend} of ${campaign.brief.budget}, about {registrations} registrations against a goal of {campaign.brief.goal}</p>
      <button onClick={approve}>Approve plan</button>
    </fieldset>
  )
}
