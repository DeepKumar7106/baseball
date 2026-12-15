import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client"
import { useAuth } from "./useAuth.js"

const SocketContext = createContext(null)
const SOCKET_URL = import.meta.env.VITE_API_URL || "http://localhost:5000"

export function SocketProvider({ children }) {
    const { token, user } = useAuth()
    const [socket, setSocket] = useState(null)

    useEffect(() => {
        if (!token || !user?.id) {
            setSocket(null)
            return
        }

        const client = io(SOCKET_URL, {
            auth: { token },
            withCredentials: true,
            authConnect: true,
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