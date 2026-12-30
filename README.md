# Campaign planner

Turns an event brief into approved, ready-to-launch campaigns for Connected University (fictional).

## Setup

Needs Node 20 or newer and a MongoDB connection string. Copy `.env.example` to `.env` and fill in `MONGODB_URI`.

```
npm install
npm test
npm run build
npm start
```

Open http://localhost:3000. Sign in as `marketing@example.edu` or `advisor@example.edu` with the password in `DEMO_PASSWORD`.

## Architecture

```
client (React, Vite) -> server/app.js (Express: auth, roles, gates, audit) -> server/store.js (Mongoose) -> MongoDB
                                  |-> server/domain.js (channels, checks)
                                  |-> server/generate.js (template | LLM)
```

## Data model

- campaign: id, brief, options[], assets[], launched
- option: id, audience, reason, cpr, budget, selected
- asset: id, type, channel, content, variant, approved
- audit: user, action, campaign, time

## Key decisions

- MERN stack. The store has a MongoDB version and an in-memory version, so tests run without a database.
- Checks run on the server at approval and again at launch.
- Editing or regenerating an asset removes its approval.
- Selected budgets cannot exceed the paid budget.
- The LLM falls back to templates if a call fails.
- Cost per registration values are assumptions, not benchmarks.

## Limits and next steps

- The promise check is a keyword pattern and will miss rephrasings.
- Demo logins only. Next: real user accounts, campaign history, the chat panel.

## Deploying

On Render: build command `npm install --include=dev && npm run build`, start command `npm start`. Set `MONGODB_URI`, `JWT_SECRET` and `DEMO_PASSWORD`, and allow the host in Atlas network access.

## Use of AI tools

I used Claude to generate the initial code, tests and README.
