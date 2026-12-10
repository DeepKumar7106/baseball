import { useEffect, useState } from "react"
import { useAuth } from "../../context/useAuth"
import { fetchPlayerHistory } from "../../scripts/player.api"
import Avatar from "../ui/Avatar"
import EmptyState from "../ui/EmptyState"
import ErrorState from "../ui/ErrorState"
import SkeletonLoader from "../ui/SkeletonLoader"
import StatusBadge from "../ui/StatusBadge"

function getOutcomeVariant(outcome) {
    const value = String(outcome ?? "").toLowerCase()

    if (value.includes("win") || value.includes("won")) return "win"
    if (value.includes("loss") || value.includes("lost") || value.includes("lose")) return "loss"
    if (value.includes("draw") || value.includes("tie")) return "draw"

    return "info"
}

export default function PlayerHistory() {
    const [ gameHistory, setGameHistory ] = useState([])
    const [ loading, setLoading ] = useState(true)
    const [ error, setError ] =useState(null)
    
    const { user } = useAuth()
    
    useEffect(() => {
        if (!user.id) return

        const controller = new AbortController() 
        setLoading(true)
        setError(null)
        
        let isCurrent = true

        fetchPlayerHistory(user.id, controller.signal)
        .then((result) => {
            if (!isCurrent) return 
            setGameHistory(Array.isArray(result) ? result : [])
        })
        .catch((err) => {
            if (!isCurrent || err.name === "AbortError") return
            setError(err.message || "Failed to load match history")
        })
        .finally(() => {
           if (isCurrent) setLoading(false)
       })

        return () => {
            isCurrent = false;
            controller.abort();
        }
    }, [user.id])

    if (loading) {
        return <SkeletonLoader variant="list" count={4} className="match-history__skeleton" />
    }

    if (error) {
        return <ErrorState title="History unavailable" message={error} />
    }

    if (!gameHistory || gameHistory.length === 0) {
        return (
            <EmptyState
                image="/imgs/noHistory.svg"
                title="No matches yet"
                description="Play your first game to start building your match history."
            />
        )
    }

    return (
        <div className="match-history">
            <header className="match-history__head">
                <h2>match history</h2>
                <span className="match-history__count">{gameHistory.length} games</span>
            </header>

            <ul className="match-history__list">
                {gameHistory.map((match, index) => {
                    const variant = getOutcomeVariant(match.outcome)
                    const opponent = match.opponent ?? "Unknown"

                    return (
                        <li className={`match-card match-card--${variant}`} key={match.gameId ?? index}>
                            <div className="match-card__opponent">
                                <Avatar name={opponent} size="md" tone="muted" />
                                <div className="match-card__opponent-info">
                                    <span className="match-card__label">vs</span>
                                    <h3 title={opponent}>{opponent}</h3>
                                </div>
                            </div>

                            <div className="match-card__stats">
                                <span className="match-card__stat">
                                    <strong>{match.score ?? 0}</strong>
                                    <small>runs</small>
                                </span>
                                <span className="match-card__stat">
                                    <strong>{match.ballsplayed ?? 0}</strong>
                                    <small>balls</small>
                                </span>
                            </div>

                            <StatusBadge variant={variant}>{match.outcome ?? "Played"}</StatusBadge>
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}