import { useState } from 'react'

const toLines = fields => fields.map(f => [f.name, f.label, f.type, f.required ? 'required' : 'optional'].join(' | ')).join('\n')

const toFields = text => text.split('\n').filter(line => line.trim()).map(line => {
  const [name, label = '', type = 'text', need] = line.split('|').map(s => s.trim())
  return { name, label, type, required: need === 'required' }
})

const initial = content => Object.fromEntries(Object.entries(content).map(([k, v]) => [k, k === 'fields' ? toLines(v) : v]))

function Asset({ asset, act, onDirty }) {
  const [draft, setDraft] = useState(initial(asset.content))
  const [dirty, setDirty] = useState(false)

  const edit = (key, value) => {
    setDraft({ ...draft, [key]: value })
    setDirty(true)
    onDirty()
  }
  const content = () => ({ ...draft, ...(draft.fields !== undefined && { fields: toFields(draft.fields) }) })
  const send = action => act(`assets/${asset.id}/${action}`, { content: content() })

  return (
    <div className="row">
      <strong>{asset.type === 'ad' ? `${asset.channel} ad` : asset.type === 'form' ? 'Registration form' : 'Landing page'}</strong>{' '}
      <span className={asset.approved ? 'ok' : ''}>{asset.approved ? 'Approved' : 'Not approved'}</span>
      {Object.keys(draft).map(key => (
        <label key={key}>{key === 'fields' ? 'fields: name | label | type | required' : key}
          <textarea rows={key === 'body' || key === 'fields' ? 5 : 2} value={draft[key]} onChange={e => edit(key, e.target.value)} />
        </label>
      ))}
      {asset.problems.map(p => <div className="bad" key={p}>{p}</div>)}
      <button disabled={dirty || asset.approved || asset.problems.length > 0} onClick={() => send('approve')}>Approve</button>
      <button onClick={() => send('edit')}>Save edit</button>
      <button onClick={() => send('regenerate')}>Regenerate</button>
    </div>
  )
}

export default function Drafts({ campaign, act }) {
  const [unsaved, setUnsaved] = useState({})
  const version = a => `${a.id}${a.variant}${JSON.stringify(a.content)}`
  const ready = campaign.assets.every(a => a.approved && !unsaved[version(a)])

  return (
    <fieldset disabled={Boolean(campaign.launched)}>
      <h2>Drafts</h2>
      {campaign.assets.map(a => (
        <Asset key={version(a)} asset={a} act={act} onDirty={() => setUnsaved(u => ({ ...u, [version(a)]: true }))} />
      ))}
      <button disabled={!ready} onClick={() => confirm('Launch these campaigns?') && act('launch', { confirm: true })}>Launch campaigns</button>
    </fieldset>
  )
}
