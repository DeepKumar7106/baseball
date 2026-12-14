import { useNavigate } from "react-router-dom";
import { useSocket } from "../context/ScoketContext";
import { useEffect, useState } from "react";

export default function GlobalInviteListener() {
    const socket = useSocket()
    const navigate = useNavigate()
    const [invite, setInvite] = useState(null)

    useEffect(() => {
        if (!socket) return

        const onReceived = (payload) => setInvite(payload)
        const onExpired = ({ inviteId }) => {
            setInvite((prev) => (prev?.inviteId === inviteId ? null : prev))
        }
        const onAccepted = ({ matchId }) => {
            setInvite(null)
            navigate(`/match:${matchId}`)
        }

        socket.on("invite:received", onReceived)
        socket.on("invite:expired", onExpired)
        socket.on("invite:accepted", onAccepted)
        
        return () => {
            socket.off("invite:received", onReceived)
            socket.off("invite:expired", onExpired)
            socket.off("invite:accepted", onAccepted)
        }
    }, [socket, navigate])

    if (!invite) return null

    const handleAccept = () => {
        socket?.emit("invite:accept", { inviteId: invite.inviteId })
    }

    const handleDecline = () => {
        socket?.emit("invite:decline", { inviteId: invite.inviteId })
        setInvite(null)
    }

    return (
        <div className="invite-toast">
            <p>1v1 challenge from {invite.fromPlayerId}</p>
            <button type="button" onClick={handleAccept}>Accept</button>
            <button type="button" onClick={handleDecline}>Decline</button>
        </div>
    )
}