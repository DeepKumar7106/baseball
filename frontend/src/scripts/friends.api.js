async function addFriend( tom, jerry, token ) {
    const res = await fetch('http://localhost:5000/api/friend/add', {
        method : "POST",
        headers: { 
            ...(token ? { Authorization : `Bearer ${token}`}: {}),
            "Content-Type": "application/json" 
        },
        body: JSON.stringify({ tom, jerry })
    })
    if (!res.ok) {
        throw new Error(`Error during creating friendship, ${res.status}`)
    }

    return { status: res.status, body: res.body }
}

async function removeFriend( tom, jerry, token ) {
    console.log("triggered")
    const res = await fetch('http://localhost:5000/api/friend/remove', {
        method : "POST",
        headers: { 
            ...(token ? { Authorization : `Bearer ${token}`}: {}),
            "Content-Type": "application/json" 
        },
        body: JSON.stringify({ tom, jerry })
    })
    if (!res.ok) {
        throw new Error(`Error during removing friendship, ${res.status}`)
    }
    
    return { status: res.status, body: res.body }
    
}

async function blockFriend( tom, jerry ) {
    const res = await fetch('http://localhost:5000/api/friend/block', {
        method : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tom, jerry })
    })
    if (!res.ok) {
        throw new Error(`Error during blocking friendship, ${res.status}`)
    }
    
    return { status: res.status, body: res.body }
    
}

async function acceptFriend( tom, jerry, token ) {
    const res = await fetch('http://localhost:5000/api/friend/accept', {
        method : "POST",
        headers: { 
            ...(token ? { Authorization : `Bearer ${token}`}: {}),
            "Content-Type": "application/json" 
        },
        body: JSON.stringify({ tom, jerry })
    })
    if (!res.ok) {
        throw new Error(`Error during accepting friendship, ${res.status}`)
    }
    
    return { status: res.status, body: res.body }

}

async function checkFriendship(tom, jerry, signal) {
    const res = await fetch('http://localhost:5000/api/friend/check', {
        method : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tom, jerry }),
        signal
    })

    if (!res.ok) {
        throw new Error(`Error during finding friendship, ${res.status}`)
    }

    return res.json()
}

async function fetchFriendsList(playerID, signal) {
    const res = await fetch(`http://localhost:5000/api/friend/friends/${playerID}`, {
        method : "GET",
        headers: { "Content-Type": "application/json" },
        signal
    })

    if (!res.ok) {
        throw new Error(`Error during fetching friends, ${res.status}`)
    }

    return res.json()
}

export { addFriend, removeFriend, blockFriend, acceptFriend, checkFriendship, fetchFriendsList }