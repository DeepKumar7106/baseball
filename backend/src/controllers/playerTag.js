import { randomInt } from 'node:crypto'
import { prisma } from '../lib/prisma.js'

const CHECKSUM_TARGET = 75
const ALPHABETS = 'qwertyuiopasdfghjklzxcvbnm'.split('')
const DIGITS = '0123456789'.split('')
const ALPHABET_POSITIONS = [0, 1, 2, 4]

const characterMap = {}
DIGITS.forEach((character, index) => {
    characterMap[character] = index
})
ALPHABETS.forEach((character, index) => {
    characterMap[character] = index + 10
})

const characterByValue = Object.fromEntries(
    Object.entries(characterMap).map(([character, value]) => [value, character])
)

const validatePlayerTag = (playerTag) => {
    if (typeof playerTag !== 'string') {
        return false
    }

    const normalizedTag = playerTag.trim().toLowerCase()
    if (normalizedTag.length !== 8) {
        return false
    }

    const characters = normalizedTag.split('')
    if (!characters.every((character) => Object.hasOwn(characterMap, character))) {
        return false
    }

    const values = characters.map((character) => characterMap[character])
    const bodySum = values.slice(0, 7).reduce((sum, value) => sum + value, 0)
    const checkBit = values[7]

    return bodySum + checkBit === CHECKSUM_TARGET || bodySum - checkBit === CHECKSUM_TARGET
}

const generatePlayerTag = () => {
    const digits = Array.from({ length: 3 }, () => DIGITS[randomInt(DIGITS.length)])
    const digitSum = digits.reduce((sum, digit) => sum + Number(digit), 0)

    for (let attempt = 0; attempt < 200; attempt++) {
        const letters = Array.from(
            { length: 4 },
            () => ALPHABETS[randomInt(ALPHABETS.length)]
        )
        const letterSum = letters.reduce((sum, letter) => sum + characterMap[letter], 0)
        const total = digitSum + letterSum

        if (total < 40 || total > 110) {
            continue
        }

        const requiredCheckBit = Math.abs(CHECKSUM_TARGET - total)
        const checkBit = characterByValue[requiredCheckBit]
        if (!checkBit) {
            continue
        }

        let playerTag = ''
        let letterIndex = 0
        let digitIndex = 0

        for (let index = 0; index < 7; index++) {
            playerTag += ALPHABET_POSITIONS.includes(index)
                ? letters[letterIndex++]
                : digits[digitIndex++]
        }

        return playerTag + checkBit
    }

    return null
}

const generatePlayerTagHelper = async () => {
    const MAX_ATTEMPTS = 100

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const playerTag = generatePlayerTag()
        if (!playerTag) {
            continue
        }

        const existingUser = await prisma.user.findUnique({
            where: { playerTag }
        })

        if (!existingUser) {
            return playerTag
        }
    }

    throw new Error('Failed to generate a unique player tag after multiple attempts.')
}

export { validatePlayerTag, generatePlayerTag, generatePlayerTagHelper }
