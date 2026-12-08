# Security Specification & Hardening Audit — Grantha Smart Library

## 1. Data Invariants
1. **Strict Owner Isolation (PII Protection)**: A `/users/{userId}` document contains student PII (`email`, `displayName`, `rollNumber`). Only the authenticated, email-verified user whose `request.auth.uid == userId` may `get`, `create`, or `update` their document. `list` and `delete` are denied to prevent collection enumeration or accidental data loss.
2. **Identity Integrity**: `incoming().uid` must strictly equal `request.auth.uid` and the `{userId}` path parameter on `create`, and must remain immutable (`incoming().uid == existing().uid`) on `update`.
3. **Verification Gate**: All reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutable Creation Timestamp**: `createdAt` must equal `request.time` on `create` and must equal `existing().createdAt` on `update`. `updatedAt` must always equal `request.time`.
5. **Bounded Arrays & Strings**: Every string has strict `.size()` limits matching `firebase-blueprint.json` (`displayName` 1..80, `email` 3..120, `rollNumber` 0..32, `department` 0..60, `selectedSeatId` 0..32). `reservedBookIds` is capped at `.size() <= 10`, with first-element type validation when non-empty.
6. **Zero Shadow Fields**: `data.keys().hasAll(...)` and `data.keys().hasOnly(...)` on `create`, plus `affectedKeys().hasOnly(...)` action allowlists on `update`, block any unknown or privilege-escalation fields (`role`, `isAdmin`, `isVerified`).

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Read**: `get(/users/alice)` with `auth = null`.
2. **Cross-User PII Read**: `get(/users/alice)` signed in as `bob`.
3. **Collection Enumeration**: `list(/users)` signed in as `alice`.
4. **Unverified Email Write**: `setDoc(/users/bob, ...)` where `email_verified = false`.
5. **Identity Spoofing on Create**: `setDoc(/users/alice, { uid: 'bob', ... })` signed in as `alice`.
6. **Shadow Field Injection**: `setDoc(/users/alice, { ..., isAdmin: true })` signed in as `alice`.
7. **Missing Required Field**: `setDoc(/users/alice)` omitting `reservedBookIds`.
8. **Timestamp Forgery on Create**: `setDoc(/users/alice, { createdAt: '2020-01-01', ... })` instead of `request.time`.
9. **Immutable Field Mutation**: `updateDoc(/users/alice, { createdAt: request.time })`.
10. **Resource Exhaustion (1MB String)**: `updateDoc(/users/alice, { displayName: 'A'.repeat(5000) })`.
11. **Unbounded Array**: `updateDoc(/users/alice, { reservedBookIds: [11 items...] })`.
12. **Path ID Poisoning**: `get(/users/invalid$id!withSpaces)`.
