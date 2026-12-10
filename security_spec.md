# Security Specification — ClearLedger Firestore Rules

## 1. Data Invariants
1. **Strict Ownership & Isolation**: Every user profile (`/users/{userId}`), transaction (`/users/{userId}/transactions/{transactionId}`), and budget (`/users/{userId}/budgets/{budgetId}`) can only be read or modified by the authenticated user whose `request.auth.uid == userId` with a verified email (`request.auth.token.email_verified == true`).
2. **Master Gate Parent Integrity**: No transaction or budget can be created unless the parent `/users/{userId}` profile document exists and belongs to `request.auth.uid`.
3. **Immutable Ownership & Creation Timestamps**: `userId` and `createdAt` can never be modified after document creation; `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on every write.
4. **Strict Schema & Size Bounds**: Every document enforces exact key allowlists (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), valid enums, positive finite numeric ranges, strict regex date format (`YYYY-MM-DD`), and string length caps.
5. **Path ID Hardening**: All single-document operations (`get`, `create`, `update`, `delete`) validate document IDs against `^[a-zA-Z0-9_\-]+$` with `size() <= 128`.
6. **Zero Client Query Delegation**: Every `allow list` rule enforces `isOwner(userId) && resource.data.userId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Identity Spoofing on Profile Create**: Authenticated as `userA`, attempt to create `/users/userB` with `userId: "userB"`.
2. **Cross-Tenant Transaction Read**: Authenticated as `userA`, attempt `get` or `list` on `/users/userB/transactions`.
3. **Unverified Email Write**: Authenticated with `email_verified: false`, attempt to create a transaction at `/users/userA/transactions/tx1`.
4. **Shadow / Ghost Field Injection (Create)**: Create transaction with all valid fields plus extra ghost field `isAdmin: true`.
5. **Shadow / Ghost Field Injection (Update)**: Update transaction title while sneaking in `role: "superadmin"` or `userId: "userB"`.
6. **Immutable `createdAt` Tampering**: Update transaction while modifying `createdAt` to a past timestamp.
7. **Forged Client Timestamp**: Create transaction with client-supplied `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
8. **Negative or Out-of-Bounds Amount**: Create transaction with `amount: -500` or `amount: 999999999`.
9. **Value Poisoning on Update**: Update whitelisted field `title` with a 500-character string or boolean `true`.
10. **Path ID Poisoning**: Attempt to create a transaction with a 200-character or special-character document ID (`tx/../../hack` or `a`.repeat(200)).
11. **Orphaned Subcollection Write**: Attempt to create `/users/userA/transactions/tx1` before parent `/users/userA` exists.
12. **Invalid Enum / Category Injection**: Create a budget for category `"CryptoScam"` or transaction with `date: "not-a-date"`.
