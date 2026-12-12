# Veloura — luxury general-store e-commerce (no database server)

A MERN-style storefront using React + Express, but with a simple local JSON file instead of MongoDB. This makes it easy to run on a beginner's Windows computer without installing a database.

## Run on Windows

### 1. Backend
Open Command Prompt in `D:\veloura\server` and run:

```cmd
npm install
npm run dev
```

The API starts at `http://localhost:5000`. On first run, sample products are created in `server/data/db.json`.

### 2. Frontend
Open a second Command Prompt and run:

```cmd
cd /d D:\veloura\client
npm install
npm run dev
```

Open `http://localhost:5173`.

## Storage
All backend data is stored in `server/data/db.json`. It persists when the server restarts. No MongoDB, database account, or `.env` file is needed. Do not delete this file if you want to keep your users, products and orders.

## Create an admin account
1. Register an account on the site.
2. Stop the backend with `Ctrl+C`.
3. Open `server/data/db.json` and find your user under `users`.
4. Change that user's `role` from `customer` to `admin`.
5. Save, restart the backend, then sign out and sign in again.

## Included
- Product catalogue, search, category filters and sorting
- Product details and cart
- Registration and login (hashed passwords, JWT sessions)
- Cash-on-delivery checkout and order history
- Admin product creation/deletion and order-status management

## Limitations
This JSON storage is for local learning and demos. It is not suitable for a public production store or multiple simultaneous server instances. Payment is COD only. Before deployment, use a real database, secure environment secrets, validation, rate limiting, HTTPS, payment provider integration and backups.
