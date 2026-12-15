import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom" 

export default function FriendInviteControls({ socket, friendId }) {
    const navigate = useNavigate()
    const [incomingInvite, setIncomingInvite] = useState(null)
    const [statusMessage, setStatusMessage] = useState("")
    const [sending, setSending] = useState(false)

    useEffect(() => {
        if (!socket) return

        const onReceived = (invite) => {
            setIncomingInvite(invite)
        }

        const onSent = () => {
            setSending(false)
            setStatusMessage("Invite sent")
        }
        
        const onDeclined = () => {
            setSending(false)
            setStatusMessage("Invite declined")
        }

        const onExpired = ({ inviteId }) => {
            setSending(false)
            setIncomingInvite((prev) => (prev?.inviteId === inviteId ? null : prev))
            setStatusMessage("Invite expired")
        }

        const onAccepted = ({ matchId }) => {
            setIncomingInvite(null)
            setSending(false)
            navigate(`/match/${matchId}`)
        }

        const onError = (err) => {
            setSending(false)
            setStatusMessage(err?.message || "invite error")
        }

        socket.on("invite:received", onReceived)
        socket.on("invite:sent", onSent)
        socket.on("invite:declined", onDeclined)
        socket.on("invite:accepted", onAccepted)
        socket.on("invite:expired", onExpired)
        socket.on("invite:error", onError)
        
        return () => {
            socket.off("invite:received", onReceived)
            socket.off("invite:sent", onSent)
            socket.off("invite:declined", onDeclined)
            socket.off("invite:accepted", onAccepted)
            socket.off("invite:expired", onExpired)
            socket.off("invite:error", onError)
        }
    }, [socket, navigate])

    const sendInvite = () => {
        if (!friendId, !socket) return
        // AUDIT: [SECONDARY] Comma operator: `(!friendId, !socket)` evaluates only `!socket`. A present socket with undefined friendId passes through and emits to `toPlayerId: undefined`.
        setSending(true)
        setStatusMessage("")
        socket.emit("invite:send", { toPlayerId: friendId })
    }

    const acceptInvite = () => {
        if (!socket || !incomingInvite) return
        socket.emit("invite:accept", { inviteId: incomingInvite.inviteId })
    }

    const declineInvite = () => {
        if (!socket || !incomingInvite) return
        socket.emit("invite:decline", { inviteId: incomingInvite.inviteId })
        setIncomingInvite(null)
    }

    return(
        <div className="friend-invite">
            <button type="button" onClick={sendInvite} disabled={sending}>
                {sending?  "inviting..." : "Challenge 1v1"}
            </button>

            { statusMessage && <span className="friend-invite__status">{statusMessage}</span> }

            {incomingInvite && <div className="friend-invite__banner">
                <p>1v1 match invite from {incomingInvite.fromPlayerId}</p>
                <button type="button" onClick={acceptInvite}>Accept</button>
                <button type="button" onClick={declineInvite}>Decline</button>
            </div>}
        </div>
    )
}