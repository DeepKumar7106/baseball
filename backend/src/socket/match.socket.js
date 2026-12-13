// socket/match.socket.js
import prisma from "../db/prisma.js";
import { activeMatches } from "./invite.socket.js";

const BALLS_PER_INNING = 6; // Adjust to match your game's balls-per-inning setting
const VALID_CHOICES = new Set([0, 1, 2, 3, 4, 6]); // Adjust to match your hand/baseball numbers

function buildPublicState(match) {
  return {
    matchId: match.matchId,
    status: match.status,
    inning: match.inning,
    battingUserId: match.battingUserId,
    bowlingUserId: match.bowlingUserId,
    player1Id: match.player1Id,
    player2Id: match.player2Id,
    player1Score: match.player1Score,
    player2Score: match.player2Score,
    player1Balls: match.player1Balls,
    player2Balls: match.player2Balls,
    lastBall: match.lastBall,
    // Expose whether each player has locked in a move without leaking the opponent's hidden choice
    player1Ready: match.pendingChoices[match.player1Id] !== undefined,
    player2Ready: match.pendingChoices[match.player2Id] !== undefined,
  };
}

function resolveBall(match) {
  const batterId = match.battingUserId;
  const bowlerId = match.bowlingUserId;

  const batterChoice = match.pendingChoices[batterId];
  const bowlerChoice = match.pendingChoices[bowlerId];

  // Clear round choices for next ball
  match.pendingChoices = {};

  const isOut = batterChoice === bowlerChoice;
  const runsScored = isOut ? 0 : batterChoice;

  if (batterId === match.player1Id) {
    match.player1Balls += 1;
    match.player1Score += runsScored;
  } else {
    match.player2Balls += 1;
    match.player2Score += runsScored;
  }

  match.lastBall = {
    batterId,
    bowlerId,
    batterChoice,
    bowlerChoice,
    runsScored,
    isOut,
  };

  // Inning 1 ends on OUT or max balls reached -> switch batting & bowling roles
  if (match.inning === 1) {
    const inning1Balls =
      batterId === match.player1Id ? match.player1Balls : match.player2Balls;

    if (isOut || inning1Balls >= BALLS_PER_INNING) {
      match.inning = 2;
      match.targetScore =
        (batterId === match.player1Id ? match.player1Score : match.player2Score) + 1;
      match.battingUserId = bowlerId;
      match.bowlingUserId = batterId;
    }
    return;
  }

  // Inning 2 ends when chaser reaches target, gets OUT, or uses all balls
  const chaserScore =
    batterId === match.player1Id ? match.player1Score : match.player2Score;
  const chaserBalls =
    batterId === match.player1Id ? match.player1Balls : match.player2Balls;

  if (
    chaserScore >= match.targetScore ||
    isOut ||
    chaserBalls >= BALLS_PER_INNING
  ) {
    match.status = "FINISHED";
  }
}

function determineWinnerId(match) {
  if (match.player1Score > match.player2Score) return match.player1Id;
  if (match.player2Score > match.player1Score) return match.player2Id;
  return null; // Tie
}

async function persistMatchToPrisma(match) {
  const winnerId = determineWinnerId(match);

  // Adjust model & column names (Game / Score / Match) to match your schema.prisma
  await prisma.$transaction(async (tx) => {
    const savedGame = await tx.game.create({
      data: {
        id: match.matchId,
        winnerID: winnerId,
        isOnline: true,
        scores: {
          create: [
            {
              playerID: match.player1Id,
              runs: match.player1Score,
              balls: match.player1Balls,
            },
            {
              playerID: match.player2Id,
              runs: match.player2Score,
              balls: match.player2Balls,
            },
          ],
        },
      },
    });

    return savedGame;
  });
}

export function registerMatchHandlers(io, socket) {
  const userId = socket.data.userId;

  // 1. Join an active match room
  socket.on("match:join", ({ matchId }) => {
    const match = activeMatches.get(matchId);
    if (!match) {
      return socket.emit("match:error", { message: "Match not found or already ended" });
    }

    const isParticipant = match.player1Id === userId || match.player2Id === userId;
    if (!isParticipant) {
      return socket.emit("match:error", { message: "Not authorized to join this match" });
    }

    // Initialize turn-state fields if created minimally by invite.socket.js
    if (!match.inning) {
      match.inning = 1;
      match.battingUserId = match.player1Id;
      match.bowlingUserId = match.player2Id;
      match.targetScore = null;
      match.pendingChoices = {};
      match.lastBall = null;
    }

    socket.join(`match:${matchId}`);
    socket.emit("match:state", buildPublicState(match));
  });

  // 2. Submit a simultaneous ball choice (both batter and bowler lock in per ball)
  socket.on("match:action", async ({ matchId, choice }) => {
    const match = activeMatches.get(matchId);
    if (!match || match.status !== "IN_PROGRESS") {
      return socket.emit("match:error", { message: "Match is not active" });
    }

    const isParticipant = match.player1Id === userId || match.player2Id === userId;
    if (!isParticipant) {
      return socket.emit("match:error", { message: "Not authorized for this match" });
    }

    const numericChoice = Number(choice);
    if (!VALID_CHOICES.has(numericChoice)) {
      return socket.emit("match:error", { message: "Invalid move choice" });
    }

    if (!match.pendingChoices) {
      match.pendingChoices = {};
    }

    if (match.pendingChoices[userId] !== undefined) {
      return socket.emit("match:error", { message: "Move already locked in for this ball" });
    }

    match.pendingChoices[userId] = numericChoice;

    // Wait until both players have chosen before revealing and scoring the ball
    const bothReady =
      match.pendingChoices[match.player1Id] !== undefined &&
      match.pendingChoices[match.player2Id] !== undefined;

    if (!bothReady) {
      io.to(`match:${matchId}`).emit("match:state", buildPublicState(match));
      return;
    }

    resolveBall(match);

    if (match.status === "FINISHED") {
      const winnerId = determineWinnerId(match);
      const summary = {
        matchId: match.matchId,
        winnerId,
        player1Id: match.player1Id,
        player2Id: match.player2Id,
        player1Score: match.player1Score,
        player2Score: match.player2Score,
        player1Balls: match.player1Balls,
        player2Balls: match.player2Balls,
        lastBall: match.lastBall,
      };

      io.to(`match:${matchId}`).emit("match:state", buildPublicState(match));
      io.to(`match:${matchId}`).emit("match:over", summary);
      activeMatches.delete(matchId);

      try {
        await persistMatchToPrisma(match);
      } catch (err) {
        console.error("Failed to save 1v1 match to Prisma:", err);
      }
      return;
    }

    io.to(`match:${matchId}`).emit("match:state", buildPublicState(match));
  });

  // 3. Voluntary forfeit / leave
  socket.on("match:forfeit", async ({ matchId }) => {
    const match = activeMatches.get(matchId);
    if (!match || match.status !== "IN_PROGRESS") return;

    const isParticipant = match.player1Id === userId || match.player2Id === userId;
    if (!isParticipant) return;

    match.status = "FINISHED";
    const winnerId = userId === match.player1Id ? match.player2Id : match.player1Id;

    const summary = {
      matchId: match.matchId,
      winnerId,
      forfeitedBy: userId,
      player1Id: match.player1Id,
      player2Id: match.player2Id,
      player1Score: match.player1Score,
      player2Score: match.player2Score,
      player1Balls: match.player1Balls,
      player2Balls: match.player2Balls,
    };

    io.to(`match:${matchId}`).emit("match:over", summary);
    activeMatches.delete(matchId);

    try {
      await persistMatchToPrisma(match);
    } catch (err) {
      console.error("Failed to save forfeited match:", err);
    }
  });
}