async function fetchPlayerStat(playerId, signal) {
    const res = await fetch(`http://localhost:5000/api/player/${playerId}/stat`, { signal })
    if (!res.ok) {
        throw new Error(`Request failed for player stats: ${res.status}`)
    }

    return res.json()
}

export { fetchPlayerStat }