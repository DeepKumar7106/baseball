import jwt from 'jsonwebtoken'

export const requireAuth = (req, res, next) => {
    const authHeader = req.headers['authorization']
    const [scheme, token] = (authHeader || '').split(' ')

    if (!token || scheme.toLowerCase() !== 'bearer') {
        return res.status(401).json({ error: 'Please log in to proceed!' })
    }

    try {
        const SECRET = process.env.JWT_SECRET
        const decoded = jwt.verify(token, SECRET)
        req.user = decoded
        next()
    } catch (error) {
        return res.status(403).json({ error: 'Session expired or invalid token!' })
    }
}
