/**
 * Security Rules Verification Spec for WangI Web (Dirty Dozen Cases).
 *
 * Run against the Firebase Local Emulator Suite once @firebase/rules-unit-testing
 * and a test runner (e.g. vitest) are configured locally:
 *   firebase emulators:exec --only firestore "npx vitest run firestore.rules.test.ts"
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: "Cross-tenant get /users/userA/transactions/tx1 as userB", expected: "PERMISSION_DENIED" },
  { id: 2, name: "Cross-tenant list /users/userA/wallets as userB", expected: "PERMISSION_DENIED" },
  { id: 3, name: "Root /users collection enumeration as userB", expected: "PERMISSION_DENIED" },
  { id: 4, name: "Identity spoofing ownerId='userB' inside /users/userA/wallets/w1", expected: "PERMISSION_DENIED" },
  { id: 5, name: "Shadow field isAdmin=true injected into /users/userA/bills/b1", expected: "PERMISSION_DENIED" },
  { id: 6, name: "Unverified email write to /users/userA/transactions/tx2", expected: "PERMISSION_DENIED" },
  { id: 7, name: "ID poisoning with 200-char walletId", expected: "PERMISSION_DENIED" },
  { id: 8, name: "Type/value poisoning: negative or string amount on transaction update", expected: "PERMISSION_DENIED" },
  { id: 9, name: "Immutable ownerId / createdAt tamper on savings update", expected: "PERMISSION_DENIED" },
  { id: 10, name: "Forged client updatedAt timestamp instead of request.time", expected: "PERMISSION_DENIED" },
  { id: 11, name: "Array exhaustion: 150 receiptItems exceeding cap of 50", expected: "PERMISSION_DENIED" },
  { id: 12, name: "Orphan subcollection write when /users/userA does not exist", expected: "PERMISSION_DENIED" },
] as const;
