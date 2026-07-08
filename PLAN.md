# 🗺️ AI Agent Execution Plan: The Immutable Ledger

> **Generated:** 2026-07-08
> **Source:** `architecture-prompt.md` + `README.md`
> **Strategy:** Parallel where independent, sequential where dependent

---

## Dependency Graph

```mermaid
graph TD
    P1A["Task 1A: Docker + DB Seeding"]
    P1B["Task 1B: NestJS Backend Setup"]
    P1C["Task 1C: Frontend Scaffold"]

    P2A["Task 2A: Middleware + Logger"]
    P2B["Task 2B: TypeORM Entities"]
    P2C["Task 2C: OCC Logic + Controllers"]

    P3A["Task 3A: Wire Frontend APIs"]
    P3B["Task 3B: Test Script"]

    P4["Task 4: Documentation"]

    P1A & P1B & P1C -->|"Phase 1 ✅"| P2A
    P2A --> P2B --> P2C
    P2C -->|"Phase 2 ✅"| P3A & P3B
    P3A & P3B -->|"Phase 3 ✅"| P4
```

---

## Phase 1: Infrastructure (⚡ Parallel — no dependencies)

### Task 1A: Docker & Database Seeding
- **Execution:** Parallel (subagent)
- **Depends on:** Nothing
- **Output files:**
  - `/docker-compose.yml`
  - `/init.sql`
- **Steps:**
  1. Create `docker-compose.yml` at project root with a `mysql` service
     - Expose port `3306`
     - Set environment variables: `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE=ledger`
     - Mount `init.sql` to `/docker-entrypoint-initdb.d/`
  2. Create `init.sql` with:
     - `CREATE TABLE account_info` (account_id PK, name, address, phone, timestamps)
     - `CREATE TABLE account_events` (id PK auto-increment, account_id FK, version INT, event_type ENUM('CREDIT','DEBIT'), amount DECIMAL, created_at) with `UNIQUE(account_id, version)`
     - `CREATE TABLE account_balances` (account_id PK FK, current_balance DECIMAL, last_version INT, last_updated_at)
     - Insert 100 mock accounts (`ACC-001` to `ACC-100`) into `account_info`
     - Insert initial CREDIT event (version 1, amount 10000) for each account into `account_events`
     - Insert initial balance (10000, last_version=1) for each account into `account_balances`
- **Acceptance criteria:**
  - [ ] `docker compose up -d` starts MySQL successfully
  - [ ] All 3 tables exist with correct schemas
  - [ ] 100 accounts seeded with initial balance of 10,000
  - [ ] `UNIQUE(account_id, version)` constraint exists on `account_events`

---

### Task 1B: Backend Setup (NestJS)
- **Execution:** Parallel (subagent)
- **Depends on:** Nothing
- **Output directory:** `/backend/`
- **Steps:**
  1. Initialize NestJS project in `/backend` directory
  2. Install dependencies: `@nestjs/typeorm`, `typeorm`, `mysql2`, `uuid`
  3. Configure `AppModule` with TypeORM connection to MySQL
     - Host: `localhost`, Port: `3306`, Database: `ledger`
     - Use environment variables for connection config
  4. Verify the project compiles with `npm run build`
- **Acceptance criteria:**
  - [ ] `/backend` contains a valid NestJS project
  - [ ] `npm run build` succeeds
  - [ ] TypeORM is configured and pointing to MySQL `ledger` database

---

### Task 1C: Frontend Scaffold
- **Execution:** Parallel (subagent)
- **Depends on:** Nothing
- **Output directory:** `/frontend/`
- **Output files:**
  - `/frontend/index.html`
  - `/frontend/style.css`
  - `/frontend/app.js`
- **Steps:**
  1. Create `index.html` with two-tab layout:
     - Tab 1: 🏦 **Normal Mode** (Dashboard) — account selector, info panel, balance display, transfer form, event history table
     - Tab 2: ⚡ **Race Condition Simulator** — two side-by-side panels (Request A / Request B), account selector, amount inputs, "Fire Both Requests!" button
  2. Create `style.css`:
     - Modern, premium dark-mode design
     - Tab switching styles
     - Debug Log Panel (collapsible, fixed at bottom)
     - Color coding: green for success, red for conflict/error, yellow for warnings
     - Responsive layout for the race condition simulator panels
  3. Create `app.js`:
     - Tab switching logic
     - Debug Log Panel management (add entries, clear, expand/collapse, persist across tab switches)
     - Placeholder functions for API calls (to be wired in Phase 3)
- **Acceptance criteria:**
  - [ ] Two tabs switch correctly
  - [ ] Debug Log Panel renders, expands/collapses, and clears
  - [ ] All UI elements are present (even if not functional yet)
  - [ ] Design is polished and premium-feeling

---

## Phase 2: Backend Core (🔗 Sequential — depends on Phase 1B)

### Task 2A: Middleware & Logging
- **Execution:** Sequential (after Phase 1 complete)
- **Depends on:** Task 1B
- **Output files:**
  - `/backend/src/middleware/request-id.middleware.ts`
  - `/backend/src/services/logger.service.ts`
- **Steps:**
  1. Create `RequestIdMiddleware`:
     - Generate UUID v4 on each incoming request
     - Attach to `req.requestId`
     - Set `X-Request-Id` response header
  2. Create `LoggerService`:
     - Wrap NestJS Logger
     - Prepend `[timestamp] [req-id: xxx] [context]` to every log call
  3. Register middleware globally in `AppModule` for all routes
- **Acceptance criteria:**
  - [ ] Every response has `X-Request-Id` header
  - [ ] Every log line contains the request ID
  - [ ] Format matches: `[2026-07-07T16:00:00.000Z] [req-id: a1b2c3d4] [Context] Message`

---

### Task 2B: TypeORM Entities
- **Execution:** Sequential (after Task 2A)
- **Depends on:** Task 2A
- **Output files:**
  - `/backend/src/entities/account-info.entity.ts`
  - `/backend/src/entities/account-event.entity.ts`
  - `/backend/src/entities/account-balance.entity.ts`
- **Steps:**
  1. Create `AccountInfo` entity mapping to `account_info` table
  2. Create `AccountEvent` entity mapping to `account_events` table
     - Include the `@Unique(['accountId', 'version'])` constraint
     - `event_type` as enum: `CREDIT` | `DEBIT`
     - `amount` as decimal
  3. Create `AccountBalance` entity mapping to `account_balances` table
  4. Register all entities in `AppModule` TypeORM config
- **Acceptance criteria:**
  - [ ] All 3 entities compile without errors
  - [ ] Entity columns match the database schema exactly
  - [ ] Unique constraint on `(account_id, version)` is defined

---

### Task 2C: Core OCC Logic & Controllers
- **Execution:** Sequential (after Task 2B)
- **Depends on:** Task 2B
- **Output files:**
  - `/backend/src/services/transfer.service.ts`
  - `/backend/src/controllers/transfer.controller.ts`
  - `/backend/src/controllers/query.controller.ts`
  - `/backend/src/modules/ledger.module.ts` (or equivalent)
- **Steps:**
  1. **TransferService** — implement the OCC flow:
     - Step 1: Read current state (`MAX(version)` + computed balance from events)
     - Step 2: Artificial delay if `ARTIFICIAL_DELAY_MS` env is set
     - Step 3: Validate business rules (reject DEBIT if insufficient funds)
     - Step 4: INSERT new event with `version = current_version + 1`
     - Step 5: On success → update `account_balances` read model → return 200
     - Step 6: On duplicate key error → return 409 with `VERSION_CONFLICT` payload
     - **Every step MUST log with request-id**
  2. **TransferController** — `POST /transfer`
     - Accept body: `{ account_id, amount, event_type }`
     - Return: event details + `requestId`
     - On conflict: return 409 with `{ error, message, conflictVersion, requestId }`
  3. **QueryController**:
     - `GET /account/:id` → return account info + balance from read model
     - `GET /account/:id/events` → return all events ordered by version ASC
  4. Enable CORS for frontend access
- **Acceptance criteria:**
  - [ ] `POST /transfer` with valid data returns 200 and creates event
  - [ ] Concurrent requests to same account trigger 409 (testable with `ARTIFICIAL_DELAY_MS`)
  - [ ] `GET /account/:id` returns balance from read model (O(1))
  - [ ] `GET /account/:id/events` returns full event history
  - [ ] All responses include `requestId` in body
  - [ ] All responses have `X-Request-Id` header
  - [ ] Every OCC step is logged with request-id

---

## Phase 3: Integration (⚡ Parallel — depends on Phase 2)

### Task 3A: Wire Frontend to APIs
- **Execution:** Parallel (subagent)
- **Depends on:** Phase 2 complete
- **Output files:** Updates to `/frontend/app.js`
- **Steps:**
  1. Create a `fetchWithLog()` helper that:
     - Makes the fetch call
     - Reads `X-Request-Id` from response header
     - Logs to Debug Log Panel with timestamp, request-id, method, URL, status, summary
  2. **Normal Mode** wiring:
     - Account selector: `GET /account/:id` → populate info + balance
     - Load account list on page load
     - Transfer form submit: `POST /transfer` → refresh balance + event history
     - Event history table: `GET /account/:id/events` → render table
  3. **Race Condition Simulator** wiring:
     - "Fire Both Requests!" button sends 2 simultaneous `POST /transfer` via `Promise.all`
     - Display results in side-by-side panels with request-ids, color coding, step timeline
     - Re-fetch final account state after both complete
  4. Make log entries clickable to expand full request/response body
- **Acceptance criteria:**
  - [ ] Normal Mode: can select account, view balance, submit transfer, see event history
  - [ ] Race Condition Simulator: fires 2 concurrent requests, shows success/conflict visually
  - [ ] All API calls appear in Debug Log Panel with request-ids
  - [ ] Log entries are expandable

---

### Task 3B: OCC Test Script
- **Execution:** Parallel (subagent)
- **Depends on:** Phase 2 complete
- **Output file:** `/test-occ.js`
- **Steps:**
  1. Create a Node.js script that:
     - Accepts CLI args: `node test-occ.js [account_id] [amount] [count]`
     - Defaults: account_id=`ACC-001`, amount=`100`, count=`5`
     - Fires `count` concurrent `POST /transfer` requests via `Promise.all`
     - Logs each response: status code, body, `X-Request-Id` header
     - Prints summary: `X succeeded (200)`, `Y conflicted (409)`, `Z failed (other)`
  2. Use native `fetch` (Node 18+) — no external dependencies
- **Acceptance criteria:**
  - [ ] Script runs with `node test-occ.js`
  - [ ] Fires concurrent requests and displays results
  - [ ] Summary shows success vs conflict counts
  - [ ] No external dependencies required

---

## Phase 4: Documentation (🔗 Sequential — depends on all above)

### Task 4: Final README
- **Execution:** Sequential (after Phase 3 complete)
- **Depends on:** Everything
- **Output file:** `/README.md` (overwrite existing)
- **Steps:**
  1. Write comprehensive README covering:
     - Project overview & architecture explanation
     - Prerequisites (Docker, Node.js)
     - How to run: `docker compose up`, start backend, open frontend
     - How to set `ARTIFICIAL_DELAY_MS` for OCC testing
     - How to run `test-occ.js`
     - How to use `X-Request-Id` to trace requests across FE ↔ BE logs
     - API reference (endpoints, request/response formats)
- **Acceptance criteria:**
  - [ ] A new developer can set up and run the project by following the README alone

---

## Execution Summary

| Phase | Tasks | Mode | Subagents |
|-------|-------|------|-----------|
| Phase 1 | 1A, 1B, 1C | ⚡ Parallel | 3 |
| Phase 2 | 2A → 2B → 2C | 🔗 Sequential | 1 |
| Phase 3 | 3A, 3B | ⚡ Parallel | 2 |
| Phase 4 | 4 | 🔗 Sequential | 1 |

**Total phases:** 4
**Max parallelism:** 3 subagents
**Critical path:** Phase 1B → Phase 2 (2A → 2B → 2C) → Phase 3A → Phase 4
