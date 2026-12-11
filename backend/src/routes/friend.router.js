import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

// PENDING	Request sent, awaiting recipient's response	Shows "Requested" (or "Cancel") to the sender, and "Accept / Decline" to the receiver (recievedRequests).
// ACCEPTED	Both players are confirmed friends	Appears in the Friends List, enables 1v1 challenge invites, and shows "Friends" on /u/:playerId.
// REJECTED (or DECLINED)	Recipient declined the request	Hides from pending lists. (MVP shortcut: deleting the row on decline or unfriend keeps the schema simpler and avoids unique-constraint collisions on re-requests.)
// BLOCKED (optional)	One user blocked the other	Prevents future friend requests or 1v1 challenges between those two IDs.

const isFriendship = async ( tom , jerry ) => {
    if (!tom || !jerry) throw new Error("No arguments passed")

    const friendship = await prisma.friendship.findFirst({
        where: {
            OR: [
                { senderID: tom, receiverID: jerry },
                { senderID: jerry, receiverID: tom },
            ]
        }
    })

    return friendship
}

router.post('/check', async (req, res) => {
    const { tom, jerry } = req.body
    console.log("checking,,,")
    if (!tom || !jerry) {
        return res.status(400).json({ error: 'A player id is required.' })
    }

    const friendship = await isFriendship(tom, jerry)
    
    if (!friendship) {
        return res.status(200).json({
            success: true,
            message: "No friend ship found",
            body: {
                state: "NONE",
                canSendRequest: true,
            }
        })
    }
    
    let messageBody = {}
    switch (friendship.status) {
        case "PENDING":
            messageBody = {
                state: friendship.senderID === tom ? "OUTGOING_PENDING" : "INCOMING_PENDING",
                canSendRequest: false,
            };
            break
            case "ACCEPTED":
                messageBody = { state: "FRIENDS", canSendRequest: false };
                break
                case "BLOCKED":
                    messageBody = { state: "BLOCKED", canSendRequest: false };
                    break
                    default:
                        messageBody = { state: "UNKNOWN", canSendRequest: false };
                        break
                    }
                    
                    return res.status(200).json({
                        success: true,
        message: 'Status found',
        body: messageBody,
    })
})

router.post('/add', requireAuth, async ( req, res) => {
    try {
        const playerId = req.user?.id
        const { tom, jerry } = req.body
        
        if (!tom || !jerry) {
            return res.status(400).json({ 
                success: false,
                message: 'A player id is required.' 
            })
        }
        
        if (tom === jerry) {
            return res.status(400).json({
                success: false,
                message: 'both id should be unique.'         
            })
        }

        const record = await prisma.user.findUnique({
            where: { id: tom }
        })
        
        if (!record) {
            return res.status(404).json({
                success: false,
                message: `No resource exists, ${record.status}`
            })
        }

        const isAllowed = record.id === playerId
        
        if (!isAllowed) {
            return res.status(403).json({
                success: false,
                message: 'Forbidden access'         
            })
        }
        
        const existing = await isFriendship(tom, jerry)

        if (existing) {
            return res.status(400).json({
                success: false,
                message: `Friendship already exists, ${existing.status}`
            })
        }
        
        const friendship = await prisma.friendship.create({
            data: {
                status: "PENDING",
                sender: {
                  connect: { id: tom },
                },
                reciever: {
                  connect: { id: jerry },
                },
            },
        })
        
        return res.status(201).json({
            success: true,
            message: "Friend request sent",
            body: friendship
        })
    } catch (err) {
        console.error("Error creating friend request:", err);
        return res.status(500).json({
            success: false,
            message: "Failed to create friend request",
        });
    }
})

router.post('/remove', requireAuth, async ( req, res ) => {
    try {
        const playerId = req.user?.id
        const { tom, jerry } = req.body
        
        if (!tom || !jerry) {
            return res.status(400).json({ 
                success: false,
                message: 'A player id is required.' 
            })
        }
        
        if (tom === jerry) {
            return res.status(400).json({
                success: false,
                message: 'both id should be unique.'         
            })
        }
        
        if (playerId !== tom) {
            return res.status(403).json({
                success: false,
                message: 'Forbidden access'         
            })
        }
        
        const record = await prisma.user.findUnique({
            where: { id: tom }
        })
        
        if (!record) {
            return res.status(404).json({
                success: false,
                message: `No resource exists, ${record.status}`
            })
        }

        const isAllowed = record.id === playerId
        
        if (!isAllowed) {
            return res.status(403).json({
                success: false,
                message: 'Forbidden access'         
            })
        }

        const existing = await isFriendship(tom, jerry)

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: `No friendship exists, ${existing.status}`
            })
        }

        const friendshipId = existing.id
        await prisma.friendship.delete({
            where: {
                id: friendshipId
            }
        })

        return res.status(204).json({
            success: true,
            message: "Friendship deleted successfully"
        })
    } catch (error) {
        console.error("Error delete friend request:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete friend or request",
        });
    }
})

router.post('/accept', requireAuth, async (req, res) => {
    try {
        const playerId = req.user?.id
        const { tom, jerry } = req.body
        
        if (!tom || !jerry) {
            return res.status(400).json({ 
                success: false,
                message: 'A player id is required.' 
            })
        }
        
        if (tom === jerry) {
            return res.status(400).json({
                success: false,
                message: 'both id should be unique.'         
            })
        }

        const record = await prisma.user.findUnique({
            where: { id: tom }
        })
        
        if (!record) {
            return res.status(404).json({
                success: false,
                message: `No resource exists, ${record.status}`
            })
        }

        const isAllowed = record.id === playerId
        
        if (!isAllowed) {
            return res.status(403).json({
                success: false,
                message: 'Forbidden access'         
            })
        }
        
        const existing = await isFriendship(tom, jerry)
        console.log(existing)
        if (existing.status === "ACCEPTED") {
            return res.status(400).json({
                success: false,
                message: `Friendship exists, ${existing.status}`
            })
        }

        const friendshipId = existing.id
        const updated = await prisma.friendship.update({
            where: {
                id: friendshipId
            },
            data: {
                status: "ACCEPTED"
            }
        })

        const friendshipStatus = updated.status

        return res.status(200).json({
            success: true,
            message: "Successfully accepted friendship",
            body: {
                status: friendshipStatus
            }
        })
    } catch (error) {
        console.error("Error accept friend request:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to accept friend or request",
        });
    }
})

// fetch all friends
router.get('/friends/:playerId', async (req, res) => {
    const { playerId } = req.params

    if (!playerId) return res.status(400).json({
        success: false,
        message: "No playerId was sent!"
    })

    try {
        // RAW SQL QUERY
        // SELECT username
        // FROM "User"
        // WHERE id IN (
        // SELECT CASE
        //     WHEN "senderID" = 'b00d3384-13a9-4f73-9438-cf8b9eddc461' THEN "receiverID"
        //     ELSE "senderID"
        // END
        // FROM "Friendship"
        // WHERE ("senderID" = 'b00d3384-13a9-4f73-9438-cf8b9eddc461'
        //     OR "receiverID" = 'b00d3384-13a9-4f73-9438-cf8b9eddc461')
        //     AND status = 'ACCEPTED'
        // );

        const list = await prisma.friendship.findMany({
            where: {
                status: "ACCEPTED",
                OR: [
                    { receiverID: playerId },
                    { senderID: playerId }
                ],
            },
            include: {
                sender: { select: { username: true} },
                reciever: { select: { username: true} },
            }
        })
        
        const friends = list.map((f) => f.senderID === playerId ? f.reciever.username : f.sender.username )

        if (!friends) {
            return res.status(200).json({
                success: true,
                message: "No active friends found",
                body: { list: []}
            })
        }

        return res.status(200).json({
            success: true,
            message: "Friends found",
            body: {
                friends
            }
        })
        
    } catch (error) {
        console.error(`Error during fetching friendlist: ${error}`)
        return res.status(400).json({
            success: false,
            message: "Error during fetching friendlist"
        })
    }
})

export default router