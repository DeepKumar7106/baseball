import { useEffect, useState } from "react"
import { fetchPlayerStat } from "../../scripts/player.api"

export default function PlayerInformation({ user }) {
    const [playerStat, setPlayerStat] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    useEffect(() => {
        const controller = new AbortController()
        setLoading(true)
        setError(null)

        fetchPlayerStat(user.id, controller.signal)
        .then((result) => {
            const { highscore, totalGames, totalWins } = result.body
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
            setLoading(false)
        })
        .catch((err) => {
            if (err.name !== "AbortError") {
                setError(err.message)
                setLoading(false)
            }
        })

        return () => controller.abort()
    }, [user.id])

    return (
        <>
            {!loading ? 
            <section className="player-information-section">
                <div className="player-information-section__nav">
                    <div className="player-information-section__nav__item">stats</div>
                    <div className="player-information-section__nav__item">friends</div>
                    <div className="player-information-section__nav__item">history</div>
                </div>
                <div className="player-information-section__container">
                    <div className="player-information-section__container-last-match">
                        <h2>last match</h2>
                        <div className="opponent-player">
                            <div className="profile-img">
                                {/* <img src="" alt="" /> */}
                            </div>
                                <div>
                                    <h3>[OPPONENT-NAME]</h3>
                                    <p>[opponent-tag]</p>
                        </div>
                                </div>
                        <article>
                            <h2>game summary</h2>
                            <p><span>50</span> runs in <span>50</span> balls</p>
                            <p>player won/lost the game</p>
                            <p>opponent scored <span>50</span> runs in <span>50</span> balls</p>
                        </article>
                    </div>
                    <div className="player-information-section__container-stats">
                        <div className="player-information-section__container-stats-circles"
                           style={{ "--stop": `${playerStat?.safeStop ? playerStat?.safeStop : 100}%` }}
                        >
                            <div className="highscore">
                                <div className="circle">
                                    <p>{playerStat.highscore ? playerStat.highscore : 0}</p>
                                </div>
                                <p>highscore</p>
                            </div>
                            <div className="win-ratio">
                                <div className="circle">
                                    <p>{playerStat.winRatio ? playerStat.winRatio : 0}</p>
                                </div>
                                <p>Win-ratio</p>
                            </div>
                            <div className="win-loss">
                                <div className="circle">
                                    <p>
                                    {`${playerStat.totalWins ? playerStat.totalWins : 0}/${playerStat.lostGames ? playerStat.lostGames : 0}`}
                                    </p>
                                </div>
                                <p>win/loss</p>
                            </div>
                        </div>
                        <div className="player-information-section__container-stats-misc"></div>
                    </div>
                </div>
            </section>
            :<div>loading....</div>}
        </>
    )
}