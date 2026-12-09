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
    console.log(data.body.gameHistory)
    return data.body.gameHistory
}

export { fetchPlayerStat, fetchPlayerHistory }