// pages/api/slammys-2026/results.js

import pool, { setNoStoreHeaders } from "../../../lib/db";
import {
  SLAMMY_2026_CATEGORIES,
  ensureSlammyVotesTable,
  verifyAdminKey,
} from "../../../lib/slammys2026";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "16kb",
    },
  },
};

export default async function handler(req, res) {
  setNoStoreHeaders(res);

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const providedKey =
    typeof req.body?.key === "string"
      ? req.body.key
      : typeof req.headers["x-slammy-key"] === "string"
        ? req.headers["x-slammy-key"]
        : "";

  const auth = verifyAdminKey(providedKey, process.env.SLAMMY_ADMIN_KEY);
  if (!auth.configured) {
    return res.status(503).json({
      error: "La variable SLAMMY_ADMIN_KEY no está configurada en el servidor.",
    });
  }
  if (!auth.valid) {
    return res.status(401).json({ error: "Clave incorrecta." });
  }

  try {
    await ensureSlammyVotesTable(pool);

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
