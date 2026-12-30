import { api } from './api.js'

export default function Login({ run }) {
  const submit = e => {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.target))
    run(() => api('login', body))
  }
  return (
    <form onSubmit={submit}>
      <h2>Sign in</h2>
      <label>Email<input name="email" defaultValue="marketing@example.edu" /></label>
      <label>Password<input name="password" type="password" /></label>
      <button>Sign in</button>
    </form>
  )
}
