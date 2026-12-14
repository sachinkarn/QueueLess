# QueueLess — Virtual Queue & Smart Waiting Management

QueueLess is a MERN-stack application that helps customers discover local businesses, view services, book a place in a queue, receive a token and follow the service workflow. Business owners can manage their business profile and services, while authorized staff can operate queues.

> **Project status:** Active development. This README describes the code currently published on the `main` branch. Check the repository history for the latest implementation changes.

## Core Features

### Customers
- Register and sign in.
- Discover active businesses and browse their services.
- Book a service and receive a queue token with QR information.
- View booking status and estimated waiting time.
- Check in using the QR workflow supported by the application.

### Business Owners
- Register a business-owner account.
- Create and view business profiles.
- Add services and activate or deactivate them.
- Access separate business-management and queue-management views.

### Staff
- Access assigned business queue operations.
- Check in customers and use queue lifecycle actions permitted by their role.
- Receive queue updates through the application's Socket.IO infrastructure.

### Engineering and Security
- JWT-based authentication and bcrypt password hashing.
- Role-based access control for customers, owners and staff.
- Request validation and centralized error handling.
- Login rate limiting, Helmet and configurable CORS.
- Duplicate active-booking prevention.
- Atomic queue-token allocation.
- Protected Socket.IO queue rooms.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Real-time communication | Socket.IO |
| QR code | html5-qrcode, qrcode, jsqr |
| HTTP client | Axios |
| Validation | Zod |
| Security | Helmet, CORS, express-rate-limit |

## Architecture

QueueLess uses a modular monolithic architecture.

```text
QueueLess/
├── client/                 # React + Vite frontend
│   └── src/
│       ├── components/     # Reusable UI components
│       ├── context/        # Authentication context
│       ├── pages/          # Customer, owner and staff views
│       └── services/       # Frontend API services
├── server/                 # Express backend
│   └── src/
│       ├── config/         # Database configuration
│       ├── controllers/    # HTTP request handlers
│       ├── middleware/     # Authentication and error handling
│       ├── models/         # Mongoose models
│       ├── routes/         # API routes
│       ├── services/       # Queue and booking logic
│       ├── sockets/        # Socket.IO setup
│       └── utils/          # Shared utilities
└── README.md
```

### Request flow
1. The React client sends a request to the Express API.
2. Middleware validates the user's identity and permissions.
3. Controllers call the relevant business or queue services.
4. Services read or update MongoDB through Mongoose models.
5. Socket.IO communicates queue events to authorized connected clients.

## Getting Started

### Prerequisites
- Node.js and npm
- MongoDB local instance or MongoDB Atlas database
- Git

### 1. Clone the repository

```bash
git clone https://github.com/sachinkarn/QueueLess.git
cd QueueLess
```

### 2. Configure and start the backend

```bash
cd server
npm install
```

Create a local `.env` file using `.env.example` as a reference. Configure at least the values required by the server, including:
- `PORT`
- `CLIENT_URL`
- `MONGODB_URI`
- `JWT_SECRET`

Do not commit `.env` files or publish credentials.

Start the backend:

```bash
npm run dev
```

### 3. Configure and start the frontend

Open a second terminal:

```bash
cd client
npm install
```

Create `client/.env` and set the API base URL:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

Start the frontend:

```bash
npm run dev
```

Open the local URL printed by Vite.

## API Overview

API routes use the `/api/v1` prefix.

| Area | Example endpoints | Purpose |
|---|---|---|
| Authentication | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | Customer and session authentication |
| Business owners | `POST /auth/register-business-owner` | Business-owner registration |
| Businesses | `GET /businesses`, `GET /businesses/my`, `POST /businesses` | Discovery and owner business management |
| Services | `GET /services/:businessId`, `GET /services/my`, `POST /services` | Public service discovery and owner service management |
| Queue | `POST /queue/book`, `GET /queue/:bookingId/status` | Booking and status |
| Queue operations | `POST /queue/:queueId/call-next`, `/start`, `/complete` | Staff queue lifecycle actions |

Protected endpoints require a valid access token and the appropriate role or business permission. Refer to the route files for the full endpoint contract.

## Queue Lifecycle

The main service lifecycle is:

```text
BOOKED → WAITING → CALLED → SERVING → COMPLETED
```

Other supported booking states include `SKIPPED`, `NO_SHOW` and `CANCELLED` where implemented by the current branch.

## Testing

Run the backend test suite:

```bash
cd server
npm test
```

The test script currently published on `main` runs these suites:

- `edge-case-test.js`
- `duplicate-booking-test.js`
- `concurrent-booking-test.js`
- `booking-status-test.js`

The previously recorded result for this published test script was **27/27 checks passed**. Additional API and Socket.IO integration checks were also reported during development. Run the commands below locally to verify the current checkout rather than relying only on historical results:

```bash
cd client
npm run lint
npm run build
```

## AI-Assisted Development — Code0

The project includes a Code0 task record at `.code0/tasks/6b1de10ad7eb80308e123ad9.md`.

### Recorded Code0 task: Staff Socket.IO queue-room authorization

**Goal:** Analyze and plan a safe way for authorized QueueLess staff members to join their assigned Socket.IO queue rooms while preserving customer and owner authorization and keeping polling as a fallback.

The committed Code0 task record tracks these activities:

- **Server-side authorization:** the task record marks implementation of Socket.IO room authorization as completed.
- **Staff dashboard integration:** the task record marks staff-dashboard subscription to queue updates as completed.
- **Verification:** the task record leaves the final authorization and realtime verification checkbox open.

The task record is the verifiable Code0 evidence currently committed in this repository. I have not represented work from other AI assistants or tools as Code0 activity. The application and its workflows should be independently exercised before relying on them in a live deployment.

## Known Limitations and Verification Notes

- The published repository's test script contains four backend suites; newer local test suites must be pushed before their results can be represented as part of the public repository.
- Physical-device QR camera behavior should be tested on the target browsers and devices.
- Frontend linting and a successful production build do not replace full browser-based end-to-end testing.
- Production deployment, environment configuration, monitoring and HTTPS setup require separate verification.
- Features or fixes present only in a local working tree are not available to reviewers until committed and pushed.

## Screenshots and Demonstration

Add genuine screenshots captured from the running application before submission. Recommended captures:
1. Customer business discovery and service selection.
2. Customer booking confirmation and token/QR view.
3. Customer queue status.
4. Business owner business/service management.
5. Staff queue dashboard.

If you publish a demo video or hosted application, add its URL here. Do not add placeholder or non-working links.

## Repository

- GitHub: https://github.com/sachinkarn/QueueLess

---

**QueueLess — Book smarter. Wait less.**
