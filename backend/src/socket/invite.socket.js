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
    const fromPlayerId = socket.data.userId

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
            // AUDIT: [SECONDARY] `Date.now` is a function (missing `()`); expiresAt becomes a string/NaN, not a future timestamp, so the invite payload carries an invalid expiry.

            const timeoutId = setTimeout(() => {
                const current = pendingInvites.get(inviteId)
                if (current && current.status === "PENDING") {
                    current.status === "EXPIRED"
                    // AUDIT: [SECONDARY] Comparison, not assignment — status is never set to EXPIRED. Should be `current.status = "EXPIRED"`.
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
            inning: 1,
            battingUserId: invite.fromPlayerId, // inviter bats first by default until toss is implemented
            bowlingUserId: invite.toPlayerId,
            player1Score: 0,
            player2Score: 0,
            player1Balls: 0,
            player2Balls: 0,
            targetScore: null,
            strikeCount: 0,
            inningOver: false,
            continueReady: {},
            firstInningsBattingUserId: invite.fromPlayerId,
            pendingChoices: {},
            lastBall: null,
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

        io.to(`player:${invite.fromPlayerId}`).emit("invite:declined", {
            inviteId,
            byPlayerId: fromPlayerId
        })
    })
}
