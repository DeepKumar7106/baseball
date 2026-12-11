# API Routes: Frontend ↔ Backend Map

Complete mapping of every API call made by the frontend to its corresponding backend route.

## Route mapping

| # | Frontend call site (file:line) | Frontend request | Backend route (file:line) | Status |
|---|---|---|---|---|
|[*] | 1 | ~~`Auth.jsx:28`~~ | ~~`POST /api/auth/login`~~ | ~~`auth.router.js:78`~~ | ✅ Match |
|[*] | 2 | ~~`Auth.jsx:73`~~ | ~~`POST /api/auth/register`~~ | ~~`auth.router.js:16`~~ | ✅ Match |
|[*] | 3 | ~~`Search.jsx:32`~~ | ~~`GET /api/player/checkPlayer/:playerTag`~~ | ~~`player.router.js:56`~~ | ✅ Match |
|[*] | 4 | ~~`player.api.js:36`~~ (`fetchPlayerData`) | ~~`GET /api/player/search?inputTag=`~~ | ~~`player.router.js:20`~~ | ✅ Match |
|[*] | 5 | ~~`player.api.js:2`~~ (`fetchPlayerStat`) | ~~`GET /api/player/:playerId/stat`~~ | ~~`player.router.js:89`~~ | ✅ Match |
|[*] | 6 | `player.api.js:11` (`fetchPlayerHistory`) | ~~`GET /api/player/history/:playerId`~~ | ~~`player.router.js:148` | ✅ Match |
|[*] | 7 | ~~`player.api.js:22`~~ (`fetchLastMatch`) | ~~`GET /api/player/lastmatch/:playerId`~~ | ~~`player.router.js:241`~~ | ✅ Match |
|[ ] | 8 | `game.api.js:30` (`createGame`) | `POST /api/game` | `game.router.js:15` | ✅ Match |
|[ ] | 9 | `game.api.js:38` (`postScore` / `postCpuScore`) | `POST /api/game/score` | `game.router.js:82` | ✅ Match |
|[ ] | 10 | `game.api.js:48` (`patchWinner`) | `PATCH /api/game/:gameID/winner` | `game.router.js:33` | ✅ Match |
|[ ] | 11 | `friends.api.js:2` (`addFriend`) | `POST /api/friend/add` | `friend.router.js:72` | ✅ Match |
|[*] | 12 | ~~`friends.api.js:16`~~ (`removeFriend`) | ~~`POST /api/friend/remove`~~ | ~~`friend.router.js:126`~~ | ✅ Match |
|[ ] | 13 | `friends.api.js:44` (`acceptFriend`) | `POST /api/friend/accept` | `friend.router.js:176` | ✅ Match |
|[ ] | 14 | `friends.api.js:58` (`checkFriendship`) | `POST /api/friend/check` | `friend.router.js:26` | ✅ Match |
|[*] | 15 | ~~`friends.api.js:73`~~ (`fetchFriendsList`) | ~~`GET /api/friend/friends/:playerID`~~ | ~~`friend.router.js:233`~~ | ✅ Match |
|[ ] | 16 | `friends.api.js:30` (`blockFriend`) | `POST /api/friend/block` | **— none —** | ❌ Missing on backend |

## Notes / mismatches

- **`POST /api/friend/block`** is defined in `frontend/src/scripts/friends.api.js:29` but has **no** corresponding handler in `backend/src/routes/friend.router.js` — it will hit the `404` handler in `backend/src/index.js:32`.
- **`frontend/src/scripts/auth.helper.js`** is an empty stub (only a comment) — login/register are called directly from `Auth.jsx`, not through this helper.
- **Base URL inconsistency:** `game.api.js` and `Auth.jsx`/`Search.jsx` use `API_URL` from `scripts/config.js` (env-driven), while `player.api.js` and `friends.api.js` hardcode `http://localhost:5000`.
- **Backend mount points** (`backend/src/index.js:27-30`): `/api/auth`, `/api/game`, `/api/player`, `/api/friend`.
- **No backend route** exists for auth profile/logout; auth routes are only `register` and `login`.

## Router files

- `backend/src/routes/auth.router.js`
- `backend/src/routes/player.router.js`
- `backend/src/routes/game.router.js`
- `backend/src/routes/friend.router.js`

## Frontend API files

- `frontend/src/scripts/auth.helper.js` (stub)
- `frontend/src/scripts/player.api.js`
- `frontend/src/scripts/game.api.js`
- `frontend/src/scripts/friends.api.js`
- Direct fetches in `frontend/src/pages/Auth.jsx` and `frontend/src/pages/Search.jsx`
