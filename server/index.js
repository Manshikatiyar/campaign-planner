import 'dotenv/config'
import { createApp } from './app.js'
import { mongoStore } from './store.js'

const { MONGODB_URI, JWT_SECRET, PORT = 3000 } = process.env
if (!MONGODB_URI || !JWT_SECRET) throw new Error('Set MONGODB_URI and JWT_SECRET in the .env file')

createApp(await mongoStore(MONGODB_URI)).listen(PORT, () => console.log(`http://localhost:${PORT}`))
