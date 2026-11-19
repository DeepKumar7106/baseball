import { useRef, useState } from "react"
import { Navigate, useLocation, useNavigate } from "react-router-dom"
import Player from "../components/Player"
import { checkStrike } from "../scripts/game.utils"
import { useAuth } from "../context/useAuth"
import { postScore, patchWinner } from "../scripts/game.api"
import { CPU_PLAYER_ID } from "../scripts/config"

const resolveCpuMove = () => Math.floor(Math.random() * 6) + 1

export default function Game() {
    const { user, isAuthenticated } = useAuth()
    const location = useLocation()
    const navigate = useNavigate()

    const gameDetails = location.state
    const maxBalls = Number(gameDetails?.ballCount) || 15
    const cpuPlayerID = gameDetails?.cpuPlayerID || CPU_PLAYER_ID
    const winnerRecorded = useRef(false)
    const totalBallsPlayed = useRef(0)

    const [playerInput, setPlayerInput] = useState(0)
    const [oppnInput, setOppnInput] = useState(0)
    const [strikeCount, setStrikeCount] = useState(0)
    const [ballCount, setBallCount] = useState(maxBalls)
    const [player, setPlayer] = useState({
        name: gameDetails?.playerName || user?.username || "Konata",
        score: 0,
    })
    const [opponent, setOpponent] = useState({
        name: gameDetails?.opponent || "cpu",
        score: 0,
    })
    const [gameplayMode, setGameplayMode] = useState(true)
    const [mode, setMode] = useState(gameDetails?.inningMode || "batting")
    const [inningCount, setInningCount] = useState(0)
    const [target, setTarget] = useState(0)
    const [inningEndString, setInningEndString] = useState("")
    const [ctaButton, setCtaButton] = useState("Continue")
    const [submitting, setSubmitting] = useState(false)

    const recordWinner = (winnerName) => {
        if (winnerRecorded.current || gameDetails?.isOnline) {
            return
        }
        winnerRecorded.current = true

        const winningPlayerID = winnerName === player.name ? user.id : cpuPlayerID

        patchWinner({ winningPlayerID, gameID: gameDetails.gameID })
            .catch((error) => console.error("Failed to record winner:", error))
    }

    const finishGame = (winnerName) => {
        setInningEndString(`${winnerName} won the game`)
        setGameplayMode(false)
        setCtaButton("home")
        recordWinner(winnerName)
    }

    const handleInningEnd = (userScore, opponentScore) => {
        if (inningCount === 1) {
            finishGame(userScore > opponentScore ? player.name : opponent.name)
            return
        }

        setGameplayMode(false)

        const currentBatterScore = mode === "batting" ? userScore : opponentScore
        setTarget(currentBatterScore + 1)

        const nextBatter = mode === "batting" ? opponent : player
        setInningEndString(
            `You have to ${nextBatter.name === player.name ? 'chase' : 'defend'} ${currentBatterScore} in ${maxBalls}`
        )
        setCtaButton("Continue")
    }

    const processTurn = (userMove, opponentMove) => {
        if (!gameplayMode) {
            return
        }

        totalBallsPlayed.current += 1

        const isStrike = checkStrike(userMove, opponentMove)
        const nextStrikeCount = isStrike ? strikeCount + 1 : 0
        const nextBallCount = ballCount - 1

        setPlayerInput(userMove)
        setOppnInput(opponentMove)
        setStrikeCount(nextStrikeCount)
        setBallCount(nextBallCount)

        let userScore = player.score
        let opponentScore = opponent.score

        if (!isStrike) {
            if (mode === "batting") {
                userScore += userMove
                setPlayer((previous) => ({ ...previous, score: userScore }))
            } else {
                opponentScore += opponentMove
                setOpponent((previous) => ({ ...previous, score: opponentScore }))
            }
        }

        const targetReached = inningCount === 1 && (
            (mode === "batting" && userScore >= target) ||
            (mode === "balling" && opponentScore >= target)
        )

        if (targetReached) {
            finishGame(mode === "batting" ? player.name : opponent.name)
            return
        }

        if (nextBallCount === 0 || nextStrikeCount === 3) {
            handleInningEnd(userScore, opponentScore)
        }
    }

    const handlePlayerClick = (num) => {
        if (!gameplayMode) {
            return
        }

        if (!gameDetails.isOnline) {
            processTurn(num, resolveCpuMove())
        }
    }

    const submitScores = async () => {
        const scoreDetails = {
            playerID: user.id,
            gameID: gameDetails.gameID,
            inningNumber: 2,
            ballsPlayed: totalBallsPlayed.current,
            totalScore: player.score,
        }

        const requests = [postScore(scoreDetails)]

        if (!gameDetails.isOnline) {
            requests.push(postScore({
                playerID: cpuPlayerID,
                gameID: gameDetails.gameID,
                inningNumber: 2,
                ballsPlayed: totalBallsPlayed.current,
                totalScore: opponent.score,
            }))
        }

        const results = await Promise.allSettled(requests)
        results
            .filter((result) => result.status === "rejected")
            .forEach((result) => console.error("Failed to submit game result:", result.reason))
    }

    const handleContinue = async () => {
        if (ctaButton === "home") {
            setSubmitting(true)
            try {
                await submitScores()
            } finally {
                setSubmitting(false)
                navigate('/')
            }
            return
        }

        setBallCount(maxBalls)
        setGameplayMode(true)
        setStrikeCount(0)
        setPlayerInput(0)
        setOppnInput(0)
        setCtaButton("home")
        setMode((previousMode) => (previousMode === "batting" ? "balling" : "batting"))
        setInningCount(1)
    }

    if (!isAuthenticated) {
        return <Navigate to="/auth" replace />
    }

    if (!gameDetails?.gameID) {
        return <Navigate to="/" replace />
    }

    return (
        <>
            <main className="game-main">
                <Player player={player} />

                <section className="game-section game-section__input">
                    <h1 className="game-section__input__heading">{mode}</h1>
                    <div className="game-section__input__strike_wrapper">
                        <div className={`game-section__input__strike_bulb ${strikeCount > 0 ? 'strike' : ''}`} />
                        <div className={`game-section__input__strike_bulb ${strikeCount > 1 ? 'strike' : ''}`} />
                        <div className={`game-section__input__strike_bulb ${strikeCount > 2 ? 'strike' : ''}`} />
                    </div>
                    <div className="game-section__input__wrapper">
                        <div className="game-section__input__details">
                            <div className="game-section__input__details__display user">{playerInput}</div>
                            <div className="game-section__input__details__display center">
                                <p>
                                    {gameplayMode ? `Balls Remaining: ${ballCount}` : inningEndString}
                                </p>
                                {!gameplayMode && (
                                    <button onClick={handleContinue} disabled={submitting}>
                                        {submitting ? "saving..." : ctaButton}
                                    </button>
                                )}
                            </div>
                            <div className="game-section__input__details__display player">{oppnInput}</div>
                        </div>
                        <div className={`game-section__input__button_wrapper ${gameplayMode ? '' : 'disable_user_input'}`}>
                            {[1, 2, 3, 4, 5, 6].map((num) => (
                                <button
                                    key={num}
                                    className={`game-section__input__button`}
                                    onClick={() => handlePlayerClick(num)}
                                >
                                    {num}
                                </button>
                            ))}
                        </div>
                    </div>
                </section>

                <Player player={opponent} />
            </main>
        </>
    )
}
