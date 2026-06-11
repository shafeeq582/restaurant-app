# TableFlow 🍽️

A production-grade multi-tenant restaurant management SaaS.

---

## Features

- **Owner dashboard** — tables, menu, orders, accounting, staff management
- **QR ordering** — customers scan a table QR → mobile menu → place order, call waiter
- **Waiter view** — table grid, active orders, place new orders from mobile
- **Kitchen (Chef) view** — Kanban board with live WebSocket updates, checklist per order
- **Super Admin** — platform-wide stats, restaurant management
- **Real-time** — WebSocket push for new orders, status changes, customer alerts

---

## Prerequisites

- Python 3.11+
- Node.js 18+
- A [NeonDB](https://neon.tech) PostgreSQL database (free tier works)

---

## Backend Setup

```bash
cd tableflow/backend

# 1. Create and activate virtual environment
python -m venv venv
source venv/bin/activate       # Windows: venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment
cp .env.example .env
# Edit .env — paste your NeonDB connection string and set a strong JWT_SECRET

# 4. Run the server
uvicorn main:app --reload --port 8000
```

The backend auto-creates all database tables on first startup via `Base.metadata.create_all`.

**Backend `.env`:**
```
DATABASE_URL=postgresql+asyncpg://user:password@ep-xxx.neon.tech/tableflow?sslmode=require
JWT_SECRET=your-very-long-random-secret-here
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=30
FRONTEND_URL=http://localhost:3000
```

---

## Frontend Setup

```bash
cd tableflow/frontend

# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.local.example .env.local
# Edit .env.local if your backend runs on a different port

# 3. Run dev server
npm run dev
```

App runs at **http://localhost:3000**

---

## First Run Walkthrough

1. Go to `http://localhost:3000/register`
2. Create your restaurant account (owner)
3. You land on the **Dashboard**
4. Go to **Tables** → add a few tables → click a table to view its QR code
5. Go to **Menu** → add menu items with categories, prices, descriptions
6. Go to **Staff** → create a waiter and a chef account
7. Open a new browser tab → log in as the waiter → go to `http://localhost:3000/waiter`
8. Open another tab → log in as the chef → go to `http://localhost:3000/chef`
9. Scan (or open) the QR URL directly, e.g. `http://localhost:3000/order/<qr_token>` — this is the **customer ordering page** (no login needed)

---

## URL Reference

| URL | Who | What |
|-----|-----|-------|
| `/login` | Everyone | Sign in |
| `/register` | New owners | Create restaurant + account |
| `/dashboard` | Owner | Stats, live orders, hourly chart |
| `/tables` | Owner | Add/manage tables, view QR codes |
| `/menu` | Owner | Add/edit/delete menu items |
| `/orders` | Owner | All orders with status management |
| `/accounting` | Owner | Revenue, expenses, transactions |
| `/staff` | Owner | Create waiter/chef accounts |
| `/waiter` | Waiter | Table grid + bottom sheet ordering |
| `/chef` | Chef | Kanban kitchen board |
| `/admin` | Super Admin | Platform overview |
| `/order/[qr_token]` | Customer | Public mobile ordering page |

---

## API Reference

```
POST   /auth/register              Register owner + create restaurant
POST   /auth/login                 Login (owner / waiter / chef)
POST   /auth/refresh               Refresh access token
GET    /auth/me                    Current user info

GET    /tables/                    List tables
POST   /tables/                    Create table
PUT    /tables/{id}                Update table
DELETE /tables/{id}                Delete table
GET    /tables/{id}/qr             QR code PNG image
POST   /tables/{id}/alert/dismiss  Dismiss active alert

GET    /menu/                      List menu items
POST   /menu/                      Create item
PUT    /menu/{id}                  Update item
DELETE /menu/{id}                  Delete item

GET    /orders/                    List orders (filter: ?status=, ?table_id=)
POST   /orders/                    Create order
PUT    /orders/{id}/status         Update order status
DELETE /orders/{id}                Cancel order

GET    /accounting/summary         Revenue / expenses / profit totals
GET    /accounting/transactions    Full transaction history
POST   /accounting/expense         Record manual expense

GET    /staff/                     List waiters + chefs
POST   /staff/                     Create staff account
DELETE /staff/{id}                 Deactivate staff

GET    /alerts/active              Active customer alerts
POST   /alerts/{id}/dismiss        Dismiss alert

GET    /customer/{qr_token}/menu   Public: get menu by QR token
POST   /customer/{qr_token}/order  Public: place order
POST   /customer/{qr_token}/alert  Public: call waiter

GET    /restaurants/me             Owner's restaurant info
PUT    /restaurants/me             Update restaurant info

GET    /admin/stats                Platform stats (super admin)
GET    /admin/restaurants          All restaurants (super admin)
PUT    /admin/restaurants/{id}     Update plan/status (super admin)

WS     /ws/{restaurant_id}?token=  WebSocket real-time channel
```

---

## WebSocket Events

Connect: `ws://localhost:8000/ws/{restaurant_id}?token={access_token}`

| Event | Payload | Sent when |
|-------|---------|-----------|
| `new_order` | `{ order_id, table_number }` | Customer or waiter places order |
| `order_status_changed` | `{ order_id, status }` | Any status update |
| `customer_alert` | `{ table_id, table_number, message }` | Customer calls waiter |
| `alert_dismissed` | `{ table_id }` | Waiter dismisses alert |

---

## Deployment

### Backend → Railway or Render

1. Push `backend/` to a GitHub repo
2. Create a new Railway/Render service, connect repo
3. Set environment variables from `.env.example`
4. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`

### Frontend → Vercel

1. Push `frontend/` to GitHub
2. Import project in Vercel
3. Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL` to your Railway/Render URL
4. Deploy

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, TypeScript, Tailwind CSS, Framer Motion, Recharts |
| Backend | FastAPI, SQLAlchemy (async), Pydantic v2 |
| Database | PostgreSQL via NeonDB |
| Auth | JWT (access + refresh), bcrypt |
| Real-time | WebSockets (native FastAPI) |
| QR codes | `qrcode` Python library |
| Deployment | Vercel + Railway/Render |
