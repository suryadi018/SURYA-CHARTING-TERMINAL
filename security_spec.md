# Security Specification & Red-Team Audit TDD

## 1. Core Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`drawings`, `positions`, `chatThreads`, `activityHistory`) is strictly owned by `request.auth.uid == userId`.
2. Unauthenticated requests or accounts with unverified emails (`email_verified != true`) receive `PERMISSION_DENIED` on all reads and writes.
3. No document ID can exceed 128 characters or contain characters outside `^[a-zA-Z0-9_-]+$`.
4. `uid`, `ownerId`, `id`, and `createdAt` are immutable after document creation. `createdAt` and `updatedAt` must equal `request.time`.
5. Once a `TradePosition` reaches terminal status `CLOSED`, it cannot be mutated back to `OPEN` or altered.
6. `ActivityHistoryEntry` documents are append-only (`allow update: if false`), readable/deletable only by the owner.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Cross-User Read (`GET /users/victimUid`)**: Attacker authenticated as `attackerUid` attempts to read `victimUid` workspace -> Denied by `isOwner(userId)`.
2. **Cross-User Drawing Write (`CREATE /users/victimUid/drawings/d1`)**: Attacker sets `ownerId: attackerUid` under victim's path -> Denied by `isOwner(userId)` + `ownerId == request.auth.uid`.
3. **Unverified Email Spoof**: Signed-in token with `email_verified: false` tries to read/write `/users/{uid}` -> Denied by `request.auth.token.email_verified == true`.
4. **Shadow Field Injection (`CREATE /users/uid/drawings/d1`)**: Payload includes extra ghost field `isAdmin: true` -> Denied by `keys().hasOnly(...)`.
5. **Update-Gap Ghost Field (`UPDATE /users/uid/drawings/d1`)**: Payload appends `{ points: [...], hackedFlag: true }` -> Denied by `affectedKeys().hasOnly(...)` + `isValidDrawing(incoming())`.
6. **ID Poisoning (`CREATE /users/uid/drawings/<1500_char_slash_string>`)**: Oversized or path-traversal document ID -> Denied by `isValidId(drawingId)`.
7. **Server Timestamp Forgery (`CREATE /users/uid/positions/p1`)**: Payload sets `createdAt: "2020-01-01T00:00:00Z"` instead of server timestamp `request.time` -> Denied by `createdAt == request.time`.
8. **Closed Position Reopen Attack (`UPDATE /users/uid/positions/p1`)**: Attempts to mutate `status: "OPEN"` or `entryPrice` on an already `CLOSED` position -> Denied by `existing().status == 'OPEN'`.
9. **Array Exhaustion (`UPDATE /users/uid`)**: Injects > 40 `favoriteTools` or > 50 `watchlists` -> Denied by `.size()` bounds.
10. **String Poisoning (`CREATE /users/uid/activityHistory/a1`)**: Injects 10KB string into `detail` (max 500) -> Denied by `.size() <= 500`.
11. **Activity History Tampering (`UPDATE /users/uid/activityHistory/a1`)**: Attempts to rewrite logged entry action/detail -> Denied by `allow update: if false`.
12. **Client Query Scraping (`LIST /users/victimUid/drawings`)**: Attempts unauthenticated or non-owner list query -> Denied by `isOwner(userId) && resource.data.ownerId == request.auth.uid`.
