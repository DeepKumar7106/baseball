import { useLocation, useParams } from "react-router-dom"
import Profile from "./Profile"

export default function PlayerDetails() {
    const { playerTag } = useParams()
    const location = useLocation()

    const playerGameTag = playerTag ? decodeURIComponent(playerTag) : ""
    const user = location.state ? location.state : null

    // fetch the player details,stats

    return (
        <>
            <Profile 
                mode = "other" 
                user = { user }
            ></Profile>
        </>
    )
}