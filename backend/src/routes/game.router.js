import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { CPU_PLAYER_ID } from '../config.js'

const router = Router()

const canActFor = (authenticatedUserID, playerID) => {
    return playerID === authenticatedUserID || playerID === CPU_PLAYER_ID
}

const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== ''
const isNonNegativeInteger = (value) => Number.isInteger(value) && value >= 0

router.post('/', requireAuth, async (req, res) => {
    try {
        const newGame = await prisma.game.create({
            data: {}
        })

        return res.status(201).json({
            success: true,
            message: 'Game created',
            gameID: newGame.id,
            cpuPlayerID: CPU_PLAYER_ID,
        })
    } catch (error) {
        console.error('Game creation error:', error)
        return res.status(500).json({ error: 'Game could not be created.' })
    }
})

router.patch('/:id/winner', requireAuth, async (req, res) => {
    const { id } = req.params
    const { winningPlayerID } = req.body ?? {}

    if (winningPlayerID !== null && winningPlayerID !== undefined && !isNonEmptyString(winningPlayerID)) {
        return res.status(400).json({ error: 'Invalid winner value.' })
    }

    try {
        const existingGame = await prisma.game.findUnique({
            where: { id }
        })

        if (!existingGame) {
            return res.status(404).json({ error: 'Game not found' })
        }

        if (winningPlayerID && !canActFor(req.user.id, winningPlayerID)) {
            return res.status(403).json({ error: 'You can only record a win for yourself or the CPU.' })
        }

        if (winningPlayerID) {
            const winnerExists = await prisma.user.findUnique({
                where: { id: winningPlayerID },
                select: { id: true },
            })

            if (!winnerExists) {
                return res.status(404).json({ error: 'Winner does not exist' })
            }
        }

        await prisma.game.update({
            where: { id },
            data: {
                winningPlayerID: winningPlayerID || null,
            }
        })

        return res.status(200).json({
            success: true,
            message: 'Game details uploaded',
        })
    } catch (error) {
        console.error('Database Transaction Error:', error)
        return res.status(500).json({ error: 'Failed to save game winner.' })
    }
})

router.post('/score', requireAuth, async (req, res) => {
    const { playerID, gameID, inningNumber, ballsPlayed, totalScore } = req.body ?? {}

    if (!isNonEmptyString(playerID) || !isNonEmptyString(gameID)) {
        return res.status(400).json({ error: 'Score data is missing' })
    }

    if (!Number.isInteger(inningNumber) || inningNumber < 1) {
        return res.status(400).json({ error: 'Inning number must be a positive integer.' })
    }

    if (!isNonNegativeInteger(ballsPlayed) || !isNonNegativeInteger(totalScore)) {
        return res.status(400).json({ error: 'Balls played and total score must be non-negative integers.' })
    }

    if (!canActFor(req.user.id, playerID)) {
        return res.status(403).json({ error: 'You can only submit scores for yourself or the CPU.' })
    }

    try {
        const [player, game] = await Promise.all([
            prisma.user.findUnique({ where: { id: playerID }, select: { id: true } }),
            prisma.game.findUnique({ where: { id: gameID }, select: { id: true } }),
        ])

        if (!player) {
            return res.status(400).json({ error: 'No such player exists' })
        }

        if (!game) {
            return res.status(404).json({ error: 'Game not found' })
        }

        await prisma.score.upsert({
            where: {
                playerID_gameID: { playerID, gameID },
            },
            create: {
                playerID,
                gameID,
                inningNumber,
                ballsPlayed,
                totalScore,
            },
            update: {
                inningNumber,
                ballsPlayed,
                totalScore,
            },
        })

        return res.status(201).json({
            success: true,
            message: 'Score added',
        })
    } catch (error) {
        console.error('Database Transaction Error:', error)
        return res.status(500).json({ error: 'Internal server anomaly occurred during save.' })
    }
})

export default router
