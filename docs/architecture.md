# First Slice architecture

React 18 and TypeScript render the Vite application in web/src. The browser calls the same-origin Express API in src/api.ts. Node.js 22 serves the built frontend from src/server.ts. Prisma connects to PostgreSQL. Docker Compose starts PostgreSQL and the application, and the container applies migrations and the repeatable seed before starting. GitHub Actions runs checks and builds the image. Render uses the Dockerfile with a separately configured DATABASE_URL.

## Data

- Company has many Outlets.
- Brand and Base are connected through BrandBase. Base.name is unique, and the seed links one Veg Mini record to the three brands.
- OutletBaseStatus uses the outlet/base pair as its primary key. Updating HSR does not update Whitefield.
- User has one role, Operator or Administrator, and many Sessions. A session stores a hashed JWT identifier and expiry. Email challenges hold keyed code hashes and expire after ten minutes.

Registration verifies email before assigning Operator and creating a session. Password recovery verifies an emailed code and revokes existing sessions after changing the password. Login uses salted scrypt password verification. JWTs are verified against the signing secret, issuer, audience, expiry and revocable database session. Cookies are HttpOnly and SameSite Strict, and Secure by default in production. Role changes require an authenticated administrator and cannot change the caller's own role. The existing legacy role migration converts pending users to Operators without changing administrators.

The public registration policy and shared workspace are explicitly approved for this slice. Company records do not yet provide tenant isolation. Do not deploy this as a multi-company production service before the held isolation work is approved and implemented. Production requires HTTPS, secure database credentials, backups and restore verification, monitoring, and a reviewed access policy.

## API

Public routes include health, registration and login. The BRD login address is POST /api/v1/auth/login. POST /api/v1/login remains compatible. Session, logout, companies, outlets, Veg Mini and outlet availability require a valid session. Account listing and role changes additionally require Administrator. The remaining fixed BRD routes are held, as recorded in traceability.md.

## Visual assets

The brand symbols and text treatments are original provisional designs. Obtain official client assets and approval before presenting them as official.

Editorial photographs are illustrative and do not establish a dish recipe or brand endorsement.

- Paneer curry photograph by [Kalyani Akella](https://unsplash.com/photos/a-metal-bowl-filled-with-food-next-to-a-bowl-of-rice-vgTntT8PmIM), displayed on the dashboard.
- Thali photograph by [Zoshua Colah](https://unsplash.com/photos/indian-thalis-with-rice-and-a-variety-of-dishes-adzbTddUg68), displayed on authentication screens.
- Both are used under the [Unsplash License](https://unsplash.com/license). Images were resized and compressed for the application.
