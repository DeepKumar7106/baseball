import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import auth from './routes/auth.router.js'
import game from './routes/game.router.js'
import player from './routes/player.router.js'
import friend from './routes/friend.router.js'
import { DEFAULT_CORS_ORIGINS } from './config.js'

if (!process.env.JWT_SECRET) {
    console.error('FATAL: JWT_SECRET is not set. Add it to backend/.env (see .env.example).')
    process.exit(1)
}

const app = express()

const allowedOrigins = (process.env.CORS_ORIGIN || DEFAULT_CORS_ORIGINS.join(','))
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

app.use(cors({ origin: allowedOrigins }))
app.use(express.json({ limit: '10kb' }))

const PORT = process.env.PORT || 5000

app.use('/api/auth', auth)
app.use('/api/game', game)
app.use('/api/player', player)
app.use('/api/friend', friend)

app.use((req, res) => {
    return res.status(404).json({ error: 'Route not found.' })
})

app.use((error, req, res, next) => {
    console.error('Unhandled request error:', error)
    return res.status(500).json({ error: 'Internal server error.' })
})

app.listen(PORT, () => {
    console.log(` Server is successfully running on http://localhost:${PORT}`)
})
