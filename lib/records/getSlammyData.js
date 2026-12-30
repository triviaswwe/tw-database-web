// lib/records/getSlammyData.js

function normalizeText(str) {
  if (!str) return "";
  return str.replace(/[\u2018\u2019\u00B4\u02BC`]/g, "'");
}

export async function getSlammyData(pool, type) {
  const isWrestler = type === "wrestler";
  const awardType = isWrestler ? "wrestler" : "interpreter";

  // 1. Fetch all categories
  const [categoriesRows] = await pool.query(`
    SELECT id, name, display_order 
    FROM slammy_categories 
    ORDER BY display_order ASC, id ASC
  `);

  // 2. Fetch all awards for the specified award_type (or fallback to wrestler if no interpreter row exists)
  const [awardsRows] = await pool.query(`
    SELECT 
      a.id,
      a.category_id,
      c.name AS category_name,
      c.display_order AS category_order,
      a.year,
      a.award_type,
      a.winner_name,
      a.subtext,
      a.wrestler_id,
      w.wrestler AS wrestler_name,
      w.country AS wrestler_country,
      a.interpreter_id,
      i.interpreter AS interpreter_name,
      i.nationality AS interpreter_country,
      a.stable_id,
      st.name AS stable_name,
      a.event_id,
      e.name AS event_name,
      DATE_FORMAT(e.event_date, '%Y-%m-%d') AS event_date,
      a.extra_wrestler_ids,
      a.extra_interpreter_ids
    FROM slammy_awards a
    JOIN slammy_categories c ON a.category_id = c.id
    LEFT JOIN wrestlers w ON a.wrestler_id = w.id
    LEFT JOIN interpreters i ON a.interpreter_id = i.id
    LEFT JOIN tag_teams st ON a.stable_id = st.id
    LEFT JOIN events e ON a.event_id = e.id
    WHERE a.award_type = ? 
       OR (a.award_type = 'wrestler' AND NOT EXISTS (
         SELECT 1 FROM slammy_awards a2 
         WHERE a2.award_type = ? AND a2.category_id = a.category_id AND a2.year = a.year
       ))
    ORDER BY c.display_order ASC, a.year ASC
  `, [awardType, awardType]);

  // 3. Collect extra wrestler & interpreter IDs
  const extraWrestlerIds = new Set();
  const extraInterpreterIds = new Set();

  for (const row of awardsRows) {
    let wIds = row.extra_wrestler_ids;
    if (typeof wIds === "string") {
      try { wIds = JSON.parse(wIds); } catch (e) { wIds = []; }
    }
    if (Array.isArray(wIds)) {
      wIds.forEach(id => {
        const num = Number(id);
        if (!isNaN(num)) extraWrestlerIds.add(num);
      });
    }

    let iIds = row.extra_interpreter_ids;
    if (typeof iIds === "string") {
      try { iIds = JSON.parse(iIds); } catch (e) { iIds = []; }
    }
    if (Array.isArray(iIds)) {
      iIds.forEach(id => {
        const num = Number(id);
        if (!isNaN(num)) extraInterpreterIds.add(num);
      });
    }
  }

  let extraWrestlersMap = new Map();
  if (extraWrestlerIds.size > 0) {
    const placeholders = Array.from(extraWrestlerIds).map(() => "?").join(",");
    const [extraWrestlersRows] = await pool.query(
      `SELECT id, wrestler AS name, country FROM wrestlers WHERE id IN (${placeholders})`,
      Array.from(extraWrestlerIds)
    );
    extraWrestlersMap = new Map(extraWrestlersRows.map(w => [w.id, w]));
  }

  let extraInterpretersMap = new Map();
  if (extraInterpreterIds.size > 0) {
    const placeholders = Array.from(extraInterpreterIds).map(() => "?").join(",");
    const [extraInterpretersRows] = await pool.query(
      `SELECT id, interpreter AS name, nationality AS country FROM interpreters WHERE id IN (${placeholders})`,
      Array.from(extraInterpreterIds)
    );
    extraInterpretersMap = new Map(extraInterpretersRows.map(i => [i.id, i]));
  }

  // 4. Fetch all lookup entities (stables, wrestlers, interpreters) for rich text matching
  const [allStablesRows] = await pool.query(`
    SELECT id, name FROM tag_teams ORDER BY LENGTH(name) DESC
  `);
  const [allWrestlersRows] = await pool.query(`
    SELECT id, wrestler AS name, country FROM wrestlers ORDER BY LENGTH(wrestler) DESC
  `);
  const [allInterpretersRows] = await pool.query(`
    SELECT id, interpreter AS name, nationality AS country FROM interpreters ORDER BY LENGTH(interpreter) DESC
  `);

  // 5. Fetch Royal Rumble events to ensure exact year matching for Royal Rumble awards
  const [royalRumbleRows] = await pool.query(`
    SELECT id, name, YEAR(event_date) AS year 
    FROM events 
    WHERE name LIKE '%Royal Rumble%'
    ORDER BY event_date ASC
  `);
  const royalRumblesByYear = {};
  for (const r of royalRumbleRows) {
    if (r.year) royalRumblesByYear[r.year] = r.id;
  }

  // 6. Fetch match participants for awards with event_id (to map wrestler -> interpreter in Match of the Year)
  const eventIds = Array.from(new Set(awardsRows.map(r => r.event_id).filter(Boolean)));
  let eventParticipantsRows = [];
  if (eventIds.length > 0) {
    const placeholders = eventIds.map(() => "?").join(",");
    try {
      const [epRows] = await pool.query(`
        SELECT 
          m.event_id,
          w.id AS wrestler_id,
          w.wrestler AS wrestler_name,
          i.id AS interpreter_id,
          i.interpreter AS interpreter_name,
          i.nationality AS interpreter_country
        FROM match_participants mp
        JOIN matches m ON mp.match_id = m.id
        JOIN wrestlers w ON mp.wrestler_id = w.id
        JOIN interpreters i ON mp.interpreter_id = i.id
        WHERE m.event_id IN (${placeholders})
      `, eventIds);
      eventParticipantsRows = epRows;
    } catch (err) {
      console.error("Error querying event match participants:", err);
    }
  }

  // General wrestler -> interpreter fallback mapping
  let generalWiRows = [];
  try {
    const [wiRows] = await pool.query(`
      SELECT 
        w.id AS wrestler_id,
        w.wrestler AS wrestler_name,
        i.id AS interpreter_id,
        i.interpreter AS interpreter_name,
        i.nationality AS interpreter_country
      FROM wrestler_interpreter wi
      JOIN wrestlers w ON wi.wrestler_id = w.id
      JOIN interpreters i ON wi.interpreter_id = i.id
    `);
    generalWiRows = wiRows;
  } catch (err) {
    console.error("Error querying wrestler_interpreter:", err);
  }

  const baseWrestlerToInterpreter = {};
  if (!isWrestler) {
    for (const wi of generalWiRows) {
      const key = normalizeText(wi.wrestler_name).toLowerCase();
      baseWrestlerToInterpreter[key] = {
        id: wi.interpreter_id,
        name: wi.interpreter_name,
        country: wi.interpreter_country,
      };
    }
    if (baseWrestlerToInterpreter["jon moxley"]) baseWrestlerToInterpreter["dean ambrose"] = baseWrestlerToInterpreter["jon moxley"];
    if (baseWrestlerToInterpreter["cody rhodes"]) baseWrestlerToInterpreter['"undashing" cody rhodes'] = baseWrestlerToInterpreter["cody rhodes"];
    if (baseWrestlerToInterpreter["mjf"]) baseWrestlerToInterpreter["the devil"] = baseWrestlerToInterpreter["mjf"];
    if (baseWrestlerToInterpreter["tommaso ciampa"]) baseWrestlerToInterpreter["the riddler"] = baseWrestlerToInterpreter["tommaso ciampa"];
    if (baseWrestlerToInterpreter["chad gable"]) baseWrestlerToInterpreter["og grande americano"] = baseWrestlerToInterpreter["chad gable"];
    if (baseWrestlerToInterpreter["bron breakker"]) baseWrestlerToInterpreter["bruno el rudo"] = baseWrestlerToInterpreter["bron breakker"];
  }

  // 7. Map into processed awards
  const processedAwards = awardsRows.map(row => {
    let extraWrestlerList = [];
    let parsedWrestlerIds = row.extra_wrestler_ids;
    if (typeof parsedWrestlerIds === "string") {
      try { parsedWrestlerIds = JSON.parse(parsedWrestlerIds); } catch (e) { parsedWrestlerIds = []; }
    }
    if (Array.isArray(parsedWrestlerIds)) {
      extraWrestlerList = parsedWrestlerIds
        .map(id => extraWrestlersMap.get(Number(id)))
        .filter(Boolean)
        .map(w => (w.id === 8 && row.year <= 2025 ? { ...w, name: "Dean Ambrose" } : w));
    }

    let extraInterpreterList = [];
    let parsedInterpreterIds = row.extra_interpreter_ids;
    if (typeof parsedInterpreterIds === "string") {
      try { parsedInterpreterIds = JSON.parse(parsedInterpreterIds); } catch (e) { parsedInterpreterIds = []; }
    }
    if (Array.isArray(parsedInterpreterIds)) {
      extraInterpreterList = parsedInterpreterIds.map(id => extraInterpretersMap.get(Number(id))).filter(Boolean);
    }

    // Build event/award-specific wrestler -> interpreter overrides for this award (interpreter mode only)
    let eventOverrides = null;
    if (!isWrestler) {
      const overrides = {};
      if (
        Array.isArray(parsedWrestlerIds) &&
        Array.isArray(parsedInterpreterIds) &&
        parsedWrestlerIds.length > 0 &&
        parsedWrestlerIds.length === parsedInterpreterIds.length
      ) {
        for (let idx = 0; idx < parsedWrestlerIds.length; idx++) {
          const wEnt = extraWrestlersMap.get(Number(parsedWrestlerIds[idx]));
          const iEnt = extraInterpretersMap.get(Number(parsedInterpreterIds[idx]));
          if (wEnt && iEnt) {
            overrides[normalizeText(wEnt.name).toLowerCase()] = {
              id: iEnt.id,
              name: iEnt.name,
              country: iEnt.country,
            };
          }
        }
      }
      if (row.event_id) {
        for (const ep of eventParticipantsRows) {
          if (ep.event_id === row.event_id) {
            const key = normalizeText(ep.wrestler_name).toLowerCase();
            overrides[key] = {
              id: ep.interpreter_id,
              name: ep.interpreter_name,
              country: ep.interpreter_country,
            };
          }
        }
      }
      if (overrides["jon moxley"]) overrides["dean ambrose"] = overrides["jon moxley"];
      if (overrides["cody rhodes"]) overrides['"undashing" cody rhodes'] = overrides["cody rhodes"];
      if (overrides["mjf"]) overrides["the devil"] = overrides["mjf"];
      if (overrides["tommaso ciampa"]) overrides["the riddler"] = overrides["tommaso ciampa"];
      if (overrides["chad gable"]) overrides["og grande americano"] = overrides["chad gable"];
      if (overrides["bron breakker"]) overrides["bruno el rudo"] = overrides["bron breakker"];
      if (Object.keys(overrides).length > 0) {
        eventOverrides = overrides;
      }
    }

    let winnerName = row.winner_name;
    if (row.wrestler_id === 8 && row.year <= 2025 && winnerName === "Jon Moxley") winnerName = "Dean Ambrose";
    if (row.event_date && row.event_date >= "2025-02-04" && row.event_date <= "2025-09-19" && winnerName) {
      winnerName = winnerName.replace("Cody Rhodes", '"Undashing" Cody Rhodes');
    }

    return {
      id: row.id,
      category_id: row.category_id,
      category_name: row.category_name,
      category_order: row.category_order,
      year: row.year,
      award_type: row.award_type,
      winner_name: winnerName,
      subtext: row.subtext,
      wrestler: row.wrestler_id ? {
        id: row.wrestler_id,
        name: row.wrestler_id === 8 && row.year <= 2025 ? "Dean Ambrose" : row.wrestler_name,
        country: row.wrestler_country,
      } : null,
      interpreter: row.interpreter_id ? {
        id: row.interpreter_id,
        name: row.interpreter_name,
        country: row.interpreter_country,
      } : null,
      stable: row.stable_id ? {
        id: row.stable_id,
        name: row.stable_name,
      } : null,
      event: row.event_id ? {
        id: row.event_id,
        name: row.event_name,
      } : null,
      extra_wrestlers: extraWrestlerList,
      extra_interpreters: extraInterpreterList,
      wrestler_to_interpreter: eventOverrides,
    };
  });

  const distinctYears = Array.from(new Set(processedAwards.map(a => a.year))).sort((a, b) => a - b);
  const years = distinctYears.length > 0 ? distinctYears : [2023, 2024, 2025];

  const categories = categoriesRows.map(c => ({
    id: c.id,
    name: c.name,
    display_order: c.display_order,
  }));

  const awardsMatrix = {};
  for (const award of processedAwards) {
    const key = `${award.category_id}_${award.year}`;
    awardsMatrix[key] = award;
  }

  // 8. Compute Total Slammy Awards Ranking List (Per Wrestler or Per Interpreter)
  const allWrestlersMap = new Map((allWrestlersRows || []).map(w => [w.id, w]));
  const allInterpretersMap = new Map((allInterpretersRows || []).map(i => [i.id, i]));

  const eventWrestlerToInterpMap = new Map();
  const eventInterpToWrestlerMap = new Map();
  for (const ep of eventParticipantsRows) {
    eventWrestlerToInterpMap.set(`${ep.event_id}_${ep.wrestler_id}`, {
      id: ep.interpreter_id,
      name: ep.interpreter_name,
    });
    eventInterpToWrestlerMap.set(`${ep.event_id}_${ep.interpreter_id}`, {
      id: ep.wrestler_id,
      name: ep.wrestler_name,
    });
  }

  const generalWrestlerToInterpMap = new Map();
  const generalInterpToWrestlerMap = new Map();
  for (const wi of generalWiRows) {
    if (wi.wrestler_id && wi.interpreter_id) {
      generalWrestlerToInterpMap.set(Number(wi.wrestler_id), {
        id: wi.interpreter_id,
        name: wi.interpreter_name,
      });
      generalInterpToWrestlerMap.set(Number(wi.interpreter_id), {
        id: wi.wrestler_id,
        name: wi.wrestler_name,
      });
    }
  }

  let rankingList = [];
  if (isWrestler) {
    // Collect all unique wrestler IDs across all awards
    const allAwardWrestlerIds = new Set();
    for (const row of awardsRows) {
      if (row.wrestler_id) allAwardWrestlerIds.add(Number(row.wrestler_id));
      let wIds = row.extra_wrestler_ids;
      if (typeof wIds === "string") {
        try { wIds = JSON.parse(wIds); } catch (e) { wIds = []; }
      }
      if (Array.isArray(wIds)) {
        wIds.forEach(id => {
          const num = Number(id);
          if (!isNaN(num)) allAwardWrestlerIds.add(num);
        });
      }
    }

    let allWrestlerEntitiesMap = new Map();
    if (allAwardWrestlerIds.size > 0) {
      const placeholders = Array.from(allAwardWrestlerIds).map(() => "?").join(",");
      const [rows] = await pool.query(
        `SELECT id, wrestler AS name, country FROM wrestlers WHERE id IN (${placeholders})`,
        Array.from(allAwardWrestlerIds)
      );
      allWrestlerEntitiesMap = new Map(rows.map(w => [w.id, w]));
    }

    const wrestlerStats = new Map();
    for (const id of allAwardWrestlerIds) {
      const w = allWrestlerEntitiesMap.get(id);
      if (w) {
        wrestlerStats.set(id, {
          id: w.id,
          name: w.name,
          country: w.country,
          yearCounts: {},
          categoryCounts: {},
          breakdownMap: new Map(),
          total: 0,
        });
      }
    }

    for (const row of awardsRows) {
      const year = row.year;
      const catId = row.category_id;
      const participantIds = new Set();
      if (row.wrestler_id) participantIds.add(Number(row.wrestler_id));

      let wIds = row.extra_wrestler_ids;
      if (typeof wIds === "string") {
        try { wIds = JSON.parse(wIds); } catch (e) { wIds = []; }
      }
      if (Array.isArray(wIds)) {
        wIds.forEach(id => {
          const num = Number(id);
          if (!isNaN(num)) participantIds.add(num);
        });
      }

      let parsedInterpreterIds = row.extra_interpreter_ids;
      if (typeof parsedInterpreterIds === "string") {
        try { parsedInterpreterIds = JSON.parse(parsedInterpreterIds); } catch (e) { parsedInterpreterIds = []; }
      }

      for (const pId of participantIds) {
        const stat = wrestlerStats.get(pId);
        if (stat) {
          stat.yearCounts[year] = (stat.yearCounts[year] || 0) + 1;
          stat.categoryCounts[catId] = (stat.categoryCounts[catId] || 0) + 1;
          stat.total += 1;

          // Find interpreter for breakdown
          let interp = null;
          if (row.event_id && eventWrestlerToInterpMap.has(`${row.event_id}_${pId}`)) {
            interp = eventWrestlerToInterpMap.get(`${row.event_id}_${pId}`);
          } else if (
            Array.isArray(wIds) &&
            Array.isArray(parsedInterpreterIds) &&
            wIds.length === parsedInterpreterIds.length
          ) {
            const alignedIdx = wIds.map(Number).indexOf(pId);
            if (alignedIdx !== -1) {
              const iId = Number(parsedInterpreterIds[alignedIdx]);
              const iEntity = allInterpretersMap.get(iId) || extraInterpretersMap.get(iId);
              if (iEntity) {
                interp = { id: iEntity.id, name: iEntity.name };
              }
            }
          }
          if (!interp && Array.isArray(parsedInterpreterIds) && parsedInterpreterIds.length > 0) {
            for (const iId of parsedInterpreterIds) {
              const mappedW = generalInterpToWrestlerMap.get(Number(iId));
              if (mappedW && mappedW.id === pId) {
                const iEntity = allInterpretersMap.get(Number(iId)) || extraInterpretersMap.get(Number(iId));
                if (iEntity) {
                  interp = { id: iEntity.id, name: iEntity.name };
                  break;
                }
              }
            }
          }

          if (!interp && row.interpreter_id && participantIds.size === 1) {
            interp = { id: row.interpreter_id, name: row.interpreter_name };
          }

          if (!interp && generalWrestlerToInterpMap.has(pId)) {
            interp = generalWrestlerToInterpMap.get(pId);
          }

          if (interp) {
            const bd = stat.breakdownMap.get(interp.id) || { id: interp.id, name: interp.name, count: 0 };
            bd.count += 1;
            stat.breakdownMap.set(interp.id, bd);
          }
        }
      }
    }

    rankingList = Array.from(wrestlerStats.values())
      .filter(item => item.total > 0)
      .map(item => ({
        id: item.id,
        name: item.name,
        country: item.country,
        total: item.total,
        counts: item.yearCounts,
        yearCounts: item.yearCounts,
        categoryCounts: item.categoryCounts,
        breakdown: Array.from(item.breakdownMap.values()).sort(
          (a, b) => b.count - a.count || a.name.localeCompare(b.name)
        ),
      }))
      .sort((a, b) => {
        if (b.total !== a.total) return b.total - a.total;
        for (const yr of years) {
          const cA = a.yearCounts[yr] || 0;
          const cB = b.yearCounts[yr] || 0;
          if (cB !== cA) return cB - cA;
        }
        return a.name.localeCompare(b.name);
      })
      .slice(0, 10)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));
  } else {
    // Collect all unique interpreter IDs across all awards
    const allAwardInterpreterIds = new Set();
    for (const row of awardsRows) {
      if (row.interpreter_id) {
        allAwardInterpreterIds.add(Number(row.interpreter_id));
      } else if (row.wrestler_id && generalWrestlerToInterpMap.has(Number(row.wrestler_id))) {
        let iIds = row.extra_interpreter_ids;
        if (typeof iIds === "string") {
          try { iIds = JSON.parse(iIds); } catch (e) { iIds = []; }
        }
        if (!Array.isArray(iIds) || iIds.length === 0) {
          allAwardInterpreterIds.add(generalWrestlerToInterpMap.get(Number(row.wrestler_id)).id);
        }
      }

      let iIds = row.extra_interpreter_ids;
      if (typeof iIds === "string") {
        try { iIds = JSON.parse(iIds); } catch (e) { iIds = []; }
      }
      if (Array.isArray(iIds)) {
        iIds.forEach(id => {
          const num = Number(id);
          if (!isNaN(num)) allAwardInterpreterIds.add(num);
        });
      }
    }

    let allInterpreterEntitiesMap = new Map();
    if (allAwardInterpreterIds.size > 0) {
      const placeholders = Array.from(allAwardInterpreterIds).map(() => "?").join(",");
      const [rows] = await pool.query(
        `SELECT id, interpreter AS name, nationality AS country FROM interpreters WHERE id IN (${placeholders})`,
        Array.from(allAwardInterpreterIds)
      );
      allInterpreterEntitiesMap = new Map(rows.map(i => [i.id, i]));
    }

    const interpreterStats = new Map();
    for (const id of allAwardInterpreterIds) {
      const intp = allInterpreterEntitiesMap.get(id);
      if (intp) {
        interpreterStats.set(id, {
          id: intp.id,
          name: intp.name,
          country: intp.country,
          yearCounts: {},
          categoryCounts: {},
          breakdownMap: new Map(),
          total: 0,
        });
      }
    }

    for (const row of awardsRows) {
      const year = row.year;
      const catId = row.category_id;
      const participantIds = new Set();
      if (row.interpreter_id) {
        participantIds.add(Number(row.interpreter_id));
      } else if (row.wrestler_id && generalWrestlerToInterpMap.has(Number(row.wrestler_id))) {
        let iIds = row.extra_interpreter_ids;
        if (typeof iIds === "string") {
          try { iIds = JSON.parse(iIds); } catch (e) { iIds = []; }
        }
        if (!Array.isArray(iIds) || iIds.length === 0) {
          participantIds.add(generalWrestlerToInterpMap.get(Number(row.wrestler_id)).id);
        }
      }

      let iIds = row.extra_interpreter_ids;
      if (typeof iIds === "string") {
        try { iIds = JSON.parse(iIds); } catch (e) { iIds = []; }
      }
      if (Array.isArray(iIds)) {
        iIds.forEach(id => {
          const num = Number(id);
          if (!isNaN(num)) participantIds.add(num);
        });
      }

      let parsedWrestlerIds = row.extra_wrestler_ids;
      if (typeof parsedWrestlerIds === "string") {
        try { parsedWrestlerIds = JSON.parse(parsedWrestlerIds); } catch (e) { parsedWrestlerIds = []; }
      }

      for (const pId of participantIds) {
        const stat = interpreterStats.get(pId);
        if (stat) {
          stat.yearCounts[year] = (stat.yearCounts[year] || 0) + 1;
          stat.categoryCounts[catId] = (stat.categoryCounts[catId] || 0) + 1;
          stat.total += 1;

          // Find wrestler for breakdown
          let wrestler = null;
          if (row.event_id && eventInterpToWrestlerMap.has(`${row.event_id}_${pId}`)) {
            wrestler = eventInterpToWrestlerMap.get(`${row.event_id}_${pId}`);
          } else if (
            Array.isArray(iIds) &&
            Array.isArray(parsedWrestlerIds) &&
            iIds.length === parsedWrestlerIds.length
          ) {
            const alignedIdx = iIds.map(Number).indexOf(pId);
            if (alignedIdx !== -1) {
              const wId = Number(parsedWrestlerIds[alignedIdx]);
              const wEntity = allWrestlersMap.get(wId) || extraWrestlersMap.get(wId);
              if (wEntity) {
                wrestler = { id: wEntity.id, name: wEntity.name };
              }
            }
          }
          if (!wrestler && Array.isArray(parsedWrestlerIds) && parsedWrestlerIds.length > 0) {
            for (const wId of parsedWrestlerIds) {
              const mappedI = generalWrestlerToInterpMap.get(Number(wId));
              if (mappedI && mappedI.id === pId) {
                const wEntity = allWrestlersMap.get(Number(wId)) || extraWrestlersMap.get(Number(wId));
                if (wEntity) {
                  wrestler = { id: wEntity.id, name: wEntity.name };
                  break;
                }
              }
            }
          }

          if (!wrestler && row.wrestler_id && participantIds.size === 1) {
            wrestler = { id: row.wrestler_id, name: row.wrestler_name };
          }

          if (!wrestler && generalInterpToWrestlerMap.has(pId)) {
            wrestler = generalInterpToWrestlerMap.get(pId);
          }

          if (wrestler) {
            const bd = stat.breakdownMap.get(wrestler.id) || { id: wrestler.id, name: wrestler.name, count: 0 };
            bd.count += 1;
            stat.breakdownMap.set(wrestler.id, bd);
          }
        }
      }
    }

    rankingList = Array.from(interpreterStats.values())
      .filter(item => item.total > 0)
      .map(item => ({
        id: item.id,
        name: item.name,
        country: item.country,
        total: item.total,
        counts: item.yearCounts,
        yearCounts: item.yearCounts,
        categoryCounts: item.categoryCounts,
        breakdown: Array.from(item.breakdownMap.values()).sort(
          (a, b) => b.count - a.count || a.name.localeCompare(b.name)
        ),
      }))
      .sort((a, b) => {
        if (b.total !== a.total) return b.total - a.total;
        for (const yr of years) {
          const cA = a.yearCounts[yr] || 0;
          const cB = b.yearCounts[yr] || 0;
          if (cB !== cA) return cB - cA;
        }
        return a.name.localeCompare(b.name);
      })
      .slice(0, 10)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));
  }

  return {
    categories,
    years,
    awardsMatrix,
    rankingList,
    allStables: allStablesRows || [],
    allWrestlers: [
      ...(allWrestlersRows || []),
      { id: 1, name: '"Undashing" Cody Rhodes', country: "us" },
      { id: 8, name: "Dean Ambrose", country: "us" },
      { id: 12, name: "The Devil", country: "us" },
      { id: 14, name: "Bruno El Rudo", country: "us" },
      { id: 20, name: "The Riddler", country: "us" },
      { id: 31, name: "OG Grande Americano", country: "us" },
    ],
    allInterpreters: allInterpretersRows || [],
    royalRumblesByYear: royalRumblesByYear || {},
    baseWrestlerToInterpreter: !isWrestler ? baseWrestlerToInterpreter : null,
  };
}

function parseIdArray(raw) {
  let list = raw;
  if (typeof list === "string") {
    try {
      list = JSON.parse(list);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .map((id) => Number(id))
    .filter((num) => Number.isInteger(num) && num > 0);
}

function formatSlammyWrestlerName(wrestlerId, name, year) {
  if (Number(wrestlerId) === 8 && year <= 2025) return "Dean Ambrose";
  return name;
}

function formatOmgMomentDetail(winnerName, entityName) {
  let text = winnerName || "";
  if (entityName) {
    const normWinner = normalizeText(text).toLowerCase();
    const normEntity = normalizeText(entityName).toLowerCase();
    if (normWinner.startsWith(normEntity)) {
      text = text.slice(entityName.length);
    }
  }
  text = text.trim();
  if (!text) return null;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatSlammyWinnerText(row) {
  let winnerName = row.winner_name;
  if (Number(row.wrestler_id) === 8 && row.year <= 2025 && winnerName === "Jon Moxley") {
    winnerName = "Dean Ambrose";
  }
  if (
    row.event_date &&
    row.event_date >= "2025-02-04" &&
    row.event_date <= "2025-09-19" &&
    winnerName
  ) {
    winnerName = winnerName.replace("Cody Rhodes", '"Undashing" Cody Rhodes');
  }
  return winnerName;
}

export async function getEntitySlammyAwards(pool, entityId, isInterpreter = false) {
  const targetId = Number(entityId);
  if (!Number.isInteger(targetId) || targetId <= 0) return [];

  const awardType = isInterpreter ? "interpreter" : "wrestler";
  const [rows] = await pool.query(
    `SELECT
      a.id,
      a.category_id,
      c.name AS category_name,
      c.display_order AS category_order,
      a.year,
      a.winner_name,
      a.subtext,
      a.wrestler_id,
      w.wrestler AS wrestler_name,
      w.country AS wrestler_country,
      a.interpreter_id,
      i.interpreter AS interpreter_name,
      i.nationality AS interpreter_country,
      a.stable_id,
      st.name AS stable_name,
      a.event_id,
      e.name AS event_name,
      DATE_FORMAT(e.event_date, '%Y-%m-%d') AS event_date,
      a.extra_wrestler_ids,
      a.extra_interpreter_ids
    FROM slammy_awards a
    JOIN slammy_categories c ON a.category_id = c.id
    LEFT JOIN wrestlers w ON a.wrestler_id = w.id
    LEFT JOIN interpreters i ON a.interpreter_id = i.id
    LEFT JOIN tag_teams st ON a.stable_id = st.id
    LEFT JOIN events e ON a.event_id = e.id
    WHERE a.award_type = ?
       OR (a.award_type = 'wrestler' AND NOT EXISTS (
         SELECT 1 FROM slammy_awards a2
         WHERE a2.award_type = ? AND a2.category_id = a.category_id AND a2.year = a.year
       ))
    ORDER BY a.year ASC, c.display_order ASC, a.id ASC`,
    [awardType, awardType]
  );

  if (!rows || rows.length === 0) return [];

  let fallbackWrestlerToInterp = null;
  if (
    isInterpreter &&
    rows.some(
      (r) => !r.interpreter_id && parseIdArray(r.extra_interpreter_ids).length === 0 && r.wrestler_id
    )
  ) {
    const [wiRows] = await pool.query(
      `SELECT wrestler_id, interpreter_id FROM wrestler_interpreter`
    );
    fallbackWrestlerToInterp = new Map();
    for (const wi of wiRows) {
      if (wi.wrestler_id && wi.interpreter_id) {
        fallbackWrestlerToInterp.set(Number(wi.wrestler_id), Number(wi.interpreter_id));
      }
    }
  }

  const matched = [];
  const neededWrestlerIds = new Set();
  const neededInterpreterIds = new Set();

  for (const row of rows) {
    const extraWIds = parseIdArray(row.extra_wrestler_ids);
    const extraIIds = parseIdArray(row.extra_interpreter_ids);
    const fallbackInterpId =
      isInterpreter && !row.interpreter_id && extraIIds.length === 0 && row.wrestler_id
        ? fallbackWrestlerToInterp?.get(Number(row.wrestler_id)) ?? null
        : null;

    const won = isInterpreter
      ? Number(row.interpreter_id) === targetId ||
        extraIIds.includes(targetId) ||
        fallbackInterpId === targetId
      : Number(row.wrestler_id) === targetId || extraWIds.includes(targetId);

    if (!won) continue;

    const catLower = (row.category_name || "").toLowerCase();
    // Check individual categories before "match" because category 9 contains "matches"
    const isIndividual =
      catLower.includes("superstar") ||
      catLower.includes("rookie") ||
      catLower.includes("most matches");
    const isTeamAward =
      Boolean(row.stable_id) ||
      catLower.includes("tag team") ||
      catLower.includes("faction");
    const isOmg = catLower.includes("omg") || catLower.includes("moment");

    const teammateIds = isTeamAward
      ? (isInterpreter ? extraIIds : extraWIds).filter((id) => id !== targetId)
      : [];

    if (isInterpreter) {
      teammateIds.forEach((id) => neededInterpreterIds.add(id));
    } else {
      teammateIds.forEach((id) => neededWrestlerIds.add(id));
    }

    let asWrestlerId = null;
    if (isInterpreter) {
      if (
        row.wrestler_id &&
        (Number(row.interpreter_id) === targetId || fallbackInterpId === targetId)
      ) {
        asWrestlerId = Number(row.wrestler_id);
      } else if (extraIIds.includes(targetId) && extraWIds.length === extraIIds.length) {
        asWrestlerId = extraWIds[extraIIds.indexOf(targetId)];
        neededWrestlerIds.add(asWrestlerId);
      } else if (row.wrestler_id) {
        asWrestlerId = Number(row.wrestler_id);
      }
    }

    matched.push({
      row,
      isIndividual,
      isTeamAward,
      isOmg,
      teammateIds,
      asWrestlerId,
    });
  }

  if (matched.length === 0) return [];

  let wrestlersMap = new Map();
  if (neededWrestlerIds.size > 0) {
    const ids = Array.from(neededWrestlerIds);
    const [wRows] = await pool.query(
      `SELECT id, wrestler AS name, country FROM wrestlers WHERE id IN (${ids.map(() => "?").join(",")})`,
      ids
    );
    wrestlersMap = new Map(wRows.map((w) => [Number(w.id), w]));
  }

  let interpretersMap = new Map();
  if (neededInterpreterIds.size > 0) {
    const ids = Array.from(neededInterpreterIds);
    const [iRows] = await pool.query(
      `SELECT id, interpreter AS name, nationality AS country FROM interpreters WHERE id IN (${ids.map(() => "?").join(",")})`,
      ids
    );
    interpretersMap = new Map(iRows.map((i) => [Number(i.id), i]));
  }

  return matched.map(({ row, isIndividual, isTeamAward, isOmg, teammateIds, asWrestlerId }) => {
    const winnerName = formatSlammyWinnerText(row);
    let detail = null;
    if (!isIndividual && !isTeamAward) {
      if (isOmg) {
        const entityName = isInterpreter
          ? row.interpreter_name
          : formatSlammyWrestlerName(row.wrestler_id, row.wrestler_name, row.year);
        detail = formatOmgMomentDetail(winnerName, entityName);
      } else {
        detail = winnerName || null;
      }
    }

    const stables =
      isTeamAward && row.stable_id && row.stable_name
        ? [{ id: row.stable_id, name: row.stable_name }]
        : [];

    const teammates = teammateIds
      .map((id) => {
        if (isInterpreter) {
          const intp = interpretersMap.get(id);
          return intp ? { id: intp.id, name: intp.name, country: intp.country || null } : null;
        }
        const w = wrestlersMap.get(id);
        return w
          ? {
              id: w.id,
              name: formatSlammyWrestlerName(w.id, w.name, row.year),
              country: w.country || null,
            }
          : null;
      })
      .filter(Boolean);

    let asWrestler = null;
    if (isInterpreter && asWrestlerId) {
      if (row.wrestler_id && Number(row.wrestler_id) === asWrestlerId) {
        asWrestler = {
          id: Number(row.wrestler_id),
          name: formatSlammyWrestlerName(row.wrestler_id, row.wrestler_name, row.year),
          country: row.wrestler_country || null,
        };
      } else {
        const w = wrestlersMap.get(asWrestlerId);
        if (w) {
          asWrestler = {
            id: w.id,
            name: formatSlammyWrestlerName(w.id, w.name, row.year),
            country: w.country || null,
          };
        }
      }
    }

    return {
      id: row.id,
      year: row.year,
      categoryId: row.category_id,
      categoryName: row.category_name,
      detail,
      stables,
      teammates,
      eventId: row.event_id || null,
      eventLabel: row.event_id ? row.subtext || row.event_name || null : row.subtext || null,
      asWrestler,
    };
  });
}

export async function getStableSlammyAwards(pool, stableId) {
  const targetId = Number(stableId);
  if (!Number.isInteger(targetId) || targetId <= 0) return [];

  const [rows] = await pool.query(
    `SELECT
      a.id,
      a.category_id,
      c.name AS category_name,
      a.year,
      a.subtext,
      a.event_id,
      e.name AS event_name,
      a.extra_wrestler_ids
    FROM slammy_awards a
    JOIN slammy_categories c ON a.category_id = c.id
    LEFT JOIN tag_teams st ON a.stable_id = st.id
    LEFT JOIN events e ON a.event_id = e.id
    WHERE a.award_type = 'wrestler'
      AND a.stable_id = ?
      AND (LOWER(c.name) LIKE '%faction%' OR LOWER(c.name) LIKE '%tag team%')
    ORDER BY a.year ASC, c.display_order ASC, a.id ASC`,
    [targetId]
  );

  if (!rows || rows.length === 0) return [];

  const neededWrestlerIds = new Set();
  for (const row of rows) {
    parseIdArray(row.extra_wrestler_ids).forEach((id) => neededWrestlerIds.add(id));
  }

  let wrestlersMap = new Map();
  if (neededWrestlerIds.size > 0) {
    const ids = Array.from(neededWrestlerIds);
    const [wRows] = await pool.query(
      `SELECT id, wrestler AS name, country FROM wrestlers WHERE id IN (${ids.map(() => "?").join(",")})`,
      ids
    );
    wrestlersMap = new Map(wRows.map((w) => [Number(w.id), w]));
  }

  return rows.map((row) => {
    const members = parseIdArray(row.extra_wrestler_ids)
      .map((id) => {
        const w = wrestlersMap.get(id);
        return w
          ? {
              id: w.id,
              name: formatSlammyWrestlerName(w.id, w.name, row.year),
              country: w.country || null,
            }
          : null;
      })
      .filter(Boolean);

    return {
      id: row.id,
      year: row.year,
      categoryId: row.category_id,
      categoryName: row.category_name,
      detail: null,
      members,
      eventId: row.event_id || null,
      eventLabel: row.subtext || row.event_name || null,
    };
  });
}
