# QuizMasterV2

JavaScript quiz platform with multiple quiz modes, a question editor, custom question storage, quiz history, and multi-language UI support.

## Overview

The app is built to help users practice JavaScript concepts through:

- Multiple-choice quizzes
- Fill-in-the-blank quizzes
- Custom question authoring
- Quiz history tracking
- Category and difficulty filtering
- Theme and language switching

The backend stores quiz-related data in SQLite and serves the frontend during local development.

## Stack

- React 18
- Vite 6
- React Router
- TanStack Query
- Tailwind CSS
- Radix UI
- Express
- SQLite / sqlite3
- pnpm

## Prerequisites

- Node.js 18 or newer
- pnpm 8 or newer

## Setup

1. Clone the repository.
2. Install dependencies:

```bash
pnpm install
```

3. Start the development environment:

```bash
pnpm run dev
```

The dev script starts:

- the Express backend on `http://127.0.0.1:3001`
- the Vite frontend on `http://127.0.0.1:5173`

## Available Scripts

```bash
pnpm run dev
```

Starts both the backend and frontend in development mode.

```bash
pnpm run start:backend
```

Runs only the Express backend.

```bash
pnpm run start
```

Alias for `pnpm run dev`.

```bash
pnpm run build
```

Builds the frontend for production.

```bash
pnpm run preview
```

Previews the production build locally and starts the backend on `http://127.0.0.1:3001` so `/api/*` requests resolve correctly.

```bash
pnpm run lint
```

Runs ESLint.

```bash
pnpm run lint:fix
```

Runs ESLint and fixes what it can automatically.

```bash
pnpm run typecheck
```

Runs TypeScript checking through `jsconfig.json`.

## Project Notes

- The backend defaults to `HOST=127.0.0.1` and `PORT=3001`, but both can be overridden with environment variables.
- SQLite data is stored in `database.sqlite` at the project root.
- The app uses local storage for some quiz settings and custom content.
