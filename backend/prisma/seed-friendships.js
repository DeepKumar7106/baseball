import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "@prisma/client";

const adapter = new PrismaLibSql({
  url: process.env.DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

const prisma = new PrismaClient({ adapter });

const CSV_PATH = path.resolve("prisma/playerId.csv");

function loadIdsFromCsv(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  // Strip optional CSV header row like "id" or "userId"
  const withoutHeader =
    lines.length > 0 && /^(id|userid|user_id)$/i.test(lines[0].replaceAll('"', ""))
      ? lines.slice(1)
      : lines;

  const ids = withoutHeader
    .flatMap((line) => line.split(","))
    .map((cell) => cell.trim().replace(/^"|"$/g, ""))
    .filter(Boolean);

  // Deduplicate while preserving order
  return [...new Set(ids)];
}

async function seedAllFriends(userIds) {
  if (userIds.length < 2) {
    console.log("Need at least 2 user IDs to create friendships.");
    return 0;
  }

  // Verify which IDs actually exist in User so invalid/stale CSV IDs do not fail
  const existingUsers = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true },
  });

  const validIds = existingUsers.map((u) => u.id);
  const missingIds = userIds.filter((id) => !validIds.includes(id));

  if (missingIds.length > 0) {
    console.warn("Skipping IDs not found in User table:", missingIds);
  }

  let totalUpserted = 0;

  // Every distinct pair (i, j) with i < j becomes friends once
  for (let i = 0; i < validIds.length; i += 1) {
    for (let j = i + 1; j < validIds.length; j += 1) {
      const senderID = validIds[i];
      const receiverID = validIds[j];

      await prisma.friendship.upsert({
        where: {
          senderID_receiverID: { senderID, receiverID },
        },
        update: {
          status: "ACCEPTED",
        },
        create: {
          senderID,
          receiverID,
          status: "ACCEPTED",
        },
      });

      totalUpserted += 1;
    }
  }

  return totalUpserted;
}

async function main() {
  const ids = loadIdsFromCsv(CSV_PATH);
  console.log(`Loaded ${ids.length} unique ID(s) from ${CSV_PATH}`);

  const count = await seedAllFriends(ids);
  console.log(`Ensured ${count} accepted friendship pair(s).`);
}

main()
  .catch((err) => {
    console.error("Failed to seed friendships:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });