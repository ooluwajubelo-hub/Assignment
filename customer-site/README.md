# IFT Customer Site

A separate, responsive customer-facing storefront for the IFT Vendor Kitchen assignment.

## Pages

- `index.html` - menu browsing and checkout
- `track.html` - order tracking

## Run locally

From the repository root:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080/customer-site/`.

All customer and vendor pages use the shared root `api-config.js`. It defaults to `https://vendor-kitchen-ift.vercel.app`; set `window.IFT_API_BASE_URL` before loading that file or provide a `meta[name="ift-api-base"]` value to configure another deployment.

The customer menu shows a clearly labeled preview fallback when the API is unavailable, and disables live checkout in that mode. Order tracking polls the shared API every five seconds. The vendor dashboard also polls every five seconds.

**Backend limitation:** this repository contains only static frontend files. It does not contain the API server or database schema/provider. During integration work, the configured API hostname did not resolve, and no separate backend repository was present in the account. Live menu/order sharing, persistence, and server-side CORS therefore still require the existing backend deployment to be restored or its correct URL/source to be supplied. The frontend does not create local orders as a substitute.

For direct browser requests from GitHub Pages, the API must allow the exact origin `https://ooluwajubelo-hub.github.io` and the `GET`, `POST`, and `PATCH` methods with the `Content-Type` request header. The API server must also validate order data and persist menu, order, and status changes; frontend configuration cannot substitute for those server-side controls.
