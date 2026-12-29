# Chicken Shop Receivables

A simple, mobile-first app for a chicken shop owner to **record customer debts** and **mark them as paid**. It is an installable Progressive Web App (PWA), and all records are saved permanently in **Neon PostgreSQL**.

> This is **not** a POS. It has no inventory, products, billing or sales. It only tracks debts.

| Layer    | Technology                                                    |
| -------- | ------------------------------------------------------------- |
| Frontend | React + Vite, Tailwind CSS v4, Lucide icons, vite-plugin-pwa (Workbox) |
| Backend  | Node.js, Express 5, REST, `pg` driver                          |
| Database | Neon PostgreSQL                                               |
| Hosting  | Vercel (frontend), Render (backend), Neon (database)          |

---

## Features

- **Dashboard cards** showing Total Outstanding (LKR), Unpaid Records, Paid Records and Total Collected (LKR). All four are calculated from the database.
- **Add Debt** form with Customer Name, optional Phone and Amount. The date is set automatically. Input is checked in the browser and again on the server.
- **Each debt is its own record.** Mohamed's 2,000, 1,500 and 3,000 debts are paid one at a time, separately.
- **Mark Paid** asks for confirmation first and saves the exact payment date and time. A debt cannot be paid twice: the button locks while saving, and the database update is atomic (`WHERE status = 'unpaid'`, so a second attempt gets HTTP 409).
- **Search** by name or phone, **filter** by All / Unpaid / Paid, sorted newest first. Search is debounced and the page never reloads.
- **Mobile-first layout.** Phones get cards, tablets and desktops get a table. Buttons are large and easy to tap, there is a floating Add Debt button, the layout respects the iPhone notch (safe areas), and nothing scrolls sideways.
- **Installable PWA** on Android, desktop Chrome/Edge and iPhone (Add to Home Screen). It opens standalone and updates its service worker automatically.
- **Offline-aware.** The app interface opens offline. An offline banner appears, and the app clearly says "NOT saved" instead of pretending. API responses are **never cached** (`Cache-Control: no-store` and no Workbox runtime caching).

---

## Project structure

```text
├── frontend/                 React PWA (deploy to Vercel)
│   ├── public/icons/         App icons (generated from logo.svg)
│   ├── src/
│   │   ├── components/       SummaryCards, AddDebtForm, ReceivablesTable,
│   │   │                     CustomerDebtCard, SearchAndFilters, ConfirmDialog,
│   │   │                     Modal, Toast, OfflineBanner, StatusParts
│   │   ├── pages/Dashboard.jsx
│   │   ├── services/api.js   REST client
│   │   ├── hooks/ utils/
│   │   ├── App.jsx  main.jsx (SW registration)  index.css
│   ├── vite.config.js        PWA manifest + Workbox config
│   ├── pwa-assets.config.js  Icon generator config
│   └── vercel.json
├── backend/                  Express API (deploy to Render)
│   ├── config/database.js    pg Pool (Neon, TLS)
│   ├── routes/receivables.js routes/dashboard.js
│   ├── utils/validation.js   utils/errors.js
│   ├── scripts/migrate.js    Applies database/schema.sql
│   ├── scripts/local-db.js   Optional local Postgres (PGlite) for dev
│   ├── test/api.test.js      End-to-end API tests
│   ├── app.js  server.js
├── database/schema.sql       receivables table + indexes
├── render.yaml               Render blueprint
└── README.md
```

---

## API

Base URL: `https://<backend>/api`

| Method | Endpoint                    | Description                                                                 |
| ------ | --------------------------- | --------------------------------------------------------------------------- |
| GET    | `/receivables?search=&status=all\|unpaid\|paid` | List records, newest first. `search` matches the name or phone. |
| POST   | `/receivables`              | Body `{ customer_name, phone?, amount }` returns `201` with the record. Bad input returns `400` with `fields`. |
| PATCH  | `/receivables/:id/pay`      | Marks one debt as paid and sets `paid_at`. Returns `409` if already paid, `404` if not found. |
| GET    | `/dashboard/stats`          | `{ total_outstanding, unpaid_count, paid_count, total_collected }`           |
| GET    | `/health`                   | Health and database connectivity check                                      |

Every query is parameterized. Responses are JSON (`{ data }` or `{ error }`). Database errors never reach the client: you get a generic `500`, or `503` when the database is unreachable.

---

## Local development

Prerequisites: **Node.js 20+** (tested with Node 24).

### 1. Database

**Option A: Neon (recommended)**

1. Create a project at <https://console.neon.tech>.
2. Copy the **pooled** connection string (*Connect → Node.js*). It ends with `?sslmode=require`.

**Option B: no Neon account yet (quick local try-out)**

```bash
cd backend
npm install
npm run db:local          # embedded PostgreSQL on 127.0.0.1:54320, data in backend/.localdb
```

Then use `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54320/postgres` and `DB_POOL_MAX=1`.

### 2. Backend

```bash
cd backend
cp .env.example .env      # then set DATABASE_URL (and CORS_ORIGIN if needed)
npm install
npm run migrate           # creates the receivables table + indexes (safe to re-run)
npm run dev               # http://localhost:4000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173 (Vite proxies /api to localhost:4000)
```

To test the PWA (the service worker only runs in production builds):

```bash
npm run build && npm run preview   # http://localhost:4173
```

### Tests

```bash
cd backend
npm test
```

These are end-to-end API tests. They start a real PostgreSQL engine (PGlite) and talk to it over the Postgres wire protocol with the same `pg` driver used in production. They cover adding debts, several debts for one customer, exact amounts, validation, paying one debt, `paid_at` timestamps, duplicate and concurrent payment attempts, dashboard totals before and after payments, search by name or phone, status filters, ordering, LIKE-wildcard escaping and CORS.

---

## Deployment

### 1. Neon (database)

1. Create a Neon project and database.
2. Run the schema once. Either paste `database/schema.sql` into the **Neon SQL Editor**, or run it locally with the Neon URL:
   ```bash
   cd backend && DATABASE_URL="<neon-url>" npm run migrate
   ```

### 2. Render (backend)

**Blueprint:** Render → **New → Blueprint** → choose this repo. `render.yaml` sets everything up.

**Manual setup** (New → Web Service):

| Setting         | Value                    |
| --------------- | ------------------------ |
| Root Directory  | `backend`                |
| Build Command   | `npm ci --omit=dev`      |
| Start Command   | `npm start`              |
| Health Check    | `/api/health`            |

Environment variables:

| Key            | Value                                                  |
| -------------- | ------------------------------------------------------ |
| `DATABASE_URL` | Neon pooled connection string (`?sslmode=require`)     |
| `CORS_ORIGIN`  | `https://your-app.vercel.app` (comma-separate several) |
| `NODE_ENV`     | `production`                                           |

Check it: open `https://<service>.onrender.com/api/health`. You should see `{"status":"ok","database":"connected"}`.

> Free Render instances sleep when idle, so the first request can take around 30–50 seconds. Choose a paid instance for instant response.

### 3. Vercel (frontend)

1. Vercel → **Add New → Project** → import the repo.
2. **Root Directory:** `frontend` (Vercel detects Vite. `vercel.json` adds SPA rewrites and service-worker headers).
3. Environment variable: `VITE_API_URL = https://<service>.onrender.com` (no trailing slash, no `/api`).
4. Deploy. Then put the final Vercel URL into Render's `CORS_ORIGIN` and redeploy the backend.

Vercel and Render both serve over HTTPS, which PWAs require.

### 4. Verify production

- [ ] Open the Vercel URL. The cards load with no CORS errors in the console.
- [ ] Add a debt, mark it paid, and check the totals.
- [ ] DevTools → Application → Manifest shows no errors. Service Workers shows `sw.js` *activated*.
- [ ] Install it (see below) and launch. It opens standalone and shows the same data.

---

## Installing the app

| Device             | How                                                                          |
| ------------------ | ---------------------------------------------------------------------------- |
| **Android** (Chrome) | Open the site → menu ⋮ → **Install app** (or tap the install prompt).        |
| **iPhone / iPad** (Safari) | Open the site → **Share** → **Add to Home Screen** → Add.               |
| **Desktop** (Chrome/Edge) | Click the install icon in the address bar → **Install**.                |

The installed app uses the same backend and Neon database, so no separate copy of the data is created.

**Updates:** each new deployment produces a new service worker. It installs in the background, takes over (`skipWaiting` + `clientsClaim`) and reloads the app automatically. While the app is open it also checks for updates every hour.

**Offline:** once the app has been opened online, its interface loads offline. Customer records and totals always come live from the API and are never stored in the service worker cache or localStorage. When the connection returns, the app refreshes itself (or tap ↻).

---

## Security notes

- The database credentials live only in backend environment variables. The frontend only knows the API URL.
- All SQL is parameterized, LIKE wildcards are escaped, and every input is validated on the server.
- CORS only allows the origins listed in `CORS_ORIGIN`. Helmet security headers are on, and JSON bodies are limited to 10 KB.
- API responses send `Cache-Control: no-store`.
- ⚠️ **No login.** As specified, the app has no authentication. Anyone who knows the frontend/API URL can view and change records. Keep the URLs private. If needed, add authentication later (for example a PIN or password checked by the backend, Vercel Password Protection, or Cloudflare Access).
