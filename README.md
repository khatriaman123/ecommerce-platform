# E-Commerce Platform

A full-stack e-commerce project organized as one repository with separate React and Express applications. This initial setup includes a Vite welcome page and a backend health endpoint; application features will be added in later milestones.

## Technology stack

- Frontend: React, Vite, JavaScript, CSS
- Backend: Node.js, Express, JavaScript ES modules
- Development tools: npm, Nodemon, ESLint

## Folder structure

```text
ecommerce-platform/
├── frontend/
│   ├── public/                 # Static files served as-is
│   ├── src/
│   │   ├── assets/             # Imported images and other assets
│   │   ├── components/         # Reusable interface components
│   │   ├── context/            # Shared React state when needed
│   │   ├── hooks/               # Reusable React hooks
│   │   ├── pages/               # Page-level components
│   │   ├── services/            # Frontend API communication
│   │   ├── utils/               # Frontend helper functions
│   │   ├── App.jsx              # Main React component
│   │   └── main.jsx             # React application entry point
│   ├── .env.example             # Frontend environment variable reference
│   └── package.json             # Frontend dependencies and scripts
├── backend/
│   ├── src/
│   │   ├── config/              # Application configuration
│   │   ├── controllers/         # HTTP request handlers
│   │   ├── middleware/          # Express middleware
│   │   ├── models/              # Database models added in a later milestone
│   │   ├── routes/              # REST API route definitions
│   │   ├── services/            # Business logic and integrations
│   │   ├── utils/               # Backend helper functions
│   │   ├── app.js               # Express app configuration
│   │   └── server.js            # Loads environment and starts the server
│   ├── .env.example             # Backend environment variable reference
│   └── package.json             # Backend dependencies and scripts
├── .env.example                 # Combined local environment reference
├── .gitignore                   # Excludes secrets and generated files
└── README.md
```

## Prerequisites

- Node.js 20 or newer
- npm (included with Node.js)

## Frontend setup

In a terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Vite prints the local development URL (normally `http://localhost:5173`). The `VITE_API_BASE_URL` variable is the base URL reserved for frontend API calls. Vite exposes `VITE_` variables in browser code, so never put secrets in them.

## Backend setup

In a second terminal, from the repository root:

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

The backend listens on `http://localhost:5000` by default. Nodemon restarts it when source files change. `PORT` and `FRONTEND_URL` can be changed in `backend/.env`.

Check that the backend is running by opening `http://localhost:5000/api/health` or running:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

The endpoint returns a small JSON response with the backend status.

## Local development

Run the frontend and backend in separate terminals. The frontend and backend have separate `package.json` files and dependencies. Frontend API requests should use `VITE_API_BASE_URL`; the backend allows the origin configured by `FRONTEND_URL`.

Environment files such as `.env` and `.env.local` are ignored by Git. The `.env.example` files contain safe local defaults and can be committed. Never place real credentials in an example file.

## Deployment layout

The repository is prepared for independent deployment from the same GitHub repository:

- Vercel frontend Root Directory: `frontend`
- Render backend Root Directory: `backend`

Configure deployment environment variables in each provider’s settings; do not commit deployment credentials.
