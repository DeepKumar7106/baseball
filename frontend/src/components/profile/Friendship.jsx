import { useEffect, useState } from "react"
import { checkFriendship } from "../../scripts/friends.api"
import { send } from "vite"

export default function Friendship({ sender, receiver }) {
    const [ buttonMessaga, setButtonMessage ] = useState("add friend")

    useEffect(() => {
        const controller = new AbortController()

        checkFriendship(sender, receiver, controller.signal)
        .then((data) => {
            if (data.canSendRequest) {
                setButtonMessage("Add Friend")
            } else {
                switch
                // was trying to integrate various messages to the button, please implement it
            }


        })

        return () => (controller.abort)
    }, [sender, receiver])

    return (
        <div className="player-profile-section__player-details__button-wrapper">
            <button className="player-profile-section__player-details__button button-1">{buttonMessaga}</button>
            <button className="player-profile-section__player-details__button button-2">match</button>
        </div>
    )
}