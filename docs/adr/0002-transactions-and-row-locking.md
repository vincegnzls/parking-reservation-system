# ADR 0002: Transactions and row locking for park and unpark

Status: accepted (2026-12-08), amended (2026-12-23)

## Context

`park` found the nearest free slot, then saved the vehicle and marked the
slot occupied in separate statements outside any transaction. Two concurrent
requests could pick the same slot, and a failure midway left partial writes.
`createParkingLot` issued one insert per row, also without a transaction.

## Decision

- Every command runs in one `READ COMMITTED` transaction
  (`TypeOrmUnitOfWork.transaction`).
- `park` locks the vehicle row by plate first, so two requests for the same
  vehicle serialize, and then the parking lot row, so allocations in one lot
  take turns (see the amendment below). It then reads candidate slots without locks, ranks them
  in the domain, and locks the chosen slot with `SELECT ... FOR UPDATE`
  (`pessimistic_write`). PostgreSQL returns the latest committed row once the
  lock is granted, so `isAvailable` is re-checked; if the slot was taken, the
  next candidate is tried.
- `unpark` locks the slot, then the vehicle in it.
- A first-time plate inserted concurrently by two requests hits the unique
  constraint; the adapter maps `23505` to a conflict error with a clear
  message.
- `createParkingLot` inserts the lot, entrances, slots and distances in one
  transaction with batched saves.
- First-operator registration takes a transaction-scoped advisory lock before
  counting accounts, so the "first account only" rule cannot be raced.

## Alternatives considered

- `SERIALIZABLE` isolation: correct, but needs a retry loop for
  serialization failures on every command.
- `FOR UPDATE SKIP LOCKED` in the ranking query: efficient, but moves the
  allocation rule back into SQL, where it cannot be unit tested.

## Consequences

- Lock order is vehicle, lot, then slot for `park` and slot then vehicle for
  `unpark`. They cannot deadlock on the same pair: `park` stops before locking
  any slot when the vehicle is already parked. PostgreSQL's deadlock detector
  remains the backstop.
- Locking queries select from one table, because PostgreSQL rejects
  `FOR UPDATE` on the nullable side of an outer join. Related ids are read in
  separate statements.

## Amendment (2026-12-23): lock the lot before choosing a slot

The original version locked candidate slots without the lot lock. A request
keeps the lock on every slot it finds taken, and each entrance ranks slots in
its own order, so simultaneous requests from different entrances could wait on
each other. PostgreSQL then aborted one with "deadlock detected", which the
operator saw as a server error. The integration tests reproduce this. Requests
for different lots still run in parallel, and `unpark` does not take the lot
lock.
