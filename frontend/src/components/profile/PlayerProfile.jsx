import { useAuth } from "../../context/useAuth"
import Avatar from "../ui/Avatar"
import Friendship from "./Friendship"

export default function PlayerProfile({ mode, user }) {
    const isOwnProfile = mode === "self"
    const { user: sender } = useAuth()
    const displayName = user?.username || "Unknown player"
    const displayTag = user?.playerTag ? `#${user.playerTag}` : "#unknown"

    return (
        <section className="player-profile-section">
            <div className="player-profile-section__nav">
                <button type="button" className="player-profile-section__back">
                    <i className="fa-solid fa-arrow-left" aria-hidden="true" />
                    <span>home</span>
                </button>
            </div>

            <div className="player-profile-section__profile">
                <div className="player-profile-section__identity">
                    <Avatar name={displayName} size="xl" tone="accent" className="player-profile-section__avatar" />
                    <div className="player-profile-section__player-details">
                        <h2>{displayName}</h2>
                        <span className="player-profile-section__tag">{displayTag}</span>
                        {!isOwnProfile && (
                            <div className="player-profile-section__actions">
                                <Friendship sender={sender.id} receiver={user.id} />
                            </div>
                        )}
                    </div>
                </div>

                <div className="player-profile-section__player-share">
                    <button type="button" className="player-profile-section__share-btn">
                        <i className="fa-solid fa-link" aria-hidden="true" />
                        <span>copy link</span>
                    </button>
                    <div className="player-profile-section__socials" aria-label="Social links">
                        <span className="player-profile-section__social player-profile-section__social--twitch" aria-hidden="true">
                            <i className="fa-brands fa-twitch" />
                        </span>
                        <span className="player-profile-section__social player-profile-section__social--discord" aria-hidden="true">
                            <i className="fa-brands fa-discord" />
                        </span>
                        <span className="player-profile-section__social player-profile-section__social--insta" aria-hidden="true">
                            <i className="fa-brands fa-instagram" />
                        </span>
                        <span className="player-profile-section__social player-profile-section__social--yt" aria-hidden="true">
                            <i className="fa-brands fa-youtube" />
                        </span>
                    </div>
                </div>
            </div>
        </section>
    )
}
