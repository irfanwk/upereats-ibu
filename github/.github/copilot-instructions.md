# UPEReats Copilot Instructions

## Architecture Overview
UPEReats is a consumption management system with a Next.js frontend and Go backend. The frontend handles user requests for event catering (snacks/meals), while the backend manages budgets, departments, vendors, and automated reminders.

**Key Components:**
- **Frontend**: Next.js 16 with TypeScript, Tailwind CSS, Lucide icons. Pages in `app/` directory use App Router.
- **Backend**: Go 1.25 with PostgreSQL, Google Calendar API, and Gmail SMTP. Main server in `backend/main.go`.
- **Database**: PostgreSQL with tables for vendors, departments, budgets, cash advances, consumption requests.
- **Integrations**: Google Calendar for event invites, Gmail for notifications, reminder worker polling every 15 minutes.

## Development Workflow
- **Frontend**: `npm run dev` starts dev server on port 3000. Edit pages in `app/` (e.g., `app/requests/new/page.tsx` for request forms).
- **Backend**: Run `go run backend/main.go` from project root. Server starts on port 8080. Requires PostgreSQL running locally.
- **Database**: Connects to `sim_konsumsi_db` on localhost:5432. Connection string hardcoded in `backend/main.go`.
- **Authentication**: Login via `/api/login`, stores user in localStorage, redirects to `/requests/new`.

## Code Patterns
- **API Calls**: Frontend uses `fetch()` directly to `http://localhost:8080/api/*`. Handle CORS with `enableCORS` in Go.
- **State Management**: React `useState` for forms, localStorage for user session. No global state library.
- **Styling**: Inline styles mixed with Tailwind classes. Use Lucide icons (e.g., `<Plus />`, `<Trash2 />`).
- **Backend Handlers**: RESTful endpoints in `main.go` (e.g., `handleCreateRequest` for POST `/api/requests`).
- **Email Notifications**: Gmail SMTP in `backend/email_service.go`. Hardcoded credentials - replace for production.
- **Calendar Integration**: Google service account in `backend/credentials.json`. Creates calendar invites via `backend/calendar_service.go`.
- **Reminder Worker**: Goroutine in `backend/reminder_worker.go` checks DB every 15 minutes, sends emails/reminders.

## Conventions
- **File Structure**: Frontend pages in `app/[route]/page.tsx`, backend services as separate `.go` files.
- **Error Handling**: Basic try/catch in frontend, log.Fatal in backend. Alert() for user errors.
- **Data Flow**: Frontend collects form data → POST to Go API → DB operations → Email notifications → Calendar invites.
- **Security**: Passwords hashed with bcrypt. No JWT - relies on localStorage. CORS enabled for localhost:3000.
- **Deployment**: Frontend deployable to Vercel, backend needs server hosting. Update API URLs for production.

## Key Files
- `app/requests/new/page.tsx`: Main request form with dynamic items, duration calculation.
- `backend/main.go`: Server setup, API routes, DB connection.
- `backend/reminder_worker.go`: Background job for automated checks.
- `backend/email_service.go`: Notification templates and SMTP config.
- `package.json`: Frontend scripts and dependencies.</content>
<parameter name="filePath">c:\upereats\upereats\.github\copilot-instructions.md