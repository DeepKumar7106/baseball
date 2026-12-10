import { useEffect, useRef, useState } from "react"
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

    const gameParameters = location.state
    const gameDetails = gameParameters?.gameDetails

    const maxBalls = Number(gameDetails?.ballCount) || 15
    const cpuPlayerID = gameParameters?.cpuPlayerID || CPU_PLAYER_ID
    const isOnline = Boolean(
        gameDetails?.isOnline ??
        (gameDetails?.gameMode && gameDetails.gameMode !== "singlePlayer")
    )

    const winnerRecorded = useRef(false)
    const playerBallsBatted = useRef(0)
    const cpuBallsBatted = useRef(0)

    // Track which inning (1 or 2) each side batted in
    const initialMode = gameDetails?.inningMode || "batting"
    const playerBattingInning = useRef(initialMode === "batting" ? 1 : 2)
    const cpuBattingInning = useRef(initialMode === "batting" ? 2 : 1)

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

    useEffect(() => {
        if (!user?.id || !gameDetails) return

        const nextMaxBalls = Number(gameDetails.ballCount) || 15
        const nextMode = gameDetails.inningMode || "batting"

        playerBattingInning.current = nextMode === "batting" ? 1 : 2
        cpuBattingInning.current = nextMode === "batting" ? 2 : 1

        setBallCount(nextMaxBalls)
        setMode(gameDetails.inningMode || "batting")
        setPlayer((prev) => ({
            ...prev,
            name: gameDetails.playerName || user?.username || prev.name,
        }))
        setOpponent((prev) => ({
            ...prev,
            name: gameDetails.opponent || prev.name,
        }))
    }, [user?.id, gameDetails])

    const recordWinner = (winnerName) => {
        if (winnerRecorded.current || isOnline) {
            return
        }
        winnerRecorded.current = true

        const winningPlayerID = winnerName === player.name ? user.id : cpuPlayerID

        patchWinner({ winningPlayerID, gameID: gameParameters.gameID })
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
            `You have to ${nextBatter.name === player.name ? "chase" : "defend"} ${currentBatterScore} in ${maxBalls}`
        )
        setCtaButton("Continue")
    }

    const processTurn = (userMove, opponentMove) => {
        if (!gameplayMode) {
            return
        }
    
        if (mode === "batting") {
            playerBallsBatted.current += 1
        } else {
            cpuBallsBatted.current += 1
        }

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

        const targetReached =
            inningCount === 1 &&
            ((mode === "batting" && userScore >= target) ||
                (mode === "balling" && opponentScore >= target))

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

        if (!isOnline) {
            processTurn(num, resolveCpuMove())
        }
    }

    const submitScores = async () => {
        const scoreDetails = {
            playerID: user.id,
            gameID: gameParameters.gameID,
            inningNumber: playerBattingInning.current,
            ballsPlayed: playerBallsBatted.current,
            totalScore: player.score,
        }

        const requests = [postScore(scoreDetails)]

        if (!isOnline) {
            requests.push(
                postScore({
                    playerID: cpuPlayerID,
                    gameID: gameParameters.gameID,
                    inningNumber: cpuBattingInning.current,
                    ballsPlayed: cpuBallsBatted.current,
                    totalScore: opponent.score,
                })
            )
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
                navigate("/")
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

    if (!gameParameters?.gameID || !gameDetails) {
        return <Navigate to="/" replace />
    }

    return (
        <main className="game-main">
            <div className="game-arena">
                <Player player={player} side="player" label="you" />

                <section className="game-board">
                    <header className="game-board__top">
                        <h1 className={`game-board__mode game-board__mode--${mode}`}>{mode}</h1>
                        <div
                            className="game-board__strikes"
                            role="img"
                            aria-label={`${strikeCount} of 3 strikes`}
                        >
                            {[0, 1, 2].map((index) => (
                                <span
                                    key={index}
                                    className={`game-board__strike ${strikeCount > index ? "is-active" : ""}`}
                                />
                            ))}
                        </div>
                    </header>

                    <div className="game-board__rolls">
                        <div className="roll-card roll-card--player">
                            <span className="roll-card__label">you</span>
                            <span className="roll-card__value">{playerInput}</span>
                        </div>

                        <div className="game-board__center" aria-live="polite">
                            {gameplayMode ? (
                                <>
                                    <span className="game-board__center-label">balls remaining</span>
                                    <strong className="game-board__center-value">{ballCount}</strong>
                                    <span className="game-board__center-hint">tap a number to swing</span>
                                </>
                            ) : (
                                <>
                                    <p className="game-board__end">{inningEndString}</p>
                                    <button
                                        type="button"
                                        className="game-board__cta"
                                        onClick={handleContinue}
                                        disabled={submitting}
                                    >
                                        {submitting ? "saving..." : ctaButton}
                                    </button>
                                </>
                            )}
                        </div>

                        <div className="roll-card roll-card--opponent">
                            <span className="roll-card__label">opponent</span>
                            <span className="roll-card__value">{oppnInput}</span>
                        </div>
                    </div>

                    <div className={`game-board__pad ${gameplayMode ? "" : "is-disabled"}`}>
                        {[1, 2, 3, 4, 5, 6].map((num) => (
                            <button
                                key={num}
                                type="button"
                                className="game-board__pad-btn"
                                onClick={() => handlePlayerClick(num)}
                                aria-label={`Play ${num}`}
                            >
                                {num}
                            </button>
                        ))}
                    </div>
                </section>

                <Player player={opponent} side="opponent" label="opponent" />
            </div>
        </main>
    )
}