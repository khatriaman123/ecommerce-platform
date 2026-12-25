# E-Commerce Platform

A full-stack e-commerce project organized as one repository with separate React and Express applications. The backend provides MongoDB Atlas connectivity, user authentication, product management, and customer cart and wishlist APIs.

## Technology stack

- Frontend: React, Vite, JavaScript, CSS
- Backend: Node.js, Express, MongoDB Atlas, Mongoose, bcrypt, JWT, JavaScript ES modules
- Development tools: npm, Nodemon, ESLint

## Folder structure

```text
ecommerce-platform/
├── frontend/
│   ├── public/                 # Static files served as-is
│   ├── src/
│   │   ├── assets/             # Imported images and other assets
│   │   ├── components/         # Reusable interface components
│   │   ├── context/             # Authentication state provider
│   │   ├── hooks/               # Reusable React hooks
│   │   ├── pages/               # Storefront, account, catalog, and admin screens
│   │   ├── services/            # Authentication and product API communication
│   │   ├── utils/               # Frontend helper functions
│   │   ├── App.jsx              # Main React component
│   │   └── main.jsx             # React application entry point
│   ├── .env.example             # Frontend environment variable reference
│   └── package.json             # Frontend dependencies and scripts
├── backend/
│   ├── src/
│   │   ├── config/              # Application configuration
│   │   ├── controllers/         # HTTP request handlers
│   │   ├── middleware/          # Express middleware
│   │   ├── models/              # Mongoose database models
│   │   ├── routes/              # REST API route definitions
│   │   ├── services/            # Business logic and integrations
│   │   ├── utils/               # Backend validation and helper functions
│   │   ├── app.js               # Express app configuration
│   │   └── server.js            # Loads environment and starts the server
│   ├── .env.example             # Backend environment variable reference
│   └── package.json             # Backend dependencies and scripts
├── .env.example                 # Combined local environment reference
├── .gitignore                   # Excludes secrets and generated files
└── README.md
```

## Prerequisites

- Node.js 20 or newer
- npm (included with Node.js)

## Frontend setup

In a terminal:

```powershell
cd frontend
npm install
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

Vite prints the local development URL (normally `http://localhost:5173`). The `VITE_API_BASE_URL` variable is the base URL reserved for frontend API calls. Vite exposes `VITE_` variables in browser code, so never put secrets in them.

The frontend environment example sets `VITE_API_BASE_URL=http://localhost:5000/api`. Keep any real frontend environment values in the ignored `frontend/.env.local`; never put passwords, JWT secrets, MongoDB credentials, or other backend secrets in a `VITE_` variable.

Frontend folders:

```text
frontend/src/
├── assets/       # Images and other imported assets
├── components/   # Shared layout and reusable UI
├── context/      # Shared React state when needed
├── hooks/        # Reusable React hooks
├── pages/        # Home, account, login, catalog, product, and admin screens
├── services/     # API configuration and backend API calls
└── utils/        # Small frontend helpers
```

## Backend setup

In a second terminal, from the repository root:

```powershell
cd backend
npm install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

The backend listens on `http://localhost:5000` by default. Nodemon restarts it when source files change. Set `MONGODB_URI`, `JWT_SECRET` (at least 32 characters), and `JWT_EXPIRES_IN` in `backend/.env`; `PORT` and `FRONTEND_URL` can also be changed there. Keep this file private and never use real values in `.env.example`.

Check that the backend is running by opening `http://localhost:5000/api/health` or running:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

The endpoint returns a small JSON response with the backend status.

## Authentication API

All authentication routes are prefixed with `/api/auth`.

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/register` | Create a customer account |
| `POST` | `/login` | Verify credentials and return a JWT |
| `GET` | `/me` | Return the authenticated user's safe profile |

Example registration request:

```json
{
  "fullName": "Taylor Example",
  "email": "taylor@example.com",
  "password": "a-unique-password"
}
```

Public registration always assigns the `Customer` role and does not accept a role assignment from request input. Passwords are hashed with bcrypt; neither plaintext passwords nor password hashes are returned. Login attempts are rate-limited. Send the login token to `/api/auth/me` using `Authorization: Bearer <token>`.

Protected routes use JWT authentication middleware. Role authorization middleware supports `Admin`, `Sales Person`, and `Customer`; there is no public Admin registration endpoint.

The frontend connects to these endpoints through `VITE_API_BASE_URL`. Registration sends only `fullName`, `email`, and `password`; the server assigns the `Customer` role. Login stores the returned JWT in browser `localStorage`, then the frontend sends it as a Bearer token when it calls `/api/auth/me`. A `401` response clears the saved session. The minimal `/account` page is protected and displays the profile returned by the backend. The Forgot Password page remains a demo and does not send email.

`localStorage` is accessible to JavaScript running on the page, so an XSS vulnerability could expose the saved token. This is a practical match for the current Bearer-token API, not the strongest possible session-storage design. Avoid injecting untrusted HTML, keep dependencies updated, and deploy with a strong Content Security Policy. Moving to `HttpOnly`, `Secure`, `SameSite` cookies would require a coordinated backend/API change and is not part of this milestone.

## Product API

Product routes use the `/api/products` prefix. Public listing and detail endpoints return active products only. Product prices are numeric INR amounts; image URLs must use HTTPS. Product slugs are generated from product names and must be unique.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/products` | Public | List active products |
| `GET` | `/api/products/:id` | Public | Get one active product |
| `GET` | `/api/products/admin` | Admin | List active and inactive products |
| `POST` | `/api/products` | Admin | Create a product |
| `PUT` | `/api/products/:id` | Admin | Replace product details |
| `DELETE` | `/api/products/:id` | Admin | Deactivate a product |

Use the login JWT with `Authorization: Bearer <token>` for Admin routes. The backend checks the user role; hiding Admin controls in the frontend is only a usability measure and does not replace server authorization. Customers and Sales Person accounts receive `403` for Admin operations.

`GET /api/products` accepts `page`, `limit` (up to 100), `search`, `category`, and `sort` (`newest`, `price_asc`, or `price_desc`). Search uses product-name terms. Responses include `products` and pagination details. The Admin list accepts the same filters and `status=all|active|inactive`.

Create and update requests use this shape (the `isActive` field is optional on creation and defaults to `true`):

```json
{
  "name": "Studio Wireless Headphones",
  "description": "Comfortable wireless headphones for everyday listening.",
  "price": 7499,
  "category": "Electronics",
  "imageUrl": "https://example.com/headphones.jpg",
  "stockQuantity": 24,
  "isActive": true
}
```

Products include `id`, `name`, generated `slug`, `description`, `price`, `category`, `imageUrl`, `stockQuantity`, `isActive`, and timestamps. Delete is a soft delete: it marks the item inactive so it disappears from the public catalog while preserving its record.

The frontend catalog uses the configured `VITE_API_BASE_URL`. Add product-management environment values only in each service's private environment settings; no product image hosting credentials are needed for this URL-based milestone.

Run the mock-based product API tests without connecting to MongoDB:

```powershell
cd backend
node --test test/products.test.js
```

The complete backend test suite also runs the authentication tests, which connect to the configured MongoDB database and clean up their test users:

```powershell
cd backend
npm test
```

## Shopping cart and wishlist API

Cart and wishlist data is stored in MongoDB for each signed-in Customer account. There is no guest-cart storage. All routes require `Authorization: Bearer <token>` and the backend verifies the account has the `Customer` role; Admin and Sales Person accounts cannot access these endpoints.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/cart` | Get the customer's cart and server-calculated totals |
| `POST` | `/api/cart/items` | Add a product or increase its cart quantity |
| `PATCH` | `/api/cart/items/:productId` | Set a cart item's quantity |
| `DELETE` | `/api/cart/items/:productId` | Remove a product from the cart |
| `DELETE` | `/api/cart` | Clear the cart |
| `GET` | `/api/wishlist` | Get the customer's wishlist |
| `POST` | `/api/wishlist/items` | Add an active product to the wishlist |
| `DELETE` | `/api/wishlist/items/:productId` | Remove a product from the wishlist |

Add a cart item with a product ID and an optional positive whole-number quantity (defaults to `1`):

```json
{
  "productId": "65a1b2c3d4e5f67890123456",
  "quantity": 2
}
```

Update a cart item's quantity with `{"quantity": 3}`. The backend checks that the product is active and the requested quantity does not exceed current stock. Cart line prices and totals are calculated from the current product records; prices sent by a client are ignored. The cart does not reserve stock. If a product is deactivated or its stock falls below the saved quantity, the cart marks that line unavailable and excludes it from the subtotal. Remove deactivated products; reduce quantities when active products have less stock.

Add a wishlist item with `{"productId": "65a1b2c3d4e5f67890123456"}`. Repeated requests do not create duplicate entries. A product must exist and be active when added. Items are stored by product reference, and the API returns current product details. The frontend cart and wishlist pages load this saved data after login and after refresh; signing out does not delete it.

Run the cart and wishlist API tests without connecting to MongoDB:

```powershell
cd backend
node --test test/cart-wishlist.test.js test/products.test.js
```

## Local development

Run the frontend and backend in separate terminals. The frontend and backend have separate `package.json` files and dependencies. Frontend API requests should use `VITE_API_BASE_URL`; the backend allows the origin configured by `FRONTEND_URL`.

Environment files such as `.env` and `.env.local` are ignored by Git. The `.env.example` files contain safe local defaults and can be committed. Never place real credentials in an example file.

## Deployment layout

The repository is prepared for independent deployment from the same GitHub repository:

- Vercel frontend Root Directory: `frontend`
- Render backend Root Directory: `backend`

Configure deployment environment variables in each provider’s settings; do not commit deployment credentials.
