import { useState } from "react"
import AuthContext from "./authContext"

const loadStoredSession = () => {
    try {
        const savedToken = localStorage.getItem('token')
        const savedUser = localStorage.getItem('user')

        if (savedToken && savedUser) {
            return {
                token: savedToken,
                user: JSON.parse(savedUser),
            }
        }
    } catch (error) {
        console.error("Error fetching through localstorage", error)
        localStorage.removeItem('token')
        localStorage.removeItem('user')
    }

    return { token: null, user: null }
}

export function AuthProvider({ children }) {
    const [session, setSession] = useState(loadStoredSession)

    const login = (token, userData) => {
        localStorage.setItem('token', token)
        localStorage.setItem('user', JSON.stringify(userData))

        setSession({ token, user: userData })
    }

    const logout = () => {
        localStorage.removeItem('token')
        localStorage.removeItem('user')

        setSession({ token: null, user: null })
    }

    const value = {
        user: session.user,
        token: session.token,
        login,
        logout,
        isAuthenticated: !!session.token,
    }

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}
