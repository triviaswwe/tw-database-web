// lib/champions.js
import { query } from "./db";

function toDateString(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return d.toISOString().split("T")[0];
}

// Dominio base de Vercel Blob
const BLOB_BASE_URL = 'https://ljejfdquofuxccca.public.blob.vercel-storage.com';

const BRAND_BACKGROUNDS = {
  RAW: `${BLOB_BASE_URL}/brands/bg_raw.png`,
  SmackDown: `${BLOB_BASE_URL}/brands/bg_smackdown.png`,
  NXT: `${BLOB_BASE_URL}/brands/bg_nxt27.png`,
  AAA: `${BLOB_BASE_URL}/brands/bg_aaa.png`,
};

// Placa/logo del título con rutas absolutas en la nube
const TITLE_PLATES = {
  "Undisputed WWE Championship": `${BLOB_BASE_URL}/champions/uwctitle.png`,
  "World Heavyweight Championship": `${BLOB_BASE_URL}/champions/whctitle.png`,
  "Intercontinental Championship": `${BLOB_BASE_URL}/champions/ictitle.png`,
  "United States Championship": `${BLOB_BASE_URL}/champions/ustitle.png`,
  "World Tag Team Championship": `${BLOB_BASE_URL}/champions/wtttitle.png`,
  "NXT Championship": `${BLOB_BASE_URL}/champions/nxttitle.png`,
  "Crown Jewel Championship": `${BLOB_BASE_URL}/champions/cjtitle.png`,
  "AAA Mega Championship": `${BLOB_BASE_URL}/champions/aaatitle.png`,
};

// Normaliza espacios (múltiples espacios, tabs, espacios "raros" tipo \u00A0) y recorta puntas
function normalizeTitle(str) {
  return str.replace(/\s+/g, " ").trim();
}

const NORMALIZED_TITLE_PLATES = Object.fromEntries(
  Object.entries(TITLE_PLATES).map(([key, value]) => [
    normalizeTitle(key),
    value,
  ]),
);

function getPlateForTitle(titleName) {
  return NORMALIZED_TITLE_PLATES[normalizeTitle(titleName)] ?? null;
}

export async function getCurrentChampions() {
  const rows = await query(`
    SELECT
      c.id                                        AS championship_id,
      c.title_name,
      cr.id                                       AS reign_id,
      cr.won_date,
      cr.tag_team_id,
      tt.name                                     AS tag_team_name,
      GROUP_CONCAT(w.id ORDER BY w.id)            AS wrestler_ids,
      GROUP_CONCAT(w.wrestler ORDER BY w.id SEPARATOR ' & ') AS wrestler_names,
      GROUP_CONCAT(w.image_url ORDER BY w.id)     AS image_urls,
      GROUP_CONCAT(w.brand ORDER BY w.id)         AS brands
    FROM championships c
    JOIN championship_reigns cr
      ON cr.championship_id = c.id AND cr.lost_date IS NULL
    LEFT JOIN reign_members rm
      ON rm.reign_id = cr.id AND rm.end_date IS NULL
    LEFT JOIN tag_teams tt
      ON tt.id = cr.tag_team_id
    JOIN wrestlers w
      ON w.id = COALESCE(rm.wrestler_id, cr.wrestler_id)
    WHERE c.show_in_ui = 1
      AND COALESCE(c.type, '') <> 'special'
      AND (
        NOT EXISTS (
          SELECT 1
          FROM championship_titles ct
          WHERE ct.championship_id = c.id
        )
        OR EXISTS (
          SELECT 1
          FROM championship_titles ct
          WHERE ct.championship_id = c.id
            AND ct.end_date IS NULL
            AND ct.start_date = (
              SELECT MAX(ct2.start_date)
              FROM championship_titles ct2
              WHERE ct2.championship_id = c.id
            )
        )
      )
    GROUP BY c.id, c.title_name, cr.id, cr.won_date, cr.tag_team_id, tt.name
    ORDER BY c.id ASC
  `);

  return rows.map((r) => {
    const ids = r.wrestler_ids.split(",");
    const names = r.wrestler_names.split(" & ");
    const brands = r.brands.split(",");

    const wrestlers = ids.map((id, i) => ({
      id,
      name: names[i],
      brand: brands[i],
      background: BRAND_BACKGROUNDS[brands[i]] ?? null,
    }));

    return {
      championshipId: r.championship_id,
      championship: r.title_name,
      wonDate: toDateString(r.won_date),
      isTagTeam: r.tag_team_id !== null,
      tagTeamId: r.tag_team_id,
      tagTeamName: r.tag_team_name ?? null,
      wrestlers,
      plate: getPlateForTitle(r.title_name),
      images: r.image_urls
        .split(",")
        .map((img) =>
          img.startsWith("http") ? img : `${BLOB_BASE_URL}/${img.replace(/^\/+/, "")}`,
        ),
    };
  });
}