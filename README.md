<div align="center">

# 🚀 Online Judge

**Write code. Run it in a locked-down sandbox. Get judged. Get an AI code review.**

[![Live Demo](https://img.shields.io/badge/Live-Demo-brightgreen?style=for-the-badge)](https://ojchaithali.me)
[![Video Walkthrough](https://img.shields.io/badge/Watch-Walkthrough-ff69b4?style=for-the-badge)](https://www.loom.com/share/81556f3cfcb34c2a997fcdf9fb60c53e)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Node](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-8-47A248?logo=mongodb&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-sandboxed-2496ED?logo=docker&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4?logo=google&logoColor=white)

</div>

---

## 🎯 What is this?

OnlineJudge is a full-stack coding platform in the spirit of LeetCode and Codeforces, built from scratch.
You pick a problem, write a solution in a Monaco (VS Code) editor, run it against your own input, submit it,
and get a verdict. Every program runs inside a **throw-away Docker container** so untrusted code never touches the server.
When you want feedback, an **AI reviewer (Google Gemini)** estimates your time and space complexity and points out edge cases.

> 🌐 **Try it live:** https://ojchaithali.me

---

## ✨ Features

| | |
|---|---|
| 🔐 **Secure accounts** | Email + OTP verification, hashed passwords, JWT sessions, profile editing |
| 💻 **Pro-grade editor** | Monaco editor, 4 languages, custom input, automatic draft saving per problem and language |
| ⚡ **Instant execution** | Run code in seconds with compile errors, runtime errors and output shown in a console |
| 📤 **Judging** | Submit solutions, get verdicts (including Memory Limit Exceeded), browse your submission history |
| 🤖 **AI code review** | Time and space complexity estimates, quality suggestions, edge-case hints |
| 🏆 **Leaderboard** | Difficulty-based scoring, global ranking, personal stats and solved-problem overview |
| 🛡️ **Abuse protection** | Rate limits on sign-up, OTP, run and submit endpoints |

**Supported languages:** C · C++ · Java · Python

---

## 🧠 How a submission is judged

```mermaid
sequenceDiagram
    participant U as 👩‍💻 Browser
    participant C as Caddy (HTTPS)
    participant A as Express API
    participant D as Docker Engine
    participant S as 🔒 Sandbox container
    participant M as 🍃 MongoDB
    U->>C: POST /api/submissions
    C->>A: proxy /api/*
    A->>D: create container (no network, 256 MB RAM)
    D-->>S: start
    A->>S: copy code in, compile and run against test cases
    S-->>A: output, errors, timing
    A->>D: remove container
    A->>M: save verdict
    A-->>U: verdict
```

---

## 🏗️ Architecture

```mermaid
flowchart LR
    B[Browser] -->|HTTPS| C[Caddy]
    C -->|static files| F[React build]
    C -->|/api/*| A[Express API]
    A --> M[(MongoDB)]
    A -->|docker.sock| D[Docker Engine]
    D --> S1[Sandbox]
    D --> S2[Sandbox]
    A --> G[Gemini API]
    A --> E[SMTP / Gmail]
```

In production, one small VM runs three containers (Caddy + frontend build, backend, MongoDB). The backend talks to the host Docker engine to start a short-lived sandbox container for every run.
Caddy gets and renews the HTTPS certificate automatically and serves the site and the API from the **same domain**, so login cookies work without any cross-site setup.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router, Tailwind CSS, Monaco Editor, Lucide icons, Axios |
| Backend | Node.js 22, Express 5, Mongoose, JWT, bcryptjs, express-rate-limit, Nodemailer |
| Database | MongoDB 8 |
| Code execution | Docker (dockerode), Ubuntu 22.04 with GCC, G++, OpenJDK 17, Python 3 |
| AI | Google Gemini (`@google/genai`) |
| Hosting | Oracle Cloud Always Free VM, Docker Compose, Caddy (automatic HTTPS) |

---

## 📁 Project Structure

```text
Online-Judge/
├── frontend/                  React app (Vite)
│   ├── src/pages/             Landing, Problems, ProblemDetails, Compiler, Leaderboard, Profile, Login, Register
│   ├── src/components/        Navbar, editor, console, tabs, submission modal
│   ├── src/services/          API clients
│   ├── Dockerfile             Dev image
│   ├── Dockerfile.prod        Production build served by Caddy
│   └── Caddyfile              HTTPS + reverse proxy config
├── backend/                   Express API
│   ├── src/controllers/       Auth, problems, submissions, drafts, AI review, leaderboard, profile
│   ├── src/compiler/          Docker sandbox: container manager, file upload, command execution
│   ├── src/middleware/        Auth and rate limiters
│   ├── src/models/            Mongoose models
│   └── src/utils/             OTP and email helpers
├── sandbox/                   Dockerfile of the code-runner image
├── docker-compose.yml         Local development stack
└── docker-compose.prod.yml    Production stack
```

---

## 🚀 Quick Start (local)

**Prerequisites:** Node.js 22+, npm, Docker (running), MongoDB (local or via Docker).

```bash
git clone https://github.com/BodikeChaithali/Online-Judge.git
cd Online-Judge

# 1. Build the code-runner image (required for Run / Submit)
docker build -t onlinejudge-sandbox ./sandbox

# 2. Backend  → http://localhost:3000
cd backend
npm install
cp .env.example .env        # then edit .env
npm start

# 3. Frontend → http://localhost:5173  (new terminal)
cd ../frontend
npm install
cp .env.example .env
npm run dev
```

💡 **No email setup needed locally:** delete the `SMTP_HOST` line from `backend/.env` and the sign-up OTP is printed in the backend console.

### Or run everything with Docker Compose

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker build -t onlinejudge-sandbox ./sandbox
docker compose up --build
```

If port `27017` is already in use, stop your local MongoDB (`sudo systemctl stop mongod`).
Stop everything with `docker compose down`.

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:3000 |
| MongoDB | mongodb://localhost:27017 |

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | API port (default `5000`, examples use `3000`) |
| `NODE_ENV` | Yes | `development` locally, `production` live (enables secure cookies) |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Long random string. Generate with `openssl rand -hex 32` |
| `FRONTEND_URL` | Yes | Exact frontend URL, used for CORS |
| `TRUST_PROXY` | No | `1` when behind a reverse proxy such as Caddy |
| `MAX_CONCURRENT_CONTAINERS` | No | Max sandboxes running at once (default `3`) |
| `GEMINI_API_KEY` | Yes | Key from Google AI Studio for AI review |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` | Yes in production | Email settings for OTP (Gmail app password works) |
| `MAIL_FROM` | No | Sender address shown in emails (defaults to `SMTP_USER`) |
| `APP_NAME` | No | Name used in emails |

### Frontend (`frontend/.env`)

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | Backend URL for local development. The production build leaves it empty so the browser calls `/api` on the same domain |

---

## 🔌 API Overview

🔒 = login required

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/register` | Create account and send OTP |
| POST | `/api/verify-otp` | Verify email with OTP |
| POST | `/api/resend-otp` | Resend OTP |
| POST | `/api/login` | Log in |
| GET | `/api/me` 🔒 | Current user |
| POST | `/api/logout` 🔒 | Log out |
| PUT | `/api/update` 🔒 | Update profile |
| DELETE | `/api/delete` 🔒 | Delete account |
| GET | `/api/problems` | List problems |
| GET | `/api/problems/:id` | Problem details |
| GET | `/api/problems/status` 🔒 | Your solved status per problem |
| POST | `/api/run` 🔒 | Run code with custom input |
| POST | `/api/submissions` 🔒 | Submit a solution |
| GET | `/api/submissions/problem/:problemId` 🔒 | Your submissions for a problem |
| GET | `/api/submissions/:id` 🔒 | One submission |
| POST | `/api/draft` 🔒 | Save a code draft |
| GET | `/api/draft/:problemId` 🔒 | Load a draft |
| DELETE | `/api/draft` 🔒 | Delete a language draft |
| POST | `/api/ai-review` 🔒 | AI complexity and quality review |
| GET | `/api/leaderboard` | Global leaderboard |
| GET | `/api/profile/stats` 🔒 | Your statistics |

---

## 🔒 Secure Code Execution

Every run happens in its own container that is destroyed afterwards:

- Network disabled
- CPU, memory (256 MB) and process limits
- Non-root execution
- Dropped Linux capabilities
- Temporary filesystem
- Automatic container cleanup
- Limited number of containers at a time (`MAX_CONCURRENT_CONTAINERS`)

---

## 🌍 Deployment (free)

The live site runs on an **Oracle Cloud Always Free VM** with Docker Compose and Caddy, at no cost.

```bash
docker build -t onlinejudge-sandbox ./sandbox
docker compose -f docker-compose.prod.yml up -d --build
```

---

## 🐳 Docker Images

* `bodikechaithali/onlinejudge-frontend`
* `bodikechaithali/onlinejudge-backend`
* `bodikechaithali/onlinejudge-sandbox`