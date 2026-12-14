# 🏃 Fitness Pro

A full-stack health, activity, and fitness tracking web application with a **separated frontend (`frontend/`) and backend (`backend/`)** built using **React**, **Vite**, **Tailwind CSS v4**, **Express**, and **Node.js built-in SQLite** (`node:sqlite`).

> **🌐 Live Demo:** [Add your live deployment URL here](https://your-deployed-url-here) *(replace with your live URL after deploying)*

---

## ✨ Features

### 1. Activity & Health Tracking
- **Steps, Distance & Calories**: Log daily steps, distance, active minutes, and calories burned with live goal progress bars.
- **Heart Rate Monitoring**: Track average and resting heart rate with automatic heart rate zone classification.
- **Sleep Monitoring**: Record sleep duration and sleep quality scores (1–100).
- **GPS Route Mapping**: Save running, cycling, and walking routes with SVG waypoint visualizations, elevation gain, and auto-calculated speed/calories.

### 2. Personalized Guidance & Planning
- **AI Coaching**: Calculates a daily **Readiness Score (0–100)** from your sleep, hydration, and movement data, surfaces personalized insights, and includes an interactive **Ask Coach** Q&A.
- **Workout Library**: 8 pre-seeded workouts across Strength, Cardio, HIIT, Flexibility, and Core with step-by-step instructions, form cues, and workout completion logs.
- **Nutrition & Hydration**: Log meals with calories and macros (protein, carbs, fat) plus quick-add water intake tracking (`+250 ml`, `+500 ml`, `+750 ml`).
- **Weight Management**: Track body weight, body fat percentage, and auto-calculated BMI against your target weight.
- **Goal Setting**: Customize targets for daily steps, weight, calories in/out, water intake, sleep hours, and weekly workouts.

### 3. Progress & Motivation
- **Progress Reports**: Daily step bar chart and weight trend sparkline alongside aggregate summaries.
- **Achievements**: 6 milestone badges dynamically evaluated from your database progress (`10K Step Club`, `50K Stride Master`, `Deep Rest Champion`, `Workout Warrior`, `GPS Explorer`, `Mindful Tracker`).
- **Community & Leaderboard**: Daily step leaderboard and social feed to share updates, attach activity badges, and like posts.

### 4. Integration & Data Management
- **Wearable & Cross-App Sync**: Connect/disconnect and sync simulated telemetry from `Apple Watch`, `Garmin Forerunner`, `Fitbit Charge`, `Apple Health`, and `Google Fit`.
- **Health Journal**: Log daily mood, energy level (1–5), symptoms, and notes.
- **Data Export**: One-click JSON archive download of all your health data.

---

## 🛠️ Tech Stack

- **Frontend (`frontend/`)**: React 19, Vite 7, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React
- **Backend (`backend/`)**: Express 5, CORS, Node.js `node:crypto` (`scrypt` auth + Bearer sessions)
- **Database (`backend/data/`)**: Node.js built-in SQLite (`node:sqlite` `DatabaseSync`), persisted at `backend/data/fitness-pro.db`

---

## 📋 Prerequisites

- **Node.js v22+** (required for built-in `node:sqlite` in `backend/`)
- **npm**

---

## 🚀 Getting Started

1. **Install dependencies (root + backend + frontend)**
   ```bash
   npm run install:all
   ```
   *(Or install individually inside `backend/` and `frontend/` with `npm install`.)*

2. **Start both backend and frontend together**
   ```bash
   npm run dev
   ```
   - **Frontend (`frontend/`)**: `http://localhost:5173` (proxies `/api/*` to `http://localhost:5000` in dev)
   - **Backend (`backend/`)**: `http://localhost:5000`

   You can also run them in separate terminals:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

3. **Sign in**
   - Click **One-Click Demo Sign In (Alex Rivera)** on the login screen, or use:
     - **Email**: `alex@fitnesspro.app`
     - **Password**: `demo1234`
   - Or create a brand new account from the **Create Account** tab.

---

## 📜 Available Scripts

| Scope | Command | Description |
| --- | --- | --- |
| Root | `npm run install:all` | Install dependencies for root, `backend/`, and `frontend/` |
| Root | `npm run dev` | Run `backend` and `frontend` concurrently |
| Root | `npm run dev:backend` | Run only the Express API server (`--watch`) |
| Root | `npm run dev:frontend` | Run only the Vite React dev server |
| Root | `npm run build` | Build production frontend bundle (`frontend/dist/`) |
| Root | `npm run lint` | Run ESLint on both `backend/` and `frontend/` |
| Backend | `npm --prefix backend start` | Start production Express server |
| Frontend | `npm --prefix frontend run preview` | Preview built frontend locally |

---

## ⚙️ Environment Variables

### Backend (`backend/.env.example`)
| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | Port for the Express API server |
| `CORS_ORIGIN` | `*` (allow all) | Comma-separated allowed frontend origins (e.g. `https://your-app.vercel.app`) |
| `FITNESS_DB_PATH` | `backend/data/fitness-pro.db` | Custom file path for the SQLite database |

### Frontend (`frontend/.env.example`)
| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_URL` | `""` (uses Vite proxy locally) | Backend base URL in production (e.g. `https://fitness-pro-api.onrender.com`) |

---

## 📁 Project Structure

```text
fitness-pro/
├── backend/
│   ├── src/
│   │   ├── auth.js            # Session tokens & auth middleware
│   │   ├── coach.js           # Readiness score & AI coaching logic
│   │   ├── db.js              # SQLite schema, password hashing & seed data
│   │   └── index.js           # Standalone Express REST API
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile
│   ├── eslint.config.js
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── Components/
│   │   │   ├── ActivityTracking.jsx
│   │   │   ├── AuthScreen.jsx
│   │   │   ├── GuidancePlanning.jsx
│   │   │   ├── IntegrationData.jsx
│   │   │   └── ProgressMotivation.jsx
│   │   ├── api.js             # Fetch wrapper supporting VITE_API_URL
│   │   ├── App.jsx            # Main dashboard shell & navigation
│   │   ├── index.css          # Tailwind v4 entry & theme styles
│   │   └── main.jsx
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.js
├── package.json               # Root workspace scripts
├── render.yaml                # Render Blueprint (API service + Static frontend)
└── README.md
```

---

## 🌐 Live Deployment

### Option 1: Render Blueprint (`render.yaml` — Both Backend + Frontend)
1. Push this repo to GitHub/GitLab.
2. In [Render](https://render.com), click **New + → Blueprint** and connect your repo.
3. Render automatically creates:
   - `fitness-pro-api` (`rootDir: backend`) — Node 22 Express + SQLite API
   - `fitness-pro-web` (`rootDir: frontend`) — Static React site automatically wired to `fitness-pro-api` via `VITE_API_URL`
4. Copy the `fitness-pro-web` URL into the **Live Demo** link at the top of this README.

### Option 2: Vercel (`frontend/`) + Render / Railway (`backend/`)
1. **Deploy Backend (`backend/`)** on Render, Railway, or Docker (`backend/Dockerfile`):
   - Root Directory: `backend`
   - Build Command: `npm ci`
   - Start Command: `npm start`
   - Optional env: `CORS_ORIGIN=https://your-vercel-app.vercel.app`
2. **Deploy Frontend (`frontend/`)** on Vercel or Netlify:
   - Root Directory: `frontend`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Environment Variable: `VITE_API_URL=https://your-backend-url.onrender.com`

---

## 🔌 API Endpoints Overview

- **Root / Health**: `GET /`, `GET /api/health`
- **Auth & Profile**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/demo`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/profile`
- **Dashboard**: `GET /api/dashboard`
- **Activities & Routes**: `GET/POST /api/activities`, `DELETE /api/activities/:id`, `GET/POST /api/routes`, `DELETE /api/routes/:id`
- **Guidance & Planning**: `GET/PUT /api/goals`, `GET /api/workouts`, `GET/POST /api/workout-logs`, `DELETE /api/workout-logs/:id`, `GET /api/coach`, `POST /api/coach/ask`
- **Nutrition, Water & Weight**: `GET/POST /api/nutrition`, `DELETE /api/nutrition/:id`, `POST /api/water`, `GET/POST /api/weights`, `DELETE /api/weights/:id`
- **Progress & Community**: `GET /api/progress`, `GET/POST /api/community`, `POST /api/community/:id/like`, `DELETE /api/community/:id`
- **Integrations, Journal & Export**: `GET /api/integrations`, `POST /api/integrations/:id/toggle`, `POST /api/integrations/:id/sync`, `GET/POST /api/journal`, `DELETE /api/journal/:id`, `GET /api/export`
