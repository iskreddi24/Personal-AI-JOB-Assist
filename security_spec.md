# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Single-Owner Exclusivity**: Only one verified Google user may claim `/config/owner`. Once claimed, `/config/owner` is immutable (`update`, `delete` denied), and all `/owners/{ownerUid}` and nested subcollections reject any caller whose `request.auth.uid != get(/databases/$(database)/documents/config/owner).data.ownerUid`.
2. **Email Verification Mandate**: Unverified accounts (`request.auth.token.email_verified != true`) are rejected on all reads and writes.
3. **Path Variable Hardening**: Every single-document operation validates document IDs via `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
4. **Master Gate Sync**: Every subcollection read (`get`), create, update, and delete validates parent ownership via `get(/databases/$(database)/documents/owners/$(ownerUid))` and verifies `data.ownerUid == ownerUid == request.auth.uid`.
5. **List Query Enforcement**: All `allow list` rules check `resource.data.ownerUid == request.auth.uid` directly without `get()` lookups.
6. **Temporal & Immutable Integrity**: `createdAt == request.time` on create; `ownerUid` and `createdAt` cannot change on update; `updatedAt == request.time` on update.
7. **Append-Only Audit Logs**: `/owners/{ownerUid}/auditLogs/{logId}` allows `get`, `list`, `create` by owner only; `update` and `delete` are strictly forbidden.
8. **Strict Field Allowlisting**: Every entity uses `isValid[Entity]()` checking required fields (`hasAll`), allowed fields (`hasOnly`), types, and bounded string/array sizes, plus `affectedKeys().hasOnly(...)` on updates.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Second User Owner Claim**: Authenticated User B attempts `create` on `/config/owner` after User A claimed it.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `create` on `/owners/{uid}`.
3. **Cross-Owner Subcollection Read**: User B attempts `get` on `/owners/{userA}/jobs/{jobId}`.
4. **Cross-Owner List Scraping**: User B runs `list` on `/owners/{userA}/applications` without matching `ownerUid`.
5. **Identity Spoofing on Create**: User A attempts `create` on `/owners/{userA}/skills/s1` with `ownerUid: "userB"`.
6. **Shadow / Ghost Field Injection**: User A attempts `create` on `/owners/{userA}/skills/s1` including `"isAdmin": true`.
7. **ID Poisoning**: User A attempts `create` on `/owners/{userA}/jobs/../../../etc/passwd` or 500-char ID.
8. **Client Timestamp Forgery**: User A attempts `create` on `/owners/{userA}/applications/a1` with backdated `createdAt`.
9. **Immutable Owner Mutation**: User A attempts `update` on `/owners/{userA}/applications/a1` modifying `ownerUid` or `createdAt`.
10. **Audit Log Tampering**: User A attempts `update` or `delete` on `/owners/{userA}/auditLogs/l1`.
11. **Value Type / Size Poisoning**: User A attempts `update` on `/owners/{userA}/jobs/j1` setting `title` to a number or a >250-char string.
12. **Blanket Root Access**: Any user attempts read/write on an undeclared collection `/secrets/key`.
