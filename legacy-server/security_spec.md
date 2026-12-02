# Security Specification for Firestore Rules

## Data Invariants
1. Every document in `/users/{userId}` and `/users/{userId}/appState/{stateId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. Listing (`/users` or `/users/{userId}/appState`) is completely forbidden (`allow list: if false`) so no user can enumerate or scrape other users' profiles or PII.
3. All `userId` and `stateId` path variables must satisfy `isValidId` (`^[a-zA-Z0-9_\-]+$`, length 1..128), and `stateId` must equal `'main'`.
4. `appState/main` cannot exist without a valid parent `/users/{userId}` document (`exists(...)`).
5. `uid` and `createdAt` are immutable after creation; `createdAt`/`updatedAt` must equal `request.time`.

## Adversarial Test Cases
1. Unauthenticated read/write to `/users/{uid}` -> DENIED.
2. Unverified email (`email_verified: false`) attempting create/update/get -> DENIED.
3. Cross-user access (`auth.uid != userId`) -> DENIED.
4. `list` query on `/users` or `/users/{uid}/appState` -> DENIED.
5. Shadow field injection (extra unknown key on create/update) -> DENIED.
6. `uid` spoofing (`incoming().uid != request.auth.uid`) -> DENIED.
7. Mutating `uid` or `createdAt` on update -> DENIED.
8. Client-forged timestamps (`updatedAt != request.time`) -> DENIED.
9. Oversized `displayName` (>120 chars) or `email` (>320 chars) -> DENIED.
10. Invalid document ID characters or oversized ID (>128 chars) -> DENIED.
11. Writing to `appState/other` instead of `appState/main` -> DENIED.
12. Creating `appState/main` without parent `/users/{uid}` document -> DENIED.
