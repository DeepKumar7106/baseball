import { useEffect, useState } from "react"
import { Navigate, useNavigate, useParams } from "react-router-dom"
import Player from "../components/Player"
import { useAuth } from "../context/useAuth"
import { useSocket } from "../context/SocketContext"

const mapServerMatchState = (raw, currentUserId) => {
    if (!raw || typeof raw !== "object") return null

    const isPlayer1 = raw.player1Id === currentUserId
    const myId = currentUserId
    const oppId = isPlayer1 ? raw.player2Id : raw.player1Id

    const myScore = isPlayer1 ? (raw.player1Score ?? 0) : (raw.player2Score ?? 0)
    const oppScore = isPlayer1 ? (raw.player2Score ?? 0) : (raw.player1Score ?? 0)
    const oppBallsUsed = isPlayer1 ? (raw.player2Balls ?? 0) : (raw.player1Balls ?? 0)

    const activeBatterId = raw.battingUserId ?? raw.battingPlayerId
    const activeBatterBalls =
        activeBatterId === raw.player1Id
            ? (raw.player1Balls ?? 0)
            : (raw.player2Balls ?? 0)
    const maxBalls = Number(raw.ballsPerInning ?? raw.maxBalls) || 15
    const ballsRemaining =
        raw.ballsRemaining !== undefined && raw.ballsRemaining !== null
            ? Number(raw.ballsRemaining)
            : Math.max(0, maxBalls - activeBatterBalls)

    const mode = activeBatterId
        ? activeBatterId === myId
            ? "batting"
            : "balling"
        : "batting"

    const iAmReady = isPlayer1 ? Boolean(raw.player1Ready) : Boolean(raw.player2Ready)
    const oppReady = isPlayer1 ? Boolean(raw.player2Ready) : Boolean(raw.player1Ready)
    const iAmContinueReady = isPlayer1
        ? Boolean(raw.player1Continued)
        : Boolean(raw.player2Continued)
    const oppContinueReady = isPlayer1
        ? Boolean(raw.player2Continued)
        : Boolean(raw.player1Continued)

    const lastBall = raw.lastBall || null
    const playerMove = lastBall
        ? lastBall.batterId === myId
            ? lastBall.batterChoice
            : lastBall.bowlerChoice
        : 0
    const opponentMove = lastBall
        ? lastBall.batterId === oppId
            ? lastBall.batterChoice
            : lastBall.bowlerChoice
        : 0

    return {
        status: raw.status || "IN_PROGRESS",
        inning: raw.inning ?? 1,
        mode,
        strikeCount: Number(raw.strikeCount) || 0,
        ballCount: ballsRemaining,
        maxBalls,
        oppBallsUsed,
        targetScore: raw.targetScore ?? null,
        inningOver: Boolean(raw.inningOver),
        playerInput: playerMove ?? 0,
        oppnInput: opponentMove ?? 0,
        playerScore: myScore,
        opponentScore: oppScore,
        opponentName: raw.opponentName || "Opponent",
        iAmReady,
        oppReady,
        iAmContinueReady,
        oppContinueReady,
    }
}

export default function OnlineGame() {
    const { matchId } = useParams()
    const navigate = useNavigate()
    const socket = useSocket()
    const { user, isAuthenticated } = useAuth()

    const [matchState, setMatchState] = useState(null)
    const [result, setResult] = useState(null)
    const [error, setError] = useState(null)
    const [submittedMove, setSubmittedMove] = useState(null)

    useEffect(() => {
        if (!socket || !matchId || !user?.id) return

        setError(null)
        setResult(null)
        socket.emit("match:join", { matchId })

        const onState = (nextState) => {
            setMatchState(mapServerMatchState(nextState, user.id))
            setSubmittedMove(null)
        }

        const onOver = (summary) => {
            setResult(summary)
            setSubmittedMove(null)
        }

        const onError = (err) => {
            setError(err?.message || "Match error")
            setSubmittedMove(null)
        }

        socket.on("match:state", onState)
        socket.on("match:over", onOver)
        socket.on("match:error", onError)

        return () => {
            socket.off("match:state", onState)
            socket.off("match:over", onOver)
            socket.off("match:error", onError)
        }
    }, [socket, matchId, user?.id])

    if (!isAuthenticated) return <Navigate to="/auth" replace />
    if (!matchId) return <Navigate to="/" replace />

    const isGameOver = Boolean(result) || matchState?.status === "FINISHED"
    const isInningsBreak = Boolean(matchState?.inningOver) && !isGameOver
    const isLocked =
        !matchState ||
        isGameOver ||
        isInningsBreak ||
        matchState.iAmReady ||
        matchState.iAmContinueReady ||
        submittedMove !== null

    const handlePlayerClick = (num) => {
        if (!socket || isLocked) return
        setError(null)
        setSubmittedMove(num)
        socket.emit("match:action", { matchId, choice: num })
    }

    const handleContinueClick = () => {
        if (!socket || !isInningsBreak || matchState?.iAmContinueReady) return
        setError(null)
        socket.emit("match:continue", { matchId })
    }

    const player = {
        name: user?.username || "You",
        score: matchState?.playerScore ?? 0,
    }

    const opponent = {
        name: matchState?.opponentName || "Opponent",
        score: matchState?.opponentScore ?? 0,
    }

    const mode = matchState?.mode ?? "batting"
    const strikeCount = matchState?.strikeCount ?? 0
    const ballCount = matchState?.ballCount ?? 0
    const playerInput = submittedMove ?? (matchState?.playerInput ?? 0)
    const oppnInput = matchState?.oppnInput ?? 0

    const endBannerText = result
        ? result.winnerId === user?.id
            ? "You won the game"
            : result.winnerId
              ? "Opponent won the game"
              : "Match tied"
        : "Match finished"

    const centerHintText = isLocked
        ? matchState?.oppReady
            ? "Opponent locked in, waiting for resolution...."
            : "Waiting for opponent...."
        : "tap a number for input...."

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
                            {error ? (
                                <p className="game-board__end">{error}</p>
                            ) : !matchState ? (
                                <span className="game-board__center-hint">Connecting to game..</span>
                            ) : isInningsBreak ? (
                                <>
                                    <p className="game-board__end">
                                        You have to {mode === "batting" ? "chase" : "defend"}{" "}
                                        {Math.max(0, (matchState.targetScore ?? 1) - 1)} in{" "}
                                        {matchState.maxBalls}
                                    </p>
                                    <button
                                        type="button"
                                        className="game-board__cta"
                                        onClick={handleContinueClick}
                                        disabled={matchState.iAmContinueReady}
                                    >
                                        {matchState.iAmContinueReady
                                            ? "waiting..."
                                            : matchState.oppContinueReady
                                              ? "continue (opponent ready)"
                                              : "continue"}
                                    </button>
                                </>
                            ) : !isGameOver ? (
                                <>
                                    <span className="game-board__center-label">balls remaining</span>
                                    <strong className="game-board__center-value">{ballCount}</strong>
                                    <span className="game-board__center-hint">{centerHintText}</span>
                                </>
                            ) : (
                                <>
                                    <p className="game-board__end">{endBannerText}</p>
                                    <button
                                        type="button"
                                        className="game-board__cta"
                                        onClick={() => navigate("/")}
                                    >
                                        home
                                    </button>
                                </>
                            )}
                        </div>

                        <div className="roll-card roll-card--opponent">
                            <span className="roll-card__label">opponent</span>
                            <span className="roll-card__value">{oppnInput}</span>
                        </div>
                    </div>

                    <div className={`game-board__pad ${isLocked ? "is-disabled" : ""}`}>
                        {[1, 2, 3, 4, 5, 6].map((num) => (
                            <button
                                key={num}
                                type="button"
                                className="game-board__pad-btn"
                                disabled={isLocked}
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