# System Architecture: Event-Sourced FinTech Ledger (CQRS + OCC)

## 1. Project Overview
Build a Core Banking / Ledger system utilizing Event Sourcing, CQRS, and Optimistic Concurrency Control (OCC). All financial mutations are stored as immutable, append-only events. The current balance is derived from replaying events, and a separate Read Model provides O(1) balance lookups. The frontend communicates with the backend exclusively via REST APIs.

## 2. Directory Structure
The project MUST be strictly divided into two root directories:
- `/frontend` (Vanilla HTML/JS)
- `/backend` (NestJS API)
- Root level should contain the `docker-compose.yml`

## 3. Tech Stack
- **Frontend:** HTML, CSS, Vanilla JS
- **Backend:** NestJS, `@nestjs/typeorm`
- **Database:** MySQL
- **Infrastructure:** Docker Compose

## 4. Database Schema (MySQL)

### Table 1: `account_info` (Master Data)
- `account_id` (PK, VARCHAR or UUID)
- `name` (VARCHAR)
- `address` (TEXT)
- `phone` (VARCHAR)
- `created_at` (Timestamp, default CURRENT_TIMESTAMP)
- `updated_at` (Timestamp, default CURRENT_TIMESTAMP on update)

### Table 2: `account_events` (The Event Store — Append Only, NO UPDATE, NO DELETE)
- `id` (PK, Auto Increment)
- `account_id` (VARCHAR, FK to `account_info`)
- `version` (INT, NOT NULL) — incremental per account (1, 2, 3…)
- `event_type` (Enum: 'CREDIT', 'DEBIT')
- `amount` (Decimal) — always positive; sign is determined by `event_type`
- `created_at` (Timestamp)
- **UNIQUE CONSTRAINT on (`account_id`, `version`)** — This is the backbone of OCC

### Table 3: `account_balances` (The Read Model — CQRS Projection)
- `account_id` (PK, FK to `account_info`)
- `current_balance` (Decimal)
- `last_version` (INT) — tracks which event version has been projected
- `last_updated_at` (Timestamp)

## 5. Optimistic Concurrency Control (OCC) — How It Works

### The Flow (per request):

```
Step 1: READ current state
   → SELECT MAX(version) AS current_version FROM account_events WHERE account_id = ?
   → SELECT SUM(CASE WHEN event_type='CREDIT' THEN amount ELSE -amount END) AS balance
     FROM account_events WHERE account_id = ?

Step 2: VALIDATE business rules
   → If event_type = 'DEBIT' and balance < amount → reject with "Insufficient funds"

Step 3: WRITE with expected version
   → INSERT INTO account_events (account_id, version, event_type, amount)
     VALUES (?, current_version + 1, ?, ?)

Step 4: Handle the outcome
   → SUCCESS: The insert went through. Return 200 with the new event.
   → DUPLICATE KEY ERROR (ER_DUP_ENTRY): Another request beat us.
     For now, return 409 Conflict to the client.
     (Retry mechanism will be added later.)
```

### Why This Works:
- Two concurrent requests both read `version: 5` and both try to insert `version: 6`
- The `UNIQUE(account_id, version)` constraint guarantees only ONE wins
- The loser gets a duplicate key error — no data corruption, no negative balances
- No database locks needed — this is "optimistic" because we assume no conflict and handle it if one occurs

## 6. Request ID & Logging System

### Backend Request ID Middleware
Create a NestJS middleware (`RequestIdMiddleware`) that:
1. **Before handler:** Generates a UUID v4 as `request-id` and attaches it to the request object (e.g., `req.requestId`).
2. **After handler:** Sets `X-Request-Id` response header with the generated UUID.

### Backend Logging
Create a `LoggerService` (or use a wrapper) where **every log line** includes the `request-id`. Format:
```
[2026-07-07T16:00:00.000Z] [req-id: a1b2c3d4] [TransferService] Reading current state for account ACC-001...
[2026-07-07T16:00:00.005Z] [req-id: a1b2c3d4] [TransferService] Current version: 5, balance: 100
[2026-07-07T16:00:00.010Z] [req-id: a1b2c3d4] [TransferService] Attempting INSERT version 6...
[2026-07-07T16:00:00.015Z] [req-id: a1b2c3d4] [TransferService] SUCCESS — version 6 saved.
```

The `request-id` MUST appear in logs for:
- Incoming request received (method, path, body)
- Each OCC step (read state, delay, validate, insert attempt, result)
- Response sent (status code, duration)

### Frontend Request ID Tracking
The FE MUST read the `X-Request-Id` header from every API response and display it in the debug log panel (see Section 8).

## 7. Workflows

### A. The Write Path (Command — POST /transfer)
1. **FE:** User submits a transfer request via HTTP POST (`account_id`, `amount`, `event_type`).
2. **BE (Middleware):** Generates `request-id` (UUID), attaches to request context.
3. **BE:** Logs `[req-id: xxx] Incoming POST /transfer`. Reads current state from `account_events` (latest version + computed balance).
4. **BE:** ⏳ If `ARTIFICIAL_DELAY_MS` env var is set, sleep for that duration (for testing OCC).
5. **BE:** Validates (sufficient balance for DEBIT).
6. **BE:** Attempts INSERT with `version = current_version + 1`.
7. **BE:** If duplicate key error → return `409 Conflict` with body `{ error: "VERSION_CONFLICT", message: "Another transaction was processed first. Please retry.", conflictVersion: <version>, requestId: <request-id> }`.
8. **BE:** If success → update `account_balances` (Read Model) → return `200 OK` with event details and `requestId`.
9. **BE (Middleware):** Sets `X-Request-Id` response header.
10. **FE:** Reads `X-Request-Id` from response, logs it in debug panel.

### B. The Read Path (Query — GET /account/:id)
1. **FE:** Requests current balance and account info via HTTP GET.
2. **BE:** Queries `account_balances` and `account_info` directly (O(1)). Returns data.

### C. The Event History Path (GET /account/:id/events)
1. **FE:** Requests full event history for an account.
2. **BE:** Queries `account_events` ordered by `version ASC`. Returns list.

## 7. Testing & Simulating OCC Conflicts

### The Artificial Delay
The backend `TransferService` MUST support an environment variable `ARTIFICIAL_DELAY_MS` (default: `0`). When set (e.g., `ARTIFICIAL_DELAY_MS=3000`), the service inserts an `await sleep(ARTIFICIAL_DELAY_MS)` **between reading the current version and writing the new event**. This widens the race condition window so conflicts can be triggered manually.

### How to use it:
1. Start the backend with `ARTIFICIAL_DELAY_MS=3000`
2. Send two transfers to the same account within 3 seconds
3. Both will read the same version → one succeeds, one gets 409

## 9. Frontend Design

The frontend MUST have **two tabs/pages**, both with a **Debug Log Panel** at the bottom.

### Debug Log Panel (Present on ALL tabs)
A collapsible panel fixed at the bottom of the page that shows a real-time log of all API interactions. Each log entry must include:
- **Timestamp** (e.g., `16:00:00.123`)
- **Request ID** (read from `X-Request-Id` response header)
- **Method + URL** (e.g., `POST /transfer`)
- **Status Code** with color (🟢 200, 🟡 202, 🔴 409, 🔴 500)
- **Summary** (e.g., `DEBIT -100 to ACC-001 → SUCCESS version 6`)

Example log entries:
```
16:00:00.123 [req: a1b2c3d4] POST /transfer → 🟢 200 — DEBIT -100, version 6 saved
16:00:00.130 [req: e5f6g7h8] POST /transfer → 🔴 409 — VERSION_CONFLICT at version 6
16:00:00.250 [req: a1b2c3d4] GET /account/ACC-001 → 🟢 200 — balance: 9900
```

Features:
- A **"Clear Log"** button to reset.
- Logs persist across tab switches (stored in memory).
- Each log entry is clickable to expand and show the full request/response body.
- The `request-id` is highlighted so the user can copy it and search in backend logs.

### Tab 1: 🏦 Normal Mode (Dashboard)
- **Account Selector:** Dropdown to pick one of the 100 accounts.
- **Account Info Panel:** Shows name, phone, address.
- **Balance Display:** Shows current balance from the Read Model (big, prominent number).
- **Transfer Form:** Fields for `amount` and `event_type` (CREDIT/DEBIT dropdown). Submit button.
- **Event History Table:** Shows all events for the selected account (version, type, amount, date) ordered by version descending.
- After a transfer, automatically re-fetch and update the balance and event history.
- Every API call is logged in the Debug Log Panel.

### Tab 2: ⚡ Race Condition Simulator
This page demonstrates OCC visually. The layout should show **two side-by-side panels** representing two concurrent requests ("Request A" and "Request B") hitting the same account.

**How it works:**
1. User selects an account and enters an amount for both requests.
2. User clicks a **"🚀 Fire Both Requests!"** button.
3. The FE sends **two POST /transfer requests simultaneously** (using `Promise.all`).
4. Each panel shows a **step-by-step timeline/log** as events unfold:
   - `⏳ Sending request... [req-id: pending]`
   - Panel A: `✅ SUCCESS — version 6 saved, new balance: 60 [req-id: a1b2c3d4]`
   - Panel B: `❌ CONFLICT — version 6 already exists! (409) [req-id: e5f6g7h8]`
5. Below the panels, show the **final account state** (re-fetched balance + last few events).
6. All requests are also logged in the Debug Log Panel with their `request-id`s.

**Visual Requirements:**
- Use color coding: green for success, red for conflict.
- Show the `request-id` on each panel result so user can trace it in backend logs.
- Show a timeline or step log with timestamps so the user can see the sequence.
- Include a note explaining what happened and why.

## 10. Execution Tasks for AI Agent
Please execute the following tasks step-by-step:

- [ ] **Task 1: Setup Infrastructure & Database Seeding.** Create a `docker-compose.yml` at the root level containing `mysql`. Provide an `init.sql` script to create the 3 tables (with the `UNIQUE(account_id, version)` constraint on `account_events`). **CRITICAL:** The `init.sql` MUST also include a script to insert 100 mock accounts into `account_info`, give each a starting balance of 10,000 in `account_balances`, and insert an initial `CREDIT` event (version: 1, amount: 10000) in `account_events` for each account.
### Phase 1: Infrastructure (parallel — no dependencies)
- [ ] **Task 1A: Docker & DB Seeding.** Create `docker-compose.yml` at root with `mysql`. Provide `init.sql` to create the 3 tables (with `UNIQUE(account_id, version)` on `account_events`). **CRITICAL:** `init.sql` MUST insert 100 mock accounts into `account_info`, give each a starting balance of 10,000 in `account_balances`, and insert an initial `CREDIT` event (version: 1, amount: 10000) in `account_events` for each account.
- [ ] **Task 1B: Setup Backend.** Create `/backend` directory. Initialize NestJS project. Install dependencies (TypeORM, MySQL2, uuid).
- [ ] **Task 1C: Setup Frontend.** Create `/frontend` directory with `index.html`, `app.js`, and `style.css`. Scaffold the HTML structure with two tabs (Normal Mode + Race Condition Simulator) and the Debug Log Panel. Wire up tab switching. CSS can be completed here. API calls will be wired in Phase 3.

### Phase 2: Backend Core (sequential — depends on Phase 1B)
- [ ] **Task 2A: Backend Middleware & Logging.**
      - Create `RequestIdMiddleware`: generates UUID v4, attaches to `req.requestId`, sets `X-Request-Id` response header.
      - Create a `LoggerService` wrapper that prepends `[timestamp] [req-id: xxx]` to every log call.
      - Register the middleware globally for all routes.
- [ ] **Task 2B: Backend Entities.** Create TypeORM entities for `AccountInfo`, `AccountEvent`, and `AccountBalance`.
- [ ] **Task 2C: Backend Logic (Event Sourcing + OCC).**
      - Implement a `TransferService` with the OCC flow: read current version/balance → artificial delay (if env set) → validate → insert with next version → catch duplicate key error and return 409.
      - **Every step MUST be logged with the request-id** (reading state, delay, validating, inserting, success/conflict).
      - Include `requestId` in all JSON response bodies.
      - Implement a `TransferController` (POST `/transfer`).
      - Implement a `QueryController` (GET `/account/:id` for balance, GET `/account/:id/events` for history).
      - After a successful event insert, update the `account_balances` read model inline (same transaction or immediately after).

### Phase 3: Integration (parallel — depends on Phase 2 complete)
- [ ] **Task 3A: Wire Frontend to APIs.** Connect all `fetch` calls in `app.js`:
      - Wrap all fetch calls in a helper that captures `X-Request-Id` and logs to the Debug Log Panel.
      - Normal Mode: account selector loads accounts, transfer form calls POST `/transfer`, balance and event history auto-refresh.
      - Race Condition Simulator: "Fire Both Requests" sends two simultaneous POST requests via `Promise.all`, displays results in side-by-side panels with request-ids and color coding.
- [ ] **Task 3B: Test Script.** Create `/test-occ.js` at project root:
      - Fires N concurrent requests (default 5) to the same account using `Promise.all`.
      - Logs each response (status code + body + `X-Request-Id` header).
      - Prints summary: how many succeeded (200) vs conflicted (409).
      - Usage: `node test-occ.js [account_id] [amount] [count]`

### Phase 4: Documentation (depends on all above)
- [ ] **Task 4: Documentation.** Create root `README.md` explaining how to run Docker, start the backend/frontend, run the test script, how to set `ARTIFICIAL_DELAY_MS` for testing, and how to use `X-Request-Id` to trace FE ↔ BE logs.