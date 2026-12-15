# Socket.IO 1v1 Invite Audit

Scope: end-to-end trace of the 1v1 invite flow (`invite:send → invite:received → invite:accept`) after the identifier naming changed from `user` to `player`.

> The audit itself was **read-only** (only `// AUDIT:` comments were added). Subsequently, fixes 1–6 from the Recommended Fix Order were applied — see **Resolution Status** at the end. Expiry bugs and the comma-operator guard remain open.

---

## Root Cause Summary

The recipient is not receiving `invite:received` because of **two independent breakages in the send path**, either of which alone prevents delivery:

1. **The client never calls the server's send handler.** `FriendInviteControls.sendInvite` emits `"invite:sent"` (the server→client confirmation event) instead of `"invite:send"` (the client→server command). The backend only registers `socket.on("invite:send", ...)`, so the invite is never created. — `frontend/src/components/FriendInviteControls.jsx:67`

2. **The server's invite identity is `undefined`.** The handshake middleware sets `socket.data.userId = decoded.id` (`backend/src/index.js:73`), but `registerInviteHandlers` reads the now-nonexistent `socket.data.playerId` (`backend/src/socket/invite.socket.js:22`). Consequently:
   - `fromPlayerId` is `undefined`.
   - Every socket joins the literal room **`player:undefined`** (`invite.socket.js:25`).
   - `invite:received` is emitted to **`player:<toPlayerId>`** using the target's *real* id (`invite.socket.js:64`), a room that **no socket ever joined**.
   - The invite author is stored as `undefined`, so the friendship check and the accept-authorization check also fail (`invite.socket.js:84`).

In short: **the emit targets a room that does not exist, and the handler is never triggered in the first place.**

Important clarification requested by the audit: the recipient-side listener is **not** the problem. `GlobalInviteListener` is correctly mounted inside `ProtectedLayout` (active for every authenticated route) and registers `invite:received` / `invite:accepted` / `invite:expired`. The `SocketProvider` connects successfully because `token` and `user.id` are present. The failure is entirely upstream (event name + server identity/room).

Data-model note: `prisma/schema.prisma` has no `Player` model. The only id is `User.id` (UUID); `playerTag` is a display tag. `Friendship.senderID/receiverID`, friend routes (`req.user.id`), and the JWT payload (`{ id, username }`) all use `User.id`. So "player id" and "user id" are the *same UUID* in this codebase — the rename must stay consistent, but no separate id exists.

---

## Critical Findings (Break Invite Delivery)

| # | File : Line (comment) | Exact bug / mismatch | Impact |
|---|---|---|---|
| C1 | `frontend/src/components/FriendInviteControls.jsx:67` | Emits `invite:sent` instead of `invite:send`. Backend listens for `invite:send`. | Server handler never runs → no invite created, `invite:received` never emitted. |
| C2 | `backend/src/socket/invite.socket.js:23` | `const fromPlayerId = socket.data.playerId` but middleware sets `socket.data.userId`. | `fromPlayerId` is `undefined`; invite author id lost. |
| C3 | `backend/src/socket/invite.socket.js:25` | `socket.join(\`player:${fromPlayerId}\`)` with `fromPlayerId === undefined`. | Every socket joins `player:undefined`; no socket joins `player:<realId>`. |
| C4 | `backend/src/socket/invite.socket.js:64` | `io.to(\`player:${toPlayerId}\`).emit("invite:received", …)` targets a real-id room that nobody joined. | `invite:received` delivered to **zero** sockets — the reported symptom. |
| C5 | `backend/src/socket/invite.socket.js:84` | `if (invite.toPlayerId !== fromPlayerId)` with `fromPlayerId === undefined`. | Always true for the real recipient → every accept rejected "Not authorised". |
| C6 | `backend/src/index.js:73` | Only `socket.data.userId` is set; no `socket.data.playerId`. | Root identity mismatch that produces C2–C5. |

**Delivery chain trace (as requested):**

1. Recipient connects → `SocketProvider` (`SocketContext.jsx:13`) sees `token` + `user.id`, opens socket with `auth: { token }` to `SOCKET_URL` (`VITE_API_URL || http://localhost:5000`).
2. Backend handshake (`index.js:64-78`) verifies JWT and sets `socket.data.userId = decoded.id` (NOT `playerId`).
3. Recipient's `GlobalInviteListener` is mounted (`ProtectedLayout.jsx:15`) and attaches `invite:received`. ✅ listener is fine.
4. Sender opens `PlayerDetails` → `PlayerProfile` → `Friendship` → `<FriendInviteControls socket={socket} friendId={receiver} />` where `receiver = user.id` of the target. ✅ correct target id.
5. Sender clicks "Challenge 1v1" → `sendInvite` emits **`invite:sent`** ❌ (C1) → server ignores it.
6. Even with C1 fixed: `fromPlayerId` is `undefined` ❌ (C2) → `areAcceptedFriends(undefined, target)` fails/throws → no invite; and `invite:received` would target `player:<target>` while all sockets sit in `player:undefined` ❌ (C3/C4).
7. Even if an invite existed: accept is blocked by C5.

---

## Secondary Findings (Potential Breakages After Invite Accept)

| # | File : Line (comment) | Exact bug / mismatch | Impact |
|---|---|---|---|
| S1 | `backend/src/socket/invite.socket.js:99` | `activeMatches` seeded with `player1score/player2score/player1ball/player2ball/activeTurnPlayerId`, but `match.socket.js` reads `player1Score/player2Score/player1Balls/player2Balls/battingUserId/bowlingUserId/pendingChoices`. | After accept, score/ball fields are `undefined`; `+=` yields `NaN`. |
| S2 | `backend/src/socket/match.socket.js:39` | `match.player1Balls += 1` / `match.player1Score += runsScored` on fields never initialized (see S1). | Scores become `NaN` on the first resolved ball. |
| S3 | `backend/src/socket/match.socket.js:127` | Match handlers use `socket.data.userId`; invite handlers use `socket.data.playerId`. | Modules disagree on identity; also `player1Id` seeded from undefined `fromPlayerId`. |
| S4 | `backend/src/socket/match.socket.js:136` | Participant check `player1Id === userId || player2Id === userId`; `player1Id` is `undefined`. | Inviter can never join/act in the match. |
| S5 | `backend/src/socket/match.socket.js:98` | Prisma write uses `winnerID`, `isOnline`, `runs`, `balls`. Schema has `winningPlayerID`, no `isOnline`, and Score uses `ballsPlayed/totalScore/inningNumber`. | Match save throws; only `console.error`, game-over persistence silently lost. |
| S6 | `frontend/src/components/GlobalInviteListener.jsx:20` | `navigate(\`/match:${matchId}\`)`; route is `/match/:matchId`. | Wrong URL (`/match:<id>`) → no route matches, game never opens on accept. |
| S7 | `frontend/src/components/FriendInviteControls.jsx:64` | `if (!friendId, !socket) return` uses the comma operator; only `!socket` is evaluated. | With socket present and `friendId` undefined, proceeds and emits `toPlayerId: undefined`. |
| S8 | `frontend/src/layout/ProtectedLayout.jsx:13` | `<FriendInviteControls />` mounted without `socket`/`friendId`. | Inert duplicate: effect early-returns (no listeners), its button is a no-op. Real sender is inside `Friendship.jsx`. |
| S9 | `frontend/src/components/FriendInviteControls.jsx:5` | Same component is global (S8) and prop-driven (Friendship). | Two instances; only the Friendship one is functional. |
| S10 | `backend/src/socket/invite.socket.js:131` | `invite:declined` emitted to `user:${invite.fromPlayerId}`, but sockets join `player:` rooms. | Sender never receives the decline notification. |
| S11 | `backend/src/socket/invite.socket.js:41` | `const expiresAt = Date.now + 60_000` — missing `()`. | `expiresAt` is a string/`NaN`, invalid expiry payload. |
| S12 | `backend/src/socket/invite.socket.js:47` | `current.status === "EXPIRED"` (comparison) instead of assignment. | Status never set to `EXPIRED`; expiry bookkeeping is a no-op. |
| S13 | `frontend/src/components/GlobalInviteListener.jsx:47` | Toast renders `invite.fromPlayerId`. | Shows "from undefined" because the backend author id is undefined (C2). |
| S14 | `frontend/src/pages/OnlineGame.jsx:10` | Compares `raw.player1Id/player2Id` to `user.id`. | Only valid if backend ids are User ids; broken by undefined `player1Id` from invite seed. |
| S15 | `frontend/src/pages/OnlineGame.jsx:24` | Reads `raw.battingUserId ?? raw.battingPlayerId`; backend only sends `battingUserId`. | Harmless fallback; documents the lingering user/player naming split. |
| S16 | `frontend/src/context/SocketContext.jsx:13` | Gate is `!token || !user?.id`; auth context exposes `user` (no `player` prop). | Correct for current auth shape; noted so the `player` rename doesn't break the gate. |
| S17 | `frontend/src/context/SocketContext.jsx:22` | `authConnect: true` is not a valid socket.io-client option. | Ignored; `autoConnect` defaults true, connection gate already handled above. |

> Additional observation (outside Socket.IO, no comment added to keep scope tight): `App.jsx` nests `/auth` inside `ProtectedLayout`, which redirects unauthenticated users to `/auth` — the login page is itself guarded, so a logged-out user cannot reach the form. Unrelated to invite delivery, but worth fixing separately.

---

## Index of Added Comments

Historical checklist of every file that received `// AUDIT:` comments during the read-only audit (comments on subsequently fixed defects have been removed — see Resolution Status):

- [x] `backend/src/index.js` — line **73** (CRITICAL: `userId` set, `playerId` never set)
- [x] `backend/src/socket/invite.socket.js` — lines **23, 25** (CRITICAL: undefined `playerId`, `player:undefined` room), **64** (CRITICAL: emit to unjoined room), **84** (CRITICAL: accept always rejected), **41, 47, 99, 131** (SECONDARY: expiry bug, assignment bug, field-name mismatch, `user:` room)
- [x] `backend/src/socket/match.socket.js` — lines **127** (CRITICAL/CONSISTENCY: `userId` vs `playerId`), **39, 98, 136** (SECONDARY: NaN scoring, Prisma fields, participant check)
- [x] `frontend/src/components/FriendInviteControls.jsx` — lines **5, 64** (SECONDARY), **67** (CRITICAL: emit `invite:sent`)
- [x] `frontend/src/components/GlobalInviteListener.jsx` — lines **20** (SECONDARY: bad navigate), **47** (SECONDARY: undefined author)
- [x] `frontend/src/layout/ProtectedLayout.jsx` — line **13** (SECONDARY: prop-less inert instance)
- [x] `frontend/src/pages/OnlineGame.jsx` — lines **10, 24** (SECONDARY: player/user id assumptions)
- [x] `frontend/src/context/SocketContext.jsx` — lines **13, 22** (INFO: identity gate, invalid option)

Files with **no comment** (verified clean for this audit): `AuthContext.jsx`, `useAuth.js`, `App.jsx`, `main.jsx`, `PlayerProfile.jsx`, `Friendship.jsx` (renders sender correctly), `backend/src/routes/*`, `backend/src/middleware/auth.middleware.js`, `backend/src/utils/auth.js`.

---

## Recommended Fix Order (analysis only — not applied)

1. **Unify identity naming.** Either set `socket.data.playerId = decoded.id` in the handshake, or change `invite.socket.js` to read `socket.data.userId`. Do the same for match handlers so both modules agree.
2. **Fix the client event name** in `FriendInviteControls.sendInvite`: `invite:send` (not `invite:sent`).
3. **Align the `activeMatches` seed** in `invite.socket.js` with the field names `match.socket.js` expects (`player1Score`, `player1Balls`, `battingUserId`, `bowlingUserId`, `pendingChoices`).
4. **Fix the accept/decline/navigate paths**: accept authorization after identity fix; `invite:declined` room prefix; `navigate(\`/match/${matchId}\`)`.
5. **Fix Prisma persistence fields** to match `schema.prisma` (`winningPlayerID`, remove `isOnline`, `ballsPlayed/totalScore/inningNumber`) Do not update the schema.
6. Remove the prop-less `<FriendInviteControls />` from `ProtectedLayout` (keep only the `GlobalInviteListener` there).

---

## Resolution Status

**Applied (fixes 1–3):**

1. **Identity unified on `socket.data.userId`** — `invite.socket.js` now reads `socket.data.userId` (`fromPlayerId = socket.data.userId`); `match.socket.js` already read `socket.data.userId`; handshake continues to set it. Both modules agree.
2. **Client event name fixed** — `FriendInviteControls.sendInvite` emits `invite:send`.
3. **`activeMatches` seed aligned** — `invite.socket.js` now seeds `inning`, `battingUserId`, `bowlingUserId`, `player1Score`, `player2Score`, `player1Balls`, `player2Balls`, `targetScore`, `pendingChoices`, `lastBall`.

The `// AUDIT:` comments that described these three defects were removed from the fixed lines; comments for remaining issues were left in place.

**Applied (fixes 4–6):**

4. **Accept/decline/navigate paths fixed** — accept authorization now works because both sides use `socket.data.userId`; `invite:declined` emits to the `player:` room; `GlobalInviteListener` navigates to `/match/${matchId}`.
5. **Prisma persistence fields matched to `schema.prisma`** (schema unchanged) — `winningPlayerID`, removed `isOnline`, and Score uses `inningNumber`/`ballsPlayed`/`totalScore`.
6. **Removed prop-less `<FriendInviteControls />`** (and its import) from `ProtectedLayout`; only `GlobalInviteListener` remains.

**Still open:** expiry (`Date.now` missing `()`, comparison vs. assignment at `invite.socket.js`), comma-operator guard in `sendInvite`.

---

## How `match.socket.js` Works

`backend/src/socket/match.socket.js` is the real-time 1v1 gameplay engine. It is registered per socket connection in `backend/src/index.js` (`registerMatchHandlers(io, socket)`) alongside the invite handlers. All live match state is kept **in process memory** in the shared `activeMatches` `Map` exported by `invite.socket.js`; Prisma is only written when a match ends.

### Module pieces

| Piece | Purpose |
|---|---|
| `BALLS_PER_INNING = 6` | Each innings lasts at most 6 balls (or ends early on an OUT). |
| `VALID_CHOICES = Set([0,1,2,3,4,6])` | Server-side allowed run values. Note `5` is rejected. |
| `buildPublicState(match)` | Shapes the state broadcast to clients. Hides pending choices, exposing only `player1Ready`/`player2Ready`. |
| `resolveBall(match)` | Resolves one completed ball: OUT check, scoring, ball count, `lastBall`, inning switch, and finish condition. |
| `determineWinnerId(match)` | Returns the higher scorer's id, or `null` for a tie. |
| `persistMatchToPrisma(match)` | Creates one `Game` plus two nested `Score` rows in a transaction when the match ends. |
| `registerMatchHandlers(io, socket)` | Registers the three client events: `match:join`, `match:action`, `match:forfeit`. |

### Match state shape (in `activeMatches`)

Seeded by `invite:accept` in `invite.socket.js`, then mutated in place by the handlers:

```
matchId, player1Id, player2Id, status ("IN_PROGRESS" | "FINISHED"),
inning (1 | 2), battingUserId, bowlingUserId,
player1Score, player2Score, player1Balls, player2Balls,
targetScore, pendingChoices {}, lastBall
```

Players are identified by `User.id`; `battingUserId`/`bowlingUserId` rotate between those ids. `socket.data.userId` (set from the JWT in the handshake) is the acting player's id.

### Event flow

1. **`match:join` `{ matchId }`**
   - Looks up the match in `activeMatches`; errors `"Match not found or already ended"` if absent.
   - Verifies the socket's `userId` is `player1Id` or `player2Id`.
   - Defensively initializes turn fields (`inning = 1`, `battingUserId = player1Id`, `bowlingUserId = player2Id`, `targetScore = null`, `pendingChoices = {}`, `lastBall = null`) if `match.inning` is missing.
   - Joins the socket.io room `match:<matchId>` and emits `match:state` with `buildPublicState(match)` directly to the joining socket.

2. **`match:action` `{ matchId, choice }`** (simultaneous per-ball input)
   - Requires an existing match with `status === "IN_PROGRESS"`, a participant `userId`, and `Number(choice)` in `VALID_CHOICES`.
   - Rejects duplicate input for the same ball (`pendingChoices[userId]` already set).
   - Stores `pendingChoices[userId] = numericChoice`.
   - `bothReady` is true only once both `player1Id` and `player2Id` have entries. While waiting, it broadcasts `match:state` (so clients see readiness flags and then `return`s).
   - Once both are ready, calls `resolveBall(match)`.
   - If the match became `"FINISHED"`: builds a summary, broadcasts `match:state` and `match:over` to the room, deletes the match from `activeMatches`, then awaits `persistMatchToPrisma(match)` in a `try/catch` (persistence failure is only `console.error`'d).
   - Otherwise broadcasts `match:state` to the room.

3. **`match:forfeit` `{ matchId }`**
   - Only acts if the match exists, is `"IN_PROGRESS"`, and `userId` is a participant (otherwise silently returns).
   - Sets `status = "FINISHED"`, declares the other participant the winner, emits `match:over` with `{ winnerId, forfeitedBy, ...scores }`, deletes the match, then persists it.
   - Note: forfeit emits `match:over` only, not a final `match:state`.

### Ball resolution and scoring (`resolveBall`)

- Reads both locked choices from `pendingChoices` (batter and bowler), then clears `pendingChoices = {}` for the next ball.
- **OUT** when `batterChoice === bowlerChoice`; otherwise runs = `batterChoice` (0, 1, 2, 3, 4, or 6).
- The ball always counts against the batter's `playerNBalls` and adds `runsScored` to the batter's `playerNScore`.
- Records `lastBall = { batterId, bowlerId, batterChoice, bowlerChoice, runsScored, isOut }`, which is what clients render as the revealed moves.
- **Inning 1 ends** when the batter is OUT or has faced `BALLS_PER_INNING` (6) balls → `inning = 2`, `targetScore = firstInningsScore + 1`, and batting/bowling roles swap.
- **Inning 2 ends** when the chaser's score ≥ `targetScore`, the chaser is OUT, or the chaser has faced 6 balls → `status = "FINISHED"`.
- `determineWinnerId` then picks the higher score (a tie yields `null`).

### Persistence (`persistMatchToPrisma`)

- Runs inside `prisma.$transaction`.
- Creates `Game` with `id = matchId`, `winningPlayerID = winnerId` (`null` on a tie; nullable in schema), no `isOnline` field.
- Nested-creates two `Score` rows keyed by `(playerID, gameID)`: `playerID`, `inningNumber` (`match.inning ?? 1`), `ballsPlayed`, `totalScore`.
- Forfeit matches are persisted with the forfeit winner while keeping the current score snapshot.

### Client side (`frontend/src/pages/OnlineGame.jsx`)

- On mount, emits `match:join` and subscribes to `match:state`, `match:over`, `match:error`.
- `mapServerMatchState` derives the local `mode` (`batting`/`balling`) from `battingUserId`, swaps score/ball fields by `player1Id === user.id`, and computes readiness.
- Clicking a pad number emits `match:action`; the UI locks after submitting until the next `match:state` arrives or an error resets it.
- `match:over` shows win/loss/tie using `result.winnerId` vs `user.id`.

### Notable characteristics / limitations

- **In-memory only:** `activeMatches` is process-local; restarting the server or running multiple Node instances loses/isolates matches (no shared store or socket.io adapter).
- **End-of-match only persistence:** nothing is saved mid-match; if both users leave without `match:forfeit`, the entry stays in `activeMatches` until server restart.
- **No disconnect cleanup:** a dropped player does not auto-forfeit; the opponent waits until the client sends `match:forfeit`.
- **No turn timers:** each ball waits indefinitely until both players submit.
- **Client/server mismatches in the UI:** the pad sends `1–6`, but the server rejects `5`; `OnlineGame` assumes `maxBalls` (default 15) while the server enforces 6 balls per innings and never sends `maxBalls`; `strikeCount` and `opponentName` are never emitted by `buildPublicState`, so the UI always shows 0 strikes and "Opponent".

---

## Game.jsx Logic → `match.socket.js` Implementation Report

Scope: how the single-player game engine in `frontend/src/pages/Game.jsx` processes player + CPU input, and how the same rules and game flow should be reproduced in `backend/src/socket/match.socket.js` for 1v1 multiplayer. This section is analysis/design only; no runtime files were changed.

Source files inspected: `frontend/src/pages/Game.jsx`, `frontend/src/scripts/game.utils.js`, `frontend/src/scripts/config.js`, `frontend/src/scripts/game.api.js`, `frontend/src/pages/OnlineGame.jsx`, `backend/src/socket/match.socket.js`, `backend/src/socket/invite.socket.js`.

---

### 1. How `Game.jsx` works

#### 1.1 Setup and configuration

- Inputs arrive through `useLocation().state` as `gameParameters = { gameID, cpuPlayerID, gameDetails }`.
- `gameDetails` carries `ballCount`, `inningMode` (`"batting"` | `"balling"`), `playerName`, `opponent`, and online flags. Defaults:
  - `maxBalls = Number(gameDetails?.ballCount) || 15`
  - `inningMode = gameDetails?.inningMode || "batting"`
- `isOnline` is derived from `gameDetails.isOnline` or `gameMode !== "singlePlayer"`. In `Game.jsx`, when `isOnline` is true, `handlePlayerClick` intentionally does nothing — the online flow lives in `OnlineGame.jsx` / `match.socket.js`.
- Winner recording and score submission are separate from in-memory state:
  - `recordWinner(winnerName)` calls `patchWinner({ winningPlayerID, gameID })` once, only for non-online games.
  - `submitScores()` calls `postScore(...)` for the user and (non-online only) for the CPU when the user clicks the final `home` button.

#### 1.2 State and mutable refs

| State | Purpose |
|---|---|
| `player / opponent` | `{ name, score }` for each side. |
| `playerInput / oppnInput` | Last revealed moves (display only). |
| `strikeCount` | Strikes in the current innings (0–3). |
| `ballCount` | Balls remaining in the current innings, initialized to `maxBalls`. |
| `gameplayMode` | `true` while a ball can be played; `false` during inning break / game over. |
| `mode` | Who is batting now: `"batting"` = player bats, `"balling"` = opponent bats (note the spelling). |
| `inningCount` | `0` in innings 1, set to `1` by `handleContinue` so innings 2 is recognized. |
| `target` | Chase target for innings 2 = first-innings score + 1. |
| `inningEndString`, `ctaButton` | Break/game-over banner and CTA (`"Continue"` or `"home"`). |

Refs (mutable, do not trigger re-render):

- `winnerRecorded` prevents duplicate `patchWinner` calls.
- `playerBallsBatted` / `cpuBallsBatted` count balls faced by each side in their batting innings.
- `playerBattingInning` / `cpuBattingInning` record which innings number (1 or 2) each side bats, derived from the initial `inningMode`: if the player starts `"batting"`, player bats innings 1 and CPU bats innings 2; otherwise reversed.

#### 1.3 How input is processed (player and computer)

Entry point is `handlePlayerClick(num)` (`Game.jsx:161`):

1. Ignore clicks when `gameplayMode` is false or when `isOnline`.
2. For a single-player click, call `processTurn(num, resolveCpuMove())`.
3. `resolveCpuMove` is `Math.floor(Math.random() * 6) + 1` (`Game.jsx:9`) — a uniform integer from 1 to 6. (An older helper `getOpponentInput("cpu")` exists in `game.utils.js:1` but is not used by `Game.jsx`.)
4. Input is processed **synchronously and immediately**: one click produces both the player's move and the CPU's move, and the whole turn is resolved inside `processTurn` (`Game.jsx:113`).

`processTurn(userMove, opponentMove)`:

1. Guard again on `gameplayMode`.
2. Increment the batter's balls-faced counter based on `mode`: `playerBallsBatted` when `"batting"`, `cpuBallsBatted` when `"balling"`.
3. Determine strike via `checkStrike(userMove, opponentMove)` (`game.utils.js:8`).
4. Update counters:
   - `nextStrikeCount = isStrike ? strikeCount + 1 : 0` (a non-strike resets strikes to 0).
   - `nextBallCount = ballCount - 1` (every turn consumes one ball, including strikes).
5. Reveal both moves: `setPlayerInput(userMove)`, `setOppnInput(opponentMove)`.
6. Score only when not a strike:
   - `"batting"` → the **player's** number is the runs: `player.score += userMove`.
   - `"balling"` → the **opponent's** number is the runs: `opponent.score += opponentMove`.
7. Target check (only in innings 2, i.e. `inningCount === 1`):
   - If the current batter's score reaches or exceeds `target`, `finishGame(batterName)` immediately.
   - The batter side is `player` in `"batting"` mode, `opponent` in `"balling"` mode.
8. End-of-innings check: if `nextBallCount === 0` **or** `nextStrikeCount === 3`, call `handleInningEnd(userScore, opponentScore)`.
9. Otherwise the turn simply ends and the board stays interactive for the next click.

#### 1.4 The strike rule (`checkStrike`) — important semantic detail

`checkStrike(user, oppn)` (`game.utils.js:8`) is **not** equality:

```js
const u = user - 1;
const o = oppn - 1;
const isStrike = (o === (u + 1) % 6) || (o === (u + 5) % 6);
```

On the circular sequence 1→2→3→4→5→6→1, a strike occurs when one move is **adjacent** to the other (one step forward or backward). It is symmetric, and `user === oppn` is **not** a strike.

| Batter move | Strike (bowler move) | Non-strike bowler moves |
|---|---|---|
| 1 | 2, 6 | 1, 3, 4, 5 |
| 2 | 1, 3 | 2, 4, 5, 6 |
| 3 | 2, 4 | 1, 3, 5, 6 |
| 4 | 3, 5 | 1, 2, 4, 6 |
| 5 | 4, 6 | 1, 2, 3, 5 |
| 6 | 5, 1 | 2, 3, 4, 6 |

Consequences:

- The "bowler" side (`opponent` while the player bats, `user` while the CPU bats) is not choosing runs; its number is only used to decide whether the batter is struck out.
- Runs are always the **batter's chosen number** (1–6); there is no 0 and no 5-exclusion.
- In `Game.jsx`, a strike is not an immediate out; it takes **3 strikes** to end the innings. Strikes reset on any non-strike.

#### 1.5 Innings, target, and game end

There are two innings. `handleInningEnd(userScore, opponentScore)` (`Game.jsx:95`):

- If `inningCount === 1` (second innings just ended): `finishGame(userScore > opponentScore ? player.name : opponent.name)`. **Ties go to the opponent** in this implementation (the player's name is only returned when `userScore` is strictly greater).
- If `inningCount === 0` (first innings just ended):
  - Set `gameplayMode = false` (pause input).
  - `currentBatterScore = mode === "batting" ? userScore : opponentScore`.
  - `target = currentBatterScore + 1`.
  - `nextBatter = mode === "batting" ? opponent : player`.
  - Banner becomes ``You have to ${nextBatter.name === player.name ? "chase" : "defend"} ${currentBatterScore} in ${maxBalls}``.
  - CTA becomes `"Continue"`.

`handleContinue()` (`Game.jsx:200`):

- If `ctaButton === "home"` (game over): `submitScores()`, then navigate home.
- Otherwise (innings break): reset `ballCount = maxBalls`, `gameplayMode = true`, `strikeCount = 0`, `playerInput = 0`, `oppnInput = 0`, `ctaButton = "home"`, toggle `mode` (`"batting"` ↔ `"balling"`), and set `inningCount = 1`.

`finishGame(winnerName)` (`Game.jsx:88`): sets banner ``${winnerName} won the game``, `gameplayMode = false`, `ctaButton = "home"`, and calls `recordWinner`.

Overall flow:

```
setup (inningMode, ballCount) → gameplayMode=true
        │
        ▼
click 1..6 → processTurn(playerMove, cpuMove=random 1..6)
        │
        ├─ strike = checkStrike(playerMove, cpuMove)   (adjacency, not equality)
        ├─ batter balls++, balls--, strikes = strike ? strikes+1 : 0
        ├─ if !strike: batter.score += batterMove
        ├─ if inning 2 and current batter score >= target → finishGame
        └─ if balls == 0 or strikes == 3 → handleInningEnd
                    │
                    ├─ inning 1 → target = score + 1, pause, show Continue
                    │                Continue → swap mode, reset balls/strikes, inning 2
                    └─ inning 2 → winner = userScore > oppScore ? player : opponent
                                     finishGame → home button → submitScores + navigate("/")
```

#### 1.6 Persistence in `Game.jsx`

- `recordWinner`: only on `finishGame`, one call, skipped when `isOnline`. Winner id is `user.id` if `winnerName === player.name`, else `cpuPlayerID`. Calls `PATCH /api/game/:gameID/winner` with `{ winningPlayerID }`.
- `submitScores`: not called at game over; called only when the user clicks the final `home` CTA. Posts `postScore` for the user (`playerID: user.id`, `inningNumber: playerBattingInning.current`, `ballsPlayed: playerBallsBatted.current`, `totalScore: player.score`) and, for non-online games, a second `postScore` for the CPU (`playerID: cpuPlayerID`, `inningNumber: cpuBattingInning.current`, `ballsPlayed: cpuBallsBatted.current`, `totalScore: opponent.score`) via `Promise.allSettled` (failures only logged).

---

### 2. Current `match.socket.js` vs `Game.jsx`: what differs

`match.socket.js` already has the right skeleton for real-time 1v1: in-memory match state, `match:join`, simultaneous `match:action` locking, `resolveBall`, `buildPublicState`, and Prisma persistence on finish. However, its rules differ from `Game.jsx` in several ways that would make a 1v1 match behave differently from the single-player game.

| Rule | `Game.jsx` | `match.socket.js` (current) | Impact |
|---|---|---|---|
| Valid moves | 1–6 (CPU picks 1–6) | `VALID_CHOICES = {0,1,2,3,4,6}` — rejects `5` | Player cannot choose 5 online; `OnlineGame` still renders a 5 button. |
| Strike/out condition | `checkStrike`: bowler move is adjacent to batter move on the 6-cycle; equality is NOT a strike | `isOut = batterChoice === bowlerChoice` (equality) | Opposite rule; online outcomes diverge from single-player. |
| Life per innings | 3 strikes (strikes reset on any non-strike); innings also ends at 0 balls | Single equality "OUT" immediately ends the innings | Online innings end instantly instead of after 3 strikes. |
| Balls per innings | `maxBalls` from `gameDetails.ballCount`, default 15 | Hardcoded `BALLS_PER_INNING = 6` | Different game length; server never sends `maxBalls`, so client assumes 15. |
| Scoring side | Batter's number is runs when not struck; bowler's number is only the strike check | `runsScored = isOut ? 0 : batterChoice` | Same shape (batterChoice scores) but conditioned on the wrong strike check. |
| Roles / mode names | `mode` is `"batting"` (player bats) or `"balling"` (opponent bats) | `battingUserId` / `bowlingUserId`; no `mode` string sent | `OnlineGame` derives `mode` from `battingUserId`; server never sends strike state. |
| Innings-end transition | Pause with banner/target and a user-clicked `Continue` to start innings 2 | Automatic switch in `resolveBall` when `inning===1` and then ends on out or balls; no break/pause state | Online has no "chase/defend target" break screen and starts the next innings immediately. |
| Target / chase | `target = first innings score + 1`, only checked during innings 2; target reached ends game immediately | `targetScore = first innings score + 1` set on switch; in innings 2 ends when `chaserScore >= targetScore` | Rule matches, but only if "first innings score" is computed for the actual batter and the innings terminate consistently (see strike/ball differences). |
| Tie handling | `finishGame(userScore > opponentScore ? player.name : opponent.name)` — opponent wins ties | `determineWinnerId` returns `null` for tie | Different tie outcome; client displays "Match tied" for `null`. Decide and align. |
| Winner recording | Separate `PATCH /api/game/:gameID/winner` on `finishGame`, skipped online | Persisted inside `persistMatchToPrisma` transaction as `winningPlayerID` when `match:over`/forfeit | Server-side persistence is actually cleaner for online; no client `patchWinner` needed in `OnlineGame`. |
| Score submission | Client `POST /api/game/score` per player (including CPU) on clicking `home`, after game over | Server `prisma` nested-create of both `Score` rows at finish/forfeit | Online should keep server-side persistence; do not duplicate with client `postScore`. |
| Per-ball up-front input | Single-player sends both moves in one call; no lock-in concept | Both participants must submit; partial submission broadcasts `player1Ready`/`player2Ready` and waits | This is the core online adaptation and is already correct: the CPU's instant random move is replaced by the remote opponent's `match:action`. |
| Strike counter in UI | `strikeCount` state rendered and updated per turn | Not tracked; `buildPublicState` never emits `strikeCount` | `OnlineGame` always shows 0 strikes. |
| Number of players | Player vs CPU, CPU move resolved locally | Two authenticated participants (`player1Id`, `player2Id`) | `match.socket.js` should implement the same rules for two humans; CPU logic is irrelevant there, except for parity tests. |

The good news: the online simultaneous lock-in model is the right way to express `processTurn`. Each player's click is only half of one "turn": the batter chooses the run value, the bowler chooses the number that checks for a strike; the server resolves the ball once both choices exist, just as `processTurn(num, resolveCpuMove())` resolves when the player clicks. No CPU random move is needed in `match.socket.js`; the opponent's `choice` is the second input.

---

### 3. Implementing the `Game.jsx` rules and flow in `match.socket.js`

#### 3.1 Shared rule helpers

Add the `Game.jsx` strike rule to `match.socket.js` (and, ideally, extract both sides to a shared pure module so `Game.jsx` and the server cannot drift):

```js
const MAX_CHOICES = 6;
const MIN_CHOICE = 1;

function isValidChoice(value) {
  return Number.isInteger(value) && value >= MIN_CHOICE && value <= MAX_CHOICES;
}

// Mirrors frontend/src/scripts/game.utils.js checkStrike
function checkStrike(batterMove, bowlerMove) {
  const u = batterMove - 1;
  const o = bowlerMove - 1;
  return o === (u + 1) % 6 || o === (u + 5) % 6;
}
```

Also make the innings length per match rather than a constant:

- Accept `ballsPerInning` (and optionally `inningMode`) from the invite/accept payload or from the match creator and clamp it to a sane positive integer, defaulting to the `Game.jsx` default (15) if the product wants exact parity, or 6 if that is the intended online config. Store `match.ballsPerInning`.
- If the online product should keep 6-ball innings, set the match seed to 6 and ensure the client receives `match.ballsPerInning`/`maxBalls` so `OnlineGame` does not display a different countdown. The rule implementation itself does not care what the number is.

`VALID_CHOICES` should become `1..6` to match `Game.jsx`; if the team wants to keep the online-only exclusion of 5, then `Game.jsx` and the client pad must also exclude 5, and the report should treat that as a deliberate online variant rather than parity. For exact replication, allow 1–6 and have the UI render 1–6 (which `OnlineGame.jsx` already does).

#### 3.2 Match state fields to add/extend

Current seeded state (from `invite.socket.js:90-105`): `matchId, player1Id, player2Id, status, inning, battingUserId, bowlingUserId, player1Score, player2Score, player1Balls, player2Balls, targetScore, pendingChoices, lastBall`.

To reproduce `Game.jsx` state, add:

```js
match.ballsPerInning = 6;          // or 15, or from invite payload; keep single source of truth
match.strikeCount = 0;             // strikes in the current innings (0..2); 3 ends the innings
match.inningOver = false;          // true during the break between innings
match.targetScore = null;          // already exists; set to first-innings score + 1
match.inningsCompleted = 0;        // optional: 0 before innings 1 ends, 1 in innings 2
match.strikeLimit = 3;             // constant, optional
match.player1BattedInning = ...    // optional if persistence needs exact innings number per side
match.player2BattedInning = ...
match.lastBall = null;             // exists; enrich with strikeCount/isOut/runs/target info
```

Initialize these both in `invite.socket.js` when `activeMatches.set(...)` runs and defensively in `match:join` (the join handler currently initializes only when `match.inning` is missing, which is no longer enough if other fields are absent). Prefer a single `createMatchState(...)`/`ensureMatchState(match)` helper in `match.socket.js` exported or imported by `invite.socket.js` so the seed and the handler cannot disagree again.

Also store who bats first. The existing seed uses `battingUserId: invite.fromPlayerId` (inviter bats first); if the game should honor an `inningMode`/toss like `Game.jsx`, pass the initial batter into `invite:accept` or decide it server-side, and record each side's batting innings for persistence (`inningNumber` in `Score` rows is currently just `match.inning ?? 1` for both players, which is wrong — the non-batter's score belongs to a different innings conceptually, and continuing the current code would write both the final `match.inning` value). In `Game.jsx`, `playerBattingInning` and `cpuBattingInning` are distinct; the online persistence should store each player's actual batting innings (player1 `1` if they batted first else `2`; player2 the opposite) or at minimum align with the schema's intended meaning.

#### 3.3 `buildPublicState(match)` — what the client needs

Extend the broadcast shape so `OnlineGame` can reproduce the `Game.jsx` screens and avoid the existing mismatches:

```js
function buildPublicState(match) {
  return {
    matchId: match.matchId,
    status: match.status,                       // "IN_PROGRESS" | "BREAK" (optional) | "FINISHED"
    inning: match.inning,                       // 1 or 2
    battingUserId: match.battingUserId,
    bowlingUserId: match.bowlingUserId,
    player1Id: match.player1Id,
    player2Id: match.player2Id,
    player1Score: match.player1Score,
    player2Score: match.player2Score,
    player1Balls: match.player1Balls,
    player2Balls: match.player2Balls,
    ballsPerInning: match.ballsPerInning,
    maxBalls: match.ballsPerInning,            // alias for current OnlineGame consumer if desired
    strikeCount: match.strikeCount,
    strikeLimit: match.strikeLimit,
    targetScore: match.targetScore,
    inningOver: match.inningOver,
    lastBall: match.lastBall,
    player1Ready: match.pendingChoices[match.player1Id] !== undefined,
    player2Ready: match.pendingChoices[match.player2Id] !== undefined,
  };
}
```

Hidden data rule from the current code stays: never send `pendingChoices` values before resolution; only readiness booleans. `lastBall` is already public after resolution. If names are needed for the banner, either include sanitized `player1Name`/`player2Name` from the invite/join or let `OnlineGame` build the "chase/defend" text from ids + `targetScore`.

If the break between innings should be a real pause like `Game.jsx`'s `Continue` button, the cleanest design is:

- After innings 1 ends, `resolveBall` sets `match.inningOver = true`, `match.inning = 2`, swaps `battingUserId`/`bowlingUserId`, sets `targetScore`, resets `strikeCount = 0`, `player1Balls`/`player2Balls` for the new innings? Note: `Game.jsx` resets `ballCount = maxBalls` on Continue and tracks balls per batting innings in refs, so the per-innings ball count in `match` should be tracked per side (`player1Balls`/`player2Balls` reset conceptually or count only current innings with separate cumulative counters if persistence needs both). Broadcast the break state (`inning: 2`, `inningOver: true`, `targetScore`, `lastBall`, readiness false), and **do not accept match:action while `inningOver` is true**.
- Option A (simplest and closest to current code): auto-start innings 2 right after the break by setting `match.inningOver = false` and broadcasting again, relying on the client to show a transient banner. This is less faithful because `Game.jsx` requires a user click and pauses input.
- Option B (faithful): add `match:continue` (or reuse `match:ready` semantics) that each participant emits when they press Continue. When both have continued (`match.continuePending` set), clear it, set `inningOver = false`, clear `pendingChoices`, reset `strikeCount`, and broadcast the active innings-2 state. During `inningOver`, `match:action` returns `match:error` ("Innings break") or is ignored client-side.
  Recommendation: if the product wants the same flow as `Game.jsx` (target banner + Continue button), implement Option B. If a seamless realtime transition is preferred, document that as an online-only simplification and at least send `targetScore` and the new roles in the broadcast.

#### 3.4 `resolveBall(match)` — faithful port of `processTurn`

Replace the equality/out logic with the `Game.jsx` rules. Pseudo-code (use `match.inning === 1` for first innings and `match.inning === 2` for chase innings):

```js
function resolveBall(match) {
  const batterId = match.battingUserId;
  const bowlerId = match.bowlingUserId;

  const batterChoice = match.pendingChoices[batterId];
  const bowlerChoice = match.pendingChoices[bowlerId];

  match.pendingChoices = {};

  const isStrike = checkStrike(batterChoice, bowlerChoice);

  // In Game.jsx, balls faced increment for the side currently batting.
  if (batterId === match.player1Id) {
    match.player1Balls += 1;
  } else {
    match.player2Balls += 1;
  }

  // Strikes reset on any non-strike; 3 strikes end the innings.
  match.strikeCount = isStrike ? match.strikeCount + 1 : 0;

  const runsScored = isStrike ? 0 : batterChoice;

  if (batterId === match.player1Id) {
    match.player1Score += runsScored;
  } else {
    match.player2Score += runsScored;
  }

  const batterScore = batterId === match.player1Id ? match.player1Score : match.player2Score;
  const batterBalls = batterId === match.player1Id ? match.player1Balls : match.player2Balls;

  match.lastBall = {
    batterId,
    bowlerId,
    batterChoice,
    bowlerChoice,
    isStrike,
    isOut: isStrike,        // keep isOut for client compatibility; in Game.jsx a single strike is not an innings-ending out
    runsScored,
    strikeCount: match.strikeCount,
  };

  // Innings 2 chase: reaching target ends the game immediately.
  const targetReached = match.inning === 2 && batterScore >= match.targetScore;
  if (targetReached) {
    finishMatch(match);
    return;
  }

  const inningsEnded =
    batterBalls >= match.ballsPerInning || match.strikeCount >= match.strikeLimit;

  if (!inningsEnded) return;

  if (match.inning === 1) {
    // End innings 1: first-innings score is the current batter's score.
    match.targetScore = batterScore + 1;
    match.inning = 2;
    match.strikeCount = 0;
    // Swap roles; the other side now bats/chases.
    match.battingUserId = bowlerId;
    match.bowlingUserId = batterId;
    // Option B: match.inningOver = true; wait for both match:continue
    // Option A: continue immediately with updated state broadcast
    return;
  }

  // Innings 2 ended without reaching target (balls exhausted or 3 strikes):
  // Game.jsx's handleInningEnd compares totals and the opponent wins ties
  // because userScore > opponentScore is the only win condition.
  finishMatch(match);
}
```

Important details to align with `Game.jsx` semantics:

1. **Strike vs out naming.** In `Game.jsx`, a single strike does not end the innings; `strikeCount` accumulates and the innings ends only on the 3rd strike or when balls run out. `match.socket.js` currently models a single "OUT" as innings-ending. The port must replace that or online gameplay will be materially different. If the client expects `isOut` in `lastBall`, define it carefully: either keep `isOut` meaning "this ball was a strike" and add a separate `inningsEnded`/`strikeCount`, or drop `isOut` and send `isStrike`. Do not let a UI treat every strike as game over.
2. **Runs award side.** `runsScored` is the batter's chosen number on non-strike balls, identical to `Game.jsx` (`mode === "batting"` uses `userMove`, `"balling"` uses `opponentMove`). The bowler's number is only passed into `checkStrike`.
3. **`inning === 2` target check.** In `Game.jsx` `targetReached` is gated on `inningCount === 1` and checks the current batter's score; the port must check the chaser's score only in innings 2. Because roles swap at the innings break, `batterScore` naturally refers to the chasing side.
4. **Balls count.** `player1Balls`/`player2Balls` are per-batter counters; `Game.jsx` increments only the side currently batting. Do not increment the bowler's counter. If a break/continue is added, the current innings ball count is that batter's counter, which is already at most `ballsPerInning` at the start of their batting innings only if a side bats once (true for a 2-innings game). If the design ever allows a side to bat twice, track a separate `ballsThisInnings` instead.
5. **Tie behavior.** Decide explicitly. `Game.jsx` gives ties to the opponent (because `userScore > opponentScore ? player : opponent`); `match.socket.js` `determineWinnerId` returns `null` and `OnlineGame` displays "Match tied". Pick one rule and make the UI copy match. If replicating `Game.jsx` literally, the chasing side (bowler-turned-batter / innings-2 batter) does not win a tie; the side that batted first wins. With ids, that is `firstInningsBatterId` winning when scores are equal, not a client-relative "opponent". Store `firstInningsBattingUserId` at match creation/seed to implement this unambiguously.
6. **`finishMatch(match)`.** Consolidate what the `match:action` handler currently does inline: set `match.status = "FINISHED"`, compute winner, emit final `match:state` and `match:over`, remove from `activeMatches`, and persist. Both normal finish and forfeit should call the same helper so persistence behavior is identical.

#### 3.5 `match:action` handler — parallel to input handling in `Game.jsx`

The lock-in structure is already right and should be kept, with these changes:

- Validate `match.status === "IN_PROGRESS"` and not `match.inningOver`.
- Validate `numericChoice` with `isValidChoice` (1–6 after parity change). Coerce with `Number(choice)` as now, but reject non-finite/non-integer values (`Number.isInteger`).
- The actor is one of the two participants (`socket.data.userId`; consistent across modules after the earlier identity fix).
- Keep the duplicate-guard (`pendingChoices[userId] !== undefined` → error) so a player cannot change a locked move.
- Store the choice and check whether both `player1Id` and `player2Id` have submitted.
  - If not both ready: broadcast `match:state` with ready flags; no scoring, no ball count decrement.
  - If both ready: call `resolveBall(match)` exactly once; then emit:
    - final `match:state` for the resolved ball (including `lastBall`, scores, balls, `strikeCount`, `targetScore`, `inning`, roles, and, if the innings just ended, `inningOver`/banner-driving fields). This broadcast is what lets `OnlineGame` clear `submittedMove` and unlock or show the break.
    - if `match.status === "FINISHED"`: `match:over` summary, remove from map, persist (current code does this; just route through the shared finish helper).
    - if innings break (Option B): emit state with `inningOver: true` and ignore `match:action` until both `match:continue` have been received.

Each click is half a "turn"; the server resolution replaces `processTurn(userMove, resolveCpuMove())`:

```
Game.jsx: click → processTurn(num, resolveCpuMove()) → score/strike/ball → next or end
match.socket.js: P1 match:action → pendingChoices[P1] → P2 match:action → pendingChoices[P2]
                → bothReady → resolveBall(match) → same score/strike/ball rules → broadcast
```

There is no CPU branch in `match.socket.js`: the remote human's choice fills the role `resolveCpuMove()` played. If a future bot/CPU socket is ever added, it would simply call the same two `match:action` handlers with a random 1–6 choice (`Math.floor(Math.random() * 6) + 1`) — do not hardcode a CPU shortcut inside `resolveBall`.

#### 3.6 `match:join`, forfeit, and disconnect

- `match:join`: keep the participant check and room join; replace the "initialize only if `match.inning` is missing" block with a shared `ensureMatchState(match, defaults)` that fills all fields (`strikeCount`, `ballsPerInning`, `targetScore`, `inningOver`, `pendingChoices`, `lastBall`, `firstInningsBattingUserId`, counters) so a minimally-seeded match from `invite.socket.js` can never produce `NaN` scores or missing strike state.
- `match:join` response: `match:state` to the joining socket only is fine, but if the match is in an innings break or finished state, the joining player should receive `inningOver`/`targetScore`/current state so they see the same banner as the other player.
- `match:forfeit`: keep behavior, but set `status = "FINISHED"`, mark `inningOver = false` if needed, and broadcast both final `match:state` (for consistent UI state — currently only `match:over` is sent) and `match:over` if the client relies on `mapServerMatchState`/status. Use the shared finish/persist path with the forfeit winner. Clear/ignore pending choices.
- Disconnects: `Game.jsx` has no equivalent, but for parity of game flow an online match must not hang forever waiting for a disconnected opponent's second `match:action`. Add a disconnect handler (e.g., on socket `disconnect`, if the user is a participant in an `IN_PROGRESS` match, mark forfeit after an optional grace period or immediately, emit `match:over`, remove from `activeMatches`, persist). Also clear any `pendingChoices[userId]` if the player disconnects mid-ball.

#### 3.7 Persistence and score endpoints

`Game.jsx` persists via client REST on game end / home click. In `match.socket.js`, keep persistence server-side at finish/forfeit, but align fields with what `Game.jsx` records and with the Prisma schema:

- `Game`: `id: match.matchId`, `winningPlayerID: winnerId` (handle tie policy: `null` for tie, or the first-innings batter id if replicating `Game.jsx` tie-to-opponent semantics).
- `Score` rows: one per participant with `playerID`, `inningNumber` = **that player's batting innings** (derive from `firstInningsBattingUserId`: first batter `1`, second batter `2`), `ballsPlayed` = `match.player1Balls`/`match.player2Balls`, `totalScore` = `match.player1Score`/`match.player2Score`. The current code writes `match.inning ?? 1` for both, which is wrong in a two-innings game.
- Validate Score uniqueness/upsert behavior in `prisma/schema.prisma` (the current `persistMatchToPrisma` uses nested `create` once per match; if a match can be persisted twice through both a normal finish and a forfeit race, use a guarded `match.status` transition or upsert/transaction idempotency to avoid duplicate `Game`/`Score` rows).
- Do not call client `postScore`/`patchWinner` from `OnlineGame` for 1v1, since the server already persists both scores and the winner; otherwise you will duplicate or conflict with server-side rows. If `Game.jsx`'s `isOnline` branch is ever wired to sockets, skip `submitScores` and `recordWinner` there.
- The client should still render the outcome from `match:over` (`winnerId`, scores). Add `ballsPlayed`, `targetScore`, `inning` etc. only if the UI needs them, but keep the summary shape backward compatible with `OnlineGame`'s existing `result.winnerId` / score use.

#### 3.8 Client-side alignment (`OnlineGame.jsx`) feeding the same engine

The server implementation only works end-to-end if `OnlineGame` maps the new state correctly:

- `maxBalls`/`ballsRemaining`: read `raw.ballsPerInning ?? raw.maxBalls` (server should send it), and compute remaining from the current batter's balls (`player1Balls`/`player2Balls` depending on `battingUserId` and current user), or send an explicit `ballsRemaining`/`ballsThisInnings` in `buildPublicState`. The current `OnlineGame` always subtracts the user's balls from a default 15, which is wrong when the opponent is batting and when the server uses a different innings length.
- `strikeCount`: already reads `raw.strikeCount`; once the server emits it, the strike dots work. Update `OnlineGame`'s strike UI assumption if the 3-strike rule replaces single-out, and show the break banner using `inningOver`/`targetScore` when applicable.
- `mode` derivation from `battingUserId` works, but keep the `"balling"`/`"batting"` naming consistent if you reuse copy from `Game.jsx`; no need to send a `mode` string.
- `lastBall` mapping: `OnlineGame` currently derives `playerInput`/`oppnInput` by checking whether `lastBall.batterId` equals the current user/opponent and showing `batterChoice`/`bowlerChoice`. That remains valid; if you add `isStrike`, use it instead of trying to infer from `isOut` for the strike indicator. Ensure the client does not treat `isOut` as immediate game over.
- Pad buttons: `OnlineGame` renders 1–6 but server `VALID_CHOICES` omitted 5. After enabling 1–6 on the server, the button works. If online deliberately excludes 5, filter the pad and document the difference from `Game.jsx`.
- Readiness/waiting: `submittedMove`/`iAmReady` already handle lock-in until the next `match:state`; with the server's `inningOver` state, make sure the Continue button/flow (if Option B) emits `match:continue` and resets `submittedMove` appropriately.

---

### 4. Recommended implementation order

1. Extract and share the moves/strike helper (`1..6`, `checkStrike`) and update `VALID_CHOICES`/validation to match. Add unit checks for the circular adjacency table (especially that equal moves are non-strikes).
2. Add the missing match state fields (`ballsPerInning`, `strikeCount`, `strikeLimit`, `inningOver`, `firstInningsBattingUserId`) in a single `ensureMatchState`/seed helper used by both `invite.socket.js` and `match.socket.js`. Make the initial batter choice explicit.
3. Rewrite `resolveBall` to mirror `processTurn` (strikes accumulate and reset, 3 strikes or balls end the innings, batter's number scores on non-strike, innings-2 target check, swap roles, winner/tie policy). Move the finish path into a shared `finishMatch` that broadcasts final state + `match:over`, deletes the match, and persists.
4. Implement the innings-break flow (`inningOver` + `match:continue`, or document auto-continue as an online simplification), gate `match:action` during the break, and reset per-innings counters correctly.
5. Extend `buildPublicState` with `ballsPerInning`/`maxBalls`, `strikeCount`, `targetScore`, `inningOver` and keep `OnlineGame`'s mapping in sync. Fix remaining-counter and strike UI wiring.
6. Fix persistence (`inningNumber` per player, tie policy, idempotent finish/forfeit), and make forfeit/disconnect use the same finish path. Do not duplicate client REST calls for online matches.
7. Add tests (socket integration if available) covering: both-ready locking, non-strike reset, 3rd-strike innings end, ball-limit innings end, target chase win, target miss/ball-limit loss, tie, duplicate action rejection, action during break rejection, forfeit, disconnect cleanup, and Prisma rows with correct `inningNumber`/`ballsPlayed`/`totalScore`/`winningPlayerID`.
