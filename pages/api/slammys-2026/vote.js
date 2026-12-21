// pages/api/slammys-2026/vote.js

import pool, { setNoStoreHeaders } from "../../../lib/db";
import {
  ensureSlammyVotesTable,
  getClientIp,
  isSlammy2026VotingClosed,
  validateVotePayload,
} from "../../../lib/slammys2026";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "32kb",
    },
  },
};

const DUPLICATE_ERROR =
  "Ya se registró un voto con este correo electrónico o desde esta conexión (IP). Solo se permite un voto por persona.";

export default async function handler(req, res) {
  setNoStoreHeaders(res);

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (isSlammy2026VotingClosed()) {
    return res.status(403).json({
      error: "Las votaciones de los Slammy Awards 2026 ya cerraron.",
    });
  }

  const parsed = validateVotePayload(req.body);
  if (!parsed.ok) {
    return res.status(400).json({ error: parsed.error });
  }

  const ip = getClientIp(req);
  if (!ip) {
    return res.status(400).json({ error: "No se pudo verificar la IP de conexión." });
  }

  const { interpreterId, wrestlerId, email, votes } = parsed.data;
  const userAgent =
    typeof req.headers["user-agent"] === "string"
      ? req.headers["user-agent"].slice(0, 255) || null
      : null;

  try {
    await ensureSlammyVotesTable(pool);

    const [pairRows] = await pool.query(
      `SELECT i.interpreter AS voter_name, w.wrestler AS pj_name
       FROM wrestler_interpreter wi
       JOIN interpreters i ON i.id = wi.interpreter_id
       JOIN wrestlers w ON w.id = wi.wrestler_id
       WHERE wi.interpreter_id = ? AND wi.wrestler_id = ?
       LIMIT 1`,
      [interpreterId, wrestlerId]
    );
    if (!pairRows.length) {
      return res.status(400).json({
        error:
          "El PJ seleccionado no está vinculado al intérprete elegido. Verifica tus datos para poder votar.",
      });
    }
    const { voter_name: voterName, pj_name: pjName } = pairRows[0];

    const [dupRows] = await pool.query(
      "SELECT id FROM slammy_votes_2026 WHERE email = ? OR ip_address = ? LIMIT 1",
      [email, ip]
    );
    if (dupRows.length > 0) {
      return res.status(409).json({ error: DUPLICATE_ERROR });
    }

    await pool.query(
      `INSERT INTO slammy_votes_2026 (
        interpreter_id, voter_name, wrestler_id, pj_name, email, ip_address, user_agent,
        superstar_vote, tag_team_vote, match_vote, rivalry_vote, rookie_vote, omg_vote
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        interpreterId,
        voterName,
        wrestlerId,
        pjName,
        email,
        ip,
        userAgent,
        votes.superstar,
        votes.tag_team,
        votes.match,
        votes.rivalry,
        votes.rookie,
        votes.omg,
      ]
    );

    return res.status(201).json({ ok: true, voterName, pjName });
  } catch (err) {
    if (err?.code === "ER_DUP_ENTRY" || err?.errno === 1062) {
      return res.status(409).json({ error: DUPLICATE_ERROR });
    }
    console.error("Error saving Slammy 2026 vote:", err);
    return res.status(500).json({
      error: "Ocurrió un error al guardar tu voto. Intenta nuevamente en unos momentos.",
    });
  }
}
