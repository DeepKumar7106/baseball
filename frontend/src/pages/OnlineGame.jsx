import { useParams } from "react-router-dom";
import { useSocket } from "../context/ScoketContext";
import { useAuth } from "../context/useAuth";
import { useEffect, useState } from "react";
import ErrorState from "../components/ui/ErrorState";

export default function OnlineGame() {
    const { matchId } = useParams()
    const socket = useSocket()
    const { user } = useAuth()
    const [matchState, setMatchState] = useState(null)
    const [result, setResult] = useState(null)
    const [error, setError] = useState(null)

    useEffect(() => { 
        if (!socket || !matchId) return

        socket.emit("match:join", { matchId })

        const onState = (nextState) => setMatchState(nextState)
        const onOver = (summary) => setResult(summary)
        const onError = (err) => setError(err)

        socket.on("match:state", onState)
        socket.on("match:over", onOver)
        socket.on("match:error", onError)
        
        return () => {
            socket.off("match:state", onState)
            socket.off("match:over", onOver)
            socket.off("match:error", onError)
        }
    }, [socket, matchId])

    // need to implement on my own
    const sendChoice = (choice) => {
        if (!socket || !matchId) return
        setError(null)
        socket.emit("match:action", { matchId, choice })
    }

    if (error) return <ErrorState> title="Error during game" message={error} className="player-summary__error"</ErrorState>
    if (!matchState) return <p>Connecting to match....</p>

    const isMyTurn = matchState.activeTurnPlayerId === user?.id

    return (
        <div className="online-match">
            {/* add the game component here */}

            {/* { result &&  display the summary formatted } */}
        </div>
    )
}