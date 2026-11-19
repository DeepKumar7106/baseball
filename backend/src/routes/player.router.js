import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { validatePlayerTag } from '../controllers/playerTag.js'

const router = Router()

const PUBLIC_USER_FIELDS = {
    id: true,
    username: true,
    playerTag: true,
    createdAt: true,
}

router.get('/search', async (req, res) => {
    const rawInput = req.query.inputTag

    if (typeof rawInput !== 'string' || rawInput.trim() === '') {
        return res.status(400).json({ error: 'A player tag or username is required.' })
    }

    const inputTag = rawInput.trim()

    try {
        if (inputTag.startsWith('#')) {
            const playerTag = inputTag.slice(1).toLowerCase()

            if (!validatePlayerTag(playerTag)) {
                return res.status(404).json({ error: 'No player found and tag is invalid!' })
            }

            const user = await prisma.user.findUnique({
                where: { playerTag },
                select: PUBLIC_USER_FIELDS,
            })

            if (!user) {
                return res.status(404).json({ error: 'No player found!' })
            }

            return res.status(200).json({
                success: true,
                message: 'Player found',
                user,
            })
        }

        const user = await prisma.user.findUnique({
            where: { username: inputTag },
            select: PUBLIC_USER_FIELDS,
        })

        if (!user) {
            return res.status(404).json({ error: 'No player found!' })
        }

        return res.status(200).json({
            success: true,
            message: 'Player found',
            user,
        })
    } catch (error) {
        console.error('Player query error:', error)
        return res.status(500).json({ error: 'Internal server anomaly occurred during fetching player.' })
    }
})

export default router
