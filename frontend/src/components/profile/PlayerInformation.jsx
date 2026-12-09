import { useEffect, useState } from "react"
import { useAuth } from "../../context/useAuth"
import PlayerSummary from "./PlayerSummary"
import PlayerFriends from "./PlayerFriends"
import PlayerHistory from "./PlayerHistory"

export default function PlayerInformation({ user }) {
    const { user:authUser } = useAuth()
    const [ currentWindow, setCurrentWindow ] = useState("STATISTICS")
    const [ isPlayerSelf, setIsPlayerSelf ] = useState(false)

    useEffect(() => {
        if (authUser.id === user.id) setIsPlayerSelf(true)
    }, [user.id])

    return (
        <>
            <section className="player-information-section">
                <div className="player-information-section__nav">
                    <div 
                        onClick={() => {setCurrentWindow("STATISTICS")}}
                        className="player-information-section__nav__item"
                    >stats</div>
                    {isPlayerSelf && <div 
                        onClick={() => {setCurrentWindow("FRIENDS")}}
                        className="player-information-section__nav__item"
                        >friends</div>}
                    {isPlayerSelf && <div 
                        onClick={() => {setCurrentWindow("HISTORY")}}
                        className="player-information-section__nav__item"
                    >history</div>}
                </div>
                {currentWindow === "STATISTICS" && <PlayerSummary
                    user = { user }
                ></PlayerSummary>}
                {(currentWindow === "FRIENDS" && isPlayerSelf) && <PlayerFriends></PlayerFriends>}
                {(currentWindow === "HISTORY" && isPlayerSelf) && <PlayerHistory></PlayerHistory>}
            </section>
        </>
    )
}