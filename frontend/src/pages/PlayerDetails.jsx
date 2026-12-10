import { useParams } from "react-router-dom"
import Profile from "./Profile"
import { useEffect, useState } from "react"
import { fetchPlayerData } from "../scripts/player.api"
import ErrorState from "../components/ui/ErrorState"
import SkeletonLoader from "../components/ui/SkeletonLoader"
import { useAuth } from "../context/useAuth"

export default function PlayerDetails() {
    const { playerTag } = useParams()
    const [ player, setPlayer ] = useState(null)
    const [ loading, setLoading ] = useState(true)
    const [ error, setError ] = useState(null)

    const { user } = useAuth()
    
    useEffect(() => {
        if (!playerTag) {
            setLoading(false)
            setError("No player Tag")
            return
        }

        const controller = new AbortController()
        let isCurrent = true

        setLoading(true)
        setError(null)

        fetchPlayerData(playerTag, controller.signal)
        .then((result) => {
            if (!isCurrent) return
            setPlayer(result?.body ?? result)
        })
        .catch((err) => {
            if (!isCurrent || err.name === "AbortError") return
            setError(err?.message || "Failed to load player details")
        })
        .finally(() => {
            if (isCurrent) 
                setLoading(false)
        })

        return () => {
            isCurrent = false
            controller.abort()
        }
    }, [playerTag])

    if (loading) {
        return <SkeletonLoader variant="list" count={4} className="friends-list__skeleton" />
    }

    if (error) {
        return <ErrorState title="Player profile unavailable" message={error} />
    }

    if (!player) {
        return <ErrorState title="Player not found" message="No player data was returned." />
    }
    console.log(player)
    return (
        <>
            <Profile 
                mode = {user.id === player.id ? "self" : "other"} 
                user = { player }
            ></Profile>
        </>
    )
}