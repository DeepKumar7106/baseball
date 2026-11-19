import { useContext } from "react"
import AuthContext from "./authContext"

export function useAuth() {
    const context = useContext(AuthContext)

    if (!context) {
        throw new Error('Invalid usage of useAuth')
    }

    return context
}
