# QueueLess — Virtual Queue & Smart Waiting Management

QueueLess is a MERN-stack application that helps customers discover local businesses, browse services, book a place in a queue, receive a token, and follow their booking status. Business owners can manage their business profiles and services, while authorized staff can operate queues and check in customers.

> **Project status:** Active development. This README describes the repository content on this branch. Some workflows, including final Socket.IO authorization and real-time behavior, still require independent verification.

## Problem Statement

Traditional queues can require customers to wait physically without clear information about their position or expected waiting time. QueueLess aims to make queue participation more convenient through digital booking, queue tokens, QR-based check-in, and queue status updates.

## Core Features

### Customers
- Register and sign in.
- Discover businesses and browse available services.
- Book a service and receive queue-token information.
- View booking status and estimated waiting time.
- Use the application's QR check-in workflow.
- Access a customer dashboard.

### Business Owners
- Register a business-owner account.
- Create and view business profiles.
- Add services and activate or deactivate them.
- Access business-management and queue-management views.

### Staff
- Access assigned business queue operations.
- Check in customers.
- Perform queue lifecycle actions permitted by their role.
- Subscribe to queue updates through the Socket.IO infrastructure.

### Engineering and Security
- JWT-based authentication and bcrypt password hashing.
- Role-based access control for customers, owners, and staff.
- Request validation and centralized error handling.
- Login rate limiting, Helmet, and configurable CORS.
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
| QR functionality | html5-qrcode, qrcode, jsqr |
| HTTP client | Axios |
| Validation | Zod |
| Security | Helmet, CORS, express-rate-limit |

## Architecture

QueueLess uses a modular monolithic architecture. The React client communicates with the Express API, backend services manage business and queue operations, and Mongoose models persist application data in MongoDB. Socket.IO is used for queue events.

```text
QueueLess/
├── client/                 # React + Vite frontend
│   └── src/
│       ├── components/     # Reusable UI components
│       ├── context/        # Authentication context
│       ├── pages/          # Customer, owner, and staff views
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
├── screenshots/            # Application screenshots
├── .code0/tasks/           # Committed Code0 task records
└── README.md
```

### Request Flow

1. The React client sends a request to the Express API.
2. Middleware checks the user's identity and permissions.
3. Controllers invoke the relevant business or queue services.
4. Services read or update MongoDB through Mongoose models.
5. Socket.IO communicates queue events to connected clients authorized for the relevant rooms.

## Application Screenshots

### Login

![QueueLess Login](screenshots/Login%20page.jpeg)

### Customer Dashboard

![Customer Dashboard](screenshots/Customer%20Dahboard.jpeg)

![Customer Dashboard - View 1](screenshots/Customer%20Dahboard1.jpeg)

![Customer Dashboard - View 2](screenshots/Customer%20Dahboard2.jpeg)

![Customer Dashboard - View 3](screenshots/Customer%20Dahboard3.jpeg)

### Business Dashboard

![Business Dashboard](screenshots/Business%20Dahboard.jpeg)

![Business Dashboard - View 1](screenshots/Business%20Dahboard1.jpeg)

![Business Dashboard - View 2](screenshots/Business%20Dahboard2.jpeg)

## Queue Lifecycle

The main service lifecycle is:

```text
BOOKED → WAITING → CALLED → SERVING → COMPLETED
```

Other booking states represented by the application include `SKIPPED`, `NO_SHOW`, and `CANCELLED`. Available transitions depend on the booking state and the authenticated user's permissions.

## Real-Time Queue Updates

QueueLess uses Socket.IO infrastructure to communicate queue updates to connected clients. The committed Code0 task record documents work to allow authorized staff members to join their assigned queue rooms while preserving customer and owner authorization.

Polling is retained as a fallback when real-time updates are unavailable.

**Verification status:** The committed Code0 task marks server room authorization and staff dashboard subscription as completed. Its final authorization and real-time behavior verification checkbox remains open. Do not interpret implementation completion as proof that the end-to-end behavior has been verified.

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB local instance or MongoDB Atlas database
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/sachinkarn/QueueLess.git
cd QueueLess
```

### 2. Configure and Start the Backend

```bash
cd server
npm install
```

Create a local `.env` file in the `server` directory using `.env.example` as a reference:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/queueless
JWT_SECRET=replace_with_a_long_random_secret
```

Use a strong, private value for `JWT_SECRET`. Never commit real credentials or local `.env` files.

Start the backend:

```bash
npm run dev
```

### 3. Configure and Start the Frontend

Open a second terminal:

```bash
cd client
npm install
```

Create `client/.env` and configure the API base URL:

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

This is an illustrative overview, not a complete API specification. Protected endpoints require a valid access token and the appropriate role or business permission. Refer to the backend route files for the full endpoint contract.

## Testing and Validation

The backend `server/package.json` currently defines `npm test` to run these six scripts in sequence:

1. `edge-case-test.js`
2. `duplicate-booking-test.js`
3. `concurrent-booking-test.js`
4. `booking-status-test.js`
5. `booking-cancellation-test.js`
6. `queue-realtime-test.js`

Run the backend suite:

```bash
cd server
npm test
```

The frontend package defines these validation commands:

```bash
cd client
npm run lint
npm run build
```

**Test results:** The presence of test scripts does not establish that they pass in every environment. No fresh test run was performed while preparing this README update, so this document does not claim a current pass count.

## AI-Assisted Development — Code0

Code0 was used during development for repository analysis, workflow investigation, a database operation, dashboard UI refinement, and Socket.IO implementation planning. The activities below distinguish read-only analysis from changes and verification.

### 1. MERN Architecture Analysis

- **Objective:** Understand the existing application structure and identify areas requiring attention.
- **Code0 assistance:** Analyzed the React frontend, Express backend, API routes, controllers, services, MongoDB models, authentication, and queue workflow.
- **My review:** Reviewed the architecture findings and considered the identified dependencies and development priorities.
- **Outcome:** Improved understanding of the application's structure and areas requiring attention.
- **Activity type:** Read-only analysis; no files were modified during this activity.

### 2. Customer Booking Workflow Investigation

- **Objective:** Trace how a customer booking moves through the application.
- **Code0 assistance:** Followed the flow from frontend business/service selection through API requests, Express routing and authentication, controller/service logic, Queue and Booking models, token generation, and QR response handling.
- **My review:** Examined the frontend-to-backend flow and how booking and token information were handled.
- **Outcome:** Produced a clearer understanding of booking creation, token allocation, and QR response dependencies.
- **Activity type:** Read-only workflow investigation.

### 3. MongoDB Business Ownership Transfer

- **Objective:** Perform a controlled business ownership transfer.
- **Code0 assistance:** Reviewed transaction support, backup preparation, backup read-back validation, and the ownership update process.
- **My review:** Reviewed the recorded backup and verification process and the transaction-based operation.
- **Outcome:** The activity record reports that the ownership transfer completed in a MongoDB replica-set transaction. Backup details and private database data are intentionally not reproduced here.
- **Activity type:** Database operation with backup and transaction validation.

### 4. Business Dashboard UI Refinement

- **Objective:** Improve the layout and usability of the Business Dashboard.
- **Code0 assistance:** Refined queue metric spacing, responsive booking rows, active and waiting sections, queue action alignment, and QR/manual check-in styling.
- **Files changed in the recorded activity:** `client/src/pages/BusinessDashboard.jsx` and `client/src/App.css`.
- **My review:** Reviewed the UI changes and the recorded frontend validation results.
- **Outcome:** The activity record reports that `npm run lint` and `npm run build` passed after the changes. Browser screenshot testing was not performed as part of this activity.
- **Activity type:** Code modification and frontend validation.

### 5. Staff Socket.IO Room Authorization

- **Objective:** Analyze and propose a safe implementation for allowing authorized QueueLess staff members to join assigned Socket.IO queue rooms, preserving customer and owner authorization and keeping polling as fallback.
- **Code0 assistance:** The committed task records server room authorization implementation and staff dashboard subscription to queue updates.
- **Evidence:** [Committed Code0 task record](.code0/tasks/6b1de10ad7eb80308e123ad9.md).
- **Recorded task status:**
  - Server room authorization: completed.
  - Staff dashboard subscription: completed.
  - Final authorization and real-time behavior verification: pending.
- **Outcome:** The two implementation tasks are marked complete in the committed Code0 record. Final verification remains outstanding.
- **Activity type:** AI-assisted implementation with verification pending.

### Independent Review and Verification

Code0 was used as a development assistant. I reviewed the reported analysis and changes and considered the validation results recorded for the relevant activities. Read-only investigations are not described as code changes, and implementation completion is not described as end-to-end verification. Workflows should be exercised independently before production use.

## Known Limitations and Further Verification

- Final Socket.IO staff authorization and real-time behavior verification remains pending in the committed Code0 task record.
- Physical-device QR camera behavior should be tested on target browsers and devices.
- Browser-based end-to-end testing should cover customer, owner, and staff workflows.
- Frontend linting and a successful production build do not replace runtime or end-to-end testing.
- Production deployment, HTTPS, environment configuration, and monitoring require separate verification.

## Repository

- GitHub: https://github.com/sachinkarn/QueueLess

---

**QueueLess — Book smarter. Wait less.**
