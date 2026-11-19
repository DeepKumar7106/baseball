import { useState } from "react"
import { API_URL } from "../scripts/config"

export default function Search() {
    const [isSearching, setIsSearching] = useState(false)
    const [player, setPlayer] = useState(null)
    const [error, setError] = useState("")

    const searchPlayer = async (e) => {
        e.preventDefault()
        setError("")
        setPlayer(null)

        const formData = new FormData(e.target)
        const inputTag = formData.get('inputTag')?.toString().trim()

        if (!inputTag) {
            setError("Enter a player tag or username.")
            return
        }

        setIsSearching(true)

        try {
            const response = await fetch(
                `${API_URL}/api/player/search?inputTag=${encodeURIComponent(inputTag)}`,
                {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                    },
                }
            )

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.error || "Search failed")
            }

            setPlayer(data.user)
        } catch (searchError) {
            setError(searchError.message)
        } finally {
            setIsSearching(false)
        }
    }

    return (
        <>
            <main className="seach-main">
                <form
                    className="search-form"
                    onSubmit={searchPlayer}
                >
                    <label htmlFor="search-tag">Enter the player tag or username</label>
                    <input type="text" name="inputTag" id="search-tag" placeholder="Eg: #QQQ9Q91U" />
                    <button type="submit" disabled={isSearching}>
                        {isSearching ? "searching..." : "search"}
                    </button>
                </form>

                {isSearching && (
                    <div className="search-searching-container">
                        <h2>Searching for the player</h2>
                    </div>
                )}

                {!isSearching && error && (
                    <div className="search-searching-container">
                        <img src="/imgs/playerNotFound.png" alt="Player not found" />
                        <h2>{error}</h2>
                    </div>
                )}

                {!isSearching && player && (
                    <section className="player-profile-section">
                        <div className="player-profile-section__profile">
                            <div className="player-profile-section__profile-img-box"></div>
                            <div className="player-profile-section__player-details">
                                <div className="player-profile-section__player-details__text">
                                    <h2>{player.username}</h2>
                                    <h3>#{player.playerTag}</h3>
                                </div>
                                <div className="player-profile-section__player-details__button-wrapper">
                                    <p>Joined {new Date(player.createdAt).toLocaleDateString()}</p>
                                </div>
                            </div>
                        </div>
                    </section>
                )}
            </main>
        </>
    )
}
