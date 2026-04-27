# Farmers Connect

Full-stack web application to connect **farmers directly with customers** (no middlemen).

## Tech Stack

- Frontend: HTML, CSS, Vanilla JavaScript (in `frontend/`)
- Backend: Node.js + Express (in `backend/`)
- Database: MongoDB Atlas (via Mongoose)
- Auth: JWT (role-based)

## Folder Structure

```
backend/
  src/
    config/
    controllers/
    middleware/
    models/
    routes/
    scripts/
frontend/
  index.html
  css/
  js/
```

## Setup (MongoDB Atlas)

1. Create a MongoDB Atlas cluster and get the connection string.
2. Create `backend/.env` (copy from `backend/.env.example`) and fill:
   - `MONGODB_URI`
   - `JWT_SECRET`
   - (optional) `ADMIN_SEED_NAME`, `ADMIN_SEED_PASSWORD`

## Run Backend

In a terminal:

```bash
cd backend
npm install
npm run dev
```

Backend will run at `http://localhost:5000`.

## Run Frontend

You can open `frontend/index.html` directly, but browsers may block requests in some setups.
Best option: use VS Code / Cursor **Live Server**, or any simple static server.

Example using Node:

```bash
npx serve frontend -l 3000
```

Then open `http://localhost:3000`.

## Default Roles

- **Farmer / Customer**: register + login using phone + password.
- **Admin**: login with name + password from `backend/.env`:
  - `ADMIN_SEED_NAME` (default: `admin`)
  - `ADMIN_SEED_PASSWORD` (default: `admin123`)

## Main APIs (quick reference)

- `POST /api/auth/register` (farmer/customer)
- `POST /api/auth/login` (farmer/customer/admin)
- `GET /api/products/grouped` (marketplace grouped by shop)
- `POST /api/products` (farmer, image upload)
- `POST /api/orders` (customer places order)
- `GET /api/leaderboard` (revenue/sold based on delivered orders)
- `POST /api/complaints` (raise complaint)
- `GET /api/admin/users` (admin)

