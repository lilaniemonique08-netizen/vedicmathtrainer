# Math Rush Firestore Security Specification

## 1. Data Invariants
1. **No PII in Firestore**: Neither `playerProfiles` nor `mathRushLeaderboard` stores emails, phone numbers, or addresses.
2. **Profile Ownership**: `/playerProfiles/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`, with `data.uid == request.auth.uid`.
3. **Score Attribution & Bounds**: `/mathRushLeaderboard/{entryId}` entries can only be created by a verified authenticated user with `data.uid == request.auth.uid`, `correct` in `0..500`, `wrong` in `0..3`, `elapsedSec` in `1..180`, `reason` in `['timeout', 'strikes']`, `playerName` length `1..20`, and server timestamps `createdAt == request.time`, `updatedAt == request.time`.
4. **Immutable Score Metrics**: Once a `mathRushLeaderboard` entry is created, `uid`, `correct`, `wrong`, `elapsedSec`, `reason`, and `createdAt` can never be altered; the owner may only update `playerName` and `updatedAt`.
5. **Bounded Queries**: List queries on `mathRushLeaderboard` require an authenticated user, `request.query.limit <= 50`, and an explicit rule-enforced constraint (`resource.data.correct >= 0 || resource.data.uid == request.auth.uid`).

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. Unauthenticated read/list on `playerProfiles` or `mathRushLeaderboard` -> `PERMISSION_DENIED`.
2. Unverified email (`email_verified: false`) attempting `create` or `update` -> `PERMISSION_DENIED`.
3. Reading another user's `playerProfiles/{otherUid}` -> `PERMISSION_DENIED`.
4. Creating `playerProfiles/{myUid}` with mismatched `uid: "otherUid"` -> `PERMISSION_DENIED`.
5. Creating `playerProfiles/{myUid}` with extra ghost field `isAdmin: true` -> `PERMISSION_DENIED`.
6. Creating `playerProfiles/{myUid}` with 100-char `nickname` (> 20 maxLength) -> `PERMISSION_DENIED`.
7. Creating `mathRushLeaderboard/{id}` with `uid: "otherUid"` (identity spoofing) -> `PERMISSION_DENIED`.
8. Creating `mathRushLeaderboard/{id}` with `correct: 9999` (> 500 bound) or `wrong: 5` -> `PERMISSION_DENIED`.
9. Creating `mathRushLeaderboard/{id}` with forged client `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
10. Updating another user's `mathRushLeaderboard/{entryId}` `playerName` -> `PERMISSION_DENIED`.
11. Updating own `mathRushLeaderboard/{entryId}` to inflate `correct` (`affectedKeys` includes `correct`) -> `PERMISSION_DENIED`.
12. Listing `mathRushLeaderboard` without `limit <= 50` or listing `playerProfiles` -> `PERMISSION_DENIED`.
