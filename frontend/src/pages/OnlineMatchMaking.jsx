// display in list (name, online/offline, challenge)
// if an incoming request instead of challenge, option to accept or decline 

import { Navigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useEffect, useState } from "react";
import SkeletonLoader from "../components/ui/SkeletonLoader";
import ErrorState from "../components/ui/ErrorState";
import { fetchFriendsList } from "../scripts/friends.api";
import Avatar from "../components/ui/Avatar";

export default function OnlineMatchMaking() {
    const { user, isAuthenticated } = useAuth()
    const [friendList, setFriendList] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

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

            <ul className="friends-list__items">
                {friendList.map((friend, index) => (
                    <li className="friend-card" key={index}>
                        <Avatar name={friend} size="md" />
                        <div className="friend-card__info">
                            <h3>{friend}</h3>
                            <span className="friend-card__meta">player</span>
                        </div>
                        <button type="button">Challenge</button>
                    </li>
                ))}
            </ul>
        </div>
    )
}