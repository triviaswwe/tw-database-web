// pages/api/slammys-2026/results.js

import pool, { setNoStoreHeaders } from "../../../lib/db";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SEC,
  SLAMMY_2026_CATEGORIES,
  createAdminSessionToken,
  createLoginRateLimiter,
  getClientIp,
  getCookieValue,
  isSameOriginRequest,
  verifyAdminKey,
  verifyAdminSessionToken,
} from "../../../lib/slammys2026";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "16kb",
    },
  },
};

const loginLimiter = createLoginRateLimiter();

function buildSessionCookie(token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/api/slammys-2026; HttpOnly; SameSite=Strict; Max-Age=${ADMIN_SESSION_MAX_AGE_SEC}${secure}`;
}

function buildClearSessionCookie() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ADMIN_SESSION_COOKIE}=; Path=/api/slammys-2026; HttpOnly; SameSite=Strict; Max-Age=0${secure}`;
}

export default async function handler(req, res) {
  setNoStoreHeaders(res);

  if (req.method !== "GET" && req.method !== "POST" && req.method !== "DELETE") {
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if ((req.method === "POST" || req.method === "DELETE") && !isSameOriginRequest(req)) {
    return res.status(403).json({ error: "Origen de solicitud no permitido." });
  }

  if (req.method === "DELETE" || (req.method === "POST" && req.body?.action === "logout")) {
    res.setHeader("Set-Cookie", buildClearSessionCookie());
    return res.status(200).json({ ok: true });
  }

  const expectedKey = process.env.SLAMMY_ADMIN_KEY;
  if (typeof expectedKey !== "string" || !expectedKey.trim()) {
    return res.status(503).json({
      error: "La variable SLAMMY_ADMIN_KEY no está configurada en el servidor.",
    });
  }

  const ip = getClientIp(req) || "unknown";
  const rate = loginLimiter.check(ip);
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfterSec));
    return res.status(429).json({
      error: "Demasiados intentos fallidos. Intenta nuevamente más tarde.",
    });
  }

  const providedKey =
    req.method === "POST" && typeof req.body?.key === "string"
      ? req.body.key
      : typeof req.headers["x-slammy-key"] === "string"
        ? req.headers["x-slammy-key"]
        : "";

  if (providedKey) {
    const auth = verifyAdminKey(providedKey, expectedKey);
    if (!auth.valid) {
      loginLimiter.recordFailure(ip);
      await new Promise((r) => setTimeout(r, 400));
      res.setHeader("Set-Cookie", buildClearSessionCookie());
      return res.status(401).json({ error: "Clave incorrecta." });
    }
    loginLimiter.reset(ip);
    res.setHeader(
      "Set-Cookie",
      buildSessionCookie(createAdminSessionToken(expectedKey))
    );
  } else {
    const cookieToken = getCookieValue(req, ADMIN_SESSION_COOKIE);
    if (!cookieToken) {
      return res.status(401).json({ error: "Sesión no iniciada." });
    }
    const sessionAuth = verifyAdminSessionToken(cookieToken, expectedKey);
    if (!sessionAuth.valid) {
      res.setHeader("Set-Cookie", buildClearSessionCookie());
      return res.status(401).json({
        error: "Sesión expirada. Ingresa la clave nuevamente.",
      });
    }
  }

  try {
    const [rows] = await pool.query(
      `SELECT
        id,
        interpreter_id,
        voter_name,
        wrestler_id,
        pj_name,
        email,
        ip_address,
        superstar_vote,
        tag_team_vote,
        match_vote,
        rivalry_vote,
        rookie_vote,
        omg_vote,
        created_at
      FROM slammy_votes_2026
      ORDER BY created_at DESC, id DESC`
    );

    const totalVotes = rows.length;
    const pjCounts = new Map();
    const interpreterCounts = new Map();
    for (const row of rows) {
      pjCounts.set(row.wrestler_id, (pjCounts.get(row.wrestler_id) || 0) + 1);
      if (row.interpreter_id) {
        interpreterCounts.set(
          row.interpreter_id,
          (interpreterCounts.get(row.interpreter_id) || 0) + 1
        );
      }
    }

    const categories = SLAMMY_2026_CATEGORIES.map((cat) => {
      const counts = new Map(cat.nominees.map((nom) => [nom, 0]));
      for (const row of rows) {
        const pick = row[cat.column];
        if (counts.has(pick)) {
          counts.set(pick, counts.get(pick) + 1);
        }
      }

      const standings = cat.nominees
        .map((nominee) => {
          const count = counts.get(nominee) || 0;
          const percentage =
            totalVotes > 0 ? Math.round((count / totalVotes) * 1000) / 10 : 0;
          return { nominee, count, percentage };
        })
        .sort((a, b) => b.count - a.count || a.nominee.localeCompare(b.nominee));

      return {
        key: cat.key,
        title: cat.title,
        standings,
      };
    });

    const votes = rows.map((row) => ({
      id: row.id,
      interpreterId: row.interpreter_id,
      voterName: row.voter_name,
      duplicateInterpreter:
        row.interpreter_id != null &&
        (interpreterCounts.get(row.interpreter_id) || 0) > 1,
      wrestlerId: row.wrestler_id,
      pjName: row.pj_name,
      duplicatePj: (pjCounts.get(row.wrestler_id) || 0) > 1,
      email: row.email,
      ipAddress: row.ip_address,
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : row.created_at,
      votes: {
        superstar: row.superstar_vote,
        tag_team: row.tag_team_vote,
        match: row.match_vote,
        rivalry: row.rivalry_vote,
        rookie: row.rookie_vote,
        omg: row.omg_vote,
      },
    }));

    return res.status(200).json({ totalVotes, categories, votes });
  } catch (err) {
    console.error("Error fetching Slammy 2026 results:", err);
    return res.status(500).json({ error: "Error al cargar los resultados." });
  }
}
