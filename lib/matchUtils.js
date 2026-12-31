// lib/matchUtils.js
//
// Utilidades compartidas para renderizado de matches.
// Usadas en: wrestlers/[id].js, interpreters/[id].js, stables/[id].js, events/[id].js

/**
 * Formatea una fecha ISO a "DD/MM/AAAA".
 * @param {string|null} dateString
 * @returns {string}
 */
export function formatDateDDMMYYYY(dateString) {
  if (!dateString) return "—";
  return new Date(dateString).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Devuelve la frase del resultado en inglés.
 * @param {"WIN"|"LOSS"|"DRAW"|string} result
 * @returns {string}
 */
export function getPhrase(result) {
  if (result === "WIN")  return "defeats";
  if (result === "LOSS") return "defeated by";
  if (result === "DRAW") return "draw with";
  return "vs";
}

/**
 * Construye la línea de campeonato/estipulación que aparece encima de los participantes.
 * Retorna cadena vacía si es un match normal sin título ni estipulación especial.
 *
 * @param {{ championship_name: string|null, match_type_id: number|null, match_type_name: string|null }} match
 * @returns {string}
 */
export function buildTopLine({ championship_name, match_type_id, match_type_name }) {
  const isSpecialStip = match_type_id && match_type_id !== 1;

  if (championship_name && isSpecialStip) {
    return `${championship_name} ${match_type_name} Match`;
  }
  if (championship_name) {
    return championship_name;
  }
  if (!championship_name && isSpecialStip) {
    return `${match_type_name} Match`;
  }
  return "";
}

/**
 * Agrupa participantes por team_number y devuelve el mapa,
 * el equipo principal y los equipos rivales.
 *
 * @param {Array}  participants  - Array de { wrestler_id, wrestler, team_number, result }
 * @param {number} mainTeamNumber
 */
export function buildTeamsMap(participants, mainTeamNumber) {
  const teamsMap = participants.reduce((acc, p) => {
    const key = p.team_number.toString();
    if (!acc[key]) acc[key] = [];
    acc[key].push(p);
    return acc;
  }, {});

  const allTeamNumbers = Object.keys(teamsMap);
  const mainKey    = mainTeamNumber.toString();
  const mainTeam   = teamsMap[mainKey] || [];
  const rivalTeams = allTeamNumbers.filter((tn) => tn !== mainKey);

  return { teamsMap, allTeamNumbers, mainTeam, rivalTeams };
}

/**
 * Construye el mapa de scores por team_number.
 * @param {Array} scores - Array de { team_number, score }
 * @returns {Object}
 */
export function buildScoreMap(scores = []) {
  return scores.reduce((acc, s) => {
    acc[s.team_number.toString()] = s.score;
    return acc;
  }, {});
}

export const WRESTLER_ALIASES = {
  1: { canonical: "Cody Rhodes", former: '"Undashing" Cody Rhodes', search: '"undashing" cody rhodes' },
  8: { canonical: "Jon Moxley", former: "Dean Ambrose", search: "dean ambrose" },
  12: { canonical: "MJF", former: "The Devil", search: "the devil" },
  14: { canonical: "Bron Breakker", former: "Bruno El Rudo", prefix: "also known as", search: "bruno el rudo" },
  20: { canonical: "Tommaso Ciampa", former: "The Riddler", search: "the riddler" },
  31: { canonical: "Chad Gable", former: "OG Grande Americano", search: "og grande americano" },
};

export const wrestlerNameSql = (idCol, dateCol, nameCol, matchIdCol = null) =>
  `CASE WHEN ${idCol} = 8 AND ${dateCol} <= '2025-10-26' THEN 'Dean Ambrose' WHEN ${idCol} = 1 AND ${dateCol} BETWEEN '2025-02-04' AND '2025-09-19' THEN '"Undashing" Cody Rhodes' WHEN ${idCol} = 12 AND ${dateCol} BETWEEN '2023-11-06' AND '2023-11-13' THEN 'The Devil' WHEN ${idCol} = 20 AND ${dateCol} BETWEEN '2025-06-28' AND '2025-08-18' THEN 'The Riddler' WHEN ${idCol} = 31 AND ${dateCol} BETWEEN '2025-10-26' AND '2026-09-23' THEN 'OG Grande Americano'${matchIdCol ? ` WHEN ${idCol} = 14 AND ${matchIdCol} IN (2781) THEN 'Bruno El Rudo'` : ""} ELSE ${nameCol} END`;

export const wrestlerSearchSql = (idCol, nameCol) =>
  `LOWER(CONCAT_WS('\\n', ${nameCol}, CASE ${idCol} WHEN 1 THEN '"undashing" cody rhodes' WHEN 8 THEN 'dean ambrose' WHEN 12 THEN 'the devil' WHEN 14 THEN 'bruno el rudo' WHEN 20 THEN 'the riddler' WHEN 31 THEN 'og grande americano' ELSE '' END)) LIKE ?`;

export function buildOpponentTeams(opponents = [], scores = [], myTeam) {
  const scoreMap = buildScoreMap(scores);
  const hasScores = Object.keys(scoreMap).length > 0 && scoreMap[String(myTeam)] != null;

  const teamsMap = new Map();
  for (const x of opponents) {
    const tn = x.team_number;
    let list = teamsMap.get(tn);
    if (!list) {
      list = [];
      teamsMap.set(tn, list);
    }
    list.push({ id: x.wrestler_id, name: x.wrestler });
  }

  const oppTeamNumbers = [...teamsMap.keys()].sort((a, b) => Number(a) - Number(b));
  const opponentTeams = oppTeamNumbers.map((tn) => ({
    members: teamsMap.get(tn),
    score: hasScores ? (scoreMap[String(tn)] ?? 0) : null,
  }));

  const myScore = hasScores ? scoreMap[String(myTeam)] : null;
  let scoreStr = null;
  if (hasScores) {
    if (oppTeamNumbers.length === 1 && scoreMap[String(oppTeamNumbers[0])] != null) {
      scoreStr = `${myScore}-${scoreMap[String(oppTeamNumbers[0])]}`;
    } else if (oppTeamNumbers.length > 1) {
      scoreStr = `${myScore}-` + oppTeamNumbers.map((tn) => scoreMap[String(tn)] ?? 0).join("-");
    }
  }

  return { opponentTeams, myScore, scoreStr };
}

export function buildH2hMatches(rawMatches, selfId, isInterpreter = false) {
  const idKey = isInterpreter ? "interpreter_id" : "wrestler_id";
  const nameKey = isInterpreter ? "interpreter" : "wrestler";
  const countryKey = isInterpreter ? "interpreter_country" : "country";
  const out = [];

  for (const match of rawMatches) {
    const parts = typeof match.participants === "string" ? JSON.parse(match.participants) : (match.participants || []);
    const scores = typeof match.scores === "string" ? JSON.parse(match.scores) : (match.scores || []);
    const myP = parts.find((x) => x[idKey] === selfId);
    if (!myP || !myP.result) continue;

    const myTeam = myP.team_number;
    const partners = parts.filter((x) => x.team_number === myTeam && x.wrestler_id !== myP.wrestler_id);
    const opponents = parts.filter((x) => x.team_number !== myTeam);
    if (opponents.length === 0) continue;

    const { opponentTeams, myScore, scoreStr } = buildOpponentTeams(opponents, scores, myTeam);

    const uniqueRivals = new Map();
    for (const opp of opponents) {
      const rId = opp[idKey];
      if (!rId || rId === selfId) continue;
      const prev = uniqueRivals.get(rId);
      if (!prev || opp.result === "WIN") {
        // Group H2H rival rows by current canonical wrestler identity while match details keep date-specific alias
        const rName = !isInterpreter && WRESTLER_ALIASES[rId] ? WRESTLER_ALIASES[rId].canonical : opp[nameKey];
        uniqueRivals.set(rId, { id: rId, name: rName, country: opp[countryKey] || null, result: opp.result });
      }
    }
    if (uniqueRivals.size === 0) continue;

    const isOneOnOne = parts.length === 2 && new Set(parts.map((p) => p.team_number)).size === 2;
    out.push({
      match_id: match.match_id,
      event_id: match.event_id,
      event_name: match.event_name,
      result: myP.result,
      scoreStr,
      myScore,
      title_match: match.title_match === 1,
      isOneOnOne,
      isTagTeamChampionship: false,
      partners: partners.map((x) => ({ id: x.wrestler_id, name: x.wrestler })),
      opponentTeams,
      rivals: [...uniqueRivals.values()],
    });
  }
  return out;
}

export function computeH2hRecords(h2hMatches, only1v1, onlyTitle, sort, search = "") {
  const q = search.trim().toLowerCase();
  const map = new Map();
  for (const m of h2hMatches) {
    if (only1v1 && !m.isOneOnOne) continue;
    if (onlyTitle && !m.title_match) continue;
    for (const r of m.rivals) {
      if (q && !r.name?.toLowerCase().includes(q) && !(WRESTLER_ALIASES[r.id]?.canonical === r.name && WRESTLER_ALIASES[r.id]?.search.includes(q))) continue;
      let rec = map.get(r.id);
      if (!rec) {
        rec = { id: r.id, name: r.name, country: r.country, total: 0, wins: 0, draws: 0, losses: 0, diff: 0, matches: [] };
        map.set(r.id, rec);
      }
      rec.total++;
      if (m.result === "WIN") rec.wins++;
      else if (m.result === "DRAW") rec.draws++;
      else if (m.result === "LOSS" && r.result === "WIN") rec.losses++;
      rec.diff = rec.wins - rec.losses;
      rec.matches.push(m);
    }
  }
  const dir = sort.dir === "asc" ? 1 : -1;
  return [...map.values()].sort((a, b) => {
    if (sort.key === "name") return dir * a.name.localeCompare(b.name);
    const diffVal = (a[sort.key] - b[sort.key]) * dir;
    if (diffVal !== 0) return diffVal;
    if (b.wins !== a.wins) return (a.wins - b.wins) * dir;
    if (b.total !== a.total) return (a.total - b.total) * dir;
    if (b.diff !== a.diff) return (a.diff - b.diff) * dir;
    return a.name.localeCompare(b.name);
  });
}