import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { validatePlayerTag } from '../controllers/playerTag.js'

const router = Router()

// a prisma check list that only allows the following columns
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

router.get('/:playerId/stat', async (req, res) => {
    const { playerId } = req.params

    if (!playerId) {
        return res.status(400).json({ error: 'A player id is required.' })
    }
    
    try {
        // fetch highscore
        const topScore = await prisma.score.findFirst({
            where : { playerID: playerId },
            orderBy: { totalScore: "desc" },
            select: { totalScore: true },
        })
        
        const highscore = topScore?.totalScore ?? null
        
        // fetch total games
        const gameCount = await prisma.score.count({
            where: { playerID: playerId },
        })
        
        const gamesWonCount = await prisma.game.count({
            where: { winningPlayerID: playerId },
        })
        
        const playerStat = {
            "highscore": highscore,
            "totalGames": gameCount,
            "totalWins": gamesWonCount,
        }
        console.log("fetched")
        return res.status(200).json({
            success: true,
            message: 'Statistics collected',
            body: playerStat
        })
    } catch (error) {
        console.error('Player stat query error:', error)
        return res.status(500).json({ error: 'Internal server anomaly occurred during fetching player stat.' })
    }
})

export default router
