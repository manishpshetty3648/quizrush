# ⚡ QuizRush — Realtime Quizzes

> **Fastest finger wins.** A real-time, multiplayer quiz platform featuring a polished "Liquid Glass" UI, live leaderboards, and speed-based scoring.

🔗 **[Live Demo](https://quizrush-lake.vercel.app)** *(Note: Backend is hosted on a free tier, so the first request may take 30–50 seconds to wake up).*

## ✨ Features

- **Real-Time Multiplayer:** Powered by WebSockets for instant room creation, player joining, and live gameplay sync.
- **Speed-Based Scoring:** Points are calculated dynamically using a Kahoot-style formula (`maxPoints * (1 - timeTaken/questionTime)`). Answer faster to climb the leaderboard.
- **Liquid Glass UI:** A modern, glassmorphic design system built with Tailwind CSS and Framer Motion, featuring smooth animations and a light/dark mode toggle.
- **Multiple Question Types:** Support for Multiple Choice, True/False, Multi-select, Type-in answers, and Image-based questions.
- **Host Controls:** Full control over the game flow, including skipping questions, pausing the timer, and ending the game.
- **Anti-Cheat Lobby:** Answer counts remain hidden until the timer ends, preventing players from copying the crowd.

## 🛠️ Tech Stack

**Frontend:**
- [Next.js 14](https://nextjs.org/) (App Router)
- [React](https://react.dev/) & [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/) & Custom CSS (Liquid Glass design)
- [Framer Motion](https://www.framer.com/motion/) (Animations)
- [Socket.IO Client](https://socket.io/)

**Backend:**
- [Node.js](https://nodejs.org/) & [Express](https://expressjs.com/)
- [Socket.IO](https://socket.io/) (Real-time WebSocket server)
- [TypeScript](https://www.typescriptlang.org/)

**Infrastructure & Deployment:**
- **Monorepo Architecture:** Managed workspaces for shared type-safety across client and server.
- **Frontend Hosting:** [Vercel](https://vercel.com/)
- **Backend Hosting:** [Render](https://render.com/)

## 📂 Project Structure

This project is structured as a monorepo to share TypeScript interfaces (Zod schemas & Socket events) between the frontend and backend, ensuring end-to-end type safety.

```text
quizrush/
├── apps/
│   ├── web/       # Next.js frontend application
│   └── server/    # Socket.IO backend server
├── packages/
│   └── shared/    # Shared TypeScript types & interfaces
└── package.json   # Root workspace configuration
