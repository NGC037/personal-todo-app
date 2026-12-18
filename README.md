# Personal Todo App

A full-stack personal task management web application built with React.js, Node.js/Express, and MongoDB. Features JWT authentication, strict per-user task privacy, List/Board/Calendar views, in-app reminders, light and dark themes, and WCAG AA accessibility.

## Key Features

- **Authentication & Security**:
  - Split-screen Login and Register pages with inline validation, password visibility toggle, and loading states.
  - Stateless JWT authentication (`Authorization: Bearer <token>`) with `bcryptjs` password hashing and automatic `401` sign-out handling.
  - NoSQL operator sanitization, `16kb` request body limits, `helmet` security headers, `CLIENT_URL`-restricted CORS, and rate limiting on auth and task routes.
- **Dashboard Views (`List`, `Board`, `Calendar`)**:
  - **List View**: Paginated task cards (`Load more`), coloured left priority indicator strips, relative due dates (`"Due tomorrow"`, `"2 days overdue"`, `"Due in 3 hours"`), enter/complete/delete animations, and bulk selection actions.
  - **Board View**: Kanban columns for **Pending**, **Overdue**, and **Completed** tasks.
  - **Calendar View**: Lightweight custom month grid showing tasks on their due dates; click any day to inspect its tasks or create a task pre-filled for that date.
- **Productivity Tools**:
  - **Greeting Header & Analytics**: Time-of-day greeting, today's date, **Pending / Completed / Overdue / Upcoming** summary cards with icons, and a completion percentage progress bar.
  - **Inline Quick-Add**: Type a title at the top of the list and press `Enter` to create a task immediately.
  - **Sticky Filter Bar**: Status tabs, debounced search (`title`, `description`, `tags`), priority filter, `#tag` filter + clickable tag chips, and sorting (`Created`, `Due Date`, ranked `Priority`, `Title`).
  - **Bulk Actions & Undo**: Select multiple tasks (or `Select all`) to mark complete or delete, plus an **Undo** action inside the toast notification after deleting a task.
  - **Notification Bell**: Navbar bell badge counting overdue tasks and tasks due within 24 hours, dropdown links jumping straight to each task, and optional browser `Notification` API alerts.
- **Theme, Accessibility & Performance**:
  - **Light & Dark Themes**: CSS variable design system using the `Inter` font; defaults to system `prefers-color-scheme`, persists choice in `localStorage`, and toggles from the navbar.
  - **Accessibility**: Skip-to-main-content link, explicit `<label htmlFor>` associations, modal focus trapping (`Tab`/`Shift+Tab`) and focus restoration on close, `:focus-visible` outlines, ARIA roles/live regions, and WCAG AA contrast.
  - **Performance**: `React.lazy` + `Suspense` route/view code splitting, `React.memo`/`useMemo`/`useCallback` memoisation, and shimmer loading skeletons.
- **Profile & Account Management**:
  - Coloured initials avatar, `Member since` join date, name/email updates, change-password form with a 4-level password strength indicator, and password-confirmed **Delete my account** (deleting the user and all their tasks).

## Tech Stack

- **Frontend**: React.js (Vite), React Router, Axios, plain CSS with CSS custom properties (`Inter` font)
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
│   │   ├── rateLimit.js
│   │   └── sanitize.js
│   ├── models/
│   │   ├── Task.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── healthRoutes.js
│   │   ├── taskRoutes.js
│   │   └── userRoutes.js
│   ├── tests/
│   │   └── privacy.test.js
│   └── utils/
│       └── validation.js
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
        │   ├── AuthLayout.jsx
        │   ├── ConfirmDeleteModal.jsx
        │   ├── Modal.jsx
        │   ├── Navbar.jsx
        │   ├── NotificationBell.jsx
        │   ├── ProtectedRoute.jsx
        │   ├── Skeletons.jsx
        │   ├── TaskBoardView.jsx
        │   ├── TaskCalendarView.jsx
        │   ├── TaskItem.jsx
        │   ├── TaskModal.jsx
        │   └── ToastContainer.jsx
        ├── context/
        │   ├── AuthContext.jsx
        │   ├── ThemeContext.jsx
        │   └── ToastContext.jsx
        ├── pages/
        │   ├── DashboardPage.jsx
        │   ├── LoginPage.jsx
        │   ├── ProfilePage.jsx
        │   └── RegisterPage.jsx
        └── utils/
            ├── dateUtils.js
            ├── userUtils.js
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

Copy `backend/.env.example` to `backend/.env` and fill in your values (never commit `.env`):

```bash
# macOS / Linux
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env
```

Run the backend:

```bash
# Development (with nodemon)
npm run dev

# Production
npm start

# Run privacy & security test suite
npm test

# Audit production dependencies
npm run audit
```

### 2. Frontend Setup

Open a second terminal:

```bash
cd frontend
npm install
```

Copy `frontend/.env.example` to `frontend/.env`:

```bash
# macOS / Linux
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env
```

Start the frontend dev server or build for production:

```bash
# Development
npm run dev

# Production build
npm run build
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

## Keyboard Shortcuts

| Shortcut | Context | Action |
| --- | --- | --- |
| `N` | Dashboard (outside inputs/modals) | Open **Add Task** modal |
| `/` | Dashboard (outside inputs/modals) | Focus the task search input |
| `Esc` | Modals / Notification dropdown | Close the active modal or dropdown (and restore focus) |
| `Esc` | Dashboard | Blur focused search input or clear bulk selection |
| `Tab` / `Shift+Tab` | Open modal | Cycle focus within the modal (focus-trapped) |

## How Privacy & Security Are Enforced

- **Password Storage**: `models/User.js` hashes passwords with `bcryptjs` (`genSalt(10)`). The `password` field uses `select: false` and is stripped in `toJSON` / `toObject` transforms so hashes are never returned in API responses.
- **JWT Protection**: `middleware/auth.js` parses `Authorization: Bearer <token>`, verifies signatures with `JWT_SECRET`, loads the user into `req.user`, and returns `401` for missing, invalid, or expired tokens.
- **Per-User Task Scoping**:
  - `POST /api/tasks` always assigns `user: req.user._id` from the authenticated user and ignores any `user` field in the request body.
  - `PUT /api/tasks/:id` whitelists updatable fields (`title`, `description`, `priority`, `tags`, `dueDate`, `completed`) so ownership cannot be changed.
  - Every query (`find`, `findOne`, `findOneAndDelete`, `countDocuments`, `distinct`, `updateMany`, `deleteMany`, and `aggregate` `$match`) filters by `{ user: req.user._id }`.
  - Requests for another user's task return `404`; invalid ObjectIds return `400`.
  - `DELETE /api/users/account` verifies the user's password and deletes both `Task.deleteMany({ user: req.user._id })` and `User.deleteOne({ _id: req.user._id })`.
- **Hardening**:
  - `middleware/sanitize.js` recursively strips `$`-prefixed, dotted, and prototype-pollution keys (`__proto__`, `constructor`, `prototype`) from `req.body`, `req.query`, and `req.params`.
  - `express.json({ limit: '16kb' })` caps payload size (`413` on oversized requests).
  - Rate limiters protect `/api/auth` (`20` req / 15 min) and `/api/tasks` (`200` req / 15 min).
  - Automated privacy & hardening tests live in `backend/tests/privacy.test.js` (`npm test`).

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
| `GET` | `/api/tasks/notifications` | Protected | Overdue tasks and tasks due within the next 24 hours |
| `GET` | `/api/tasks/tags` | Protected | Distinct tags used by the authenticated user |
| `PATCH` | `/api/tasks/bulk/complete` | Protected | Bulk mark selected tasks complete or pending (`{ ids, completed }`) |
| `DELETE` | `/api/tasks/bulk` | Protected | Bulk delete selected tasks (`{ ids }`) |
| `GET` | `/api/tasks` | Protected | List tasks (`status`, `priority`, `tag`, `search`, `sort`, `page`, `limit`) |
| `POST` | `/api/tasks` | Protected | Create a new task |
| `GET` | `/api/tasks/:id` | Protected | Get a single task by ID |
| `PUT` | `/api/tasks/:id` | Protected | Update whitelisted task fields |
| `PATCH` | `/api/tasks/:id/toggle` | Protected | Toggle `completed` status and `completedAt` |
| `DELETE` | `/api/tasks/:id` | Protected | Delete a task by ID |

### Users

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/users/profile` | Protected | Get authenticated user's profile |
| `PUT` | `/api/users/profile` | Protected | Update name and email (rejects emails used by another user) |
| `PUT` | `/api/users/change-password` | Protected | Verify current password and hash new password (6–128 chars) |
| `DELETE` | `/api/users/account` | Protected | Confirm password and permanently delete user and all tasks |

## Screenshots

### Light & Dark Mode Capture Instructions

1. Start both servers (`backend` on `:5000` and `frontend` on `:5173`) and open `http://localhost:5173`.
2. Capture **Light Mode** screenshots using the navbar **Light/Dark** toggle (ensure **Dark** button is shown, indicating Light Mode is active).
3. Click the **Dark** toggle button in the navbar (or switch your OS appearance to Dark) and capture matching **Dark Mode** screenshots.
4. Save screenshots in `docs/screenshots/` using the filenames below, then commit them with your repository:

```text
docs/screenshots/
├── auth-light.png
├── auth-dark.png
├── dashboard-list-light.png
├── dashboard-list-dark.png
├── dashboard-board-dark.png
├── dashboard-calendar-light.png
└── profile-light.png
```

| View | Light Mode | Dark Mode |
| --- | --- | --- |
| **Login / Register** | `docs/screenshots/auth-light.png` | `docs/screenshots/auth-dark.png` |
| **Dashboard (List)** | `docs/screenshots/dashboard-list-light.png` | `docs/screenshots/dashboard-list-dark.png` |
| **Dashboard (Board)** | — | `docs/screenshots/dashboard-board-dark.png` |
| **Dashboard (Calendar)** | `docs/screenshots/dashboard-calendar-light.png` | — |
| **Profile & Security** | `docs/screenshots/profile-light.png` | — |
