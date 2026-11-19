import 'dotenv/config'
import bcrypt from 'bcrypt'
import { prisma } from '../src/lib/prisma.js'
import { CPU_PLAYER_ID, CPU_USERNAME, CPU_PLAYER_TAG } from '../src/config.js'

const seedCpuPlayer = async () => {
    const existingCpu = await prisma.user.findFirst({
        where: {
            OR: [
                { id: CPU_PLAYER_ID },
                { username: CPU_USERNAME },
            ],
        },
    })

    if (existingCpu) {
        if (existingCpu.id !== CPU_PLAYER_ID) {
            throw new Error(
                `A user named "${CPU_USERNAME}" already exists with id ${existingCpu.id}, ` +
                `but CPU_PLAYER_ID is ${CPU_PLAYER_ID}. Resolve the conflict before seeding.`
            )
        }

        console.log(`CPU player already exists: ${existingCpu.id} (#${existingCpu.playerTag})`)
        return
    }

    const tagTaken = await prisma.user.findUnique({
        where: { playerTag: CPU_PLAYER_TAG },
        select: { id: true },
    })

    if (tagTaken) {
        throw new Error(`Player tag ${CPU_PLAYER_TAG} is already used by user ${tagTaken.id}.`)
    }

    const randomPassword = await bcrypt.hash(`${CPU_PLAYER_ID}:${Date.now()}`, 10)

    const cpuPlayer = await prisma.user.create({
        data: {
            id: CPU_PLAYER_ID,
            username: CPU_USERNAME,
            playerTag: CPU_PLAYER_TAG,
            email: 'cpu@baseball.local',
            password: randomPassword,
        },
    })

    console.log(`Created CPU player: ${cpuPlayer.id} (@${cpuPlayer.username}, #${cpuPlayer.playerTag})`)
}

seedCpuPlayer()
    .catch((error) => {
        console.error('Failed to seed CPU player:', error)
        process.exitCode = 1
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
