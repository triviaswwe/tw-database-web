import assert from "node:assert/strict";
import {
  SLAMMY_2026_CATEGORIES,
  SLAMMY_2026_CLOSE_AT,
  SLAMMY_2026_CLOSE_MS,
  createAdminSessionToken,
  createLoginRateLimiter,
  getClientIp,
  getCookieValue,
  getSlammy2026Countdown,
  isSameOriginRequest,
  isSlammy2026VotingClosed,
  splitNomineeLabel,
  validateVotePayload,
  verifyAdminKey,
  verifyAdminSessionToken,
} from "../lib/slammys2026.js";

// 1. splitNomineeLabel
assert.deepEqual(splitNomineeLabel("Bret Hart"), {
  main: "Bret Hart",
  sub: null,
});
assert.deepEqual(
  splitNomineeLabel("The Legacy (Cody Rhodes & Randy Orton)"),
  {
    main: "The Legacy",
    sub: "Cody Rhodes & Randy Orton",
  }
);
assert.deepEqual(
  splitNomineeLabel("WarGames Match (Survivor Series: WarGames 2026)"),
  {
    main: "WarGames Match",
    sub: "Survivor Series: WarGames 2026",
  }
);

// 2. getClientIp
assert.equal(
  getClientIp({
    headers: {
      "x-real-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.99, 10.0.0.1",
    },
    socket: { remoteAddress: "127.0.0.1" },
  }),
  "203.0.113.10"
);
assert.equal(
  getClientIp({
    headers: {
      "x-forwarded-for": "198.51.100.7, 10.0.0.1",
    },
  }),
  "198.51.100.7"
);
assert.equal(
  getClientIp({
    headers: {},
    socket: { remoteAddress: "::ffff:192.0.2.5" },
  }),
  "192.0.2.5"
);
assert.equal(getClientIp({ headers: {} }), "");

// 3. validateVotePayload
const validVotes = Object.fromEntries(
  SLAMMY_2026_CATEGORIES.map((c) => [c.key, c.nominees[0]])
);
const validResult = validateVotePayload({
  interpreterId: "1",
  wrestlerId: "4",
  email: "  USER@Example.COM ",
  website: "",
  votes: validVotes,
});
assert.equal(validResult.ok, true);
assert.equal(validResult.data.interpreterId, 1);
assert.equal(validResult.data.wrestlerId, 4);
assert.equal(validResult.data.email, "user@example.com");

// Reject honeypot
assert.equal(
  validateVotePayload({
    interpreterId: 1,
    wrestlerId: 4,
    email: "bot@example.com",
    website: "https://spam.example",
    votes: validVotes,
  }).ok,
  false
);

// Reject invalid interpreterId
assert.equal(
  validateVotePayload({
    interpreterId: 0,
    wrestlerId: 4,
    email: "lucas@example.com",
    votes: validVotes,
  }).ok,
  false
);

// Reject blocked email (case-insensitive via env override)
process.env.SLAMMY_BLOCKED_EMAILS = "blocked@example.com";
assert.equal(
  validateVotePayload({
    interpreterId: 1,
    wrestlerId: 4,
    email: "  BLOCKED@Example.com ",
    votes: validVotes,
  }).ok,
  false
);
delete process.env.SLAMMY_BLOCKED_EMAILS;

// Reject invalid email
assert.equal(
  validateVotePayload({
    interpreterId: 1,
    wrestlerId: 4,
    email: "not-an-email",
    votes: validVotes,
  }).ok,
  false
);

// Reject invalid wrestlerId
assert.equal(
  validateVotePayload({
    interpreterId: 1,
    wrestlerId: -1,
    email: "lucas@example.com",
    votes: validVotes,
  }).ok,
  false
);

// Reject missing category
const missingVotes = { ...validVotes };
delete missingVotes.omg;
assert.equal(
  validateVotePayload({
    interpreterId: 1,
    wrestlerId: 4,
    email: "lucas@example.com",
    votes: missingVotes,
  }).ok,
  false
);

// Reject tampered nominee
assert.equal(
  validateVotePayload({
    interpreterId: 1,
    wrestlerId: 4,
    email: "lucas@example.com",
    votes: { ...validVotes, superstar: "Not Nominated" },
  }).ok,
  false
);

// 4. verifyAdminKey
assert.deepEqual(verifyAdminKey("secret", ""), {
  configured: false,
  valid: false,
});
assert.deepEqual(verifyAdminKey("secret", undefined), {
  configured: false,
  valid: false,
});
assert.deepEqual(verifyAdminKey("wrong", "secret"), {
  configured: true,
  valid: false,
});
assert.deepEqual(verifyAdminKey("secrex", "secret"), {
  configured: true,
  valid: false,
});
assert.deepEqual(verifyAdminKey("secret", "secret"), {
  configured: true,
  valid: true,
});

// 5. Closing deadline (2026-12-28 00:00 ART = 2026-12-28T03:00:00.000Z)
assert.equal(new Date(SLAMMY_2026_CLOSE_AT).toISOString(), "2026-12-28T03:00:00.000Z");
assert.equal(isSlammy2026VotingClosed(SLAMMY_2026_CLOSE_MS - 1), false);
assert.equal(isSlammy2026VotingClosed(SLAMMY_2026_CLOSE_MS), true);
assert.equal(isSlammy2026VotingClosed(SLAMMY_2026_CLOSE_MS + 1), true);
assert.deepEqual(
  getSlammy2026Countdown(SLAMMY_2026_CLOSE_MS - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000),
  { closed: false, days: 2, hours: 3, minutes: 4, seconds: 5 }
);
assert.deepEqual(getSlammy2026Countdown(SLAMMY_2026_CLOSE_MS - 500), {
  closed: false,
  days: 0,
  hours: 0,
  minutes: 0,
  seconds: 1,
});
assert.deepEqual(getSlammy2026Countdown(SLAMMY_2026_CLOSE_MS), {
  closed: true,
  days: 0,
  hours: 0,
  minutes: 0,
  seconds: 0,
});

// 6. Admin session token helpers
const tokenNow = 1_700_000_000_000;
const validToken = createAdminSessionToken("super-secret", tokenNow);
assert.deepEqual(verifyAdminSessionToken(validToken, "", tokenNow), {
  configured: false,
  valid: false,
});
assert.deepEqual(verifyAdminSessionToken(validToken, "super-secret", tokenNow + 1000), {
  configured: true,
  valid: true,
});
assert.deepEqual(verifyAdminSessionToken(validToken, "wrong-secret", tokenNow + 1000), {
  configured: true,
  valid: false,
});
assert.deepEqual(
  verifyAdminSessionToken(`${validToken.slice(0, -1)}0`, "super-secret", tokenNow + 1000),
  { configured: true, valid: false }
);
assert.deepEqual(
  verifyAdminSessionToken(validToken, "super-secret", tokenNow + 9 * 60 * 60 * 1000),
  { configured: true, valid: false }
);

// 7. Cookie parsing
assert.equal(getCookieValue({ cookies: { a: "1" } }, "a"), "1");
assert.equal(
  getCookieValue({ headers: { cookie: "foo=bar; slammy_admin_session=abc%2Edef; z=2" } }, "slammy_admin_session"),
  "abc.def"
);
assert.equal(getCookieValue({ headers: {} }, "slammy_admin_session"), "");

// 8. Same-origin check
assert.equal(
  isSameOriginRequest({ headers: { host: "triviaswwe.vercel.app", origin: "https://triviaswwe.vercel.app" } }),
  true
);
assert.equal(
  isSameOriginRequest({ headers: { host: "triviaswwe.vercel.app", origin: "https://evil.example" } }),
  false
);
assert.equal(
  isSameOriginRequest({ headers: { host: "triviaswwe.vercel.app", "sec-fetch-site": "cross-site" } }),
  false
);

// 9. Login rate limiter
const limiter = createLoginRateLimiter({ maxAttempts: 5, windowMs: 60_000 });
const t0 = 1_700_000_000_000;
for (let i = 0; i < 5; i++) {
  assert.equal(limiter.check("203.0.113.1", t0).allowed, true);
  limiter.recordFailure("203.0.113.1", t0);
}
const blocked = limiter.check("203.0.113.1", t0 + 1000);
assert.equal(blocked.allowed, false);
assert.ok(blocked.retryAfterSec > 0);
assert.equal(limiter.check("203.0.113.1", t0 + 60_000).allowed, true);
limiter.recordFailure("203.0.113.2", t0);
limiter.reset("203.0.113.2");
assert.equal(limiter.check("203.0.113.2", t0).allowed, true);

console.log("All Slammy 2026 helper checks passed.");
