import { useEffect, useState } from "react"
import { useAuth } from "../../context/useAuth"
import { fetchFriendsList } from "../../scripts/friends.api"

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

    if (loading) return <div className="component-loading">Loading</div>
    if (error) return <div className="component-error">{error}</div>

    if (!friendsList || friendsList.length === 0) {
        return <div className="component-no-history">No friend</div>;
    }


    return (
        <>
            <ul>
                {friendsList.map((friend, index) => (
                <li key={index}>{friend}</li>
                ))}
            </ul>
        </>
    )
}