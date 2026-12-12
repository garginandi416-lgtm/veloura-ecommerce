VELOURA - NO MONGODB VERSION

This backend stores data in server/data/db.json. It creates the sample product catalogue automatically on first start if that file is missing. If you keep the db.json file, products, registered accounts, carts and orders remain saved between restarts.

SETUP
1. Open a terminal in the server folder.
2. Run: npm install
3. Run: npm run dev
4. The API runs at http://localhost:5000.
5. In another terminal, open the client folder and run: npm install then npm run dev.
6. Open http://localhost:5173.

ADMIN SETUP
1. Register a normal account on the website.
2. Stop the backend (Ctrl+C).
3. Open server/data/db.json in VS Code.
4. Find your account inside the "users" array and change its "role" from "customer" to "admin".
5. Save the file and restart the backend. Sign out and sign in again.

IMPORTANT
- No MongoDB or .env file is required.
- Checkout is Cash on Delivery only.
- This JSON-file storage is intended for learning/local demos, not a production store or multiple concurrent server instances.
- Keep server/data/db.json private; it contains password hashes and customer/order details. Do not upload it to a public repository.
