import { Router } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { prisma } from '../lib/prisma.js'
import { generatePlayerTagHelper } from '../controllers/playerTag.js'
import { CPU_USERNAME } from '../config.js'

const router = Router()

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PASSWORD_MIN_LENGTH = 8
const PASSWORD_MAX_LENGTH = 72
const USERNAME_MIN_LENGTH = 3
const USERNAME_MAX_LENGTH = 32

router.post('/register', async (req, res) => {
    const { username: rawUsername, password, email: rawEmail } = req.body ?? {}

    const username = typeof rawUsername === 'string' ? rawUsername.trim() : ''
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : ''

    if (!username || typeof password !== 'string' || !email) {
        return res.status(400).json({ error: 'All profile fields are required.' })
    }

    if (username.length < USERNAME_MIN_LENGTH || username.length > USERNAME_MAX_LENGTH) {
        return res.status(400).json({
            error: `Username must be between ${USERNAME_MIN_LENGTH} and ${USERNAME_MAX_LENGTH} characters.`,
        })
    }

    if (username.toLowerCase() === CPU_USERNAME.toLowerCase()) {
        return res.status(400).json({ error: 'That username is reserved.' })
    }

    if (!EMAIL_PATTERN.test(email)) {
        return res.status(400).json({ error: 'Please provide a valid email address.' })
    }

    if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
        return res.status(400).json({
            error: `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters long.`,
        })
    }

    try {
        const existingUser = await prisma.user.findUnique({
            where: { username }
        })

        if (existingUser) {
            return res.status(400).json({ error: 'Username already registered.' })
        }

        const playerTag = await generatePlayerTagHelper()
        const hashedPassword = await bcrypt.hash(password, 10)

        const newUser = await prisma.user.create({
            data: {
                username,
                password: hashedPassword,
                email,
                playerTag,
            }
        })

        return res.status(201).json({
            success: true,
            message: 'User created, You can Login now',
            userId: newUser.id,
        })
    } catch (error) {
        console.error('Database Transaction Error:', error)
        return res.status(500).json({ error: 'Internal server anomaly occurred during save.' })
    }
})

router.post('/login', async (req, res) => {
    const { username: rawUsername, password } = req.body ?? {}

    const username = typeof rawUsername === 'string' ? rawUsername.trim() : ''

    if (!username || typeof password !== 'string' || !password) {
        return res.status(400).json({ error: 'All profile fields are required.' })
    }

    try {
        const user = await prisma.user.findUnique({
            where: { username }
        })

        if (!user) {
            return res.status(401).json({ error: 'Username or password is incorrect!' })
        }

        const checkPW = await bcrypt.compare(password, user.password)

        if (!checkPW) {
            return res.status(401).json({ error: 'Username or password is incorrect!' })
        }

        const token = jwt.sign(
            { id: user.id, username: user.username },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        )

        return res.status(200).json({
            success: true,
            message: 'You are logged in',
            token,
            user: {
                id: user.id,
                username: user.username,
                playerTag: user.playerTag,
            },
        })
    } catch (error) {
        console.error('Database Transaction Error:', error)
        return res.status(500).json({ error: 'Internal server anomaly occurred during save.' })
    }
})

export default router
