// socket/match.socket.js
import { prisma } from "../lib/prisma.js";
import { activeMatches } from "./invite.socket.js";

const BALLS_PER_INNING = 15;
const STRIKE_LIMIT = 3;
const MIN_CHOICE = 1;
const MAX_CHOICE = 6;

function checkStrike(batterMove, bowlerMove) {
  const batter = batterMove - 1;
  const bowler = bowlerMove - 1;
  return bowler === (batter + 1) % 6 || bowler === (batter + 5) % 6;
}

function isValidChoice(value) {
  return (
    Number.isInteger(value) && value >= MIN_CHOICE && value <= MAX_CHOICE
  );
}

function ensureMatchState(match) {
  if (!match.status) match.status = "IN_PROGRESS";
  if (!match.inning) match.inning = 1;
  if (!match.battingUserId) match.battingUserId = match.player1Id;
  if (!match.bowlingUserId) {
    match.bowlingUserId =
      match.battingUserId === match.player1Id
        ? match.player2Id
        : match.player1Id;
  }
  if (!match.firstInningsBattingUserId) {
    match.firstInningsBattingUserId = match.battingUserId;
  }
  if (typeof match.player1Score !== "number") match.player1Score = 0;
  if (typeof match.player2Score !== "number") match.player2Score = 0;
  if (typeof match.player1Balls !== "number") match.player1Balls = 0;
  if (typeof match.player2Balls !== "number") match.player2Balls = 0;
  if (typeof match.strikeCount !== "number") match.strikeCount = 0;
  if (typeof match.inningOver !== "boolean") match.inningOver = false;
  if (typeof match.targetScore !== "number") match.targetScore = null;
  if (!match.pendingChoices) match.pendingChoices = {};
  if (!match.continueReady) match.continueReady = {};
  if (typeof match.lastBall === "undefined") match.lastBall = null;
  return match;
}

function buildPublicState(match) {
  const activeBatterBalls =
    match.battingUserId === match.player1Id
      ? match.player1Balls
      : match.player2Balls;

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
    ballsPerInning: BALLS_PER_INNING,
    maxBalls: BALLS_PER_INNING,
    ballsRemaining: Math.max(0, BALLS_PER_INNING - activeBatterBalls),
    strikeCount: match.strikeCount,
    strikeLimit: STRIKE_LIMIT,
    targetScore: match.targetScore ?? null,
    inningOver: Boolean(match.inningOver),
    firstInningsBattingUserId: match.firstInningsBattingUserId,
    lastBall: match.lastBall,
    player1Ready: match.pendingChoices[match.player1Id] !== undefined,
    player2Ready: match.pendingChoices[match.player2Id] !== undefined,
    player1Continued: Boolean(match.continueReady[match.player1Id]),
    player2Continued: Boolean(match.continueReady[match.player2Id]),
  };
}

function resolveBall(match) {
  ensureMatchState(match);

  const batterId = match.battingUserId;
  const bowlerId = match.bowlingUserId;

  const batterChoice = match.pendingChoices[batterId];
  const bowlerChoice = match.pendingChoices[bowlerId];

  match.pendingChoices = {};

  const isStrike = checkStrike(batterChoice, bowlerChoice);
  match.strikeCount = isStrike ? match.strikeCount + 1 : 0;

  if (batterId === match.player1Id) {
    match.player1Balls += 1;
  } else {
    match.player2Balls += 1;
  }

  const runsScored = isStrike ? 0 : batterChoice;

  if (batterId === match.player1Id) {
    match.player1Score += runsScored;
  } else {
    match.player2Score += runsScored;
  }

  const batterScore =
    batterId === match.player1Id ? match.player1Score : match.player2Score;
  const batterBalls =
    batterId === match.player1Id ? match.player1Balls : match.player2Balls;

  match.lastBall = {
    batterId,
    bowlerId,
    batterChoice,
    bowlerChoice,
    isStrike,
    isOut: match.strikeCount >= STRIKE_LIMIT,
    runsScored,
    strikeCount: match.strikeCount,
  };

  const targetReached =
    match.inning === 2 &&
    match.targetScore !== null &&
    batterScore >= match.targetScore;

  if (targetReached) {
    match.status = "FINISHED";
    return true;
  }

  const inningsEnded =
    batterBalls >= BALLS_PER_INNING || match.strikeCount >= STRIKE_LIMIT;

  if (!inningsEnded) {
    return false;
  }

  if (match.inning === 1) {
    match.targetScore = batterScore + 1;
    match.inning = 2;
    match.battingUserId = bowlerId;
    match.bowlingUserId = batterId;
    match.inningOver = true;
    match.continueReady = {};
    return false;
  }

  match.status = "FINISHED";
  return true;
}

function determineWinnerId(match) {
  if (match.player1Score > match.player2Score) return match.player1Id;
  if (match.player2Score > match.player1Score) return match.player2Id;
  return null;
}

function getBattingInning(match, playerId) {
  const firstBatterId = match.firstInningsBattingUserId || match.player1Id;
  return playerId === firstBatterId ? 1 : 2;
}

async function persistMatchToPrisma(match, winnerId = determineWinnerId(match)) {
  await prisma.$transaction(async (tx) => {
    const savedGame = await tx.game.create({
      data: {
        id: match.matchId,
        winningPlayerID: winnerId,
        scores: {
          create: [
            {
              playerID: match.player1Id,
              inningNumber: getBattingInning(match, match.player1Id),
              ballsPlayed: match.player1Balls,
              totalScore: match.player1Score,
            },
            {
              playerID: match.player2Id,
              inningNumber: getBattingInning(match, match.player2Id),
              ballsPlayed: match.player2Balls,
              totalScore: match.player2Score,
            },
          ],
        },
      },
    });

    return savedGame;
  });
}

async function finishMatch(io, match, { forcedWinnerId, forfeitedBy } = {}) {
  if (match._finishing) return;
  match._finishing = true;

  match.status = "FINISHED";
  match.inningOver = false;
  match.pendingChoices = {};
  match.continueReady = {};

  const winnerId =
    forcedWinnerId !== undefined ? forcedWinnerId : determineWinnerId(match);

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
    targetScore: match.targetScore,
    inning: match.inning,
    ...(forfeitedBy ? { forfeitedBy } : {}),
  };

  activeMatches.delete(match.matchId);

  io.to(`match:${match.matchId}`).emit("match:state", buildPublicState(match));
  io.to(`match:${match.matchId}`).emit("match:over", summary);

  try {
    await persistMatchToPrisma(match, winnerId);
  } catch (err) {
    console.error("Failed to save 1v1 match to Prisma:", err);
  }
}

export function registerMatchHandlers(io, socket) {
  const userId = socket.data.userId;

  // 1. Join an active match room
  socket.on("match:join", ({ matchId } = {}) => {
    const match = activeMatches.get(matchId);
    if (!match) {
      return socket.emit("match:error", { message: "Match not found or already ended" });
    }

    const isParticipant = match.player1Id === userId || match.player2Id === userId;
    if (!isParticipant) {
      return socket.emit("match:error", { message: "Not authorized to join this match" });
    }

    ensureMatchState(match);

    socket.join(`match:${matchId}`);
    socket.emit("match:state", buildPublicState(match));
  });

  // 2. Submit a simultaneous ball choice (both batter and bowler lock in per ball)
  socket.on("match:action", async ({ matchId, choice } = {}) => {
    const match = activeMatches.get(matchId);
    if (!match || match.status !== "IN_PROGRESS") {
      return socket.emit("match:error", { message: "Match is not active" });
    }

    const isParticipant = match.player1Id === userId || match.player2Id === userId;
    if (!isParticipant) {
      return socket.emit("match:error", { message: "Not authorized for this match" });
    }

    ensureMatchState(match);

    if (match.inningOver) {
      return socket.emit("match:error", { message: "Innings break in progress" });
    }

    const numericChoice = Number(choice);
    if (!isValidChoice(numericChoice)) {
      return socket.emit("match:error", { message: "Invalid move choice" });
    }

    if (match.pendingChoices[userId] !== undefined) {
      return socket.emit("match:error", { message: "Move already locked in for this ball" });
    }

    match.pendingChoices[userId] = numericChoice;

    const bothReady =
      match.pendingChoices[match.player1Id] !== undefined &&
      match.pendingChoices[match.player2Id] !== undefined;

    if (!bothReady) {
      io.to(`match:${matchId}`).emit("match:state", buildPublicState(match));
      return;
    }

    const gameOver = resolveBall(match);

    if (gameOver) {
      await finishMatch(io, match);
      return;
    }

    io.to(`match:${matchId}`).emit("match:state", buildPublicState(match));
  });

  // 3. Continue from the innings break (both players must confirm)
  socket.on("match:continue", ({ matchId } = {}) => {
    const match = activeMatches.get(matchId);
    if (!match || match.status !== "IN_PROGRESS") {
      return socket.emit("match:error", { message: "Match is not active" });
    }

    const isParticipant = match.player1Id === userId || match.player2Id === userId;
    if (!isParticipant) {
      return socket.emit("match:error", { message: "Not authorized for this match" });
    }

    ensureMatchState(match);

    if (!match.inningOver) {
      return socket.emit("match:error", { message: "No innings break in progress" });
    }

    if (match.continueReady[userId]) {
      return socket.emit("match:error", { message: "Already ready for the next innings" });
    }

    match.continueReady[userId] = true;

    const bothContinued =
      match.continueReady[match.player1Id] && match.continueReady[match.player2Id];

    if (bothContinued) {
      match.inningOver = false;
      match.continueReady = {};
      match.pendingChoices = {};
      match.strikeCount = 0;
      match.lastBall = null;
    }

    io.to(`match:${matchId}`).emit("match:state", buildPublicState(match));
  });

  // 4. Voluntary forfeit / leave
  socket.on("match:forfeit", async ({ matchId } = {}) => {
    const match = activeMatches.get(matchId);
    if (!match || match.status !== "IN_PROGRESS") return;

    const isParticipant = match.player1Id === userId || match.player2Id === userId;
    if (!isParticipant) return;

    ensureMatchState(match);
    const winnerId = userId === match.player1Id ? match.player2Id : match.player1Id;

    await finishMatch(io, match, {
      forcedWinnerId: winnerId,
      forfeitedBy: userId,
    });
  });
}
