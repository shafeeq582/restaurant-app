# TableFlow — Setup Guide
## Everything you need to get this running from scratch

---

## What you need to install first

### 1. Python 3.11+
- Download from https://www.python.org/downloads/
- During install on Windows, **check "Add Python to PATH"**
- Verify: open a terminal and run `python --version`

### 2. Node.js 18+
- Download from https://nodejs.org (pick the LTS version)
- Verify: `node --version`

### 3. A free NeonDB database
- Go to https://neon.tech and create a free account
- Click "New Project", give it a name like "tableflow"
- Once created, click **"Connect"** → copy the connection string
- It looks like: `postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/neondb?sslmode=require`
- **Keep this string handy — you'll need it in step 2 below**

### 4. A code editor (optional but recommended)
- VS Code: https://code.visualstudio.com

---

## Step 1 — Unzip the project

Unzip `tableflow.zip` somewhere on your computer, e.g. your Desktop.
You'll get a folder called `tableflow/` with two subfolders: `backend/` and `frontend/`.

---

## Step 2 — Set up the Backend

Open a terminal and go into the backend folder:

```
cd tableflow/backend
```

**Create a virtual environment** (keeps your Python packages isolated):
```
python -m venv venv
```

**Activate it:**
- Mac/Linux: `source venv/bin/activate`
- Windows: `venv\Scripts\activate`

You should see `(venv)` appear in your terminal prompt.

**Install all packages:**
```
pip install -r requirements.txt
```
(This takes 1–2 minutes the first time)

**Create your .env file:**

Copy the example:
- Mac/Linux: `cp .env.example .env`
- Windows: `copy .env.example .env`

Now open `.env` in any text editor and fill in your details:

```
DATABASE_URL=postgresql+asyncpg://user:password@ep-xxx.neon.tech/neondb?sslmode=require
JWT_SECRET=make-up-any-long-random-string-here-like-this-abc123xyz789
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=30
FRONTEND_URL=http://localhost:3000
```

⚠️ **Important:** The NeonDB URL you copied starts with `postgresql://` — change it to `postgresql+asyncpg://`

**Start the backend:**
```
uvicorn main:app --reload --port 8000
```

You should see:
```
INFO:     Uvicorn running on http://127.0.0.1:8000
```

The database tables are created automatically on first run. Leave this terminal open.

---

## Step 3 — Set up the Frontend

Open a **second terminal** (keep the backend one running) and go into the frontend folder:

```
cd tableflow/frontend
```

**Create your .env.local file:**
- Mac/Linux: `cp .env.local.example .env.local`
- Windows: `copy .env.local.example .env.local`

The defaults are fine for local development (no edits needed).

**Install packages:**
```
npm install
```
(Takes 1–2 minutes)

**Start the frontend:**
```
npm run dev
```

You should see:
```
▲ Next.js 14.x.x
- Local: http://localhost:3000
```

---

## Step 4 — Open the app

Go to **http://localhost:3000** in your browser.

You'll be redirected to the login page. Click **"Create account"** to register your first restaurant.

---

## How to use it

### As the Owner
1. Register at `/register` — this creates your owner account + restaurant
2. Go to **Tables** → add tables (e.g. Table 1, capacity 4)
3. Click any table card → a drawer opens showing its **QR code**
4. Go to **Menu** → add items with categories, prices, descriptions
5. Go to **Staff** → create waiter and chef accounts with their own passwords
6. **Accounting** tracks all income automatically when orders are marked paid

### As a Waiter
- Log in with the waiter account credentials you created
- You'll automatically land on `/waiter`
- Tap any table card to see active orders or place a new order
- If a customer rings the bell, the table card pulses amber

### As a Chef
- Log in with the chef account
- You'll land on `/chef` — a Kanban board showing pending and in-progress orders
- Click "Start Preparing" → "Mark Ready" to move orders through the pipeline
- Orders older than 15 minutes show a red warning border

### As a Customer
- Scan the QR code on a table (or open the URL directly)
- No login needed — browse the menu, add items to cart, place order
- Use the 🔔 bell button to call the waiter

---

## Both servers must be running at the same time

| Terminal | Command | What it does |
|----------|---------|-------------|
| Terminal 1 | `uvicorn main:app --reload --port 8000` | API + WebSocket server |
| Terminal 2 | `npm run dev` | Frontend |

---

## Common issues

**"python not found"** → Try `python3` instead of `python`

**"Module not found" errors in backend** → Make sure your virtual environment is activated (you should see `(venv)` in terminal)

**"Cannot connect to database"** → Double-check your DATABASE_URL in `.env`. Make sure you changed `postgresql://` to `postgresql+asyncpg://`

**Frontend shows blank page** → Make sure the backend is running on port 8000

**CORS error in browser console** → Make sure `FRONTEND_URL=http://localhost:3000` is set in backend `.env`

**Port already in use** → Change the port: `uvicorn main:app --reload --port 8001` and update `.env.local` to match

---

## Deploying online (when ready)

- **Backend** → Deploy to [Railway](https://railway.app) or [Render](https://render.com) (both have free tiers)
- **Frontend** → Deploy to [Vercel](https://vercel.com) (free, made for Next.js)
- Update `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL` in Vercel to point to your Railway/Render URL
- Update `FRONTEND_URL` in your Railway/Render environment variables to your Vercel URL

