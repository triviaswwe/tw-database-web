// lib/slammys2026.js

import { createHash, createHmac, timingSafeEqual } from "crypto";

export const SLAMMY_2026_CATEGORIES = [
  {
    key: "superstar",
    column: "superstar_vote",
    title: "Superstar of the Year",
    nominees: [
      "Bret Hart",
      "Christian",
      "Cody Rhodes",
      "Randy Orton",
    ],
  },
  {
    key: "tag_team",
    column: "tag_team_vote",
    title: "Tag Team of the Year",
    nominees: [
      "Blackpool Combat Club (Daniel Bryan & Jon Moxley)",
      "The Legacy (Cody Rhodes & Randy Orton)",
      "The Vision (Seth Rollins & Bron Breakker)",
      "The Hart Re-Foundation (Christian & Shawn Spears)",
    ],
  },
  {
    key: "match",
    column: "match_vote",
    title: "Match of the Year",
    nominees: [
      "Cody Rhodes vs Seth Rollins (Royal Rumble 2026)",
      "Inaugural AAA Mega Ladder Match (NXT TakeOver XXII)",
      "Kyle O'Reilly vs Daniel Bryan (Clash in Italy 2026)",
      "WarGames Match (Survivor Series: WarGames 2026)",
    ],
  },
  {
    key: "rivalry",
    column: "rivalry_vote",
    title: "Rivalry of the Year",
    nominees: [
      "Bret Hart vs Jacob Fatu",
      "Seth Rollins vs Christian",
      "LA Knight vs Finn Bálor",
      "Kyle O'Reilly vs Randy Orton",
    ],
  },
  {
    key: "rookie",
    column: "rookie_vote",
    title: "Rookie of the Year",
    nominees: [
      "Charlie Dempsey",
      "Bravo Americano",
      "Buddy Murphy",
      "Carmelo Hayes",
    ],
  },
  {
    key: "omg",
    column: "omg_vote",
    title: "OMG! Moment of the Year",
    nominees: [
      "LA Knight winning the Intercontinental Championship at Randy Orton's IC Open Challenge on SmackDown",
      "Swerve Strickland winning the back-to-back Royal Rumble match",
      "The re-death of Chris Benoit",
      "The return of Daniel Bryan at Royal Rumble",
    ],
  },
];

export const SLAMMY_2026_CLOSE_AT = "2026-12-28T00:00:00-03:00";
export const SLAMMY_2026_CLOSE_MS = Date.parse(SLAMMY_2026_CLOSE_AT);
export const SLAMMY_2026_CLOSE_LABEL = "lunes 28 de diciembre de 2026 a las 00:00 (ARG)";

export function isSlammy2026VotingClosed(now = Date.now()) {
  return now >= SLAMMY_2026_CLOSE_MS;
}

export function getSlammy2026Countdown(now = Date.now()) {
  const diff = SLAMMY_2026_CLOSE_MS - now;
  if (diff <= 0) {
    return { closed: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSeconds = Math.ceil(diff / 1000);
  return {
    closed: false,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BLOCKED_EMAIL_HASHES = new Set([
  "9ffe8d47ecfc3fceee418ad1b3e2841d694239de7790e235d54ff80481dd9235",
]);

function isBlockedEmail(email) {
  const hash = createHash("sha256").update(email).digest("hex");
  if (BLOCKED_EMAIL_HASHES.has(hash)) return true;
  const extra = process.env.SLAMMY_BLOCKED_EMAILS;
  if (typeof extra === "string" && extra.trim()) {
    return extra
      .split(",")
      .some((item) => item.trim().toLowerCase() === email);
  }
  return false;
}

export function splitNomineeLabel(nominee) {
  if (typeof nominee !== "string") return { main: "", sub: null };
  const match = nominee.match(/^(.+?)\s*\(([^)]+)\)$/);
  if (!match) return { main: nominee, sub: null };
  return { main: match[1].trim(), sub: match[2].trim() };
}

function headerFirstValue(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw : "";
}

// shortcut: 1 vote per IP can block two players sharing home Wi-Fi or carrier CGNAT, upgrade to manual IP review flag if legitimate players collide
export function getClientIp(req) {
  const headers = req?.headers || {};
  const realIp = headerFirstValue(headers["x-real-ip"]).trim();
  const forwarded = headerFirstValue(headers["x-forwarded-for"]).split(",")[0].trim();
  const remoteAddr = typeof req?.socket?.remoteAddress === "string" ? req.socket.remoteAddress.trim() : "";

  const candidate = realIp || forwarded || remoteAddr;
  if (!candidate) return "";

  return candidate.replace(/^::ffff:/i, "").slice(0, 64);
}

export function validateVotePayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Datos del formulario inválidos." };
  }

  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return { ok: false, error: "No se pudo procesar el voto." };
  }

  const rawInterpreterId =
    typeof body.interpreterId === "number"
      ? body.interpreterId
      : typeof body.interpreterId === "string" && /^\d+$/.test(body.interpreterId.trim())
        ? Number(body.interpreterId.trim())
        : NaN;
  if (!Number.isSafeInteger(rawInterpreterId) || rawInterpreterId <= 0) {
    return { ok: false, error: "Selecciona tu intérprete de la lista." };
  }

  const rawWrestlerId =
    typeof body.wrestlerId === "number"
      ? body.wrestlerId
      : typeof body.wrestlerId === "string" && /^\d+$/.test(body.wrestlerId.trim())
        ? Number(body.wrestlerId.trim())
        : NaN;
  if (!Number.isSafeInteger(rawWrestlerId) || rawWrestlerId <= 0) {
    return { ok: false, error: "Selecciona un PJ válido de la lista." };
  }

  // Always lowercase email because TiDB uses utf8mb4_bin (case-sensitive collation)
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 191 || !EMAIL_RE.test(email)) {
    return { ok: false, error: "Ingresa un correo electrónico válido." };
  }
  if (isBlockedEmail(email)) {
    return { ok: false, error: "Este correo electrónico no está habilitado para votar." };
  }

  if (!body.votes || typeof body.votes !== "object" || Array.isArray(body.votes)) {
    return { ok: false, error: "Debes votar en todas las categorías." };
  }

  const votes = {};
  for (const cat of SLAMMY_2026_CATEGORIES) {
    const pick = body.votes[cat.key];
    if (typeof pick !== "string" || !cat.nominees.includes(pick)) {
      return {
        ok: false,
        error: `Selecciona un nominado válido en "${cat.title}".`,
      };
    }
    votes[cat.key] = pick;
  }

  return {
    ok: true,
    data: {
      interpreterId: rawInterpreterId,
      wrestlerId: rawWrestlerId,
      email,
      votes,
    },
  };
}

export function verifyAdminKey(providedKey, expectedKey) {
  if (typeof expectedKey !== "string" || !expectedKey.trim()) {
    return { configured: false, valid: false };
  }
  if (typeof providedKey !== "string" || !providedKey) {
    return { configured: true, valid: false };
  }
  const providedHash = createHash("sha256").update(providedKey).digest();
  const expectedHash = createHash("sha256").update(expectedKey.trim()).digest();
  return {
    configured: true,
    valid: timingSafeEqual(providedHash, expectedHash),
  };
}

export const ADMIN_SESSION_COOKIE = "slammy_admin_session";
export const ADMIN_SESSION_MAX_AGE_SEC = 8 * 60 * 60;

export function createAdminSessionToken(expectedKey, now = Date.now()) {
  if (typeof expectedKey !== "string" || !expectedKey.trim()) {
    throw new Error("SLAMMY_ADMIN_KEY is not configured.");
  }
  const expiresAt = now + ADMIN_SESSION_MAX_AGE_SEC * 1000;
  const sig = createHmac("sha256", expectedKey.trim())
    .update(`slammy2026-admin:${expiresAt}`)
    .digest("hex");
  return `${expiresAt}.${sig}`;
}

export function verifyAdminSessionToken(token, expectedKey, now = Date.now()) {
  if (typeof expectedKey !== "string" || !expectedKey.trim()) {
    return { configured: false, valid: false };
  }
  if (typeof token !== "string" || !token) {
    return { configured: true, valid: false };
  }
  const parts = token.split(".");
  if (parts.length !== 2) {
    return { configured: true, valid: false };
  }
  const [expiresStr, sigHex] = parts;
  if (!/^\d+$/.test(expiresStr) || !/^[0-9a-f]{64}$/.test(sigHex)) {
    return { configured: true, valid: false };
  }
  const expiresAt = Number(expiresStr);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) {
    return { configured: true, valid: false };
  }
  const expectedBuf = createHmac("sha256", expectedKey.trim())
    .update(`slammy2026-admin:${expiresStr}`)
    .digest();
  const providedBuf = Buffer.from(sigHex, "hex");
  return {
    configured: true,
    valid:
      providedBuf.length === expectedBuf.length &&
      timingSafeEqual(providedBuf, expectedBuf),
  };
}

export function getCookieValue(req, name) {
  if (req?.cookies && typeof req.cookies[name] === "string") {
    return req.cookies[name];
  }
  const rawCookie = headerFirstValue(req?.headers?.cookie);
  if (!rawCookie) return "";
  const prefix = `${name}=`;
  for (const part of rawCookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      const value = trimmed.slice(prefix.length);
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return "";
}

export function isSameOriginRequest(req) {
  const host = headerFirstValue(req?.headers?.host).trim().toLowerCase();
  const origin = headerFirstValue(req?.headers?.origin).trim();
  if (origin) {
    if (!host) return false;
    try {
      if (new URL(origin).host.toLowerCase() !== host) return false;
    } catch {
      return false;
    }
  }
  const fetchSite = headerFirstValue(req?.headers?.["sec-fetch-site"])
    .trim()
    .toLowerCase();
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return false;
  }
  return true;
}

// shortcut: in-memory rate limit is per serverless instance, pair with Vercel Firewall rule on /api/slammys-2026/* for global edge enforcement
export function createLoginRateLimiter({
  maxAttempts = 5,
  windowMs = 15 * 60 * 1000,
  maxEntries = 500,
} = {}) {
  const attempts = new Map();

  return {
    check(ip, now = Date.now()) {
      const key = ip || "unknown";
      const entry = attempts.get(key);
      if (!entry) return { allowed: true, retryAfterSec: 0 };
      if (now >= entry.resetAt) {
        attempts.delete(key);
        return { allowed: true, retryAfterSec: 0 };
      }
      if (entry.count >= maxAttempts) {
        return {
          allowed: false,
          retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
        };
      }
      return { allowed: true, retryAfterSec: 0 };
    },
    recordFailure(ip, now = Date.now()) {
      const key = ip || "unknown";
      let entry = attempts.get(key);
      if (entry && now >= entry.resetAt) {
        attempts.delete(key);
        entry = undefined;
      }
      if (!entry) {
        if (attempts.size >= maxEntries) {
          attempts.delete(attempts.keys().next().value);
        }
        entry = { count: 0, resetAt: now + windowMs };
      }
      entry.count += 1;
      attempts.set(key, entry);
      return entry;
    },
    reset(ip) {
      attempts.delete(ip || "unknown");
    },
  };
}
