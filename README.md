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