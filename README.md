# Personal Todo App

A full-stack personal task management application with JWT authentication, strict per-user task privacy, summary analytics, search/filtering, and account settings.

## Key Features

- **User Authentication**: Register, sign in, persistent session hydration via `/api/auth/me`, and automatic logout on `401` responses.
- **Private Task Management**: Create, edit, complete/reopen, and delete tasks with title, description, priority (`low`, `medium`, `high`), and due date/time.
- **Dashboard Analytics & Filtering**: Summary cards for **Pending**, **Completed**, **Overdue**, and **Upcoming** (next 7 days) tasks, status tabs, priority filter, sort options, and debounced search across titles and descriptions.
- **Account Management**: Update display name and email (with duplicate-email protection) and change password after verifying the current password.
- **Security & Reliability**: `helmet` security headers, `CLIENT_URL`-restricted CORS, rate-limited auth endpoints, central error handling, and automated task-privacy tests.
- **Responsive UI**: Plain CSS design system with mobile-friendly layouts, inline form validation, modal confirmations, accessible labels, and toast notifications.

## Tech Stack

- **Frontend**: React.js (Vite), React Router, Axios, plain CSS
- **Backend**: Node.js, Express.js, Mongoose, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `dotenv`
- **Database**: MongoDB (local MongoDB or MongoDB Atlas)

## Folder Structure

```text
personal-todo-app/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── .gitignore
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── healthController.js
│   │   ├── taskController.js
│   │   └── userController.js
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── errorMiddleware.js
│   │   └── rateLimit.js
│   ├── models/
│   │   ├── Task.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── healthRoutes.js
│   │   ├── taskRoutes.js
│   │   └── userRoutes.js
│   └── tests/
│       └── privacy.test.js
└── frontend/
    ├── .env.example
    ├── .gitignore
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── api/
        │   └── axios.js
        ├── components/
        │   ├── ConfirmDeleteModal.jsx
        │   ├── Navbar.jsx
        │   ├── ProtectedRoute.jsx
        │   ├── TaskItem.jsx
        │   ├── TaskModal.jsx
        │   └── ToastContainer.jsx
        ├── context/
        │   ├── AuthContext.jsx
        │   └── ToastContext.jsx
        ├── pages/
        │   ├── DashboardPage.jsx
        │   ├── LoginPage.jsx
        │   ├── ProfilePage.jsx
        │   └── RegisterPage.jsx
        └── utils/
            ├── dateUtils.js
            └── validation.js
```

## Getting Started

### Prerequisites

- Node.js (v18+ recommended) and npm
- A running local MongoDB instance or a MongoDB Atlas cluster URI

### 1. Backend Setup

```bash
cd backend
npm install
```

Create `backend/.env` from the example file and fill in your values:

```bash
# macOS / Linux
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env
```

Start the backend server:

```bash
# Development (with nodemon)
npm run dev

# Production
npm start
```

Run the backend privacy isolation tests:

```bash
npm test
```

### 2. Frontend Setup

Open a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env` from the example file:

```bash
# macOS / Linux
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env
```

Start the Vite dev server:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Example Placeholder |
| --- | --- | --- |
| `PORT` | Port the Express server listens on | `5000` |
| `MONGO_URI` | MongoDB connection string (local or Atlas) | `mongodb://localhost:27017/personal_todo_app` |
| `JWT_SECRET` | Secret key used to sign and verify JWTs | `your_jwt_secret_here` |
| `JWT_EXPIRES_IN` | JWT expiration duration | `7d` |
| `CLIENT_URL` | Allowed frontend origin for CORS | `http://localhost:5173` |

### Frontend (`frontend/.env`)

| Variable | Description | Example Placeholder |
| --- | --- | --- |
| `VITE_API_URL` | Base URL for backend API requests | `http://localhost:5000/api` |

## Authentication & Task Privacy

- **Password Security**: `models/User.js` hashes passwords with `bcryptjs` (`genSalt(10)`) in a Mongoose `pre('save')` hook. `password` is marked `select: false` and stripped in `toJSON` / `toObject` transforms so hashes are never returned in API responses.
- **JWT Middleware**: Protected routes use `middleware/auth.js`, which reads the `Authorization: Bearer <token>` header, verifies the token with `JWT_SECRET`, loads the user from MongoDB, and attaches `req.user`. Missing, malformed, invalid, or expired tokens return `401`.
- **Rate Limiting**: `POST /api/auth/register` and `POST /api/auth/login` are rate-limited (20 requests per 15-minute window per IP).
- **Per-User Task Isolation**:
  - `POST /api/tasks` always assigns `user: req.user._id` on the server and ignores any `user` field in the request body.
  - `PUT /api/tasks/:id` whitelists updatable fields (`title`, `description`, `priority`, `dueDate`, `completed`) so task ownership cannot be reassigned.
  - Every task query (`find`, `findOne`, `findOneAndDelete`, `countDocuments`) includes `{ user: req.user._id }`.
  - Requests for invalid ObjectIds return `400`, and requests targeting another user's task return `404` on `GET`, `PUT`, `PATCH /toggle`, and `DELETE`.

## API Endpoints

### Health

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health check |

### Authentication

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public (rate-limited) | Register a new user and return JWT + user |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticate credentials and return JWT + user |
| `GET` | `/api/auth/me` | Protected | Return the currently authenticated user |

### Tasks

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/tasks/summary` | Protected | Counts for `pending`, `completed`, `overdue`, and `upcoming` |
| `GET` | `/api/tasks` | Protected | List user's tasks (`status`, `priority`, `search`, `sort` query params) |
| `POST` | `/api/tasks` | Protected | Create a new task for the authenticated user |
| `GET` | `/api/tasks/:id` | Protected | Get a single task owned by the user |
| `PUT` | `/api/tasks/:id` | Protected | Update whitelisted task fields |
| `PATCH` | `/api/tasks/:id/toggle` | Protected | Toggle `completed` status and `completedAt` timestamp |
| `DELETE` | `/api/tasks/:id` | Protected | Delete a task owned by the user |

### Users

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/users/profile` | Protected | Get authenticated user's profile |
| `PUT` | `/api/users/profile` | Protected | Update name and email (rejects emails used by another user) |
| `PUT` | `/api/users/change-password` | Protected | Verify current password and hash new password (min 6 chars) |

## Screenshots

> Add screenshots of your running application to a `docs/screenshots/` folder and link them below:

- **Login & Registration** — Responsive auth forms with inline validation and API error alerts
- **Tasks Dashboard** — Summary cards, status/priority/search filters, overdue highlights, and add/edit modal
- **Profile & Security** — Account details update and change-password forms with toast feedback
