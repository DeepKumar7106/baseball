import { useEffect, useState } from "react"
import { acceptFriend, addFriend, checkFriendship, removeFriend } from "../../scripts/friends.api"
import ErrorState from "../ui/ErrorState"
import LoadingSpinner from "../ui/LoadingSpinner"
import { useAuth } from "../../context/useAuth"
import FriendInviteControls from "../FriendInviteControls"
import { useSocket } from "../../context/SocketContext"

const STATUS_MAP = {
    INCOMING_PENDING : "Accept", // add a reject button if it is an incoming request
    OUTGOING_PENDING : "Requested",
    FRIENDS : "Friends",
    BLOCKED : "Blocked",
    NONE : "Add Friend",
}

export default function Friendship({ sender, receiver }) {
    const [ buttonMessage, setButtonMessage ] = useState("add friend")
    const [ friendshipStatus, setFriendshipStatus ] = useState("")
    const [ loading, setLoading ] = useState(true)
    const [ submitting, setSubmitting ] = useState(false)
    const [ error, setError ] = useState("")

    const socket = useSocket()

    const { token } = useAuth()

    useEffect(() => {
        if (!sender || !receiver || sender === receiver) {
            setLoading(false)
    
            return
        }
        
        const controller = new AbortController()
        setLoading(true)
        setError("")
        
        checkFriendship(sender, receiver, controller.signal)
        .then((data) => {
            const res = data.body
            
            const nextState = res.state
            setFriendshipStatus(nextState)
            setButtonMessage(STATUS_MAP[nextState] ?? "Add Friend")
            setLoading(false)
        })
        .catch((err) => {
            if (err.name !== "AbortError") {
                setError(err.message)
                setLoading(false)
            }
        })
        .finally(() => {
            if (!controller.signal.aborted) {
                setLoading(false);
            }
        })
        
        return () => controller.abort()
    }, [sender, receiver])
    
    if (!sender || !receiver || sender === receiver) {

        return null
    }
    
    if (loading) {
        return (
            <span className="friendship friendship--loading">
                <LoadingSpinner size="sm" label="checking" />
            </span>
        )
    }

    if (error && !friendshipStatus) {
        return <ErrorState title="Friendship unavailable" message={error} className="friendship friendship--error" />
    }
    
    const applyStatus = (nextState) => {
        setFriendshipStatus(nextState)
        setButtonMessage(STATUS_MAP[nextState] ?? "Add Friend")
    }

    const performFriendAction = async (action) => {
        if (submitting) return
        setSubmitting(true)
        setError("")

        try {
            switch (action) {
                case "ADD": {
                        const { status } = await addFriend(sender, receiver, token)
                        if (status === 201) applyStatus("OUTGOING_PENDING")
                        }
                    break
                    case "ACCEPT": {
                            const { status } = await acceptFriend(sender, receiver, token)
                            if (status === 200 || status === 201) applyStatus("FRIENDS")
                        }

                    break
                case "REJECT":
                case "REMOVE": {
                        const res = await removeFriend(sender, receiver, token)
                        if (res?.status === 200 || res?.status === 204 || res?.ok) applyStatus("NONE")
                    }
                    break
            
                default:
                    break
            }
        } catch (err) {
            setError(err.message || "Action failed");
        } finally {
            setSubmitting(false);
        }
    }

    const handlePrimaryClick = () => {

        switch (friendshipStatus) {
            case "NONE":
                { performFriendAction("ADD") }
                break
            case "INCOMING_PENDING":
                { performFriendAction("ACCEPT") }
                break
            case "FRIENDS":
            case "OUTGOING_PENDING":
                { performFriendAction("REMOVE") }
                break
            default:
                break
        }
    }

    return (
        <div className="friendship" data-state={friendshipStatus}>
            <div className="friendship__actions" role="group" aria-label="Friendship actions">
                <button
                    type="button"
                    disabled = { submitting || friendshipStatus === "BLOCKED" }
                    className={`friendship__btn friendship__btn--primary friendship__btn--${friendshipStatus.toLowerCase() || "idle"}`}
                    onClick={ handlePrimaryClick }
                    >
                    {submitting ? "sending..." : buttonMessage}
                </button>
                {friendshipStatus === "INCOMING_PENDING" && (
                    <button
                        type="button"
                        disabled = {submitting}
                        onClick={() => {performFriendAction("REJECT")}}
                        className="friendship__btn friendship__btn--ghost"
                    >
                        Reject
                    </button>
                )}
                <FriendInviteControls socket={socket} friendId={receiver} />
                {/* <button
                    type="button"
                    className="friendship__btn friendship__btn--outline"
                    // onclick multiplayer 1 v 1, if the other player online too
                >
                    match
                </button> */}
            </div>

            {error && (
                <p className="friendship__error" role="alert">{error}</p>
            )}
        </div>
    )
}
