# QueueLess — Virtual Queue & Smart Waiting Management

QueueLess is a MERN-based virtual queue management platform. Customers can discover businesses, book services, check in using QR codes, and track queue status. Business owners and authorized staff can manage queues.

## Features

### Customer
- Registration and login.
- Discover businesses and services.
- Book services and receive queue tokens.
- QR-based check-in.
- Track booking status and estimated waiting time.

### Business Owner and Staff
- Role-based business dashboard.
- View waiting customers.
- Verify QR check-ins.
- Call the next eligible customer.
- Start and complete service.
- Receive real-time updates through Socket.IO.

### Security
- JWT authentication and bcrypt password hashing.
- Role-based authorization.
- Login rate limiting.
- Centralized error handling.
- Environment-based CORS.
- Duplicate active-booking prevention.
- Atomic queue-token allocation.
- Protected Socket.IO rooms.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19, Vite |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Real-time | Socket.IO |
| QR | html5-qrcode, qrcode, jsqr |
| HTTP | Axios |
| Validation | Zod |
| Security | Helmet, CORS, express-rate-limit |


## Architecture

QueueLess follows a modular monolithic architecture.

### Main Backend Modules
- controllers: Handle API requests.
- middleware: Authentication, authorization and error handling.
- models: MongoDB data models.
- routes: API endpoint definitions.
- services: Queue and booking business logic.
- sockets: Real-time queue communication.

### Request Flow
1. React sends requests to the Express API.
2. Middleware verifies authentication and permissions.
3. Controllers invoke application services.
4. Services interact with MongoDB through Mongoose.
5. Socket.IO broadcasts queue updates.


## Getting Started

### Prerequisites
- Node.js and npm
- MongoDB or MongoDB Atlas
- Git

### Clone Repository
git clone https://github.com/sachinkarn/QueueLess.git
cd QueueLess

### Backend Setup
cd server
npm install
Copy-Item .env.example .env

Configure server/.env with PORT, CLIENT_URL, MONGODB_URI and JWT_SECRET.
Never commit environment files or expose credentials.

### Frontend Setup
Open another terminal in the project root:
cd client
npm install

Create client/.env with:
VITE_API_URL=http://localhost:5000/api/v1

### Start Backend
From the server directory:
npm run dev

### Start Frontend
From the client directory:
npm run dev

Open the local URL printed by Vite.

## API Documentation

All endpoints use the /api/v1 prefix.

### Authentication
| Method | Endpoint | Purpose |
|---|---|---|
| POST | /auth/register | Customer registration |
| POST | /auth/register-business-owner | Business owner registration |
| POST | /auth/login | Login |
| GET | /auth/me | Current authenticated user |

### Businesses
| Method | Endpoint | Purpose |
|---|---|---|
| GET | /businesses | Discover businesses |
| GET | /businesses/my | Owner businesses |
| GET | /businesses/my/assigned | Staff assignments |
| POST | /businesses | Create business |
| POST | /businesses/:businessId/staff | Add staff |

### Services
| Method | Endpoint | Purpose |
|---|---|---|
| POST | /services | Create service |
| GET | /services/my | Owner services |
| GET | /services/:businessId | Business services |

### Queue and Booking
| Method | Endpoint | Purpose |
|---|---|---|
| POST | /queue/book | Create booking |
| POST | /queue/check-in | Customer check-in |
| POST | /queue/staff-check-in/:businessId | Staff check-in |
| GET | /queue/business-overview/:businessId | Queue overview |
| GET | /queue/:bookingId/status | Booking status |
| POST | /queue/:queueId/call-next | Call next customer |
| POST | /queue/:queueId/start | Start service |
| POST | /queue/:queueId/complete | Complete service |

Protected endpoints require authentication and appropriate permissions.

## Queue Lifecycle

BOOKED -> WAITING -> CALLED -> SERVING -> COMPLETED

Other supported states: SKIPPED, NO_SHOW and CANCELLED.

Waiting-time estimates use eligible customers ahead and the configured average service duration.

## Testing and Verification

Run backend tests from the server directory:
npm test

The configured test command runs four suites:
- edge-case-test.js
- duplicate-booking-test.js
- concurrent-booking-test.js
- booking-status-test.js

### Verified Results
| Test suite | Result |
|---|---:|
| Edge cases | 10/10 passed |
| Duplicate bookings | 4/4 passed |
| Concurrent bookings | 4/4 passed |
| Booking status | 9/9 passed |
| Total | 27/27 passed |

Additional integration checks covered authentication, authorization, QR check-in, queue operations and Socket.IO communication.

Frontend linting and production build checks also passed during development.

## AI-Assisted Development — Code0

Code0 was used as an AI development assistant during QueueLess development.

### Recorded Code0 Task

Analyze and propose a safe implementation allowing authorized QueueLess staff members to join assigned Socket.IO queue rooms.

The recorded plan included:
- Implement server room authorization.
- Subscribe the staff dashboard to queue updates.
- Verify authorization and real-time behavior.

The first two tasks were marked completed in the Code0 record. The verification task was initially unchecked. Separate Socket.IO integration testing was subsequently performed, with 10/10 checks passing.

AI-generated suggestions and changes were reviewed and independently tested.

## Current Limitations

- Customer booking persistence currently uses browser session storage rather than complete server-side booking history.
- Booking-status refresh is manual.
- QR camera behavior still requires verification on supported physical devices.
- Production deployment requires separate configuration and testing.

## Future Improvements

- Persistent customer booking history.
- Automatic booking-status updates.
- Push notifications.
- Business analytics.
- Production deployment and monitoring.
- Additional automated frontend and end-to-end tests.

## Repository

GitHub: https://github.com/sachinkarn/QueueLess

---

**QueueLess — Book smarter. Wait less.**
