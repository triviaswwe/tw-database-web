import assert from "node:assert/strict";
import { getStableDistinctions } from "../lib/records/getDistinctionsData.js";
import {
  getEntitySlammyAwards,
  getStableSlammyAwards,
} from "../lib/records/getSlammyData.js";

const WRESTLERS = [
  { id: 1, name: "Cody Rhodes", country: "us" },
  { id: 2, name: "Daniel Bryan", country: "us" },
  { id: 4, name: "Bret Hart", country: "ca" },
  { id: 5, name: "Jeff Jarrett", country: "us" },
  { id: 8, name: "Jon Moxley", country: "us" },
  { id: 14, name: "Bron Breakker", country: "us" },
  { id: 20, name: "Tommaso Ciampa", country: "us" },
  { id: 23, name: "Roman Reigns", country: "us" },
  { id: 26, name: "Finn Bálor", country: "ie" },
  { id: 28, name: "Shawn Spears", country: "ca" },
  { id: 80, name: "Chris Benoit", country: "ca" },
];

const INTERPRETERS = [
  { id: 1, name: "Interp1", country: "ar" },
  { id: 2, name: "Interp2", country: "ar" },
  { id: 4, name: "Interp4", country: "ar" },
  { id: 8, name: "Interp8", country: "ar" },
  { id: 14, name: "Interp14", country: "ar" },
  { id: 20, name: "Joaco", country: "ar" },
  { id: 28, name: "Interp28", country: "ar" },
  { id: 37, name: "Tano", country: "ar" },
];

const SLAMMY_ROWS = [
  {
    id: 1,
    category_id: 1,
    category_name: "Superstar of the Year",
    category_order: 1,
    year: 2023,
    winner_name: "Daniel Bryan",
    subtext: null,
    wrestler_id: 2,
    wrestler_name: "Daniel Bryan",
    wrestler_country: "us",
    interpreter_id: 2,
    interpreter_name: "Interp2",
    interpreter_country: "ar",
    stable_id: null,
    stable_name: null,
    event_id: null,
    event_name: null,
    event_date: null,
    extra_wrestler_ids: null,
    extra_interpreter_ids: null,
  },
  {
    id: 2,
    category_id: 2,
    category_name: "Tag Team of the Year",
    category_order: 2,
    year: 2023,
    winner_name: "Blackpool Combat Club",
    subtext: null,
    wrestler_id: null,
    wrestler_name: null,
    wrestler_country: null,
    interpreter_id: null,
    interpreter_name: null,
    interpreter_country: null,
    stable_id: 1,
    stable_name: "Blackpool Combat Club",
    event_id: null,
    event_name: null,
    event_date: null,
    extra_wrestler_ids: JSON.stringify([2, 8]),
    extra_interpreter_ids: [2, 8],
  },
  {
    id: 3,
    category_id: 3,
    category_name: "Match of the Year",
    category_order: 3,
    year: 2024,
    winner_name: "Tables, Ladders & Chairs Match: Jeff Jarrett vs. Daniel Bryan",
    subtext: "TLC: Tables, Ladders & Chairs",
    wrestler_id: null,
    wrestler_name: null,
    wrestler_country: null,
    interpreter_id: null,
    interpreter_name: null,
    interpreter_country: null,
    stable_id: null,
    stable_name: null,
    event_id: 141,
    event_name: "TLC 2024",
    event_date: "2024-01-22",
    extra_wrestler_ids: [2, 5],
    extra_interpreter_ids: [2, 5],
  },
  {
    id: 4,
    category_id: 4,
    category_name: "Rivalry of the Year",
    category_order: 4,
    year: 2024,
    winner_name: "Bret Hart vs. Bron Breakker vs. Tommaso Ciampa",
    subtext: null,
    wrestler_id: null,
    wrestler_name: null,
    wrestler_country: null,
    interpreter_id: null,
    interpreter_name: null,
    interpreter_country: null,
    stable_id: null,
    stable_name: null,
    event_id: null,
    event_name: null,
    event_date: null,
    extra_wrestler_ids: [4, 14, 20],
    extra_interpreter_ids: [4, 14, 20],
  },
  {
    id: 5,
    category_id: 6,
    category_name: "OMG! Moment of the Year",
    category_order: 6,
    year: 2023,
    winner_name: "being added to the main event of WrestleMania I",
    subtext: null,
    wrestler_id: 23,
    wrestler_name: "Roman Reigns",
    wrestler_country: "us",
    interpreter_id: 23,
    interpreter_name: "Interp23",
    interpreter_country: "ar",
    stable_id: null,
    stable_name: null,
    event_id: 18,
    event_name: "WrestleMania I",
    event_date: "2023-04-10",
    extra_wrestler_ids: null,
    extra_interpreter_ids: null,
  },
  {
    id: 6,
    category_id: 7,
    category_name: "Faction of the Year",
    category_order: 7,
    year: 2023,
    winner_name: "Blackpool Combat Club",
    subtext: null,
    wrestler_id: null,
    wrestler_name: null,
    wrestler_country: null,
    interpreter_id: null,
    interpreter_name: null,
    interpreter_country: null,
    stable_id: 1,
    stable_name: "Blackpool Combat Club",
    event_id: null,
    event_name: null,
    event_date: null,
    extra_wrestler_ids: [2, 8, 1, 26],
    extra_interpreter_ids: [2, 8, 1, 37],
  },
  {
    id: 7,
    category_id: 7,
    category_name: "Faction of the Year",
    category_order: 7,
    year: 2025,
    winner_name: "Hart Re-Foundation",
    subtext: null,
    wrestler_id: null,
    wrestler_name: null,
    wrestler_country: null,
    interpreter_id: null,
    interpreter_name: null,
    interpreter_country: null,
    stable_id: 25,
    stable_name: "Hart Re-Foundation",
    event_id: null,
    event_name: null,
    event_date: null,
    extra_wrestler_ids: [4, 28, 80],
    extra_interpreter_ids: [4, 28, 20],
  },
  {
    id: 8,
    category_id: 9,
    category_name: "Superstar with the most matches in the Year",
    category_order: 9,
    year: 2023,
    winner_name: "Daniel Bryan",
    subtext: null,
    wrestler_id: 2,
    wrestler_name: "Daniel Bryan",
    wrestler_country: "us",
    interpreter_id: 2,
    interpreter_name: "Interp2",
    interpreter_country: "ar",
    stable_id: null,
    stable_name: null,
    event_id: null,
    event_name: null,
    event_date: null,
    extra_wrestler_ids: null,
    extra_interpreter_ids: null,
  },
];

function createMockPool() {
  return {
    async query(sql, params = []) {
      const normalized = sql.replace(/\s+/g, " ").trim();

      if (normalized.includes("FROM slammy_awards a") && normalized.includes("a.stable_id = ?")) {
        const stableId = Number(params[0]);
        return [
          SLAMMY_ROWS.filter(
            (r) =>
              r.stable_id === stableId &&
              (r.category_name.toLowerCase().includes("faction") ||
                r.category_name.toLowerCase().includes("tag team"))
          ),
        ];
      }

      if (normalized.includes("FROM slammy_awards a")) {
        return [
          [...SLAMMY_ROWS].sort(
            (a, b) => a.year - b.year || a.category_order - b.category_order || a.id - b.id
          ),
        ];
      }

      if (normalized.includes("FROM wrestlers WHERE id IN")) {
        const ids = new Set(params.map(Number));
        return [WRESTLERS.filter((w) => ids.has(w.id))];
      }

      if (normalized.includes("FROM interpreters WHERE id IN")) {
        const ids = new Set(params.map(Number));
        return [INTERPRETERS.filter((i) => ids.has(i.id))];
      }

      if (normalized.includes("FROM distinctions d")) {
        return [
          [
            {
              id: 1,
              category: "Tournament",
              title: "WWE Tag Team Championship Tournament",
              match_id: 199,
              tag_team_id: 1,
              tag_team_name: "Blackpool Combat Club",
              year: 2023,
              date: "2023-05-01",
              event_id: 20,
              event_name: "Raw",
              ple_name: null,
              show_name: "Raw",
            },
            {
              id: 2,
              category: "Money in the Bank",
              title: "Mr. Money in the Bank",
              match_id: 292,
              tag_team_id: null,
              tag_team_name: null,
              year: 2023,
              date: "2023-07-01",
              event_id: 30,
              event_name: "MITB",
              ple_name: "MITB",
              show_name: null,
            },
          ],
        ];
      }

      if (normalized.includes("FROM match_participants mp")) {
        return [
          [
            {
              match_id: 199,
              wrestler_id: 2,
              wrestler_name: "Daniel Bryan",
              wrestler_country: "us",
              tag_team_id: 1,
              tag_team_name: "Blackpool Combat Club",
              interpreter_id: 2,
              interpreter_name: "Interp2",
              interpreter_country: "ar",
            },
            {
              match_id: 199,
              wrestler_id: 26,
              wrestler_name: "Finn Bálor",
              wrestler_country: "ie",
              tag_team_id: 1,
              tag_team_name: "Blackpool Combat Club",
              interpreter_id: 37,
              interpreter_name: "Tano",
              interpreter_country: "ar",
            },
            {
              match_id: 292,
              wrestler_id: 2,
              wrestler_name: "Daniel Bryan",
              wrestler_country: "us",
              tag_team_id: null,
              tag_team_name: null,
              interpreter_id: 2,
              interpreter_name: "Interp2",
              interpreter_country: "ar",
            },
          ],
        ];
      }

      throw new Error(`Unexpected SQL in mock pool: ${normalized}`);
    },
  };
}

const pool = createMockPool();

// 1. Wrestler 2 (Daniel Bryan)
const bryan = await getEntitySlammyAwards(pool, 2, false);
assert.equal(bryan.length, 5);
assert.equal(bryan[0].categoryName, "Superstar of the Year");
assert.equal(bryan[0].detail, null);

// Tag Team of the Year parses JSON string extra_wrestler_ids & applies Dean Ambrose alias for 2023
assert.equal(bryan[1].categoryName, "Tag Team of the Year");
assert.equal(bryan[1].detail, null);
assert.deepEqual(bryan[1].stables, [{ id: 1, name: "Blackpool Combat Club" }]);
assert.deepEqual(
  bryan[1].teammates.map((t) => t.name),
  ["Dean Ambrose"]
);

// Faction of the Year includes stable & teammates
assert.equal(bryan[2].categoryName, "Faction of the Year");
assert.deepEqual(bryan[2].stables, [{ id: 1, name: "Blackpool Combat Club" }]);
assert.deepEqual(
  bryan[2].teammates.map((t) => t.id),
  [8, 1, 26]
);

// Category 9 ("most matches") is treated as individual, NOT Match of the Year
assert.equal(bryan[3].categoryName, "Superstar with the most matches in the Year");
assert.equal(bryan[3].detail, null);
assert.deepEqual(bryan[3].teammates, []);

// Match of the Year has detail + eventLabel, and NO teammates
assert.equal(bryan[4].categoryName, "Match of the Year");
assert.equal(
  bryan[4].detail,
  "Tables, Ladders & Chairs Match: Jeff Jarrett vs. Daniel Bryan"
);
assert.equal(bryan[4].eventId, 141);
assert.equal(bryan[4].eventLabel, "TLC: Tables, Ladders & Chairs");
assert.deepEqual(bryan[4].teammates, []);

// 2. Wrestler 23 (Roman Reigns) OMG! Moment
const roman = await getEntitySlammyAwards(pool, 23, false);
assert.equal(roman.length, 1);
assert.equal(roman[0].detail, "Being added to the main event of WrestleMania I");
assert.equal(roman[0].eventId, 18);
assert.equal(roman[0].eventLabel, "WrestleMania I");

// 3. Interpreter 20 (Joaco) index-aligned asWrestler across years
const joaco = await getEntitySlammyAwards(pool, 20, true);
assert.equal(joaco.length, 2);
// 2024 Rivalry: Tommaso Ciampa (id 20), NO teammates
assert.equal(joaco[0].year, 2024);
assert.equal(joaco[0].asWrestler?.id, 20);
assert.equal(joaco[0].asWrestler?.name, "Tommaso Ciampa");
assert.deepEqual(joaco[0].teammates, []);
// 2025 Faction: Chris Benoit (id 80), interpreter teammates [4, 28]
assert.equal(joaco[1].year, 2025);
assert.equal(joaco[1].asWrestler?.id, 80);
assert.equal(joaco[1].asWrestler?.name, "Chris Benoit");
assert.deepEqual(joaco[1].stables, [{ id: 25, name: "Hart Re-Foundation" }]);
assert.deepEqual(
  joaco[1].teammates.map((t) => t.id),
  [4, 28]
);

// 4. Empty/invalid inputs
assert.deepEqual(await getEntitySlammyAwards(pool, 999, false), []);
assert.deepEqual(await getEntitySlammyAwards(pool, "abc", false), []);
assert.deepEqual(await getStableSlammyAwards(pool, 0), []);
assert.deepEqual(await getStableDistinctions(pool, -1), []);

// 5. Stable Slammy awards & distinctions
const bccSlammys = await getStableSlammyAwards(pool, 1);
assert.equal(bccSlammys.length, 2);
assert.deepEqual(
  bccSlammys.map((s) => s.categoryName),
  ["Tag Team of the Year", "Faction of the Year"]
);
assert.deepEqual(
  bccSlammys[0].members.map((m) => m.name),
  ["Daniel Bryan", "Dean Ambrose"]
);

const bccDist = await getStableDistinctions(pool, 1);
assert.equal(bccDist.length, 1);
assert.equal(bccDist[0].title, "WWE Tag Team Championship Tournament");
assert.deepEqual(
  bccDist[0].members.map((m) => m.name),
  ["Daniel Bryan", "Finn Bálor"]
);

console.log("All entity distinctions & Slammy helper tests passed!");
