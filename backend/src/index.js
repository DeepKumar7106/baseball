import 'dotenv/config'
import express from 'express'
import { Server, Socket } from "socket.io"
import http from "node:http"
import cors from 'cors'
import auth from './routes/auth.router.js'
import game from './routes/game.router.js'
import player from './routes/player.router.js'
import friend from './routes/friend.router.js'
import { DEFAULT_CORS_ORIGINS } from './config.js'
import { registerInviteHandlers } from './socket/invite.socket.js'
import { registerMatchHandlers } from './socket/match.socket.js'
import { verifyAuthToken } from './utils/auth.js'

if (!process.env.JWT_SECRET) {
    console.error('FATAL: JWT_SECRET is not set. Add it to backend/.env (see .env.example).')
    process.exit(1)
}

const app = express()

const httpServer = http.createServer(app)

const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:5173",
    credentials: true
  }
})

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

app.use((err, req, res, next) => {
    if (err?.type === "request.aborted" || err?.code === "ECONNABORTED") {
      return; // Client disconnected mid-request; do not call res.json()
    }
  
    console.error("Express error:", err);
    if (!res.headersSent) {
      res.status(err.status || 500).json({
        success: false,
        message: err.message || "Internal server error",
      });
    }
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token
    if (!token) {
      return next(new Error("Unauthorised"))
    }
    
    const decoded = await verifyAuthToken(token)
    socket.data.userId = decoded.id
    return next()
    
  } catch (err) {
    return next(new Error(`Unauthorised Error : ${err}`))
  }
})

io.on("connection", (socket) => {
  registerInviteHandlers(io, socket)
  registerMatchHandlers(io, socket)
})

httpServer.listen(PORT, () => {
    console.log(` Server is successfully running on http://localhost:${PORT}`)
})
