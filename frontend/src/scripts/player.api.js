async function fetchPlayerStat(playerId, signal) {
    const res = await fetch(`http://localhost:5000/api/player/${playerId}/stat`, { signal })
    if (!res.ok) {
        throw new Error(`Request failed for player stats: ${res.status}`)
    }
    
    return res.json()
}

async function fetchPlayerHistory(playerId, signal) {
    const res = await fetch(`http://localhost:5000/api/player/history/${playerId}`, { signal })
    if (!res.ok) {
        throw new Error("Request failed for fetching game history")
    }

    const data = await res.json()
    
    return data.body.gameHistory
}

async function fetchLastMatch(playerId, signal) {
    const res = await fetch(`http://localhost:5000/api/player/lastmatch/${playerId}`, { signal })
    
    const data = await res.json().catch(() => ({}))
    
    if (!res.ok) {
        throw new Error(data.message || `Failed to load last match (${res.status})`)
    }
    
    console.log(data.body)
    return data.body.formatted
    
}

async function fetchPlayerData(playerTag, signal) {
    const res = await fetch(`http://localhost:5000/api/player/search?inputTag=${encodeURIComponent(playerTag)}`, { signal })

    const data = await res.json()

    if (!res.ok) {
        throw new Error(data.message || `Failed to fetch player information ${res.status}`)
    }

    return data.user
}

export { fetchPlayerStat, fetchPlayerHistory, fetchLastMatch, fetchPlayerData }