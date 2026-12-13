# Security Specification — Numbers Center Firestore Rules

## 1. Data Invariants
1. Default-deny catch-all (`match /{document=**}`) rejects all unmapped paths.
2. Public catalog reads (`numbers`, `tariffs`, `site_settings`) require an authenticated, verified user (`isVerifiedUser()`) for client SDK reads (while unauthenticated SSR/Netlify serverless function uses server credentials), and writes require `isAdmin()`.
3. `orders/{orderId}` creation requires `isVerifiedUser()`, `ownerUid == request.auth.uid`, valid 9-digit `num`, valid `status == 'new'`, `delivery_fee == 0`, server timestamps `createdAt == request.time && updatedAt == request.time`, and `exists(/databases/$(database)/documents/numbers/$(incoming().num))`.
4. Once an order reaches terminal state (`completed` or `cancelled`), non-admins cannot update it; buyers can only read their own orders (`resource.data.ownerUid == request.auth.uid`) and cannot list all orders across users.
5. User PII (`users/{userId}/private/{docId}`) and user favorites (`users/{userId}/favorites/{numId}`) are strictly scoped to `isOwner(userId)` (or `isAdmin()` for support).
6. Bot administration collections (`bot_config`, `bot_buttons`, `mandatory_channels`, `bot_users`, `broadcasts`) and `/admins/{userId}` are strictly restricted to `isAdmin()` (never client-writable by normal users).
7. Admin identity requires `request.auth.token.email_verified == true` AND either `request.auth.token.email == 'zokirov.cx@gmail.com'` or an `/admins/$(request.auth.uid)` marker document.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read on `/orders`**: Missing `request.auth` -> denied.
2. **Shadow field on `/numbers` create**: Extra field `isFeatured: true` -> rejected by `hasOnly(...)`.
3. **Email spoofing for admin**: `email: 'zokirov.cx@gmail.com'` with `email_verified: false` -> denied by `isVerifiedUser()`.
4. **Privilege escalation on `/admins/{uid}`**: Normal user attempts `setDoc` on `/admins/myUid` -> denied.
5. **Cross-user order impersonation**: User A creates order with `ownerUid: 'userB'` -> denied by `ownerUid == request.auth.uid`.
6. **Direct status bypass on order create**: User creates order with `status: 'completed'` -> denied (`status == 'new'`).
7. **Terminal order tamper**: User updates a `completed` order back to `new` -> denied by terminal state lock.
8. **Cross-user PII read**: User A reads `/users/userB/private/profile` -> denied.
9. **Blanket order list scrape**: Normal user queries `/orders` without `where('ownerUid', '==', uid)` -> denied by `allow list` check on `resource.data.ownerUid`.
10. **Oversized ID poisoning**: Document ID longer than 128 chars or containing `/` / `$` -> denied by `isValidId()`.
11. **Client timestamp forgery**: Order created with backdated `createdAt` instead of `request.time` -> denied.
12. **Bot config tamper**: Normal user writes to `/bot_config/main` or `/bot_users/{id}` -> denied (`isAdmin()` required).
