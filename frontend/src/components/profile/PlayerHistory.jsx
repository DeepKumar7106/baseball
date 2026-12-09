import { lazy, useEffect, useState } from "react"
import { useAuth } from "../../context/useAuth"
import { fetchPlayerHistory } from "../../scripts/player.api"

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

    if (loading) return <div className="component-loading">{loading}</div>
    if (error) return <div className="component-error">{error}</div>

    if (!gameHistory || gameHistory.length === 0) {
        return <div className="component-no-history">No history</div>;
    }

    console.log(gameHistory[0].opponent, gameHistory[0].ballsplayed, gameHistory[0].outcome, gameHistory[0].score)
    return (
        // temporary
        <div className="component-history-list">
            {gameHistory.map((match) => (
            <div key={match.gameId}>
                vs {match.opponent ?? "Unknown"} — {match.score} ({match.outcome})
            </div>
            ))}
        </div>
    )
}