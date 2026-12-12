# QueueLess repository guidance

## Project layout

QueueLess is a two-package JavaScript application:

- `client/`: React 19 single-page app built with Vite. It uses React Router, Axios, Socket.IO client, and `html5-qrcode`.
- `server/`: Express 5/CommonJS API and Socket.IO server backed by MongoDB/Mongoose.
- API URLs are under `/api/v1`; the default HTTP server port is `5000`, and Vite uses port `5173`.

## Setup and commands

Run commands from the matching package directory.

### Client

```powershell
cd client
npm install
npm run dev
npm run build
npm run lint
npm run preview
```

There is no client test runner configured.

### Server

Copy `server/.env.example` to `server/.env` and provide at least `MONGODB_URI` and `JWT_SECRET`. Start MongoDB locally if using the example URI.

```powershell
cd server
npm install
npm run dev
npm start
```

The server test script is currently a placeholder and exits with an error:

```powershell
cd server
npm test
```

There is no automated test suite or single-test command configured. The repository has two ad hoc scripts:

```powershell
# Decode a PNG containing a QR code
node scripts/decode-qr.js C:\path\to\qr.png

# Listen for a queue update over Socket.IO
$env:QUEUELESS_TEST_TOKEN="<JWT>"
$env:QUEUELESS_TEST_QUEUE_ID="<queue ObjectId>"
node scripts/test-socket.js
```

The Socket.IO script expects the API server to be running on `http://localhost:5000`.

## Architecture and data flow

- `server/src/server.js` loads environment variables, connects to MongoDB, creates the HTTP server, and initializes Socket.IO.
- `server/src/app.js` creates the Express app and mounts auth, business, service, and queue routes under `/api/v1`.
- The server follows `routes -> controllers -> services -> Mongoose models`. Keep authorization and validation in controllers or middleware and keep queue state transitions in `services/`.
- Queue operations use MongoDB transactions in `server/src/services/queueOperationsService.js` to claim the active queue slot and change booking status atomically.
- `server/src/models/` contains the main relationships: `Business -> Service`, `Business -> Queue -> Booking -> User`, plus `BusinessMember` for assigned staff.
- Queue dates are ISO-style `YYYY-MM-DD` strings created with the Asia/Kolkata timezone. Queues are unique per business, service, and `queueDate`.
- Queue state changes broadcast `queue:updated` to the `queue:<queueId>` Socket.IO room. Join and authorization for that room is handled in `server/src/sockets/socket.js`.

The client uses `client/src/context/AuthContext.jsx` for the current user and session lifecycle. `client/src/lib/api.js` creates the shared Axios instance and attaches the session JWT. Role-based routing is enforced in `client/src/components/ProtectedRoute.jsx` and in `client/src/App.jsx`.

## Conventions and integration points

- Preserve the `/api/v1` route prefix and `/api/v1/<domain>` grouping when adding endpoints.
- API responses consistently use `{ success, message, ...data }` and report input/authorization errors as JSON. Reuse existing status-code patterns rather than introducing a separate response shape.
- Protected server routes use `protect` and, when needed, `requireRole(...)` from `server/src/middleware/authMiddleware.js`.
- Staff authorization is role-dependent: owners are checked against `Business.owner`; staff are checked through an active `BusinessMember`.
- Client sessions store `queueless_token` and `queueless_user` in `sessionStorage`. Do not move auth storage to local storage or add another token format.
- The client reads `VITE_API_URL` and otherwise uses `http://localhost:5000/api/v1`.
- Client API calls that belong to customer workflows are centralized in `client/src/services/customerService.js`; shared HTTP setup belongs in `client/src/lib/api.js`.
- Booking QR check-in tokens are generated randomly and only their SHA-256 hash is stored in MongoDB. Preserve this behavior; do not return or log raw stored tokens.
- Booking status is modeled by the enum in `server/src/models/Booking.js`: `BOOKED`, `WAITING`, `CALLED`, `SERVING`, `COMPLETED`, `SKIPPED`, `NO_SHOW`, or `CANCELLED`. The normal active flow is `BOOKED -> WAITING -> CALLED -> SERVING -> COMPLETED`.
- Queue UI polling lives in `BusinessDashboard.jsx`; it currently refreshes the business overview every 15 seconds. Server-side `queue:updated` broadcasts are available, but the business dashboard does not yet subscribe to them.
- The primary React entry is `client/src/main.jsx`; route composition is in `client/src/App.jsx`. Dashboard-specific UI is split into customer and business page components with shared components under `client/src/components/`.
