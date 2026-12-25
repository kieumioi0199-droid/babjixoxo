# Security Specification — babjxoxo

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unspecified document path denies read and write access.
2. **Verified Admin Identity**: Only an authenticated user with verified email `kieumioi0199@gmail.com` or an existing `/admins/{uid}` record can create, edit, or delete site content, private records, comments, or messages.
3. **Private Content Isolation**: Private `journalPosts`, `albums`, `memories`, hidden `aboutItems`, and inactive `announcements` are unreadable by non-admins via both `get` and `list`.
4. **Password-Protected Album Vault**: Protected album photo lists reside under `/albums/{albumId}/vault/{unlockKey}` where `unlockKey` is `scrypt(passcode, salt)`. Listing this subcollection is strictly disabled (`allow list: if false`). Direct `get` requires knowing the exact 64-char hex key.
5. **PII Isolation**: Visitor contact messages (`/messages/{messageId}`) are create-only for public visitors and readable/manageable exclusively by admins.
6. **Immutable Metadata & Strict Timestamps**: `createdAt` must equal `request.time` on creation and cannot be altered on update; `updatedAt` must equal `request.time` on update.
7. **Anti-Shadow & Volumetric Guards**: Every `create` verifies `hasAll` and `hasOnly` keys; every `update` uses `affectedKeys().hasOnly(...)`; every string and array carries explicit `.size()` caps.

## 2. Dirty Dozen Negative Test Payloads
1. **Unauthenticated Admin Write**: Anonymous write to `/siteConfig/main` -> `PERMISSION_DENIED`.
2. **Spoofed Unverified Email**: Auth token with `email: "kieumioi0199@gmail.com"`, `email_verified: false` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin**: Non-admin writing `/admins/{uid}` -> `PERMISSION_DENIED`.
4. **Private Post Read Leak**: Public visitor calling `get` on `/journalPosts/private1` (`isPublic: false`) -> `PERMISSION_DENIED`.
5. **Private Post List Scrape**: Public visitor calling `list` on `/journalPosts` without `where('isPublic', '==', true)` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Creating a comment with `{ postId, displayName, content, createdAt, isAdmin: true }` -> `PERMISSION_DENIED`.
7. **Value Poisoning on Update**: Public visitor setting `journalPosts/{id}.likesCount = 999999` instead of `+1`/`-1` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Creating a comment with a 300-character or invalid-symbol document ID -> `PERMISSION_DENIED`.
9. **Visitor Message Read Leak**: Public visitor attempting `get` or `list` on `/messages` -> `PERMISSION_DENIED`.
10. **Protected Album Vault Enumeration**: Public visitor calling `list` on `/albums/{id}/vault` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Creating a comment or journal post with backdated client `createdAt` != `request.time` -> `PERMISSION_DENIED`.
12. **Comment on Private/Non-Existent Post**: Creating a comment referencing a missing or private `postId` -> `PERMISSION_DENIED`.
