// pages/api/championships/[id]/reigns/index.js

import pool, { setCacheHeaders, setNoStoreHeaders } from "../../../../../lib/db";
import { wrestlerNameSql } from "../../../../../lib/matchUtils";
import { parsePositiveInt, rejectNonGet } from "../../../../../lib/validation";

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (rejectNonGet(req, res)) return;

  const championshipId = parsePositiveInt(req.query.id);
  if (championshipId === null) {
    setNoStoreHeaders(res);
    return res.status(400).json({ error: "Invalid ID" });
  }

  try {
    const [rows] = await pool.query(
      `
      SELECT
        r.id,
        r.reign_number,
        r.won_date,
        r.lost_date,
        DATEDIFF(IFNULL(r.lost_date, CURRENT_DATE()), r.won_date) AS days_held,

        /* ---------- datos singles ---------- */
        r.wrestler_id,
        ${wrestlerNameSql("r.wrestler_id", "r.won_date", "w.wrestler", "m.id")} AS wrestler,
        w.country               AS country,

        /* ---------- intérprete ---------- */
        r.interpreter_id,
        i.interpreter           AS interpreter,
        i.nationality           AS nationality,

        /* ---------- tag-team campeón ---------- */
        r.tag_team_id,
        t.name                  AS team_name,
        
        /* Subconsulta para los miembros del Tag Team al momento de ganar */
        (
          SELECT GROUP_CONCAT(
            DISTINCT CONCAT(
              wrm.id, '|', ${wrestlerNameSql("wrm.id", "r.won_date", "wrm.wrestler", "m.id")}, '|', wrm.country, '|',
              (
                SELECT COUNT(*)
                FROM reign_members rm3
                JOIN championship_reigns r3 ON r3.id = rm3.reign_id
                WHERE rm3.wrestler_id = wrm.id
                  AND r3.championship_id = r.championship_id
                  AND r3.won_date <= r.won_date
              )
            )
            ORDER BY ${wrestlerNameSql("wrm.id", "r.won_date", "wrm.wrestler", "m.id")}
            SEPARATOR ','
          )
          FROM reign_members rm2
          JOIN wrestlers wrm ON wrm.id = rm2.wrestler_id
          WHERE rm2.reign_id = r.id
        ) AS team_members_raw,

        /* Subconsulta para miembros individuales y sus fechas */
        (
          SELECT GROUP_CONCAT(
            DISTINCT CONCAT(
              rm_ind.wrestler_id, '|', ${wrestlerNameSql("wi.id", "r.won_date", "wi.wrestler", "m.id")}, '|', wi.country, '|',
              DATE_FORMAT(rm_ind.start_date,'%Y-%m-%d'), '|',
              IFNULL(DATE_FORMAT(rm_ind.end_date,'%Y-%m-%d'),'')
            )
            ORDER BY ${wrestlerNameSql("wi.id", "r.won_date", "wi.wrestler", "m.id")}
            SEPARATOR ','
          )
          FROM reign_members rm_ind
          JOIN wrestlers wi ON wi.id = rm_ind.wrestler_id
          WHERE rm_ind.reign_id = r.id
        ) AS individual_members_raw,

        /* ---------- Datos del Combate donde Ganaron ---------- */
        m.event_id,
        e.name                  AS event_name,
        m.notes                 AS notes,
        
        /* Subconsulta para Rival Tag-Team (Retorna el primero que encuentre para compatibilidad) */
        (
          SELECT ot.id
          FROM match_participants mp_opp
          JOIN tag_teams ot ON ot.id = mp_opp.tag_team_id
          WHERE mp_opp.match_id = m.id
            AND mp_opp.tag_team_id <> r.tag_team_id
          LIMIT 1
        ) AS opponent_tag_team_id,

        (
          SELECT ot.name
          FROM match_participants mp_opp
          JOIN tag_teams ot ON ot.id = mp_opp.tag_team_id
          WHERE mp_opp.match_id = m.id
            AND mp_opp.tag_team_id <> r.tag_team_id
          LIMIT 1
        ) AS opponent_team_name,

        (
          SELECT GROUP_CONCAT(
            DISTINCT CONCAT(opp_part.wrestler_id, '|', ${wrestlerNameSql("wot.id", "r.won_date", "wot.wrestler", "m.id")}, '|', wot.country)
            ORDER BY ${wrestlerNameSql("wot.id", "r.won_date", "wot.wrestler", "m.id")}
            SEPARATOR ','
          )
          FROM match_participants mp_opp
          JOIN match_participants opp_part ON opp_part.match_id = m.id AND opp_part.tag_team_id = mp_opp.tag_team_id
          JOIN wrestlers wot ON wot.id = opp_part.wrestler_id
          WHERE mp_opp.match_id = m.id
            AND mp_opp.tag_team_id <> r.tag_team_id
          LIMIT 1
        ) AS opponent_team_members_raw,

        /* Subconsulta para Rival Single (Todos los oponentes) */
        (
          SELECT GROUP_CONCAT(
            DISTINCT CONCAT(w_opp.id, '|', ${wrestlerNameSql("w_opp.id", "r.won_date", "w_opp.wrestler", "m.id")}, '|', w_opp.country)
            ORDER BY ${wrestlerNameSql("w_opp.id", "r.won_date", "w_opp.wrestler", "m.id")}
            SEPARATOR ','
          )
          FROM match_participants mp_opp
          JOIN wrestlers w_opp ON w_opp.id = mp_opp.wrestler_id
          WHERE r.tag_team_id IS NULL 
            AND mp_opp.match_id = m.id
            AND mp_opp.wrestler_id <> r.wrestler_id
        ) AS opponents_raw,

        /* ---------- ERA ---------- */
        era.name                AS era_name

      FROM championship_reigns r

      /* Joins base (sin multiplicadores) */
      LEFT JOIN wrestlers    w  ON w.id = r.wrestler_id
      LEFT JOIN interpreters i  ON i.id = r.interpreter_id
      LEFT JOIN tag_teams    t  ON t.id = r.tag_team_id
      LEFT JOIN events       e  ON e.id = r.event_id

      LEFT JOIN eras era
        ON r.won_date >= era.start_date
       AND (era.end_date IS NULL OR r.won_date <= era.end_date)

      /* Solo extraemos la info base del combate */
      LEFT JOIN (
        SELECT m1.id, m1.championship_id, m1.event_id, m1.notes
        FROM matches m1
        JOIN (
          SELECT championship_id, event_id, MIN(id) AS min_id
          FROM matches
          WHERE title_changed = 1
          GROUP BY championship_id, event_id
        ) fm ON m1.id = fm.min_id
      ) AS m
        ON m.championship_id = r.championship_id
       AND m.event_id        = r.event_id

      WHERE r.championship_id = ?
      
/* Agrupación simple que garantiza 1 fila por reinado */
      GROUP BY 
        r.id, 
        r.reign_number, 
        r.won_date, 
        r.lost_date, 
        r.wrestler_id, 
        w.wrestler, 
        w.country, 
        r.interpreter_id, 
        i.interpreter, 
        i.nationality, 
        r.tag_team_id, 
        t.name, 
        r.event_id, 
        e.name, 
        m.id,
        m.notes, 
        era.name,
        era.start_date
      ORDER BY era.start_date, r.won_date
      `,
      [championshipId],
    );

    setCacheHeaders(res, 120);
    return res.status(200).json(rows);
  } catch (err) {
    console.error("Database error in /api/championships/[id]/reigns:", err);
    setNoStoreHeaders(res);
    return res.status(500).json({ error: "Database error" });
  }
}
