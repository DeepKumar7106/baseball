import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client"
import { useAuth } from "./useAuth.js"

const SocketContext = createContext(null)
const SOCKET_URL = import.meta.env.VITE_API_URL || "http://localhost:5000"

export function SocketProvider({ children }) {
    const { token, user } = useAuth()
    const [socket, setSocket] = useState(null)

    useEffect(() => {
        // AUDIT: [INFO] Connection is gated on `user?.id` (the User UUID, which is also the value used as senderID/receiverID/playerId everywhere). This matches the current auth shape; no `player` property exists on the auth context.
        if (!token || !user?.id) {
            setSocket(null)
            return
        }

        const client = io(SOCKET_URL, {
            auth: { token },
            withCredentials: true,
            authConnect: true, // AUDIT: [INFO] `authConnect` is not a valid socket.io-client option and is ignored; connection is already gated by token/user?.id above (autoConnect defaults to true).
        })

        client.on("connect_error", (err) => {
            console.error("Socket connection failed: ", err.message)
        })

        setSocket(client)

        return(() =>{
            client.removeAllListeners()
            client.disconnect()
            setSocket(null)
        })
    }, [token, user?.id])

    return (
        <SocketContext.Provider value={socket}>
            {children}
        </SocketContext.Provider>
    )
}

export function useSocket() {
    return useContext(SocketContext)
}