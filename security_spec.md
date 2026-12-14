# Security Specification: Shape Arrow Escape

## 1. Data Invariants
1. A user profile at `/users/{userId}` can only be read, created, or updated by the authenticated user whose `request.auth.uid == userId`. Listing `/users` is strictly denied.
2. A level record at `/users/{userId}/levelRecords/{levelId}` cannot exist without a valid parent `/users/{userId}` document and matching `userId == request.auth.uid`.
3. A public leaderboard entry at `/leaderboards/{userId}` contains zero PII, must have `isPublic == true`, and can only be written by `request.auth.uid == userId`.
4. All timestamps (`createdAt`, `updatedAt`, `completedAt`) must equal `request.time`. Immutable fields (`userId`, `createdAt`, `levelNumber`, `tier`) cannot be modified on update.
5. Numeric bounds (`score >= 0`, `highestLevel >= 1 && highestLevel <= 5000`, `hintCredits >= 0 && hintCredits <= 9999`) prevent negative or absurd payloads.

## 2. The Dirty Dozen Adversarial Payloads
1. Unauthenticated write to `/leaderboards/user1`: Rejected by `isSignedIn()`.
2. Identity spoofing (`userId: "victimUid"` under `/users/attackerUid`): Rejected by `data.userId == request.auth.uid`.
3. Shadow field injection (`isAdmin: true` in `/users/{uid}`): Rejected by `data.keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
4. Oversized document ID (`/users/aaaa...200chars`): Rejected by `isValidId()`.
5. Client-forged timestamp (`createdAt: "2020-01-01T00:00:00Z"`): Rejected by `incoming().createdAt == request.time`.
6. Cross-user profile read (`get /users/otherUid`): Rejected by `request.auth.uid == userId`.
7. Collection scraping (`list /users`): Rejected by `allow list: if false;`.
8. Non-public leaderboard list query bypass: Rejected by `allow list: if isSignedIn() && resource.data.isPublic == true;`.
9. Negative score or inflated level (`score: -500` or `highestLevel: 999999`): Rejected by numeric bounds in `isValidLeaderboardEntry`.
10. Orphaned level record without parent `/users/{userId}`: Rejected by `exists(/databases/$(database)/documents/users/$(userId))`.
11. Mutating immutable `createdAt` on update: Rejected by `incoming().createdAt == existing().createdAt`.
12. Invalid tier enum (`tier: "godmode"`): Rejected by `data.tier in ['easy', 'hard', 'master', 'ascension']`.
