import jwt from "jsonwebtoken"

export function verifyAuthToken(token) {
    if (!token || typeof token !== "string") {
        throw new Error("Missing application token")
    }
        
    const secret = process.env.JWT_SECRET
    if (!secret) {
        throw new Error("JWT ain't configured")
    }
    
    return jwt.verify(token, secret)
}