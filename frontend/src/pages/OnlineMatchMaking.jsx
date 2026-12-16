// display in list (name, online/offline, challenge)
// if an incoming request instead of challenge, option to accept or decline 

import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useSocket } from "../context/SocketContext";
import { useEffect, useState } from "react";
import SkeletonLoader from "../components/ui/SkeletonLoader";
import ErrorState from "../components/ui/ErrorState";
import EmptyState from "../components/ui/EmptyState";
import { fetchFriendsList } from "../scripts/friends.api";
import Avatar from "../components/ui/Avatar";

function removeByInviteId(map, inviteId) {
    const next = { ...map }
    for (const key of Object.keys(next)) {
        if (next[key]?.inviteId === inviteId) delete next[key]
    }
    return next
}

export default function OnlineMatchMaking() {
    const { user, isAuthenticated } = useAuth()
    const socket = useSocket()
    const navigate = useNavigate()
    const [friendList, setFriendList] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [incomingInvites, setIncomingInvites] = useState({})
    const [sentInvites, setSentInvites] = useState({})
    const [statusMessage, setStatusMessage] = useState("")

    useEffect(() => {
        setError(null)
        setLoading(true)
        let isCurrent = true

        const controller = new AbortController()

        fetchFriendsList(user.id, controller.signal)
        .then((res) => {
            if (!isCurrent) return
            const list = res.body
            setFriendList(Array.isArray(list.friends) ? list.friends : null)
        })
        .catch((err) => {
            if (!isCurrent || err.name === "AbortError") return
            setError(`Error during fetching in match making : ${err}`)
        })
        .finally(() => {
            if (isCurrent)
                setLoading(false)
        })

        return () => {
            isCurrent = false
            controller.abort()
        }
    }, [user.id])

    useEffect(() => {
        if (!socket) return

        const onReceived = (invite) => {
            setIncomingInvites((prev) => ({ ...prev, [invite.fromPlayerId]: invite }))
            setStatusMessage("")
        }

        const onSent = ({ inviteId, toPlayerId }) => {
            setSentInvites((prev) => ({ ...prev, [toPlayerId]: { inviteId } }))
            setStatusMessage("Challenge sent")
        }

        const onDeclined = ({ inviteId }) => {
            setSentInvites((prev) => removeByInviteId(prev, inviteId))
            setStatusMessage("Challenge declined")
        }

        const onExpired = ({ inviteId }) => {
            setIncomingInvites((prev) => removeByInviteId(prev, inviteId))
            setSentInvites((prev) => removeByInviteId(prev, inviteId))
            setStatusMessage("Challenge expired")
        }

        const onAccepted = ({ matchId }) => {
            setIncomingInvites({})
            setSentInvites({})
            navigate(`/match/${matchId}`)
        }

        const onError = (err) => {
            setStatusMessage(err?.message || "Challenge failed")
        }

        socket.on("invite:received", onReceived)
        socket.on("invite:sent", onSent)
        socket.on("invite:declined", onDeclined)
        socket.on("invite:expired", onExpired)
        socket.on("invite:accepted", onAccepted)
        socket.on("invite:error", onError)

        return () => {
            socket.off("invite:received", onReceived)
            socket.off("invite:sent", onSent)
            socket.off("invite:declined", onDeclined)
            socket.off("invite:expired", onExpired)
            socket.off("invite:accepted", onAccepted)
            socket.off("invite:error", onError)
        }
    }, [socket, navigate])

    const challenge = (friend) => {
        if (!socket || !friend?.playerId) return
        setStatusMessage("")
        socket.emit("invite:send", { toPlayerId: friend.playerId })
    }

    const acceptInvite = (invite) => {
        if (!socket || !invite?.inviteId) return
        socket.emit("invite:accept", { inviteId: invite.inviteId })
    }

    const declineInvite = (invite) => {
        if (!socket || !invite?.inviteId) return
        socket.emit("invite:decline", { inviteId: invite.inviteId })
        setIncomingInvites((prev) => removeByInviteId(prev, invite.inviteId))
    }

    if (!isAuthenticated) return <Navigate to="/auth" replace />
    if (loading) return <SkeletonLoader variant={"list"} count={5} />
    if (error) return <ErrorState title={"No friends"} message="Make friends to play online" />
    
    if (!friendList || friendList.length === 0) {
        return (
            <EmptyState
            image="/imgs/noFriends.svg"
            title="No friends yet"
            description="Search for players by their tag and send your first friend request."
            />
        )
    }
    
    return (
        <div className="friends-list">
            <header className="friends-list__head">
                <h2>friends</h2>
                <span className="friends-list__count">{friendList.length} total</span>
            </header>

            {statusMessage && <p className="friends-list__status">{statusMessage}</p>}

            <ul className="friends-list__items">
                {friendList.map((friend) => {
                    const incoming = incomingInvites[friend.playerId]
                    const outgoing = sentInvites[friend.playerId]
                    const isOnline = Boolean(incoming || outgoing)

                    return (
                        <li className="friend-card" key={friend.playerId}>
                            <Avatar name={friend.username} size="md" />
                            <div className="friend-card__info">
                                <h3>{friend.username}</h3>
                                <span className="friend-card__meta">{isOnline ? "online" : "offline"}</span>
                            </div>
                            {incoming ? (
                                <div className="friendship__actions">
                                    <button
                                        type="button"
                                        className="friendship__btn friendship__btn--primary"
                                        onClick={() => acceptInvite(incoming)}
                                    >
                                        Accept
                                    </button>
                                    <button
                                        type="button"
                                        className="friendship__btn friendship__btn--ghost"
                                        onClick={() => declineInvite(incoming)}
                                    >
                                        Decline
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    className="friendship__btn friendship__btn--outline"
                                    onClick={() => challenge(friend)}
                                    disabled={Boolean(outgoing)}
                                >
                                    {outgoing ? "Invited" : "Challenge"}
                                </button>
                            )}
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}
