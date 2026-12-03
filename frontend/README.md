# RMCS Frontend

The RMCS frontend is a React and Vite application with a people dashboard and mock-data workflows for Employees, Attendance, Leave Management, Recruitment, Payroll, and Settings. It also includes a backend-backed login and invite acceptance flow.

## Run locally

```powershell
npm install
npm run dev
```

Vite serves the app at `http://localhost:5173` by default.
Set `VITE_API_BASE_URL` in `.env` if the backend is not at `http://localhost:5000/api/v1`; see `.env.example`.

## Validate

```powershell
npm run lint
npm run build
```

The dashboard charts are loaded on demand. The HR module records are sample data held in React state; they reset when you leave a module or reload and are not connected to the backend. Payroll figures and actions are demonstrative only and do not calculate or transfer payments. Authentication uses the backend; the refresh credential is an HttpOnly cookie and the access token stays in memory.
