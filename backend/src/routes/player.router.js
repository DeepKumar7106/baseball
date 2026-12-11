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

const normaliseTag = (playerTag) => {
    if (!playerTag.startsWith('#')) return playerTag
    return playerTag.slice(1).toLowerCase()
}

router.get('/search', async (req, res) => {
    const rawInput = req.query.inputTag

    if (typeof rawInput !== 'string' || rawInput.trim() === '') {
        return res.status(400).json({ error: 'A player tag or username is required.' })
    }

    const inputTag = rawInput.trim()

    try {
        const playerTag = normaliseTag(inputTag)

        if (!validatePlayerTag(playerTag)) {
            return res.status(404).json({ error: 'No player found and tag is invalid!' })
        }

        const user = await prisma.user.findUnique({
            where: { playerTag: inputTag },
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

router.get('/checkPlayer/:playerTag', async (req, res) => {
    const { playerTag } = req.params

    if (!playerTag) {
        return res.status(400).json({ error: 'A player tag or username is required.' })
    }

    try {
        const normalisedTag = normaliseTag(playerTag.trim())
        if (!validatePlayerTag(normalisedTag)) {
            return res.status(404).json({ error: 'No player found and tag is invalid!' })
        }
        
        const user = await prisma.user.findUnique({
            where: { playerTag: normalisedTag },
        })
        
        if (!user) {
            return res.status(404).json({ error: 'No player found!' })
        }
        
        return res.status(200).json({
            success: true,
            message: 'Player found',
            body: ""
        })          
    } catch (error) {
        console.error('Player query error:', error)
        return res.status(500).json({ error: 'Internal server anomaly occurred during fetching player.' })
    }

})

router.get('/:playerId/stat', async (req, res) => {
    const { playerId } = req.params
    console.log("stats,,,")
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

// fetch player history
// SELECT
//   u.username AS playername,
//   s."totalScore" AS score,
//   s."ballsPlayed" AS ballsplayed,
//   CASE
//     WHEN g."winningPlayerID" = u.id THEN 'won'
//     ELSE 'lost'
//   END AS outcome,
//   g."winningPlayerID"
// FROM "User" u
// JOIN "Score" s
//   ON u.id = s."playerID"
// JOIN "Game" g
//   ON s."gameID" = g.id
// WHERE u.id = 'b00d3384-13a9-4f73-9438-cf8b9eddc461';
router.get('/history/:playerId', async (req, res) => {
    const { playerId } = req.params

    if (!playerId) {
        return res.status(400).json({
            success: false,
            message: "Player id is required"
        })
    }

    const rows = await prisma.score.findMany({
        where: { playerID: playerId },
        orderBy: { createdAt: "desc" },
        select: {
            gameID: true,
            ballsPlayed: true,
            totalScore: true,
            game: {
                select: {
                    winningPlayerID: true,
                    scores: {
                        where: { playerID: { not: playerId } }, 
                        select: {
                        player: { select: { username: true } }, 
                        },
                    },
                },
            }
        }
    })

    if (!rows) {
        return res.status(200).json({
            success: true,
            message: "No games recorded yet",
            body: [],
        })
    }

    const gameHistory = rows.map((row) => {
        const opponentName = row.game.scores[0]?.player?.username ?? null;
      
        let outcome = "lost";
        if (!row.game.winningPlayerID) {
            outcome = "draw";
        } else if (row.game.winningPlayerID === playerId) {
            outcome = "won";
        }
      
        return {
            gameId: row.gameID, // future use
            score: row.totalScore,
            ballsplayed: row.ballsPlayed,
            opponent: opponentName,
            winningPlayerID: row.game.winningPlayerID, // future use
            outcome,
        };
    });

    return res.status(200).json({
        success: true,
        message: "Successfully fetch past games",
        body: { gameHistory }
    })
})

// fetch last match stats
// SELECT
//   s."totalScore" AS score,
//   s."ballsPlayed" AS ballsplayed,
//   opp.username AS opponent,
//   opp.playerTag AS opponentTag,
//   s2."totalScore" AS oppScore,
//   s2."ballsPlayed" AS oppBallsplayed,
//   CASE
//     WHEN g."winningPlayerID" IS NULL THEN 'draw'
//     WHEN g."winningPlayerID" = u.id THEN 'won'
//     ELSE 'lost'
//   END AS outcome,
//   g."winningPlayerID"
// FROM "User" u
// JOIN "Score" s
//   ON u.id = s."playerID"
// JOIN "Game" g
//   ON s."gameID" = g.id
// LEFT JOIN "Score" s2
//   ON s2."gameID" = s."gameID"
//   AND s2."playerID" <> s."playerID"
// LEFT JOIN "User" opp
//   ON opp.id = s2."playerID"
// WHERE u.id = 'c77dd9a9-77c1-4fa6-8c2b-b88078627891'
// ORDER BY s."createdAt" DESC
// LIMIT 1;
router.get('/lastmatch/:playerId', async (req, res) => {
    const { playerId } = req.params

    if (!playerId) {
        return res.status(400).json({
            success: false,
            message: "Player id is needed!"
        })
    }

    try {
        const row = await prisma.score.findFirst({
            where: { playerID: playerId },
            orderBy : { createdAt: "desc" },
            select: {
                gameID: true,
                ballsPlayed: true,
                totalScore: true,
                game: {
                    select: {
                        winningPlayerID: true,
                        scores: {
                            where: { playerID: { not: playerId }},
                            select: {
                                ballsPlayed: true,
                                totalScore: true,
                                player: {
                                    select: {
                                        username: true,
                                        playerTag: true
                                    }
                                }
                            }
                        }
                    },
                }
            }
        })

        if (!row) {
            return res.status(200).json({
                success: true,
                message: "no matches played yet",
                body: []
            })
        }
        const player = row
        const opponent = row.game.scores?.[0]
        const isWon = player.game.winningPlayerID === playerId

        const formatted = {
            opponentName: opponent?.player?.username ?? "Konata",
            opponentTag: opponent?.player?.playerTag ?? null,
            playerScore: player.totalScore,
            playerBalls: player.ballsPlayed,
            opponentScore: opponent?.totalScore ?? null,
            opponentBalls: opponent?.ballsPlayed ?? null,
            isWon,
        }
        
        return res.status(200).json({
            success: true,
            message: "Successfully fetched the last match stats",
            body: { formatted }
        })
    } catch (error) {
        console.error("Error during fetching last match", error)
        return res.status(400).json({
            success: false,
            message: `Error during fetching last match, ${error}`,
        })
    }
})

export default router
