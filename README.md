# Photogram — a minimal Instagram clone

A beginner-friendly, full-stack Instagram clone built for learning. Users can
register, log in, upload photos with captions, view a feed, like and comment on
posts, and visit profiles.

## Tech stack

- **Frontend:** React + TypeScript (Vite), plain CSS (external files only)
- **Backend:** Node.js + Express + TypeScript
- **Database:** PostgreSQL
- **Image storage:** local `server/uploads/` folder during development
  (designed to swap to AWS S3 later by editing `server/src/storage.ts`)

## Project structure

```
instagram-clone/
├─ server/        # Express API
│  ├─ src/
│  │  ├─ db/          # database pool, schema, setup script
│  │  ├─ middleware/  # JWT auth check
│  │  ├─ routes/      # auth, posts, users
│  │  ├─ storage.ts   # where uploaded images are saved
│  │  └─ index.ts     # server entry point
│  └─ uploads/        # uploaded images (git-ignored)
└─ client/        # React app
   └─ src/
      ├─ auth/         # login state (React Context)
      ├─ components/   # Navbar, PostCard, ProtectedRoute
      ├─ pages/        # Login, Register, Feed, Upload, Profile
      ├─ styles/       # shared CSS variables + global styles
      └─ api.ts        # fetch helper for calling the API
```

## Running it locally

You need **two terminals** — one for the backend, one for the frontend.

### 1. Database (one-time setup)

PostgreSQL must be installed and running. Create the database and tables:

```bash
# Create the database (adjust the path/port to your install)
createdb instagram_clone

cd server
npm install
cp .env.example .env   # then edit .env with your Postgres password
npm run db:setup       # creates the tables
```

### 2. Backend (terminal 1)

```bash
cd server
npm run dev            # starts the API at http://localhost:4000
```

### 3. Frontend (terminal 2)

```bash
cd client
npm install
npm run dev            # starts the app at http://localhost:5173
```

Open **http://localhost:5173** in your browser.

## API overview

| Method | Path                          | Description                  | Auth |
|--------|-------------------------------|------------------------------|------|
| POST   | `/api/auth/register`          | Create an account            | No   |
| POST   | `/api/auth/login`             | Log in, returns a token      | No   |
| GET    | `/api/posts`                  | Feed of all posts            | Yes  |
| POST   | `/api/posts`                  | Create a post (photo upload) | Yes  |
| DELETE | `/api/posts/:id`              | Delete your own post         | Yes  |
| POST   | `/api/posts/:id/like`         | Like a post                  | Yes  |
| DELETE | `/api/posts/:id/like`         | Unlike a post                | Yes  |
| GET    | `/api/posts/:id/comments`     | List a post's comments       | Yes  |
| POST   | `/api/posts/:id/comments`     | Add a comment                | Yes  |
| GET    | `/api/users/:username`        | A user's profile and posts   | Yes  |
