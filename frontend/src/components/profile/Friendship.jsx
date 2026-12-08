import { useEffect, useState } from "react"
import { acceptFriend, addFriend, checkFriendship, removeFriend } from "../../scripts/friends.api"

const STATUS_MAP = {
    INCOMING_PENDING : "Accept", // add a reject button if it is an incoming request
    OUTGOING_PENDING : "Requested",
    FRIENDS : "Friends",
    BLOCKED : "Blocked",
    NONE : "Add Friend",
}

export default function Friendship({ sender, receiver }) {
    console.log("rendered")
    const [ buttonMessage, setButtonMessage ] = useState("add friend")
    const [ friendshipStatus, setFriendshipStatus ] = useState("")
    const [ loading, setLoading ] = useState(true)
    const [ submitting, setSubmitting ] = useState(false)
    const [ error, setError ] = useState("")
    console.log(!error)
    useEffect(() => {
        if (!sender || !receiver || sender === receiver) {
            setLoading(false)
            console.log("not send/reciev")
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
        console.log("not send/reciev")
        return null
    }
    
    if (loading) return <div>Loading</div>
    if (error) return <div>{error}</div>
    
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
                        const { status } = await addFriend(sender, receiver)
                        if (status === 201) applyStatus("OUTGOING_PENDING")
                        }
                    break
                    case "ACCEPT": {
                            const { status } = await acceptFriend(sender, receiver)
                            if (status === 200 || status === 201) applyStatus("FRIENDS")
                        }

                    break
                case "REJECT":
                case "REMOVE": {
                        const res = await removeFriend(sender, receiver)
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
        console.log(friendshipStatus, " clicked")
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
        <> 
            <div className="player-profile-section__player-details__button-wrapper">
                <button 
                    type="button"
                    disabled = { submitting || friendshipStatus === "BLOCKED" }
                    className="player-profile-section__player-details__button button-1"
                    onClick={ handlePrimaryClick }
                    >
                    {submitting ? "Sending.... " : buttonMessage}
                </button>
                {friendshipStatus === "INCOMING_PENDING" && (
                    <button 
                        type="button"
                        disabled = {submitting}
                        onClick={() => {performFriendAction("REJECT")}}
                        className="player-profile-section__player-details__button button-reject"
                    >
                        Reject
                    </button>
                )}
                <button 
                    type="button"
                    disabled = { submitting || friendshipStatus === "BLOCKED" }
                    className="player-profile-section__player-details__button button-2"
                    // onclick multiplayer 1 v 1, if the other player online too
                    onClick={ () => {console.log("match")}}
                >
                        match 
                </button>
            </div>
        </>
    )
}