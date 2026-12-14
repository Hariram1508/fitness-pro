# 🏃 Fitness Pro

A full-stack health, activity, and fitness tracking web application built with **React**, **Vite**, **Tailwind CSS v4**, **Express**, and **Node.js built-in SQLite** (`node:sqlite`).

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

- **Frontend**: React 19, Vite 7, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React
- **Backend**: Express, CORS, Node.js `node:crypto` (`scrypt` auth + Bearer sessions)
- **Database**: Node.js built-in SQLite (`node:sqlite` `DatabaseSync`), persisted at `server/data/fitness-pro.db`

---

## 📋 Prerequisites

- **Node.js v22+** (required for built-in `node:sqlite`)
- **npm**

---

## 🚀 Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start both backend and frontend in development mode**
   ```bash
   npm run dev
   ```
   - Frontend (Vite): `http://localhost:5173` (proxies `/api/*` to port `4000`)
   - Backend API (Express): `http://localhost:4000`

3. **Sign in**
   - Click **One-Click Demo Sign In (Alex Rivera)** on the login screen, or use:
     - **Email**: `alex@fitnesspro.app`
     - **Password**: `demo1234`
   - Or create a brand new account from the **Create Account** tab.

---

## 📜 Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run Express API server and Vite dev server concurrently |
| `npm run dev:server` | Run Express backend with `--watch` on port `4000` |
| `npm run dev:client` | Run Vite frontend dev server on port `5173` |
| `npm run build` | Build production frontend bundle into `dist/` |
| `npm start` | Start Express server (serves API + `dist/` if built) |
| `npm run lint` | Run ESLint across `src/` and `server/` |

---

## ⚙️ Environment Variables (Optional)

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `4000` | Port for the Express API server |
| `FITNESS_DB_PATH` | `server/data/fitness-pro.db` | Custom file path for the SQLite database |
| `VITE_API_URL` | `""` (same origin) | Backend URL when frontend is hosted separately (e.g. Vercel/Netlify) |

---

## 📁 Project Structure

```text
fitness-pro/
├── server/
│   ├── auth.js            # Session tokens & auth middleware
│   ├── coach.js           # Readiness score & AI coaching logic
│   ├── db.js              # SQLite schema, password hashing & seed data
│   └── index.js           # Express REST API & static serving
├── src/
│   ├── Components/
│   │   ├── ActivityTracking.jsx
│   │   ├── AuthScreen.jsx
│   │   ├── GuidancePlanning.jsx
│   │   ├── IntegrationData.jsx
│   │   └── ProgressMotivation.jsx
│   ├── api.js             # Fetch wrapper with Bearer token handling
│   ├── App.jsx            # Main dashboard shell & navigation
│   ├── index.css          # Tailwind v4 entry & theme styles
│   └── main.jsx
├── Dockerfile
├── index.html
├── package.json
├── render.yaml
└── vite.config.js
```

---

## 🌐 Live Deployment

Because Fitness Pro serves both the built React frontend (`dist/`) and the Express + SQLite API from a single Node 22 server (`npm run build` → `npm start`), you can deploy it as one full-stack web service:

### Option 1: Render (Blueprint via `render.yaml`)
1. Push this repository to GitHub/GitLab.
2. In [Render](https://render.com), click **New + → Blueprint** and connect your repo (it automatically reads `render.yaml`).
3. Deploy and copy your live `https://<app-name>.onrender.com` URL into the **Live Demo** link at the top of this README.
   > **Note on SQLite persistence:** On Render's free tier, the filesystem resets on redeploys/sleep (seeded demo data re-initializes automatically). For persistent user data in production, attach a Render Disk (e.g. `/var/data`) and set `FITNESS_DB_PATH=/var/data/fitness-pro.db`.

### Option 2: Railway / Fly.io / Docker (`Dockerfile`)
1. Build and run with Docker:
   ```bash
   docker build -t fitness-pro .
   docker run -p 4000:4000 -v fitness_data:/data -e FITNESS_DB_PATH=/data/fitness-pro.db fitness-pro
   ```
2. Or deploy directly from GitHub on **Railway** / **Fly.io** (Node `>=22.0.0` is configured in `package.json`, with build command `npm run build` and start command `npm start`).

### Option 3: Split Deployment (Vercel / Netlify Frontend + Render Backend)
> ⚠️ **Important:** Do **not** deploy this repo only as a Static Site (Vercel/Netlify/Render Static Site) without the Express backend—otherwise `/api/auth/login` will return **`404`**.

1. Deploy the Express backend as a **Web Service** on Render/Railway (`npm start`).
2. In Vercel/Netlify (frontend), add the environment variable:
   - `VITE_API_URL=https://your-backend-service.onrender.com`
3. Redeploy the frontend so API calls go to your live backend.

---

## 🔌 API Endpoints Overview

- **Auth & Profile**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/demo`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/profile`
- **Dashboard**: `GET /api/dashboard`
- **Activities & Routes**: `GET/POST /api/activities`, `DELETE /api/activities/:id`, `GET/POST /api/routes`, `DELETE /api/routes/:id`
- **Guidance & Planning**: `GET/PUT /api/goals`, `GET /api/workouts`, `GET/POST /api/workout-logs`, `DELETE /api/workout-logs/:id`, `GET /api/coach`, `POST /api/coach/ask`
- **Nutrition, Water & Weight**: `GET/POST /api/nutrition`, `DELETE /api/nutrition/:id`, `POST /api/water`, `GET/POST /api/weights`, `DELETE /api/weights/:id`
- **Progress & Community**: `GET /api/progress`, `GET/POST /api/community`, `POST /api/community/:id/like`, `DELETE /api/community/:id`
- **Integrations, Journal & Export**: `GET /api/integrations`, `POST /api/integrations/:id/toggle`, `POST /api/integrations/:id/sync`, `GET/POST /api/journal`, `DELETE /api/journal/:id`, `GET /api/export`
