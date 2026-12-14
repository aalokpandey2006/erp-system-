# Inventory Manager — WorkSync Enterprise

A role-based, mobile-responsive operations, inventory, delivery tracking, payroll, and field-worker QR check-in web application built with vanilla HTML, CSS, JavaScript, and Firebase Cloud Firestore.

> **Live Demo:** `[https://aalokpandey2006.github.io/erp-system-/index.html](https://aalokpandey2006.github.io/erp-system-/index.html)`

---

## Key Features

### 1. Client & Delivery Order Management (`Out for Delivery`)
- Manage active and completed client orders with category badges, product photos, quantities, client/purchaser details, and assigned delivery personnel.
- Interactive row reordering (`moveUp` / `moveDown`), inline priority controls (`Low`, `Medium`, `High`), live filtering, and delivery completion actions that decrement warehouse `outForDelivery` and `stockRemaining` counts via Firestore `FieldValue.increment`.
- Live sticky stock-level strip summarizing warehouse quantities across product lines.

### 2. Warehouse Inventory Tracking (`Warehouse`)
- Dedicated category cards for **Floor Cleaner**, **Bathroom Cleaner**, **Dishwasher**, **Phenyl**, **Glass Cleaner**, and **Handwash**.
- Editable metrics for `rawMaterialsOrdered`, `rawMaterialsInInventory`, `productionRatePerDay`, `estimatedClearanceDate`, `minimumStock` thresholds, `stockRemaining`, and `outForDelivery`.
- Low-stock and delayed-clearance alert badge panel (`Alerts`) synced to user notification preferences.

### 3. Team Performance Hub, Task Priority & Wages (`Task Tracker` & `Wages Dashboard`)
- Multi-member monthly task matrix arranged by team member columns (`tracker_members`) and daily rows (`tracker_tasks`).
- Task filtering by day ranges (`All Days`, `1st–15th`, `16th–End`), member search, category-based wage calculation (`production`, `delivery`, `meeting`, `others`), Recent Logs, Top Performers list, and a separate all-time earned/paid/due table in the Wages Dashboard.
- Task priority and status badges integrated across order queues and member task logs.

### 4. Role-Based Admin Panel, QR Sandbox & Member Payment Ledger
- **Member Payments & Settlement Ledger (`Member Payments`):** Atomic per-member Firestore ledger (`member_transactions` + `member_payment_totals`) tracking all-time Wages Due, Loans Due, Expenses Due, mixed/business-funded cost tracking, oldest-first item clearance, linked reversals, and strict Admin (view-only) vs. Super Admin (record/reverse) access.
- **User Role & Alert Routing (`Admin Panel` / `Users`):** View registered users and assign roles (`user`, `admin`, `super_admin`) and notification preferences from Super Admin accounts (`script.js`).
- **Live Camera QR Scanner (`#adminScannerDrawer`):** Uses low-level `Html5Qrcode` (`{ facingMode: 'environment' }`) with no image/gallery upload picker, enforcing high-accuracy GPS (`maximumAge: 0`, 15-second freshness window) and Haversine geofence radius validation (`PROD_*` for production, `DELIV_*` for dispatch; the Super Admin Geofence Setup card `#geofenceSetupCard` is temporarily commented out while focusing on the payment ledger).
- **Printable Physical Labels & 7-Column QR Calendar:** Generates green (`PROD_*`) and blue (`DELIV_*`) printable QR code cards via `qrcode-generator`, tracks `IN_PROGRESS` → `COMPLETED` worker shifts with a 5-second double-scan guard, and renders a monthly production/dispatch calendar strictly in an isolated `localStorage` sandbox (`worksync_qr_sandbox_v1`) so live Firestore data is untouched during testing.

### 5. Authentication Pages (`login.html` & `register.html`)
- Standalone dark-themed login and registration views featuring password visibility toggles, password length (`>= 6` characters) and confirmation validation, and automatic session redirection when `currentUser` is present in `localStorage`.
- Assigns `super_admin` to the first registered account in Firestore `users` when no Super Admin exists yet, defaulting subsequent accounts to `user`.
- *Prototype note:* Authentication checks Firestore `users` documents directly on the client rather than Firebase Auth JWT sessions; deploy with Firebase Authentication and server-verified [firestore.rules](firestore.rules) before production use.

### 6. AI Chatbot Assistant Module (`chatbot.js`)
- `WorkSyncChatbot` (`ChatbotTools` and `GeminiCloudFunction`) provides natural-language task parsing and command execution against delivery orders, warehouse metrics, and work hours using Google's Gemini Generative Language API (`/apikey` configuration and confirmation cards for destructive actions), styled under `.chatbot-*` rules in `style.css`.
- *Integration status:* Kept modular inside `chatbot.js` and currently disabled by default in `index.html`; include `<script src="chatbot.js"></script>` after `<script src="script.js"></script>` in `index.html` to enable the floating assistant button.

---

## Tech Stack

- **Frontend:** Semantic HTML5, Modular CSS3 (`style.css`, `worksync-theme.css`), Vanilla JavaScript (`ES6+`), Google Fonts (`Inter`, `Newsreader`)
- **Backend / Persistence:** Firebase Web Compat SDK `10.8.0` (`firebase-app-compat.js`, `firebase-firestore-compat.js`) + browser `localStorage`
- **PWA & Utilities:** Web App Manifest (`manifest.json`), Service Worker (`sw.js`), `html5-qrcode@2.3.8`, `qrcode-generator@1.4.4`
- **Optional AI Engine:** Gemini API (`generativelanguage.googleapis.com`) in `chatbot.js`

---

## Folder Structure

```text
erp-system-/
├── assets/                     # Screenshots & static showcase media
│   └── .gitkeep
├── index.html                  # Main authenticated operations dashboard
├── login.html                  # User login page
├── register.html               # User registration page
├── style.css                   # Base layout, tables, modals, auth & chatbot styles
├── worksync-theme.css          # WorkSync theme tokens, Member Payments, Pay Roll & mobile styles
├── script.js                   # Core SPA routing, Firestore CRUD, payroll & QR sandbox
├── auth.js                     # Shared login & registration handler with attempt throttling
├── chatbot.js                  # Optional Gemini AI Operations Assistant module
├── manifest.json               # PWA manifest for standalone mobile install
├── sw.js                       # Root-scoped offline shell Service Worker cache
├── icon.svg                    # App & touch icon
├── firestore.rules             # Reference Firestore Security Rules baseline
├── LICENSE                     # MIT License
└── README.md                   # Project documentation
```

---

## How Local Storage & Client-Side State Work

All browser state persists on the client via `localStorage` alongside real-time Firestore listeners (`onSnapshot`) in `script.js`:

| Storage Key | Used In | Purpose |
| :--- | :--- | :--- |
| `currentUser` | `index.html`, `login.html`, `register.html`, `script.js`, `chatbot.js` | Stores the active username session for route guards (`checkAuth`), role lookup (`checkUserRole`), and sidebar/audit attribution. |
| `worksync_qr_sandbox_v1` | `script.js` | Stores disconnected QR scanner demo state (`inventory`, `geofences`, `production_tasks`, and `logs`) completely offline from Firestore. |
| `worksync_worker` / `worksync_pin` | `script.js` | Persists the operator's active scanner name and 4-digit PIN locally on the device. |
| `worksync_sandbox_role_preview` | `script.js` | Lets a verified Super Admin test `admin`/`user` UI permissions locally without editing Firestore role documents. |
| `worksync_gemini_api_key` / `worksync_ai_chat_history` | `chatbot.js` | Stores the user's Gemini API key (`/apikey ...`) and chatbot configuration locally in the browser. |

---

## Screenshots

Drop PNG screenshots into the [`assets/`](assets/) folder using the filenames below to preview the UI here:

### Dashboard & Client Delivery View
![Client Delivery Dashboard](assets/dashboard-overview.png)

### Team Performance Hub & Task Priority View
![Task Tracker & Priority Grid](assets/task-tracker-priority.png)

### Mobile QR Check-In & Super Admin Geofence Setup
![QR Scanner & Geofence Setup](assets/qr-geofence-scanner.png)

### Authentication Pages (`login.html` / `register.html`)
![Login Screen](assets/auth-login.png)

---

## Local Setup

Because all frontend dependencies load via CDN and browser ES/script tags, no build step or package manager is required:

1. Clone or download this repository.
2. Serve the root folder with any static file server (recommended so Service Worker `sw.js` and browser geolocation work cleanly):
   ```bash
   npx serve .
   # or
   python -m http.server 8080
   ```
3. Open `http://localhost:8080/register.html` to create the initial Super Admin account, or sign in at `http://localhost:8080/login.html`.

---

## License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.
