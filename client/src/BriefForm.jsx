import { api } from './api.js'

const fields = [
  ['eventType', 'Event type', 'Webinar'],
  ['program', 'Program', 'Online MBA'],
  ['title', 'Title', 'Online MBA info session'],
  ['date', 'Date and time', '', 'datetime-local'],
  ['audience', 'Audience', 'working professionals'],
  ['goal', 'Registration goal', 100, 'number'],
  ['budget', 'Paid budget (USD)', 4000, 'number']
]

export default function BriefForm({ run, done }) {
  const submit = e => {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.target))
    run(async () => {
      await api('campaigns', body)
      done()
    })
  }
  return (
    <form onSubmit={submit}>
      <h2>Event brief</h2>
      {fields.map(([name, label, value, type = 'text']) => (
        <label key={name}>{label}<input name={name} type={type} defaultValue={value} required /></label>
      ))}
      <button>Get recommendations</button>
    </form>
  )
}
