# E-Commerce Platform

A full-stack e-commerce project organized as one repository with separate React and Express applications. The backend provides MongoDB Atlas connectivity, user authentication, product management, customer cart and wishlist APIs, and Cash on Delivery order management.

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
│   │   ├── pages/               # Storefront, account, catalog, checkout, and order screens
│   │   ├── services/            # Authentication and backend API communication
│   │   ├── utils/               # Frontend helper functions
│   │   ├── App.jsx              # Main React component
│   │   └── main.jsx             # React application entry point
│   ├── .env.example             # Frontend environment variable reference
│   └── package.json             # Frontend dependencies and scripts
├── backend/
│   ├── src/
│   │   ├── config/              # Application configuration
│   │   ├── controllers/         # HTTP request handlers for auth, products, cart, and orders
│   │   ├── middleware/          # Express middleware
│   │   ├── models/              # Mongoose user, product, cart, and order models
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
├── pages/        # Home, account, login, catalog, checkout, orders, and admin screens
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

## Checkout, orders, and Razorpay payments

Checkout and payment APIs are available only to authenticated Customers. Both payment methods use server-side cart and product data; the backend calculates prices and totals and never trusts totals supplied by the browser. Order and product/address/customer snapshots preserve checkout-time details.

MongoDB transactions require a replica set. MongoDB Atlas supports this; a standalone local MongoDB server must be configured as a replica set before checkout, payment finalization, or cancellation can run.

- **Cash on Delivery (COD):** The backend validates the cart and stock, deducts stock, saves the order with `paymentStatus: "pending"`, and clears the cart in one transaction. Payment is collected on delivery.
- **Razorpay:** The backend creates an online order using the current database prices and reserves stock transactionally. The cart remains saved while payment is pending. The server verifies Razorpay's HMAC signature and fetches the payment status from Razorpay; only a captured payment (also accepted through a valid signed webhook) marks the order paid and clears the purchased quantities from the cart. Razorpay amounts are sent in INR paise (100 paise = ₹1). A failed or dismissed payment is not treated as paid. Eligible pending/failed online orders can retry their payment. Online order cancellation is disabled until a refund flow is implemented.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/orders` | Customer | Place a COD order from the saved cart |
| `POST` | `/api/orders/razorpay` | Customer | Create/retrieve a pending Razorpay payment order |
| `POST` | `/api/orders/razorpay/verify` | Customer | Verify payment signature and server-confirmed capture |
| `POST` | `/api/orders/:id/razorpay/retry` | Customer | Retry payment for an eligible online order |
| `POST` | `/api/payments/razorpay/webhook` | Signed Razorpay webhook | Process verified capture/failure events |
| `GET` | `/api/orders/my` | Customer | List the signed-in customer's orders |
| `GET` | `/api/orders/my/:id` | Customer | View one of the customer's orders |
| `PATCH` | `/api/orders/my/:id/cancel` | Customer | Cancel an eligible order and restore stock |
| `GET` | `/api/orders/manage` | Admin, Sales Person | Search/filter and list all orders |
| `GET` | `/api/orders/manage/:id` | Admin, Sales Person | View order details |
| `PATCH` | `/api/orders/manage/:id/status` | Admin, Sales Person | Advance or cancel an order |

Customer routes require `Authorization: Bearer <token>` and only return or modify orders belonging to that Customer. Staff routes are restricted by backend role middleware. The webhook route does not use a customer token; it accepts events only when their signature matches the configured webhook secret. Customers can cancel eligible COD orders; staff can additionally cancel COD orders in `processing`. Shipped and delivered orders cannot be cancelled. COD stock is restored as part of the cancellation transaction. Online orders cannot be cancelled because this milestone does not implement refunds.

Place a COD or initial Razorpay order with a unique `Idempotency-Key` header (16-128 characters). Keep the same key when retrying the same checkout request; it returns the existing order/payment intent instead of creating another order or reserving stock twice. The server ignores any item prices or totals in the request body.

```http
POST /api/orders
Authorization: Bearer <customer-jwt>
Idempotency-Key: checkout-request-key-123456
Content-Type: application/json
```

```json
{
  "phone": "+911234567890",
  "paymentMethod": "COD",
  "deliveryAddress": {
    "line1": "12 Market Road",
    "line2": "Apartment 4B",
    "city": "Pune",
    "state": "Maharashtra",
    "postalCode": "411001",
    "country": "India"
  }
}
```

For Razorpay, use the same request shape with `"paymentMethod": "RAZORPAY"` at `POST /api/orders/razorpay`. The response contains the local order ID/number and only the public `keyId`, Razorpay `orderId`, integer `amount` in paise, and `currency`; it never includes the key secret. The browser sends the checkout callback's `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature` to `POST /api/orders/razorpay/verify`. The server compares the order ID with its saved value, verifies the HMAC using the secret key, then checks the payment with Razorpay before confirming it. The browser callback alone cannot mark an order paid.

An optional `recipientName` may also be sent; when omitted, the account name is saved as the recipient. Order items contain `productId`, `productName`, `imageUrl`, `priceAtPurchase`, `quantity`, and `subtotal`. The order also stores `orderNumber`, `customerSnapshot`, `deliveryAddress`, `subtotal`, `total`, `paymentMethod`, `paymentStatus`, payment references, stock reservation state, `status`, and timestamps.

The order workflow is `pending -> confirmed -> processing -> shipped -> delivered`; eligible COD cancellations move an order to terminal `cancelled`. Invalid or backwards transitions are rejected. Online orders cannot enter fulfillment until the payment is captured. The frontend provides Customer checkout, confirmation, order history and detail pages (including online payment retry), and staff order list/detail/status management screens.

### Configure Razorpay Test Mode

Create or update the private `backend/.env` from `backend/.env.example` and set these server-only variables using credentials from your Razorpay **Test Mode** account:

```text
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
```

Never put `RAZORPAY_KEY_SECRET` or `RAZORPAY_WEBHOOK_SECRET` in frontend code, a `VITE_` variable, or a committed environment file. The public Key ID is returned by the backend to initialize Standard Checkout.

For webhook testing, configure your Razorpay Test Mode webhook URL as:

```text
https://<your-backend-host>/api/payments/razorpay/webhook
```

Subscribe to `payment.captured` and `payment.failed`, then copy the webhook's configured signing secret into `RAZORPAY_WEBHOOK_SECRET`. The raw request body must remain intact for webhook signature verification. For local webhook testing, use Razorpay's supported webhook-forwarding/testing workflow and point it to your local backend.

To try successful and failed test payments, run the frontend and backend, use a customer account, and select Razorpay during checkout. Use the test payment methods and success/failure scenarios shown in Razorpay's current Test Mode documentation. Closing the checkout or simulating a failed payment leaves the order unpaid and the cart unchanged; a success is shown only when the backend verifies the captured payment. Actual checkout attempts require valid Test Mode credentials. This repository's automated tests mock the Razorpay SDK and do not perform live Razorpay requests or live MongoDB transactions.

Run the mock-based order API tests without connecting to MongoDB:

```powershell
cd backend
node --test test/orders.test.js
node --test test/razorpay.test.js
```

The order and Razorpay tests mock MongoDB model operations, transaction sessions, and Razorpay SDK responses. They do not prove live MongoDB transaction behavior or perform live Razorpay payments. COD orders do not need Razorpay credentials; online payments require valid Test Mode credentials.

## Local development

Run the frontend and backend in separate terminals. The frontend and backend have separate `package.json` files and dependencies. Frontend API requests should use `VITE_API_BASE_URL`; the backend allows the origin configured by `FRONTEND_URL`.

Environment files such as `.env` and `.env.local` are ignored by Git. The `.env.example` files contain safe local defaults and can be committed. Never place real credentials in an example file.

## Deployment layout

The repository is prepared for independent deployment from the same GitHub repository:

- Vercel frontend Root Directory: `frontend`
- Render backend Root Directory: `backend`

Configure deployment environment variables in each provider’s settings; do not commit deployment credentials.
