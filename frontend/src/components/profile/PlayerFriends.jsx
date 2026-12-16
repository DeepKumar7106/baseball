import { useEffect, useState } from "react"
import { useAuth } from "../../context/useAuth"
import { fetchFriendsList } from "../../scripts/friends.api"
import Avatar from "../ui/Avatar"
import EmptyState from "../ui/EmptyState"
import ErrorState from "../ui/ErrorState"
import SkeletonLoader from "../ui/SkeletonLoader"
import StatusBadge from "../ui/StatusBadge"

export default function PlayerFriends() {
    const [ friendsList, setFriendsList ] = useState([])
    const [ loading, setLoading ] = useState(true)
    const [ error, setError ] = useState(null)

    const { user } = useAuth()
    
    useEffect(() => {
        const controller = new AbortController()

        setLoading(true)
        setError(null)
        
        fetchFriendsList(user.id, controller.signal)
        .then((result) => {
            const list = result.body
            setFriendsList(Array.isArray(list.friends) ? list.friends : [])
        })
        .catch((err) => {
            if (err.name !== "AbortError") {
                setError(err.message)
            }
        })
        .finally(() => {
            setLoading(false)
        })

        return () => controller.abort()
    }, [user.id])

    if (loading) {
        return <SkeletonLoader variant="list" count={4} className="friends-list__skeleton" />
    }

    if (error) {
        return <ErrorState title="Friends unavailable" message={error} />
    }

    if (!friendsList || friendsList.length === 0) {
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
                <span className="friends-list__count">{friendsList.length} total</span>
            </header>

            <ul className="friends-list__items">
                {friendsList.map((friend, index) => (
                    <li className="friend-card" key={index}>
                        <Avatar name={friend.username} size="md" />
                        <div className="friend-card__info">
                            <h3>{friend.username}</h3>
                            <span className="friend-card__meta">player</span>
                        </div>
                        <StatusBadge variant="accepted">friend</StatusBadge>
                    </li>
                ))}
            </ul>
        </div>
    )
}