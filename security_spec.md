# DEADLY WORLD Firestore Security Specification

## Data Invariants
1. Every document at `/users/{userId}` belongs strictly to the authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. No PII (`email`, `phone`, `address`) is stored in `/users/{userId}`. Only operative gameplay fields defined in `firebase-blueprint.json` are permitted.
3. `ownerId` and `createdAt` are immutable after document creation.
4. `createdAt` (on create) and `updatedAt` (on create and update) must strictly equal `request.time`.
5. `allow list` on `/users` is strictly denied to prevent user enumeration/scraping.
6. All updates must pass `isValidUserProfile(incoming())` and match an explicit `affectedKeys().hasOnly(...)` action branch (loadout/callsign update or career stats update).

## The Dirty Dozen Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/uid_alice` with `auth == null`.
2. **Cross-User Read**: `GET /users/uid_alice` authenticated as `uid_bob`.
3. **Collection Enumeration**: `LIST /users` authenticated as any user.
4. **Unverified Email Write**: `CREATE /users/uid_alice` where `auth.token.email_verified == false`.
5. **Identity Spoofing**: `CREATE /users/uid_alice` with `ownerId: "uid_bob"`.
6. **Shadow Field Injection**: `CREATE /users/uid_alice` including extra ghost field `isAdmin: true`.
7. **Oversized Callsign (DoW)**: `UPDATE /users/uid_alice` with 10,000-character `callsign`.
8. **Invalid Enum Value**: `UPDATE /users/uid_alice` with `characterId: "hacked_model"`.
9. **Immutable Field Tampering**: `UPDATE /users/uid_alice` changing `createdAt` or `ownerId`.
10. **Forged Client Timestamp**: `CREATE /users/uid_alice` with client timestamp != `request.time`.
11. **Negative / Overflow Stats**: `UPDATE /users/uid_alice` with `totalKills: -50` or `bestWave: 0`.
12. **Path ID Poisoning**: `GET /users/bad$id/../../../x` failing `isValidId(userId)`.
