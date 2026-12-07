import { Router } from 'express'
import { prisma } from '../lib/prisma.js'

const router = Router()

// PENDING	Request sent, awaiting recipient's response	Shows "Requested" (or "Cancel") to the sender, and "Accept / Decline" to the receiver (recievedRequests).
// ACCEPTED	Both players are confirmed friends	Appears in the Friends List, enables 1v1 challenge invites, and shows "Friends" on /u/:playerId.
// REJECTED (or DECLINED)	Recipient declined the request	Hides from pending lists. (MVP shortcut: deleting the row on decline or unfriend keeps the schema simpler and avoids unique-constraint collisions on re-requests.)
// BLOCKED (optional)	One user blocked the other	Prevents future friend requests or 1v1 challenges between those two IDs.

router.post('/check', async (req, res) => {
    const { tom, jerry } = req.body()

    const friendship = await prisma.friendship.findFirst({
        where: {
            OR: [
                { senderID: tom, receiverID: jerry },
                { senderID: jerry, receiverID: tom },
            ]
        }
    })

    if (!friendship) {
        return { state: "NONE", canSendRequest: true}
    }

    switch (friendship.status) {
        case "PENDING":
            return {
                state: friendship.senderID === tom ? "OUTGOING_PENDING" : "INCOMING_PENDING",
                canSendRequest: false,
            };
        case "ACCEPTED":
            return { state: "FRIENDS", canSendRequest: false };
        case "BLOCKED":
            return { state: "BLOCKED", canSendRequest: false };
        default:
            return { state: "UNKNOWN", canSendRequest: false };
    }
})