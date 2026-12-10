import { useState } from "react"
import { API_URL } from "../scripts/config"
import { useNavigate } from "react-router-dom"
import EmptyState from "../components/ui/EmptyState"
import LoadingSpinner from "../components/ui/LoadingSpinner"

export default function Search() {
    const [isSearching, setIsSearching] = useState(false)
    const [error, setError] = useState("")
    const navigate = useNavigate()

    const searchPlayer = async (e) => {
        e.preventDefault()
        setError("")

        const normaliseTag = (playerTag) => {
            if (!playerTag.startsWith('#')) return playerTag
            return playerTag.slice(1).toLowerCase()
        }

        const formData = new FormData(e.target)
        const inputTag = normaliseTag(formData.get('inputTag')?.toString().trim())

        if (!inputTag) {
            setError("Enter a player tag or username.")
            return
        }

        setIsSearching(true)

        try {
            const response = await fetch(
                `${API_URL}/api/player/checkPlayer/${encodeURIComponent(inputTag)}`,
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

            navigate(`/u/${encodeURIComponent(inputTag)}`)
        } catch (searchError) {
            setError(searchError.message)
        } finally {
            setIsSearching(false)
        }
    }

    return (
        <main className="search-main">
            <div className="search-layout">
                <section className="search-panel">
                    <header className="search-panel__head">
                        <span className="search-panel__eyebrow">player finder</span>
                        <h1>find a player</h1>
                        <p>Search the league by player tag or username.</p>
                    </header>

                    <form className="search-form" onSubmit={searchPlayer}>
                        <label className="search-form__label" htmlFor="search-tag">
                            player tag or username
                        </label>
                        <div className="search-form__field">
                            <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
                            <input
                                type="text"
                                name="inputTag"
                                id="search-tag"
                                placeholder="e.g. #QQQ9Q91U"
                                autoComplete="off"
                            />
                        </div>
                        <button type="submit" className="search-form__submit" disabled={isSearching}>
                            {isSearching ? "searching..." : "search"}
                        </button>
                    </form>
                </section>

                <div className="search-results" aria-live="polite">
                    {isSearching && (
                        <LoadingSpinner size="lg" label="searching the league" />
                    )}

                    {!isSearching && error && (
                        <EmptyState
                            image="/imgs/playerNotFound.png"
                            title="Player not found"
                            description={error}
                        />
                    )}

                    {!isSearching && !error && (
                        <div className="search-results__hint">
                            <span className="search-results__hint-icon" aria-hidden="true">
                                <i className="fa-solid fa-hashtag" />
                            </span>
                            <h2>how it works</h2>
                            <p>
                                Every player has a unique tag. Enter it exactly as it appears on their
                                profile, including the leading <strong>#</strong>, or use their username.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </main>
    )
}
