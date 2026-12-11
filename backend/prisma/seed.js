import "dotenv/config";
import bcrypt from 'bcrypt'
import { randomInt } from 'node:crypto'
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "@prisma/client";
// import { generatePlayerTag } from "../src/controllers/playerTag";

const adapter = new PrismaLibSql({
    url: process.env.DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN, // optional for local file: URLs
  });

const prisma = new PrismaClient({ adapter });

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


const SEED_USERS = [
  { username: "Luffy", email: "konata2@example.com", password: "Password123!" },
  { username: "Zoro", email: "kagami@example.com", password: "Password123!" },
  { username: "Nami", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Usopp", email: "miyuki@example.com", password: "Password123!" },
  { username: "Sanji", email: "konata2@example.com", password: "Password123!" },
  { username: "Chopper", email: "kagami@example.com", password: "Password123!" },
  { username: "Robin", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Franky", email: "miyuki@example.com", password: "Password123!" },
  { username: "Brook", email: "konata2@example.com", password: "Password123!" },
  { username: "Jinbe", email: "kagami@example.com", password: "Password123!" },
  { username: "Shanks", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Teach", email: "miyuki@example.com", password: "Password123!" },
  { username: "Buggy", email: "konata2@example.com", password: "Password123!" },
  { username: "Whitebeard", email: "kagami@example.com", password: "Password123!" },
  { username: "Kaido", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Charlotte", email: "miyuki@example.com", password: "Password123!" },
  { username: "Roger", email: "konata2@example.com", password: "Password123!" },
  { username: "Rayleigh", email: "kagami@example.com", password: "Password123!" },
  { username: "Oden", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Ace", email: "miyuki@example.com", password: "Password123!" },
  { username: "Trafalgar", email: "konata2@example.com", password: "Password123!" },
  { username: "Eustass", email: "kagami@example.com", password: "Password123!" },
  { username: "Killer", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Bonney", email: "miyuki@example.com", password: "Password123!" },
  { username: "Capone", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Hawkins", email: "miyuki@example.com", password: "Password123!" },
  { username: "Drake", email: "konata2@example.com", password: "Password123!" },
  { username: "Scratchmen", email: "kagami@example.com", password: "Password123!" },
  { username: "Urouge", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Bartolomeo", email: "miyuki@example.com", password: "Password123!" },
  { username: "Cavendish", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Mihawk", email: "miyuki@example.com", password: "Password123!" },
  { username: "Crocodile", email: "konata2@example.com", password: "Password123!" },
  { username: "Doflamingo", email: "kagami@example.com", password: "Password123!" },
  { username: "Hancock", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Kuma", email: "miyuki@example.com", password: "Password123!" },
  { username: "Moria", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Akainu", email: "miyuki@example.com", password: "Password123!" },
  { username: "Kizaru", email: "konata2@example.com", password: "Password123!" },
  { username: "Fujitora", email: "kagami@example.com", password: "Password123!" },
  { username: "Ryokugyu", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Aokiji", email: "miyuki@example.com", password: "Password123!" },
  { username: "Garp", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Sengoku", email: "miyuki@example.com", password: "Password123!" },
  { username: "Smoker", email: "konata2@example.com", password: "Password123!" },
  { username: "Koby", email: "kagami@example.com", password: "Password123!" },
  { username: "Lucci", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Dragon", email: "miyuki@example.com", password: "Password123!" },
  { username: "Sabo", email: "tsukasa@example.com", password: "Password123!" },
  { username: "Nefertari", email: "miyuki@example.com", password: "Password123!" },
];

// function generatePlayerTag(username) {
//   const cleanBase = username.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 6) || "player";
//   const suffix = crypto.randomBytes(2).toString("hex");
//   return `${cleanBase}_${suffix}`;
// }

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

async function seedUsers(usersList) {
  if (!Array.isArray(usersList) || usersList.length === 0) {
    throw new Error("SEED_USERS must be a non-empty array");
  }

  const saltRounds = 10;
  let createdOrUpdated = 0;

  for (const entry of usersList) {
    const username = entry.username?.trim();
    const email = entry.email?.trim().toLowerCase();
    const rawPassword = entry.password;

    if (!username || !email || !rawPassword) {
      console.warn("Skipping invalid user entry:", entry);
      continue;
    }

    const passwordHash = await bcrypt.hash(rawPassword, saltRounds);

    // Check existing user first so re-running does not overwrite an existing playerTag
    // const existing = await prisma.user.findUnique({
    //   where: { email },
    //   select: { id: true, playerTag: true },
    // });

    const playerTag = await generatePlayerTagHelper()
    console.log(playerTag)

    await prisma.user.create({
      data: {
        username,
        email,
        password: passwordHash,
        playerTag: playerTag,
      },
    });

    createdOrUpdated += 1;
  }

  return createdOrUpdated;
}

async function main() {
  console.log(`Seeding ${SEED_USERS.length} users...`);
  const count = await seedUsers(SEED_USERS);
  console.log(`Seeded ${count} user account(s).`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });