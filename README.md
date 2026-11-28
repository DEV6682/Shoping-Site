# ShopMart — Full-Stack Shopping Mall

A complete shopping mall web app: storefront for customers, admin panel for
managing products, images and stock.

## Requirements

- Node.js 18+ (tested on Node 22)

## Run

```powershell
cd C:\Users\Ghost\shopping-mall
npm install
npm start
```

Then open:

| Page | URL |
|---|---|
| Storefront | http://localhost:3000 |
| Admin login | http://localhost:3000/admin/login.html |

**Default admin account**

- Username: `Dev`
- Password: `123`

## Features

**Storefront (customers)**
- Product grid with search, category filter and sorting
- Product images, price, stock status
- Shopping cart (persists in the browser)
- Checkout with name/email/phone/address
- Orders reserve stock automatically; overselling is blocked

**Admin panel**
- Login (JWT, 12h expiry)
- Dashboard: product count, orders, revenue, low/out-of-stock, recent orders
- Products: create / edit / delete, **upload product images**,
  **adjust quantity** inline with − / +
- Orders: view all orders, change status
  (pending → paid → shipped → delivered / cancelled)

## Tech

- Backend: Node.js + Express, JSON file storage (`data/db.json`),
  image uploads to `data/uploads/` via Multer, auth via bcryptjs + jsonwebtoken
- Frontend: vanilla HTML/CSS/JS (no build step)

## API

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | – | Log in, returns JWT |
| GET | `/api/auth/me` | user | Current user |
| GET | `/api/products` | – | List (supports `search`, `category`, `sort`) |
| GET | `/api/categories` | – | Distinct categories |
| GET | `/api/products/:id` | – | One product |
| POST | `/api/products` | admin | Create (multipart w/ `image`) |
| PUT | `/api/products/:id` | admin | Update (multipart or JSON) |
| DELETE | `/api/products/:id` | admin | Delete |
| POST | `/api/orders` | – | Place order |
| GET | `/api/orders` | admin | List orders |
| PATCH | `/api/orders/:id` | admin | Change status |
| GET | `/api/stats` | admin | Dashboard stats |

## Notes

- Data lives in `data/db.json`; delete it (with the server stopped) to reset.
  The `Dev` admin account is re-created automatically on startup.
- Uploaded images are stored in `data/uploads/`.
- Set `JWT_SECRET` and `PORT` environment variables to override defaults.
- For production, put this behind HTTPS and use a real database.
