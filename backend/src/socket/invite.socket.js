import crypto from "node:crypto"
import { prisma  } from "../lib/prisma.js"

const pendingInvites = new Map()
export const activeMatches = new Map()

async function areAcceptedFriends(playerA, playerB) {
    const friendship = await prisma.friendship.findFirst({
        where: {
            status: "ACCEPTED",
            OR: [
                { senderID: playerA, receiverID: playerB},
                { senderID: playerB, receiverID: playerA},
            ]
        },
        select: { id: true },
    })
    return Boolean(friendship)
}

export function registerInviteHandlers(io, socket) {
    const fromPlayerId = socket.data.playerId

    socket.join(`player:${fromPlayerId}`)

    socket.on("invite:send", async ({ toPlayerId }) => {
        try {
            if (!toPlayerId || toPlayerId === fromPlayerId) {
                return socket.emit("invite:error", { message: "Invalid friend target" })
            }
            
            const isFriend = await areAcceptedFriends(fromPlayerId, toPlayerId)
            if(!isFriend) {
                return socket.emit("invite:error", { message: "You can only invite accepted friends!" })
            }

            const inviteId = crypto.randomUUID()
            const expiresAt = Date.now + 60_000

            const timeoutId = setTimeout(() => {
                const current = pendingInvites.get(inviteId)
                if (current && current.status === "PENDING") {
                    current.status === "EXPIRED"
                    pendingInvites.delete(inviteId)
                    io.to(`player:${fromPlayerId}`).emit("invite:expired", { inviteId })
                    io.to(`player:${toPlayerId}`).emit("invite:expired", { inviteId })
                }
            }, 60_000)

            const invite = {
                id: inviteId,
                fromPlayerId,
                toPlayerId,
                status: "PENDING",
                expiresAt,
                timeoutId,
            }
            pendingInvites.set(inviteId, invite)

            io.to(`player:${toPlayerId}`).emit("invite:received", {
                inviteId,
                fromPlayerId,
                expiresAt,
            })

            socket.emit("invite:sent", { inviteId, toPlayerId, expiresAt })
        } catch (error) {
            console.error("invite:send error: ", error)
            socket.emit("invite:error", { message: "Failed to send match invite" })
        }
    })

    socket.on("invite:accept", async ({ inviteId }) => {
        const invite = pendingInvites.get(inviteId)
        if(!invite || invite.status !== "PENDING") {
            return socket.emit("invite:error", { message: "invite is no longer valid" })
        }
        
        if (invite.toPlayerId !== fromPlayerId) {
            return socket.emit("invite:error", { message: "Not authorised to accept this invite" })
        }
        
        clearTimeout(invite.timeoutId)
        invite.status = "ACCEPTED"
        pendingInvites.delete(inviteId)
        
        const matchId = crypto.randomUUID()
        activeMatches.set(matchId, {
            matchId,
            player1Id: invite.fromPlayerId,
            player2Id: invite.toPlayerId,
            status: "IN_PROGRESS",
            player1score: 0,
            player2score: 0,
            player1ball: 0,
            player2ball: 0,
            activeTurnPlayerId: invite.fromPlayerId // this is when assuming the player who invites is batting by default
            // toss component need to be implemented and update this, default set to null value, update once toss is completed
        })
        
        io.in(`player:${invite.fromPlayerId}`).socketsJoin(`match:${matchId}`)
        io.in(`player:${invite.toPlayerId}`).socketsJoin(`match:${matchId}`)
        
        const payload = { matchId, player1Id: invite.fromPlayerId, player2Id: invite.toPlayerId }
        io.to(`player:${invite.fromPlayerId}`).emit("invite:accepted", payload)
        io.to(`player:${invite.toPlayerId}`).emit("invite:accepted", payload)
    })
    
    socket.on("invite:decline", async ({ inviteId }) => {
        const invite = pendingInvites.get(inviteId)
        
        if(!invite || invite.status !== "PENDING") {
            return socket.emit("invite:error", { message: "invite is no longer valid" })
        }
        
        if (invite.toPlayerId !== fromPlayerId && invite.fromPlayerId !== fromPlayerId) {
            return socket.emit("invite:error", { message: "Not authorised to accept this invite" })
        }

        clearTimeout(invite.timeoutId)
        invite.status = "DECLINE"
        pendingInvites.delete(inviteId)

        io.to(`user:${invite.fromPlayerId}`).emit("invite:declined", {
            inviteId,
            byPlayerId: fromPlayerId
        })
    })
}
