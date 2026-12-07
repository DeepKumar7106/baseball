import { useAuth } from "../../context/useAuth"
import Friendship from "./Friendship"

export default function PlayerProfile({ mode, user }) {
    const isOwnProfile = mode === "self"
    const { user:sender } = useAuth()
    return (
        <>
            <section className="player-profile-section">
                <div className="player-profile-section__nav">
                    <button>
                        -home
                    </button>
                </div>
                <div className="player-profile-section__profile">
                    <div className="player-profile-section__profile-img-box"></div>
                    <div className="player-profile-section__player-details">
                        <div className="player-profile-section__player-details__text">
                            <h2>{user.username}</h2>
                            <h3>{user.playerTag ? `#${user.playerTag}` : "#unknown"}</h3>
                        </div>
                        {!isOwnProfile && <Friendship sender={sender.id} receiver={user.id}></Friendship>}
                    </div>
                    <div className="player-profile-section__player-share">
                        {/* could use a map */}
                        <button>copy link</button>
                        <div>
                            <div className="twitch"></div>
                            <div className="discord"></div>
                            <div className="insta"></div>
                            <div className="yt"></div>
                        </div>
                    </div>
                </div>
            </section>
        </>
    )
}
