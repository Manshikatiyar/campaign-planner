import { useEffect, useState } from 'react'
import { api } from './api.js'
import Login from './Login.jsx'
import BriefForm from './BriefForm.jsx'
import Plan from './Plan.jsx'
import Drafts from './Drafts.jsx'

export default function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [fresh, setFresh] = useState(false)

  const load = async () => setData(await api('state'))

  const run = async task => {
    setError('')
    try {
      await task()
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => { load().catch(e => setError(e.message)) }, [])

  const campaign = !fresh && data?.campaign
  const act = (path, body) => run(() => api(`campaigns/${campaign._id}/${path}`, body))

  return (
    <>
      <header><strong>Connected University</strong><span>Campaign planner</span></header>
      <main>
        <p id="error" role="alert">{error}</p>
        {!data && <Login run={run} />}
        {data && !campaign && <BriefForm run={run} done={() => setFresh(false)} />}
        {campaign && (
          <>
            <button onClick={() => setFresh(true)}>New brief</button>
            <h2>{campaign.brief.title}</h2>
            {campaign.launched && (
              <div className="ok">Launched (simulated). Now live:
                <ul>{campaign.launched.items.map(i => <li key={i}>{i}</li>)}</ul>
              </div>
            )}
            <Plan key={campaign._id} campaign={campaign} act={act} />
            {campaign.assets.length > 0 && <Drafts campaign={campaign} act={act} />}
          </>
        )}
        {data && (
          <>
            <h2>Audit log</h2>
            {data.audit.map((e, i) => <div key={i}>{new Date(e.time).toLocaleString()}, {e.user}: {e.action}</div>)}
          </>
        )}
      </main>
    </>
  )
}
