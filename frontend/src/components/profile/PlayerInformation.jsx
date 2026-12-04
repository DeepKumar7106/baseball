export default function PlayerInformation() {
    return (
        <>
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
                                <img src="" alt="" />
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
                    <div className="player-information-section__container-stats"></div>
                </div>
            </section>
        </>
    )
}
