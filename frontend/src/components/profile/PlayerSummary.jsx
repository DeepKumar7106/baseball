import { useEffect, useState } from "react"
import { fetchLastMatch, fetchPlayerStat } from "../../scripts/player.api"
import Avatar from "../ui/Avatar"
import ErrorState from "../ui/ErrorState"
import SkeletonLoader from "../ui/SkeletonLoader"
import StatusBadge from "../ui/StatusBadge"
import EmptyState from "../ui/EmptyState"

export default function PlayerSummary({ user }) {
    const [playerStat, setPlayerStat] = useState(null)
    const [lastMatch, setLastMatch] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [isLastMatch, setIsLastMatch] = useState(true)

    useEffect(() => {
        const controller = new AbortController()
        setLoading(true)
        setError(null)

        let isCurrent = true
        Promise.allSettled([
            fetchPlayerStat(user.id, controller.signal),
            fetchLastMatch(user.id, controller.signal)
        ])
        .then(([stat, lastMatch]) => {
            if (!isCurrent) return

            if (stat.status === "fulfilled") {   
                const { highscore, totalGames, totalWins } = stat.value.body
                // add a validation for win <= games
                const lostGames = totalGames - totalWins 
                const winRatio = totalGames > 0 ? Number(((totalWins / totalGames) * 100).toFixed(2)) : 0
                const safeStop = Number.isFinite(Number(winRatio))
                ? Math.max(0, Math.min(100, Number(winRatio)))
                : 0;
            
                
                setPlayerStat(
                    {
                        highscore,
                        totalGames,
                        totalWins,
                        lostGames,
                        winRatio,
                        safeStop
                    }
                )
            } else if (stat.reason?.name !== "AbortError") {
                setError(stat.reason?.message || "Failed to load player stats");
            }

            if (lastMatch.status === "fulfilled") {
                const matchData = lastMatch.value?.body ?? lastMatch.value ?? null
                const normalizedMatch = Array.isArray(matchData)
                    ? (matchData[0] ?? null)
                    : matchData

                setLastMatch(normalizedMatch)
                setIsLastMatch(Boolean(normalizedMatch))
                
            } else if (lastMatch.reason?.name !== "AbortError") {
                console.error("Failed to load last match:", lastMatch.reason);
                setLastMatch(null)
                setIsLastMatch(false)
            }
        })
        .finally(() => { 
            if (isCurrent) 
                setLoading(false) 
        })

        return () => {
            isCurrent = false    
            controller.abort()
        }
    }, [user.id])

    if (loading) {
        return (
            <div className="player-summary player-summary--loading">
                <SkeletonLoader variant="card" count={2} />
            </div>
        )
    }

    if (error) {
        return <ErrorState title="Stats unavailable" message={error} className="player-summary__error" />
    }

    const hasLastMatch = Boolean(isLastMatch && lastMatch && typeof lastMatch === "object")
    
    if (!hasLastMatch) {
            return (
                <EmptyState
                    image="/imgs/noHistory.svg"
                    title="No matches yet"
                    description="Play your first game to start building your Statistics."
                />
            )
        }

    return (
        <div className="player-summary">
            <article className="player-summary__last-match">
                <header className="player-summary__header">
                    <h2>last match</h2>
                    <StatusBadge variant="info">summary</StatusBadge>
                </header>

                <div className="player-summary__opponent">
                    <Avatar name="Opponent" size="lg" tone="muted" />
                    <div className="player-summary__opponent-info">
                        <h3>{lastMatch.opponentName}</h3>
                        <p>{`#${lastMatch.opponentTag}`}</p>
                    </div>
                </div>

                <div className="player-summary__game">
                    <h3>game summary</h3>
                    <p><span>{lastMatch.playerScore}</span> runs in <span>{lastMatch.playerBalls}</span> balls</p>
                    <p>player {lastMatch.isWon ? "Won": "Lost"} the game</p>
                    <p>opponent scored <span>{lastMatch.opponentScore}</span> runs in <span>{lastMatch.opponentBalls}</span> balls</p>
                </div>
            </article> 

            <div className="player-summary__stats">
                <div
                    className="player-summary__stats-circles"
                    style={{ "--stop": `${playerStat?.safeStop ? playerStat?.safeStop : 100}%` }}
                >
                    <div className="stat-card stat-card--highscore">
                        <div className="circle">
                            <p>{playerStat.highscore ? playerStat.highscore : 0}</p>
                        </div>
                        <p className="stat-card__label">highscore</p>
                    </div>
                    <div className="stat-card stat-card--ratio">
                        <div className="circle">
                            <p>{playerStat.winRatio ? playerStat.winRatio : 0}</p>
                        </div>
                        <p className="stat-card__label">win ratio</p>
                    </div>
                    <div className="stat-card stat-card--wl">
                        <div className="circle">
                            <p>
                                {`${playerStat.totalWins ? playerStat.totalWins : 0}/${playerStat.lostGames ? playerStat.lostGames : 0}`}
                            </p>
                        </div>
                        <p className="stat-card__label">win / loss</p>
                    </div>
                </div>

                <div className="player-summary__misc">
                    <span className="player-summary__misc-item">
                        <span className="player-summary__misc-value">{playerStat.totalGames || 0}</span>
                        <span className="player-summary__misc-label">games played</span>
                    </span>
                    <span className="player-summary__misc-item">
                        <span className="player-summary__misc-value">{playerStat.totalWins || 0}</span>
                        <span className="player-summary__misc-label">wins</span>
                    </span>
                    <span className="player-summary__misc-item">
                        <span className="player-summary__misc-value">{playerStat.lostGames || 0}</span>
                        <span className="player-summary__misc-label">losses</span>
                    </span>
                </div>
            </div>
        </div>
    )
}
