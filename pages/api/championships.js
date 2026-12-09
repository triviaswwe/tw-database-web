// pages/api/championships.js

import { query, setCacheHeaders, setNoStoreHeaders } from '../../lib/db';
import { rejectNonGet } from '../../lib/validation';
import { getChampionshipCategory } from '../../hooks/useChampionshipHelpers';

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (rejectNonGet(req, res)) return;

  try {
    const [championships, images] = await Promise.all([
      query(
        `SELECT id, title_name, date_established, type
         FROM championships
         WHERE show_in_ui = 1
         ORDER BY id ASC`
      ),
      // Por cada campeonato: imagen activa (sin end_date) o la más reciente
      query(
        `SELECT championship_id, image_url, end_date
         FROM championship_titles
         WHERE (championship_id, start_date) IN (
           SELECT championship_id, MAX(start_date)
           FROM championship_titles
           GROUP BY championship_id
         )`
      ),
    ]);

    // Preferir fila activa (end_date IS NULL) si hay varias por campeonato
    const titleMetaMap = {};
    for (const row of images) {
      const prev = titleMetaMap[row.championship_id];
      if (!prev || row.end_date === null) {
        titleMetaMap[row.championship_id] = {
          image_url: row.image_url,
          is_active: row.end_date === null,
        };
      }
    }

    const rows = championships.map((c) => {
      const meta = titleMetaMap[c.id];
      const isActive = meta ? meta.is_active : true;
      return {
        ...c,
        image_url: meta?.image_url ?? null,
        is_active: isActive,
        category: getChampionshipCategory(c.type, isActive),
      };
    });

    setCacheHeaders(res, 300);
    res.status(200).json(rows);
  } catch (err) {
    console.error('Error in /api/championships:', err);
    setNoStoreHeaders(res);
    res.status(500).json({ error: 'Database error' });
  }
}
