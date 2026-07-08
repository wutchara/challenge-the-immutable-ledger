# 🏛️ Challenge 7: The Immutable Ledger (Event Sourcing & CQRS with OCC)

**Difficulty:** 🌌 (God Tier - Architectural & Concurrency in NodeJS)

**Context:**
In a true financial system (Core Banking / Ledger), **you never use the `UPDATE` command to change a user's balance!** Doing so destroys the historical context (Audit Trail). If there is a bug or a malicious attack, you have no way of knowing where the money went or what the previous states were.

Instead, top FinTech companies use an architecture called **Event Sourcing**. Data is stored as an immutable sequence of "events" (Append-Only). For example: `[Deposit $100] -> [Withdraw $20] -> [Receive Transfer $50]`. The current balance is calculated by replaying (summing up) all these events.

**The Problem:**
When 1,000 concurrent requests try to transfer money out of the *same* account in a fraction of a second, using standard Database Locks (Pessimistic Locking) will bottleneck your system to a crawl. If you don't lock, balances will go negative and data will be corrupted. You must utilize **Optimistic Concurrency Control (OCC)** to handle this at scale, pushing NodeJS to its limits.

## 🎯 The Challenge
Design a Core Ledger system in NodeJS with the following requirements:

1.  **Event Store (Append-Only):** Save transactions as events in the database. Every event for a specific account must have an incremental `version` number (e.g., version 1, 2, 3...). You are forbidden from using `UPDATE` or `DELETE` statements.
2.  **Optimistic Concurrency Control (OCC):** * Before appending a new event, the system must fetch the latest events to calculate the current balance and determine the current `version` (e.g., version 5).
    * The system will attempt to insert the new event with `version: 6`.
    * **The Trap:** If another concurrent request beats you to the database and successfully saves `version: 6` just 1 millisecond before you, your database (using a Unique Constraint on `account_id` + `version`) must reject your insert (Version Conflict).
3.  **The Retry Mechanism (NodeJS Challenge):** When a Version Conflict occurs, your system **must not crash and must not immediately return an error to the user**. Instead, implement an "Asynchronous Retry Loop". It must re-fetch the latest state (which is now version 6), recalculate the balance, and try to append as `version: 7`. Limit this to a maximum of 5 retries before finally throwing a `MaxRetriesExceeded` error.
4.  **CQRS Projection (Read Model):** Forcing users to calculate 10,000 events every time they open their app to check their balance is too slow. Implement an asynchronous worker (or Event Listener) that listens for successfully appended events and updates a separate `balances` table (The Read Model). This allows lightning-fast `O(1)` balance lookups.

---

## 📥 Expected Console Output (Logs)

Imagine a **Race Condition**: 2 requests (`Req-A` and `Req-B`) attempt to withdraw money from the exact same account at the exact same time.

```text
[Req-A] Attempt 1: Fetching account 999. Current balance: 100, Version: 5
[Req-B] Attempt 1: Fetching account 999. Current balance: 100, Version: 5

[Req-A] Attempt 1: Appending DEBIT event (-40) with Version: 6...
[Req-A] Attempt 1: SUCCESS. New balance is 60.

[Req-B] Attempt 1: Appending DEBIT event (-30) with Version: 6...
[Req-B] Attempt 1: FAILED! Version Conflict (Version 6 already exists).

[Req-B] Attempt 2 (Retry): Fetching account 999. Current balance: 60, Version: 6
[Req-B] Attempt 2 (Retry): Appending DEBIT event (-30) with Version: 7...
[Req-B] Attempt 2 (Retry): SUCCESS. New balance is 30.

[Projection Worker] Processed Version 6. Updated Read Model balance to 60.
[Projection Worker] Processed Version 7. Updated Read Model balance to 30.
```

---
> Prompt for antigravity 

```
agy --dangerously-skip-permissions --sandbox=true
/goal Execute the plan in PLAN.md step by step. Follow all phases, respect the dependency graph, and use parallel subagents where indicated.
```
---

---

# The Immutable Ledger

An OCC (Optimistic Concurrency Control) demonstration project built with NestJS, MySQL, and a vanilla HTML/JS frontend.

## Architecture

This project consists of:
1.  **Backend (NestJS)**: A robust backend utilizing TypeORM and MySQL. It features a custom Request-ID middleware for tracing and strict concurrency control via OCC.
2.  **Database (MySQL)**: Containerized MySQL database with `account_info`, `account_events`, and `account_balances` tables. A unique constraint on `(account_id, version)` ensures that concurrent transactions writing the same version fail safely with a `409 Conflict`.
3.  **Frontend (Vanilla JS/CSS)**: A beautiful dark-mode dashboard allowing you to perform standard transfers or simulate race conditions side-by-side to observe OCC in action.

## Prerequisites
- Docker & Docker Compose
- Node.js (v18+)

## How to Run

1. **Start the Database**
   ```bash
   docker compose up -d
   ```
   This will start MySQL on port 3306 and automatically seed the database with 100 accounts (ACC-001 to ACC-100) with a balance of 10,000 each.

2. **Start the Backend**
   ```bash
   cd backend
   npm install
   npm run start:dev
   ```
   The backend will run on `http://localhost:3000`.

3. **Start the Frontend**
   Open `frontend/index.html` directly in your web browser, or use a local HTTP server like `npx serve frontend`.

## Testing OCC

### Through the Frontend Simulator
1. Open the frontend and switch to the **Race Condition Simulator** tab.
2. Select an account, input an amount, and click **Fire Both Requests!**.
3. You will see two parallel requests go out at exactly the same time. One will succeed (200 OK) and the other will be rejected by the database due to the unique version constraint (409 VERSION_CONFLICT).

### With the CLI Script
We've provided a standalone Node.js script to simulate arbitrary concurrent load.
```bash
node test-occ.js [account_id] [amount] [count]
# Example: Fire 10 concurrent transfers of 50 to ACC-001
node test-occ.js ACC-001 50 10
```

### Emulating Network Latency (Artificial Delay)
To artificially widen the race condition window for easier manual testing, set `ARTIFICIAL_DELAY_MS` when running the backend:
```bash
ARTIFICIAL_DELAY_MS=1000 npm run start:dev
```

## Tracing Requests (`X-Request-Id`)
Every API request is stamped with a unique UUID. This `X-Request-Id` is:
- Available in the backend terminal logs.
- Returned in every HTTP response header.
- Available in the frontend Debug Log Panel.

This allows you to easily trace exactly which frontend action corresponds to which backend log line, especially during high-concurrency race conditions.

## API Reference

### `GET /account/:id`
Retrieves the current account info and balance.

### `GET /account/:id/events`
Retrieves the full immutable ledger history for an account.

### `POST /transfer`
**Body:**
```json
{
  "accountId": "ACC-001",
  "amount": 100,
  "eventType": "CREDIT"
}
```
**Responses:**
- `200 OK`: Transfer successful.
- `409 Conflict`: Conflict detected (`VERSION_CONFLICT`). You should retry.
- `400 Bad Request`: Insufficient funds.

## Step-by-Step Tutorial: How to Use This Project

Here is a detailed walkthrough of how to spin everything up and test it out. You'll need three separate terminal windows.

### Step 1: Start the Database (Terminal 1)
Open a terminal in the project folder and start the MySQL database container:
```bash
docker compose up -d
```
*This will download MySQL, start it on port 3306, and automatically seed our 100 mock accounts.*

### Step 2: Start the Backend (Terminal 2)
In a new terminal window, navigate into the backend folder, install the Node dependencies, and start the development server:
```bash
cd backend
npm install
npm run start:dev
```
*You will see NestJS boot up, and it will eventually say `Nest application successfully started`.*

### Step 3: Open the Frontend
Since the frontend is built with vanilla HTML/JS, you don't even need a build step! You can simply open the `index.html` file directly in your web browser. 

You can do this by double-clicking the file in your file explorer, or running this command in your terminal:
```bash
open frontend/index.html
```

---

### How to Test It

Once the frontend is open in your browser, here is how you use it:

1. **Normal Mode:** 
   - Select an account from the dropdown (e.g., `ACC-001`). You'll see their initial balance of $10,000.
   - Enter an amount (e.g., `500`) and hit "Submit Transfer". 
   - You'll see the balance update and a new `DEBIT` event appended to the history table below.
   
2. **Triggering a Race Condition:**
   - Click the **"⚡ Race Condition Simulator"** tab at the top.
   - Select an account and enter an amount in the inputs.
   - Click the big **"Fire Both Requests!"** button.
   - The UI will shoot off two identical HTTP requests at the exact same millisecond. 
   - Look at the visual timelines that appear: You will see one request successfully process with a `200 OK` (Green), while the other gets safely rejected with a `409 Conflict` (Red) because the database blocked the duplicate version number!

3. **Checking the Logs:**
   At the bottom of the screen, click to expand the **Debug Log Panel**. You will see every HTTP request logged with a unique `X-Request-Id`. If you look back at your Backend terminal window (Terminal 2), you'll see those exact same Request IDs printed in the server logs, allowing you to trace the data perfectly.

### Using the CLI Test Script
We've provided a standalone Node.js script to simulate arbitrary concurrent load without needing the browser. In a third terminal window, run:

```bash
node test-occ.js ACC-010 50 20
```
This example will fire 20 simultaneous transactions attempting to withdraw $50 from `ACC-010`. The script will output the results, showing exactly 1 success and 19 conflicts.
