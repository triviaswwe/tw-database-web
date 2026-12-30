// components/EntityDistinctionsTab.js
import React from "react";
import Link from "next/link";
import FlagWithName from "./FlagWithName";
import InlineEntityList from "./InlineEntityList";
import { formatDateDDMMYYYY } from "../lib/matchUtils";

export default function EntityDistinctionsTab({
  distinctions = [],
  slammyAwards = [],
  entityType = "wrestler",
}) {
  if (distinctions.length === 0 && slammyAwards.length === 0) {
    return (
      <p className="text-gray-500 dark:text-gray-400">
        No distinctions recorded.
      </p>
    );
  }

  const isInterpreter = entityType === "interpreter";
  const isStable = entityType === "stable";
  const teammateBasePath = isInterpreter ? "/interpreters" : "/wrestlers";

  return (
    <div className="space-y-6">
      {distinctions.length > 0 && (
        <div>
          <h3 className="text-base font-semibold text-gray-800 dark:text-gray-200 mb-2">
            Tournaments & Distinctions
          </h3>
          <div className="overflow-x-auto shadow-sm rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-800 select-none">
                <tr>
                  <th className="px-4 py-3 font-semibold text-center">#</th>
                  <th className="px-4 py-3 font-semibold">
                    Distinction / Tournament
                  </th>
                  {isInterpreter && (
                    <th className="px-4 py-3 font-semibold">Wrestler</th>
                  )}
                  <th className="px-4 py-3 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-zinc-950">
                {distinctions.map((d, idx) => (
                  <tr
                    key={d.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
                  >
                    <td className="px-4 py-3 text-center text-gray-500 font-mono">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">
                      <div>{d.title}</div>
                      {isStable ? (
                        d.members?.length > 0 && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            <InlineEntityList
                              items={d.members}
                              basePath="/wrestlers"
                              useAmpersand={false}
                              showFlags={false}
                            />
                          </div>
                        )
                      ) : (
                        (d.stables?.length > 0 || d.teammates?.length > 0) && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            {d.stables?.length > 0 && (
                              <>
                                <InlineEntityList
                                  items={d.stables}
                                  basePath="/stables"
                                  useAmpersand={true}
                                  showFlags={false}
                                />
                                {d.teammates?.length > 0 && " "}
                              </>
                            )}
                            {d.teammates?.length > 0 && (
                              <InlineEntityList
                                items={d.teammates}
                                basePath={teammateBasePath}
                                prefix={"(w/\u00A0"}
                                suffix=")"
                                useAmpersand={false}
                                showFlags={false}
                              />
                            )}
                          </div>
                        )
                      )}
                    </td>
                    {isInterpreter && (
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        {d.asWrestler ? (
                          <Link
                            href={`/wrestlers/${d.asWrestler.id}`}
                            className="text-blue-600 dark:text-sky-400 hover:underline"
                          >
                            <FlagWithName
                              code={d.asWrestler.country}
                              name={d.asWrestler.name}
                            />
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                      <div className="flex flex-col">
                        <span>{formatDateDDMMYYYY(d.date)}</span>
                        <span className="text-[11px] text-gray-400">
                          <Link
                            href={`/events/${d.eventId}`}
                            className="hover:underline"
                          >
                            {d.showLabel}
                          </Link>
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {slammyAwards.length > 0 && (
        <div>
          <h3 className="text-base font-semibold text-gray-800 dark:text-gray-200 mb-2">
            Slammy Awards
          </h3>
          <div className="overflow-x-auto shadow-sm rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-800 select-none">
                <tr>
                  <th className="px-4 py-3 font-semibold text-center">#</th>
                  <th className="px-4 py-3 font-semibold">Slammy Award</th>
                  {isInterpreter && (
                    <th className="px-4 py-3 font-semibold">Wrestler</th>
                  )}
                  <th className="px-4 py-3 font-semibold">Year</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-zinc-950">
                {slammyAwards.map((s, idx) => (
                  <tr
                    key={s.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors"
                  >
                    <td className="px-4 py-3 text-center text-gray-500 font-mono">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">
                      <div>{s.categoryName}</div>
                      {s.detail && (
                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          {s.detail}
                        </div>
                      )}
                      {isStable ? (
                        s.members?.length > 0 && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            <InlineEntityList
                              items={s.members}
                              basePath="/wrestlers"
                              useAmpersand={false}
                              showFlags={false}
                            />
                          </div>
                        )
                      ) : (
                        (s.stables?.length > 0 || s.teammates?.length > 0) && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                            {s.stables?.length > 0 && (
                              <>
                                <InlineEntityList
                                  items={s.stables}
                                  basePath="/stables"
                                  useAmpersand={true}
                                  showFlags={false}
                                />
                                {s.teammates?.length > 0 && " "}
                              </>
                            )}
                            {s.teammates?.length > 0 && (
                              <InlineEntityList
                                items={s.teammates}
                                basePath={teammateBasePath}
                                prefix={"(w/\u00A0"}
                                suffix=")"
                                useAmpersand={false}
                                showFlags={false}
                              />
                            )}
                          </div>
                        )
                      )}
                    </td>
                    {isInterpreter && (
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        {s.asWrestler ? (
                          <Link
                            href={`/wrestlers/${s.asWrestler.id}`}
                            className="text-blue-600 dark:text-sky-400 hover:underline"
                          >
                            <FlagWithName
                              code={s.asWrestler.country}
                              name={s.asWrestler.name}
                            />
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                      <div className="flex flex-col">
                        <span>{s.year}</span>
                        {s.eventLabel && (
                          <span className="text-[11px] text-gray-400">
                            {s.eventId ? (
                              <Link
                                href={`/events/${s.eventId}`}
                                className="hover:underline"
                              >
                                {s.eventLabel}
                              </Link>
                            ) : (
                              s.eventLabel
                            )}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
