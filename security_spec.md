# WangI Web — Security Specification

## 1. Data Invariants
1. **Strict Single-Tenant Isolation**: Every document lives under `/users/{userId}` and carries an immutable `ownerId` matching both `{userId}` and `request.auth.uid`.
2. **Email Verification Required for Writes**: All `create`, `update`, and `delete` operations require `request.auth.token.email_verified == true`.
3. **Master Gate**: All subcollection records require the parent `/users/{userId}` document to exist (`existsAfter` on `create` to allow atomic initial batch setup; `exists` on `update`/`delete`).
4. **No Blanket Reads or Client Delegation**: `/users` cannot be listed. Every subcollection `list` rule explicitly checks `request.auth.uid == userId && resource.data.ownerId == request.auth.uid`.
5. **Immutable Identity & Timestamps**: `id`, `ownerId`, and `createdAt` cannot change on update. `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
6. **Strict Schema & Bounds**: Every string enforces `.size()` limits, every numeric amount is finite within reasonable bounds, every array (`receiptItems`, `history`, `repayments`) enforces strict `.size()` limits and first-element type validation when non-empty. No shadow/unknown fields are allowed (`hasOnly`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get /users/userA/transactions/tx1`. -> `PERMISSION_DENIED`.
2. **Cross-Tenant List**: User B attempts `list /users/userA/wallets`. -> `PERMISSION_DENIED`.
3. **Root User Enumeration**: User B attempts `list /users`. -> `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: User A writes `/users/userA/wallets/w1` with `ownerId: "userB"`. -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User A adds `isAdmin: true` to `/users/userA/bills/b1`. -> `PERMISSION_DENIED`.
6. **Unverified Email Write**: User A (`email_verified: false`) writes `/users/userA/transactions/tx2`. -> `PERMISSION_DENIED`.
7. **ID Poisoning**: User A writes `/users/userA/wallets/` + `"a".repeat(200)`. -> `PERMISSION_DENIED`.
8. **Type/Value Poisoning on Update**: User A updates `amount` on `tx1` to `"gratis"` or `-100`. -> `PERMISSION_DENIED`.
9. **Immutable Field Tampering**: User A updates `ownerId` or `createdAt` on `/users/userA/savings/s1`. -> `PERMISSION_DENIED`.
10. **Forged Timestamp**: User A sets `updatedAt` to a client-supplied past timestamp instead of `request.time`. -> `PERMISSION_DENIED`.
11. **Array Exhaustion Attack**: User A writes `receiptItems` with 150 items on a transaction (limit is 50). -> `PERMISSION_DENIED`.
12. **Orphan Subcollection Write**: User A creates `/users/userA/limits/l1` when `/users/userA` does not exist. -> `PERMISSION_DENIED`.
