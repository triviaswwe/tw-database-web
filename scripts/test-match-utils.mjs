import assert from "node:assert/strict";
import { buildOpponentTeams, buildH2hMatches } from "../lib/matchUtils.js";

// 1. 2-team 2v2 scored match (Night of Champions style)
{
  const opponents = [
    { wrestler_id: 10, wrestler: "Edge", team_number: 2 },
    { wrestler_id: 11, wrestler: "Christian", team_number: 2 },
  ];
  const scores = [
    { team_number: 1, score: 2 },
    { team_number: 2, score: 3 },
  ];
  const res = buildOpponentTeams(opponents, scores, 1);
  assert.deepEqual(res, {
    myScore: 2,
    scoreStr: "2-3",
    opponentTeams: [
      {
        score: 3,
        members: [
          { id: 10, name: "Edge" },
          { id: 11, name: "Christian" },
        ],
      },
    ],
  });
}

// 2. 6-team Tag Elimination Chamber unscored with scrambled participant order
{
  const opponents = [
    { wrestler_id: 1, wrestler: "Randy Orton", team_number: 1 },
    { wrestler_id: 2, wrestler: "Jey Uso", team_number: 2 },
    { wrestler_id: 5, wrestler: "Bron Breakker", team_number: 5 },
    { wrestler_id: 4, wrestler: "Edge", team_number: 4 },
    { wrestler_id: 51, wrestler: "Tommaso Ciampa", team_number: 5 },
    { wrestler_id: 41, wrestler: "Finn Bálor", team_number: 4 },
    { wrestler_id: 11, wrestler: "Christian", team_number: 1 },
    { wrestler_id: 21, wrestler: "Jacob Fatu", team_number: 2 },
    { wrestler_id: 3, wrestler: "Rey Mysterio", team_number: 3 },
    { wrestler_id: 31, wrestler: "Batista", team_number: 3 },
  ];
  const res = buildOpponentTeams(opponents, [], 6);
  assert.equal(res.myScore, null);
  assert.equal(res.scoreStr, null);
  assert.deepEqual(res.opponentTeams, [
    { score: null, members: [{ id: 1, name: "Randy Orton" }, { id: 11, name: "Christian" }] },
    { score: null, members: [{ id: 2, name: "Jey Uso" }, { id: 21, name: "Jacob Fatu" }] },
    { score: null, members: [{ id: 3, name: "Rey Mysterio" }, { id: 31, name: "Batista" }] },
    { score: null, members: [{ id: 4, name: "Edge" }, { id: 41, name: "Finn Bálor" }] },
    { score: null, members: [{ id: 5, name: "Bron Breakker" }, { id: 51, name: "Tommaso Ciampa" }] },
  ]);
}

// 3. 3-team WarGames scored with scrambled participant order
{
  const rawMatch = {
    match_id: 2789,
    event_id: 100,
    event_name: "Survivor Series: WarGames 2026",
    title_match: 0,
    participants: [
      { wrestler_id: 1, wrestler: "Cody Rhodes", team_number: 2, result: "LOSS", interpreter_id: 1, interpreter: "Worri", interpreter_country: "mx" },
      { wrestler_id: 2, wrestler: "Daniel Bryan", team_number: 2, result: "LOSS", interpreter_id: 2, interpreter: "B", interpreter_country: "ar" },
      { wrestler_id: 8, wrestler: "Jon Moxley", team_number: 2, result: "LOSS", interpreter_id: 8, interpreter: "C", interpreter_country: "ar" },
      { wrestler_id: 28, wrestler: "Shawn Spears", team_number: 3, result: "WIN", interpreter_id: 28, interpreter: "D", interpreter_country: "ar" },
      { wrestler_id: 14, wrestler: "Bron Breakker", team_number: 1, result: "LOSS", interpreter_id: 14, interpreter: "E", interpreter_country: "ar" },
      { wrestler_id: 80, wrestler: "Chris Benoit", team_number: 3, result: "WIN", interpreter_id: 80, interpreter: "F", interpreter_country: "ar" },
      { wrestler_id: 11, wrestler: "Christian", team_number: 3, result: "WIN", interpreter_id: 11, interpreter: "G", interpreter_country: "ar" },
      { wrestler_id: 90, wrestler: "Trick Williams", team_number: 1, result: "LOSS", interpreter_id: 90, interpreter: "H", interpreter_country: "ar" },
      { wrestler_id: 91, wrestler: "Buddy Murphy", team_number: 1, result: "LOSS", interpreter_id: 91, interpreter: "I", interpreter_country: "ar" },
    ],
    scores: [
      { team_number: 1, score: 0 },
      { team_number: 2, score: 0 },
      { team_number: 3, score: 1 },
    ],
  };
  const h2h = buildH2hMatches([rawMatch], 1, false);
  assert.equal(h2h.length, 1);
  assert.equal(h2h[0].myScore, 0);
  assert.equal(h2h[0].scoreStr, "0-0-1");
  assert.equal("opponents" in h2h[0], false);
  assert.deepEqual(h2h[0].opponentTeams, [
    {
      score: 0,
      members: [
        { id: 14, name: "Bron Breakker" },
        { id: 90, name: "Trick Williams" },
        { id: 91, name: "Buddy Murphy" },
      ],
    },
    {
      score: 1,
      members: [
        { id: 28, name: "Shawn Spears" },
        { id: 80, name: "Chris Benoit" },
        { id: 11, name: "Christian" },
      ],
    },
  ]);
  assert.equal(h2h[0].rivals.length, 6);
}

// 4. 3-team Triple Threat scored
{
  const opponents = [
    { wrestler_id: 3, wrestler: "Roman Reigns", team_number: 3 },
    { wrestler_id: 2, wrestler: "John Cena", team_number: 2 },
  ];
  const scores = [
    { team_number: 1, score: 7 },
    { team_number: 2, score: 0 },
    { team_number: 3, score: 1 },
  ];
  const res = buildOpponentTeams(opponents, scores, 1);
  assert.equal(res.myScore, 7);
  assert.equal(res.scoreStr, "7-0-1");
  assert.deepEqual(res.opponentTeams, [
    { score: 0, members: [{ id: 2, name: "John Cena" }] },
    { score: 1, members: [{ id: 3, name: "Roman Reigns" }] },
  ]);
}

// 5. 10+ team match sorts numerically (2 before 10)
{
  const nums = [12, 2, 10, 1, 11, 3, 9, 4, 8, 5, 7];
  const opponents = nums.map((tn) => ({ wrestler_id: tn, wrestler: `W${tn}`, team_number: tn }));
  const res = buildOpponentTeams(opponents, [], 6);
  assert.deepEqual(
    res.opponentTeams.map((t) => t.members[0].id),
    [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12]
  );
}

// 6. Edge cases
{
  assert.deepEqual(buildOpponentTeams([], [], 1), {
    opponentTeams: [],
    myScore: null,
    scoreStr: null,
  });

  const oneOpp = [{ wrestler_id: 2, wrestler: "B", team_number: 2 }];
  assert.deepEqual(buildOpponentTeams(oneOpp, [{ team_number: 2, score: 5 }], 1), {
    opponentTeams: [{ members: [{ id: 2, name: "B" }], score: null }],
    myScore: null,
    scoreStr: null,
  });

  assert.deepEqual(buildOpponentTeams(oneOpp, [{ team_number: 1, score: 5 }], 1), {
    opponentTeams: [{ members: [{ id: 2, name: "B" }], score: 0 }],
    myScore: 5,
    scoreStr: null,
  });
}

console.log("All matchUtils tests passed!");
