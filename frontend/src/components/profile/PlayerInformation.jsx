import { useEffect, useState } from "react"
import { useAuth } from "../../context/useAuth"
import PlayerSummary from "./PlayerSummary"
import PlayerFriends from "./PlayerFriends"
import PlayerHistory from "./PlayerHistory"

const TABS = [
    { id: "STATISTICS", label: "stats" },
    { id: "FRIENDS", label: "friends" },
    { id: "HISTORY", label: "history" },
]

export default function PlayerInformation({ user }) {
    const { user: authUser } = useAuth()
    const [ currentWindow, setCurrentWindow ] = useState("STATISTICS")
    const [ isPlayerSelf, setIsPlayerSelf ] = useState(false)

    useEffect(() => {
        if (authUser.id === user.id) setIsPlayerSelf(true)
    }, [user.id])

    const visibleTabs = TABS.filter((tab) => tab.id === "STATISTICS" || isPlayerSelf)

    return (
        <section className="player-information-section">
            <div className="player-information-section__nav" role="tablist" aria-label="Player details">
                {visibleTabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        id={`player-tab-${tab.id}`}
                        aria-selected={currentWindow === tab.id}
                        aria-controls={`player-panel-${tab.id}`}
                        className="player-information-section__nav__item"
                        onClick={() => { setCurrentWindow(tab.id) }}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div
                className="player-information-section__panel"
                role="tabpanel"
                id={`player-panel-${currentWindow}`}
                aria-labelledby={`player-tab-${currentWindow}`}
            >
                {currentWindow === "STATISTICS" && <PlayerSummary user={user} />}
                {(currentWindow === "FRIENDS" && isPlayerSelf) && <PlayerFriends />}
                {(currentWindow === "HISTORY" && isPlayerSelf) && <PlayerHistory />}
            </div>
        </section>
    )
}
