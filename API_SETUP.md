# Vendor Kitchen API setup

The API is implemented as Vercel serverless functions in `api/`. Customer and vendor sites call the same API and the same Supabase Postgres database.

## 1. Create the shared database

Create a Supabase project. In its SQL Editor, run `database/schema.sql`. The schema stores menu items and order snapshots/status in `public.menu_items` and `public.orders`; row-level security is enabled, and frontend roles have no direct table access.

## 2. Deploy the API

Import this repository into Vercel, with the project root set to the repository root. Vercel's `/api` functions provide:

| Method and route | Use |
|---|---|
| `GET /api/menu` | Customer menu; only available meals |
| `POST /api/menu` | Vendor adds a menu item |
| `GET /api/menu?include_unavailable=true` | Vendor menu management list |
| `PATCH /api/menu/:id` | Vendor changes meal availability |
| `POST /api/orders` | Customer places an order |
| `GET /api/orders` | Vendor order dashboard |
| `GET /api/orders/:id` | Customer tracks an order |
| `PATCH /api/orders/:id/status` | Vendor advances status |

Set these Vercel environment variables for Production (and Preview if used):

- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase server-only service role key. Never put this in browser code.
- `VENDOR_API_KEY`: a long random secret used by vendor pages for order/menu reads and writes.
- `CORS_ALLOWED_ORIGINS`: comma-separated allowed site origins, including `https://ooluwajubelo-hub.github.io` and the Vercel site origin if the frontend is also served there.

Deploy after setting the variables. Do not commit the real values; `.env.example` contains placeholders only.

## 3. Point GitHub Pages to the API

Update the default API URL in `api-config.js` to the deployed Vercel project URL, or set `window.IFT_API_BASE_URL` / a `meta[name="ift-api-base"]` override before loading `api-config.js`. Do not guess this URL; copy the Production domain from Vercel.

Both `index.html` / `vendor-orders.html` and the separate `customer-site/` pages load this single configuration. Vendor pages ask for `VENDOR_API_KEY` and keep it only in the current browser session.

## 4. Data and validation

Order totals are calculated by the API from the persisted menu price, not trusted from the client. New orders start at `Pending`; vendor transitions are `Pending → Preparing → Ready`. The public tracker response omits customer name; the vendor order list requires vendor authentication.

There are no seeded demo meals or orders. Add menu items through `vendor-menu.html`; the same database rows then appear on the customer menu.

## 5. Local validation

Run `node --check` on the JavaScript files. API handlers require the Vercel runtime and configured Supabase environment variables; a complete live customer/vendor integration test requires deploying this project and setting up the Supabase project as described above.
