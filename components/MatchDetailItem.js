import React from "react";
import Link from "next/link";

const renderMembers = (members) =>
  members.map((pt, idx) => (
    <React.Fragment key={`${pt.id}_${idx}`}>
      {idx > 0 && " & "}
      <Link
        href={`/wrestlers/${pt.id}`}
        className="text-blue-600 dark:text-sky-400 hover:underline"
        onClick={(e) => e.stopPropagation()}
      >
        {pt.name}
      </Link>
    </React.Fragment>
  ));

export default function MatchDetailItem({ match, indexNumber, isBreaker = false }) {
  const resultColor =
    match.result === "WIN"
      ? "text-[#16a34a] dark:text-[#93c47d]"
      : match.result === "LOSS"
        ? "text-red-500"
        : match.result === "DRAW"
          ? "text-[#d97706] dark:text-[#ffe599]"
          : "text-gray-500";

  // Fallback for any stale cached payload still carrying flat `opponents`
  const opponentTeams =
    match.opponentTeams ??
    (match.opponents?.length ? [{ members: match.opponents, score: null }] : []);
  const isMultiTeamScored = opponentTeams.length > 1 && match.myScore != null;

  return (
    <li className="pl-1 flex items-start text-sm">
      <span
        className={`mr-2 inline-block min-w-[20px] text-gray-500 dark:text-gray-400 font-mono ${isBreaker ? "line-through opacity-70" : ""}`}
      >
        {indexNumber}.
      </span>
      <div className="flex-1">
        <strong className={resultColor}>{match.result}</strong>{" "}
        {match.partners?.length > 0 && (
          <span className="text-gray-600 dark:text-gray-400">
            {!match.isTagTeamChampionship && "w/ "}
            {renderMembers(match.partners)}{" "}
          </span>
        )}
        {isMultiTeamScored ? (
          <>
            <span className="font-bold">{match.myScore}</span>
            {opponentTeams.map((team, tIdx) => (
              <React.Fragment key={tIdx}>
                <span className="text-gray-600 dark:text-gray-400"> - </span>
                {renderMembers(team.members)}{" "}
                <span className="font-bold">{team.score ?? 0}</span>
              </React.Fragment>
            ))}
          </>
        ) : opponentTeams.length === 1 && match.scoreStr ? (
          <>
            <span className="font-bold">{match.scoreStr}</span>{" "}
            {renderMembers(opponentTeams[0].members)}
          </>
        ) : opponentTeams.length > 0 ? (
          <>
            <span className="text-gray-600 dark:text-gray-400">vs</span>{" "}
            {opponentTeams.map((team, tIdx) => (
              <React.Fragment key={tIdx}>
                {tIdx > 0 && (
                  <span className="text-gray-600 dark:text-gray-400"> vs </span>
                )}
                {renderMembers(team.members)}
              </React.Fragment>
            ))}
          </>
        ) : null}
        <span className="text-gray-500 text-[11px] ml-2 block sm:inline">
          (
          <Link
            href={`/events/${match.event_id}`}
            className="text-gray-500 dark:text-gray-400 hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {match.event_name}
          </Link>
          )
        </span>
      </div>
    </li>
  );
}
