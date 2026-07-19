# Implementation Plan - BankSphere Digital Banking Web Application

We will build **BankSphere**, a modern, responsive, and premium Digital Banking Web Application. The application will simulate real-world banking operations (transfer, history, user profile, account details, admin control) and connect to a Supabase PostgreSQL database.

---

## User Review Required

> [!IMPORTANT]
> You will need to provide a **Supabase PostgreSQL Connection String** in the `.env` file for the application to connect to your database.
>
> If you don't have a Supabase project yet:
> 1. Go to [supabase.com](https://supabase.com) and create a free project.
> 2. Go to **Project Settings** -> **Database**.
> 3. Under **Connection string**, select **URI** and copy the URL (it should look like `postgresql://postgres:[password]@db.[project-id].supabase.co:5432/postgres`).
> 4. We will place this string in a `.env` file as `DATABASE_URL`.

---

## Database Schema (PostgreSQL)

We will use three main tables in Supabase:

### 1. `users`
Tracks bank customers, their account details, and current balances.
```sql
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    address TEXT,
    account_number VARCHAR(20) UNIQUE NOT NULL,
    account_type VARCHAR(50) DEFAULT 'Savings',
    balance DECIMAL(15, 2) DEFAULT 10000.00,  -- default seeded money
    status VARCHAR(20) DEFAULT 'Active',       -- 'Active' or 'Deactivated'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 2. `transactions`
Tracks all simulated peer-to-peer transfers inside BankSphere.
```sql
CREATE TABLE IF NOT EXISTS transactions (
    id SERIAL PRIMARY KEY,
    sender_account VARCHAR(20) REFERENCES users(account_number) ON DELETE SET NULL,
    receiver_account VARCHAR(20) REFERENCES users(account_number) ON DELETE SET NULL,
    amount DECIMAL(15, 2) NOT NULL,
    note VARCHAR(255),
    status VARCHAR(20) DEFAULT 'Completed',   -- 'Completed', 'Failed'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 3. `admins`
Tracks administrator accounts with full dashboard control.
```sql
CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    username VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'Admin'
);
```

---

## Proposed Changes

We will construct the application inside the `d:\miniproject` directory with the following structure:

### Backend Development (Express + Node.js)

We will configure the backend to automatically run the database migration and seed the default admin account on startup.

#### [NEW] [package.json](file:///d:/miniproject/package.json)
Contains all backend scripts and dependencies (`express`, `pg`, `bcryptjs`, `jsonwebtoken`, `dotenv`, `cors`, `morgan`). It will also serve the static frontend folder.

#### [NEW] [server.js](file:///d:/miniproject/backend/server.js)
The main server file. Configures Express middleware, serves static files from `frontend/`, initializes the DB, and registers API routes.

#### [NEW] [db.js](file:///d:/miniproject/backend/config/db.js)
Initializes the PostgreSQL pool using `pg` and handles connection testing.

#### [NEW] [dbInit.js](file:///d:/miniproject/backend/database/dbInit.js)
Contains the SQL queries to create the tables if they don't exist and seeds the default admin user:
- Admin Email: `smitbheda07@gmail.com`
- Admin Password: `Smit@7434` (hashed using bcrypt)

#### [NEW] [authMiddleware.js](file:///d:/miniproject/backend/middleware/authMiddleware.js)
Verifies JWT tokens for protected routes and extracts user/admin info.

#### [NEW] [controllers](file:///d:/miniproject/backend/controllers/)
- `authController.js`: Registration, Login, and Password management.
- `userController.js`: Fetching and updating user profiles.
- `accountController.js`: Retrieval of user account numbers, IFSC codes, balances, etc.
- `transferController.js`: Secure transaction processing using SQL Transactions (`BEGIN`, `COMMIT`, `ROLLBACK`) to perform deduct/add balance and log transfer notes.
- `transactionController.js`: Fetching and filtering user transaction history.
- `adminController.js`: Admin login, statistics compilation, user management, and transaction viewing.

#### [NEW] [routes](file:///d:/miniproject/backend/routes/)
Exposes the required REST endpoints:
- Auth: `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`
- User Profile: `/api/user/profile` (GET, PUT)
- Account details: `/api/account` (GET)
- Transfer funds: `/api/transfer` (POST)
- Transactions: `/api/transactions` (GET)
- Admin controls: `/api/admin/login`, `/api/admin/users`, `/api/admin/users/:id` (PUT, DELETE), `/api/admin/transactions` (GET)

---

### Frontend Development (HTML5, Vanilla CSS, JS)

We will use custom CSS elements representing Material Design 3 (Material You): rounded corners, pill-shaped buttons, glassmorphic dashboards, deep secondary shadows, custom toast alerts, and interactive Chart.js widgets.

#### [NEW] [Frontend Page Core Files](file:///d:/miniproject/frontend/)
- `index.html`: Public landing page showcasing BankSphere features and login entry points.
- `login.html` & `register.html`: Glassmorphic authentication forms.
- `dashboard.html`: Account overview, last 5 transactions, statistics graphs, and quick actions.
- `account.html`: Full details of the bank account (IFSC, Branch, Open Date, Balance).
- `transfer.html`: Transfer money form with real-time feedback.
- `transactions.html`: Paginated and searchable ledger of transfers.
- `profile.html`: Profile management with security credentials update.

#### [NEW] [Admin Frontend Files](file:///d:/miniproject/frontend/admin/)
- `login.html`: Admin authentication page.
- `dashboard.html`: Analytics dashboard displaying aggregate charts (Total Users, Transfers).
- `users.html`: Grid of customers with edit, deactivate, and delete actions.
- `transactions.html`: Global transaction audit log with details modal.

#### [NEW] [Stylesheets (Vanilla CSS)](file:///d:/miniproject/frontend/css/)
- `style.css`: Base styles (variables, body layout, inputs, buttons, glassmorphic classes, toast notification system).
- `auth.css`: Auth specific styling for login/register.
- `dashboard.css`: Customer/Admin dashboard sidebar structure, stats cards, table stylings.
- `admin.css`: Admin specific UI styles.

#### [NEW] [Frontend Logic (JS)](file:///d:/miniproject/frontend/js/)
- `api.js`: Unified HTTP client utilizing the Fetch API, managing JWT headers, global error handling, and loader controls.
- `auth.js`: Handles customer login, registration, and logout flows.
- `dashboard.js`: Injects user stats, fetches recent transactions, and draws balance history charts using Chart.js.
- `account.js`: Loads account metadata.
- `transfer.js`: Manages recipient search and transfer validation.
- `transactions.js`: Fetches history, implements query searching, and displays transaction details modal.
- `profile.js`: Loads user details, manages profile edit form, and password changing.
- `admin.js`: Powers the administrative dashboard, user editing, status toggling, and audits.

---

## Verification Plan

### Automated & Manual Verification
1. **Database Connection Verification**: Start server, confirm tables are automatically created on Supabase. Verify the default admin account is seeded.
2. **User Flow Testing**:
   - Register a new user (`Alice`). Confirm account is generated and has $10,000 initial balance.
   - Register a second user (`Bob`).
   - Log in as `Alice` and transfer $1,500 to `Bob`'s account.
   - Verify transaction logs, account deductions, and additions.
   - Search transactions by name, amount, or notes.
3. **Security Audits**:
   - Access `/dashboard.html` without logging in (should redirect to login).
   - Attempt to call `/api/transfer` without a JWT token (should return 401 Unauthorized).
4. **Admin Flow Testing**:
   - Log in with `smitbheda07@gmail.com` / `Smit@7434`.
   - Deactivate `Alice`. Attempt to log in as `Alice` (should fail due to account status).
   - View aggregated transaction sums and count charts.
