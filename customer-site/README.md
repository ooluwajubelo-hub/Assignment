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

The site expects the live kitchen API at `https://vendor-kitchen-ift.vercel.app`. While that API is unavailable, the menu page shows a clearly labeled preview fallback and disables live checkout.
