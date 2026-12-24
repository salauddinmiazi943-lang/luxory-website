# eshop. multi-vendor storefront

A bilingual (English/Bangla) electronics storefront built with Next.js App Router, TypeScript, Tailwind CSS, MongoDB/Mongoose, JWT cookies and Cloudinary. Next.js route handlers provide the API.

## Requirements

- Node.js 20.9 or newer and npm
- MongoDB Atlas database
- Cloudinary account
- Optional LibreTranslate-compatible translation endpoint

## Local setup

1. Install packages: `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values. Keep `.env.local` private; it is ignored by git.
3. Configure the database, image uploader and (optionally) translation service described below.
4. Create the first admin and sample catalog: `npm run seed`
5. Start the app: `npm run dev`, then open `http://localhost:3000`

### Environment variables

| Variable | Purpose |
| --- | --- |
| `MONGO_USER` | MongoDB Atlas database username |
| `MONGO_PASS` | MongoDB Atlas database user's password |
| `JWT_SECRET` | Random signing key of at least 32 characters |
| `BULKSMSBD_API_KEY` | Optional server-only BulkSMSBD API key; an admin-managed encrypted key can override it |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret; server only |
| `TRANSLATE_API_URL` | Optional LibreTranslate-compatible `/translate` endpoint |
| `SUPER_ADMIN_NAME` | Name for the initial super-admin |
| `SUPER_ADMIN_EMAIL` | Email for the initial super-admin |
| `SUPER_ADMIN_PASSWORD` | Initial super-admin password (12+ characters) |
| `NEXT_PUBLIC_SITE_URL` | HTTPS production URL used for metadata, sitemap links and product contact links |
| `WHATSAPP_BUSINESS_NUMBER` | Default international WhatsApp number (digits only); admins can update it in WhatsApp Settings |
| `NEXT_PUBLIC_MESSENGER_URL` | Messenger contact link shown with product contact options |
| `VENDOR_PRODUCTS_REQUIRE_APPROVAL` | Set to `false` to publish vendor product edits immediately; defaults to approval required |

Set `NEXT_PUBLIC_SITE_URL` in the production deployment to the site's canonical HTTPS origin (for example, `https://shop.example.com`, with no path). Without it, production indexing is intentionally disabled and the sitemap is empty.

Configure Atlas network access for the app host and use a database user with only the permissions the app needs. The connection uses the current `cluster0.gk9hloq.mongodb.net` shard hosts directly to avoid SRV DNS lookups; if you replace the Atlas cluster, update its shard hosts and replica-set name in `src/lib/db.ts`. The seed command uses values from `.env.local` and creates the initial admin only when the email is not already present; it does not overwrite existing credentials.

### Cloudinary uploads

All category, banner, product, and vendor-document uploads use signed Cloudinary uploads. The server signs short-lived upload parameters; browser code sends the actual file directly to Cloudinary. Images are limited to JPEG, PNG and WebP, and vendor files also accept PDF. Configure Cloudinary credentials only in `.env.local`; never expose the API secret to the browser.

### Translation

When `TRANSLATE_API_URL` is set, the app sends English text to a LibreTranslate-compatible endpoint with `{ "q": "...", "source": "en", "target": "bn", "format": "text" }`. The endpoint must return a `translatedText` string. If it is unset, unavailable, times out, or returns an unusable response, the English text is saved as the Bangla fallback. Admins can update the stored English and Bangla fields independently.

### SMS OTP checkout

Set `BULKSMSBD_API_KEY` in the private `.env.local` / deployment environment, then open **Admin → SMS Settings** to enter the BulkSMSBD sender ID and OTP message template (`{otp}` is replaced by the six-digit code). Admins can also enable a separate order-confirmation SMS and edit its template (`{orderNumber}` and `{total}` are replaced when an admin confirms an order). Admins can provide an API key in that page; admin-entered keys are encrypted in MongoDB using `JWT_SECRET`, never returned to the browser, and take precedence over the environment key. Keep `JWT_SECRET` stable while an encrypted admin key is stored. SMS OTP and order-confirmation SMS are independently disabled until enabled in settings. Once OTP is enabled, checkout requires verification before creating an order; codes expire after five minutes, and each number is limited to one OTP per 60 seconds and five OTPs per Bangladesh calendar day.

### Delivery assignment and live tracking

Admins with booking-management permission can assign eligible shipped orders to active delivery staff from Customer Orders. Delivery staff use their normal account credentials; signing in redirects them to `/delivery`, where they can review assigned orders, start delivery, and complete or report a failed attempt. Completing delivery updates the order status through the existing order workflow.

The order address's coordinates use the customer's optional one-time location when provided; otherwise the server attempts a key-free lookup with OpenStreetMap's public Nominatim service. This sends the entered delivery address to that service. If lookup fails or finds no result, checkout still succeeds and the map marks the order as missing coordinates. The map uses OpenStreetMap tiles and displays required attribution.

After delivery staff sign in, the browser asks for location permission; if granted, it sends the latest location about every 10 seconds while the dashboard is open. Sharing stops when staff stop it, navigate away, or sign out. Admins with booking-management permission can view recent staff positions and assigned order destinations in Customer Orders. Location access requires HTTPS in production; inactive positions stop appearing after 45 seconds without an update.

## Features

- Responsive landing page, product search/listing, category pages and product detail
- Admin-managed homepage promotions and product contact settings
- Product WhatsApp and Messenger links with prefilled product details and a WhatsApp Web fallback
- Production-only canonical metadata, robots rules and a database-backed product/category sitemap
- Local-storage cart with authenticated customer cart synchronization
- COD checkout, SMS-verified phone numbers when enabled, stock validation/reservation, customer order history, and status flow
- Customer signup/login and role-specific admin/vendor dashboards
- Permission-checked category, banner, product, featured-product, booking, vendor-application and contact-message APIs
- Vendor applications, Cloudinary document uploads, approval and account activation/creation
- English/Bangla dictionaries for interface text and stored bilingual catalog fields
- Zod request validation, password hashing with bcrypt, signed HTTP-only session cookies, API rate limits and permission enforcement on the server

## API route groups

- `/api/auth/*`: register, login, logout and current session
- `/api/products`, `/api/categories`, `/api/banners`: public catalog reads and permission-protected management
- `/api/cart`, `/api/orders`: customer cart sync and orders; vendors see orders containing their items
- `/api/checkout/otp/*`: checkout SMS OTP sending and verification
- `/api/admin/sms-settings`: permission-protected SMS OTP settings
- `/api/vendor-applications`, `/api/contact`: public forms with protected admin views/decisions
- `/api/admin/*`: summary and super-admin-only sub-admin management
- `/api/upload/signature`: restricted Cloudinary upload signatures

## Verification

Run `npm run lint` and `npm run build`.

## Deploying to Vercel

Import the repository into Vercel, configure all required environment variables in project settings (including the super-admin seed credentials), and deploy. Configure Atlas Network Access and Cloudinary upload settings for the deployed domain. Run `npm run seed` from a trusted environment connected to the production database before enabling the storefront. Do not copy `.env.local` into the repository.
