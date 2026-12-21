// lib/slammys2026.js

import { createHash, timingSafeEqual } from "crypto";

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
      "Blackpool Combat Club (Daniel Bryan & Dean Ambrose)",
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

export const SLAMMY_VOTES_2026_DDL = `
CREATE TABLE IF NOT EXISTS slammy_votes_2026 (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  interpreter_id INT DEFAULT NULL,
  voter_name VARCHAR(120) NOT NULL,
  wrestler_id INT NOT NULL,
  pj_name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL,
  ip_address VARCHAR(64) NOT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  superstar_vote VARCHAR(191) NOT NULL,
  tag_team_vote VARCHAR(191) NOT NULL,
  match_vote VARCHAR(191) NOT NULL,
  rivalry_vote VARCHAR(191) NOT NULL,
  rookie_vote VARCHAR(191) NOT NULL,
  omg_vote VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_slammy2026_email (email),
  UNIQUE KEY uq_slammy2026_ip (ip_address),
  KEY idx_slammy2026_interpreter (interpreter_id),
  KEY idx_slammy2026_wrestler (wrestler_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
`;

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
const BLOCKED_EMAILS = new Set(["lassoeduardo.900@gmail.com"]);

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
  if (BLOCKED_EMAILS.has(email)) {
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

let tableReadyPromise = null;

export async function ensureSlammyVotesTable(pool) {
  if (!tableReadyPromise) {
    tableReadyPromise = pool.query(SLAMMY_VOTES_2026_DDL).catch((err) => {
      tableReadyPromise = null;
      throw err;
    });
  }
  await tableReadyPromise;
}
