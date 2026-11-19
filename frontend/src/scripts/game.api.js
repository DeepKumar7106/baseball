import { API_URL } from './config'

const getAuthHeaders = () => {
    const token = localStorage.getItem('token')

    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
}

const requestJSON = async (path, options = {}) => {
    const response = await fetch(`${API_URL}${path}`, options)

    let data
    try {
        data = await response.json()
    } catch {
        data = {}
    }

    if (!response.ok) {
        throw new Error(data.error || `Request failed with status ${response.status}`)
    }

    return data
}

const createGame = () => {
    return requestJSON('/api/game', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({}),
    })
}

const postScore = ({ playerID, gameID, inningNumber, ballsPlayed, totalScore }) => {
    return requestJSON('/api/game/score', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ playerID, gameID, inningNumber, ballsPlayed, totalScore }),
    })
}

const postCpuScore = (payload) => postScore(payload)

const patchWinner = ({ winningPlayerID, gameID }) => {
    return requestJSON(`/api/game/${gameID}/winner`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ winningPlayerID }),
    })
}

export { createGame, postScore, postCpuScore, patchWinner }
