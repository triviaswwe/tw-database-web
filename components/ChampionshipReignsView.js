// components/ChampionshipReignsView.js
// Refactorizado: lógica extraída a hooks/useChampionshipSort y hooks/useChampionshipStats

import React, { useMemo, useState, useEffect } from "react";
import Head from "next/head";
import useSWR from "swr";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/router";
import { BeltButtonsSkeleton, ChampionshipReignDetailSkeleton } from "./Skeletons";
import FlagWithName from "./FlagWithName";
import TableScreenshotButton from "./TableScreenshotButton";
import { useChampionshipSort } from "../hooks/useChampionshipSort";
import { useChampionshipStats } from "../hooks/useChampionshipStats";
import { formatEnglishDate, slugifyChampionship, getChampionshipCategory } from "../hooks/useChampionshipHelpers";

const fetcher = (url) => fetch(url).then((r) => r.json());

const CATEGORY_TABS = [
  { id: "active", label: "Active" },
  { id: "special", label: "Special" },
  { id: "inactive", label: "Inactive" },
];

const aggColumns = [
  { label: "#" },
  { label: "Champion", widthClass: "md:whitespace-nowrap" },
  { label: "Interpreter" },
  { label: "Reigns" },
  { label: "Successful defenses" },
  { label: "Total days" },
];

const tableColumns = [
  { label: "#", key: "index" },
  { label: "Champion", key: "champion", widthClass: "md:whitespace-nowrap" },
  { label: "Interpreter", key: "interpreter" },
  { label: "Won Date", key: "won_date" },
  { label: "Event", key: "event" },
  { label: "Reign #", key: "reign_number" },
  { label: "Days Held", key: "days_held" },
  { label: "Notes", key: "notes", widthClass: "w-[25%] min-w-[180px] max-w-[260px] md:max-w-[340px]" },
];

export default function ChampionshipReignsView({
  selectedId = null,
  initialTitleName = null,
  initialCategory = null,
  error = false,
}) {
  const sel = selectedId;
  const [activeCategory, setActiveCategory] = useState(initialCategory || "active");
  const [interpreterSort, setInterpreterSort] = useState({ key: "Total days", dir: "desc" });

  // ─── Datos desde API ──────────────────────────────────────────────────────
  const { data: championsList } = useSWR("/api/championships", fetcher);
  const { data: champ } = useSWR(
    sel ? `/api/championships/${sel}` : null,
    fetcher,
  );
  const { data: reigns } = useSWR(
    sel ? `/api/championships/${sel}/reigns` : null,
    fetcher,
  );
  const { data: defensesData } = useSWR(
    sel ? `/api/championships/${sel}/defenses` : null,
    fetcher,
  );
  const { data: tagIndStats } = useSWR(
    sel === 5 ? `/api/championships/${sel}/tag-individual-stats` : null,
    fetcher,
  );

  const reignsArr = useMemo(() => {
    if (Array.isArray(reigns)) return reigns;
    if (reigns && typeof reigns === "object") {
      if (Array.isArray(reigns.data)) return reigns.data;
      if (Array.isArray(reigns.results)) return reigns.results;
      if (Array.isArray(reigns.reigns)) return reigns.reigns;
    }
    return [];
  }, [reigns]);

  const defenses = defensesData?.details || [];
  const defenseSummary = defensesData?.summary || [];
  const tagIndividualStats = useMemo(
    () => (Array.isArray(tagIndStats) ? tagIndStats : tagIndStats?.wrestlers || []),
    [tagIndStats],
  );

  const selectedChamp = useMemo(
    () => (Array.isArray(championsList) ? championsList.find((c) => c.id === sel) : null),
    [championsList, sel],
  );
  const resolvedInitialCategory =
    initialCategory ||
    (sel && selectedChamp
      ? selectedChamp.category || getChampionshipCategory(selectedChamp.type, selectedChamp.is_active !== false)
      : null);

  useEffect(() => {
    if (resolvedInitialCategory) {
      setActiveCategory(resolvedInitialCategory);
    } else if (!sel) {
      setActiveCategory("active");
    }
  }, [sel, resolvedInitialCategory]);

  const filteredChampions = useMemo(() => {
    if (!Array.isArray(championsList)) return [];
    return championsList.filter((c) => {
      const category = c.category || getChampionshipCategory(c.type, c.is_active !== false);
      return category === activeCategory;
    });
  }, [championsList, activeCategory]);
  const champTitle =
    selectedChamp?.title_name ||
    champ?.champ?.title_name ||
    champ?.title_name ||
    initialTitleName ||
    "Championship";
  const pageTitle = sel
    ? `${initialTitleName || champTitle} — Championship Reigns — Trivias WWE`
    : "Championship Reigns — Trivias WWE";
  const pageDescription = sel
    ? `Championship reigns, defenses, and statistics for the ${initialTitleName || champTitle} in Trivias WWE.`
    : "History of championships, reigns, and statistics for the Trivias WWE Championship.";
  const champImage = selectedChamp?.image_url || null;

  const renderScreenshotCover = (subtitle, extraNote) => (
    <div className="screenshot-only flex-row items-center justify-start gap-4 text-left pb-3 mb-3 border-b border-gray-200 dark:border-zinc-800">
      {champImage && (
        <Image
          src={champImage}
          alt={champTitle}
          width={140}
          height={90}
          priority
          className="object-contain max-h-20 w-auto drop-shadow-md shrink-0"
        />
      )}
      <div className="flex flex-col justify-center">
        <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight text-gray-900 dark:text-white leading-tight">
          {champTitle}
        </h2>
        {subtitle && (
          <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mt-0.5">
            {subtitle}
          </p>
        )}
        {extraNote && (
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            {extraNote}
          </p>
        )}
      </div>
    </div>
  );

  // ─── Hooks de lógica ─────────────────────────────────────────────────────
  const {
    sortKey,
    handleSort,
    renderSortIcon,
    sortedReigns,
    longestReignId,
    orderedEraNames,
  } = useChampionshipSort(reignsArr, sel);

  const {
    handleAggSort,
    renderAggSortIcon,
    handleTeamSort,
    renderTeamSortIcon,
    handleIndSort,
    renderIndSortIcon,
    currentReignText,
    currentDefenses,
    fighterStats,
    teamStats,
    sortedIndStats,
  } = useChampionshipStats(
    reignsArr,
    defenseSummary,
    defenses,
    tagIndividualStats,
    sel,
  );

  const visibleColumnsCount = tableColumns.filter(
    (c) => !(c.key === "interpreter" && sel === 5) && !(c.key === "days_held" && sel === 8),
  ).length;

  const todayString = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }),
    [],
  );

  // ─── Lógica para agrupar por Interpreter ─────────────────────────────────
  const interpreterStats = useMemo(() => {
    if (!fighterStats || fighterStats.length === 0) return [];

    const map = new Map();

    fighterStats.forEach((fighter) => {
      if (!fighter.interpreterId) return;

      if (!map.has(fighter.interpreterId)) {
        map.set(fighter.interpreterId, {
          interpreterId: fighter.interpreterId,
          interpreterName: fighter.interpreterName,
          interpreterCountry: fighter.interpreterCountry,
          champions: [],
          reigns: 0,
          defenses: 0,
          totalDaysNumber: 0,
          isCurrent: false,
        });
      }

      const stats = map.get(fighter.interpreterId);

      // Agregar campeón si no está en la lista del intérprete
      if (!stats.champions.find((c) => c.id === fighter.wrestlerId)) {
        stats.champions.push({
          id: fighter.wrestlerId,
          name: fighter.wrestlerName,
          country: fighter.country,
        });
      }

      stats.reigns += fighter.reignCount;
      stats.defenses += sel === 8 ? 0 : (Number(fighter.defenses) || 0);

      const daysLabel = fighter.totalDaysLabel ? fighter.totalDaysLabel.toString() : "0";
      const isPlus = daysLabel.includes("+");
      const daysNum = sel === 8 ? 0 : (parseInt(daysLabel.replace("+", ""), 10) || 0);

      stats.totalDaysNumber += daysNum;
      if (isPlus || fighter.isCurrent) {
        stats.isCurrent = true;
      }
    });

    let arr = Array.from(map.values()).map((stat) => ({
      ...stat,
      defenses: sel === 8 ? "—" : stat.defenses,
      totalDaysLabel: sel === 8 ? "—" : (stat.isCurrent ? `${stat.totalDaysNumber}+` : stat.totalDaysNumber.toString()),
    }));

    // Ordenamiento local para la tabla de intérpretes
    arr.sort((a, b) => {
      let valA, valB;
      if (interpreterSort.key === "Interpreter") {
        valA = a.interpreterName.toLowerCase();
        valB = b.interpreterName.toLowerCase();
      } else if (interpreterSort.key === "Reigns") {
        valA = a.reigns;
        valB = b.reigns;
      } else if (interpreterSort.key === "Successful defenses") {
        valA = a.defenses;
        valB = b.defenses;
      } else {
        valA = sel === 8 ? a.reigns : a.totalDaysNumber;
        valB = sel === 8 ? b.reigns : b.totalDaysNumber;
      }

      if (valA < valB) return interpreterSort.dir === "asc" ? -1 : 1;
      if (valA > valB) return interpreterSort.dir === "asc" ? 1 : -1;
      return 0;
    });

    return arr;
  }, [fighterStats, interpreterSort, sel]);

  const tagInterpreterStats = useMemo(() => {
    if (sel !== 5 || Array.isArray(tagIndStats) || !Array.isArray(tagIndStats?.interpreters)) {
      return [];
    }
    return [...tagIndStats.interpreters].sort((a, b) => {
      let valA, valB;
      if (interpreterSort.key === "Interpreter") {
        valA = (a.interpreterName || "").toLowerCase();
        valB = (b.interpreterName || "").toLowerCase();
      } else if (interpreterSort.key === "Reigns") {
        valA = a.reignCount;
        valB = b.reignCount;
      } else if (interpreterSort.key === "Successful defenses") {
        valA = a.defenses;
        valB = b.defenses;
      } else {
        valA = a.totalDays;
        valB = b.totalDays;
      }
      if (valA < valB) return interpreterSort.dir === "asc" ? -1 : 1;
      if (valA > valB) return interpreterSort.dir === "asc" ? 1 : -1;
      return 0;
    });
  }, [sel, tagIndStats, interpreterSort]);

  // Booleano dinámico: revisa si AL MENOS UN intérprete usó más de un luchador distinto
  const hasMultipleWrestlersPerInterpreter = useMemo(() => {
    return interpreterStats.some((stat) => stat.champions.length > 1);
  }, [interpreterStats]);

  const handleInterpreterSort = (key) => {
    setInterpreterSort((prev) => ({
      key,
      dir: prev.key === key && prev.dir === "desc" ? "asc" : "desc",
    }));
  };

  const renderInterpreterSortIcon = (key) => {
    if (interpreterSort.key !== key) return null;
    return interpreterSort.dir === "asc" ? " ▲" : " ▼";
  };

  // ─── Render de una fila de la tabla de reinados (vacante o normal) ───────
  function renderReignRow(r, displayIndex) {
    if (r.isVacant) {
      return (
        <tr
          key={r.id || `vacant-${displayIndex}`}
          className="bg-gray-100 dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          <td className="border px-2 py-1 text-center">{displayIndex}</td>
          <td className="border px-2 py-1 font-semibold">Vacant</td>
          {sel !== 5 && <td className="border px-2 py-1 text-center">—</td>}
          <td className="border px-2 py-1 text-center whitespace-nowrap">
            {formatEnglishDate(r.won_date)}
          </td>
          <td className="border px-2 py-1 text-center">—</td>
          <td className="border px-2 py-1 text-center">—</td>
          {sel !== 8 && <td className="border px-2 py-1 text-center">—</td>}
          <td className="border px-2 py-1 text-[12px] break-words">—</td>
        </tr>
      );
    }

    const daysHeldRaw = r.__daysHeld;
    return (
      <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
        <td className="border px-2 py-1 text-center">{displayIndex}</td>
        <td
          className={`border px-2 py-1 font-semibold ${
            sel === 5 ? "md:w-[20%]" : "md:whitespace-nowrap"
          }`}
        >
          {r.tag_team_id ? (
            <>
              <Link
                href={`/stables/${r.tag_team_id}`}
                className="font-semibold text-blue-600 dark:text-blue-400"
              >
                {r.team_name}
              </Link>
              <br />
              <div className="text-xs flex flex-col gap-0.5 md:inline md:gap-0">
                {(r.team_members_raw ? r.team_members_raw.split(",") : []).map(
                  (item, i, arr) => {
                    const [id, name, country, indivReign] = item.split("|");
                    return (
                      <React.Fragment key={id}>
                        <span className="inline-flex items-center gap-1 md:inline-flex whitespace-nowrap">
                          {i === 0 && <span className="hidden md:inline">(</span>}
                          <Link
                            href={`/wrestlers/${id}`}
                            className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                          >
                            <FlagWithName code={country} name={name} />
                          </Link>
                          <span className="whitespace-nowrap md:ml-1">
                            ({indivReign})
                            {i < arr.length - 1 && (
                              <span className="hidden md:inline">,</span>
                            )}
                            {i === arr.length - 1 && (
                              <span className="hidden md:inline">)</span>
                            )}
                          </span>
                        </span>
                        {i < arr.length - 1 && (
                          <span className="hidden md:inline"> </span>
                        )}
                      </React.Fragment>
                    );
                  },
                )}
              </div>
            </>
          ) : r.wrestler_id ? (
            <Link
              href={`/wrestlers/${r.wrestler_id}`}
              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
            >
              <FlagWithName code={r.country} name={r.wrestler} breakOnSpace />
            </Link>
          ) : (
            "—"
          )}
        </td>
        {sel !== 5 && (
          <td className="border px-2 py-1">
            {r.interpreter_id ? (
              <Link
                href={`/interpreters/${r.interpreter_id}`}
                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
              >
                <FlagWithName code={r.nationality} name={r.interpreter} />
              </Link>
            ) : (
              "—"
            )}
          </td>
        )}
        <td className="border px-2 py-1 text-center whitespace-nowrap">
          {formatEnglishDate(r.won_date)}
        </td>
        <td className="border px-2 py-1 text-center">
          {r.event_id ? (
            <Link
              href={`/events/${r.event_id}`}
              className="text-blue-600 dark:text-blue-400"
            >
              {r.event_name}
            </Link>
          ) : (
            "—"
          )}
        </td>
        <td className="border px-2 py-1 text-center">{r.reign_number}</td>
        {sel !== 8 && (
          <td className="border px-2 py-1 text-center">
            {r.lost_date === null ? daysHeldRaw : daysHeldRaw.replace("+", "")}
          </td>
        )}
        <td className="border px-2 py-1 text-[12px] break-words max-w-[260px] md:max-w-[340px]">
          {r.notes || "—"}
          {sel !== 2 && sel !== 8 && r.id === longestReignId && (
            <span className="ml-1">
              This is the longest reign in the history of the championship.
            </span>
          )}
        </td>
      </tr>
    );
  }

  const router = useRouter();
  const [routeLoading, setRouteLoading] = useState(null);

  useEffect(() => {
    const handleStart = (url) => {
      if (url === router.asPath) return;
      const cleanUrl = url.split("?")[0].split("#")[0];
      if (cleanUrl === "/championships/championship-reigns") {
        setRouteLoading(null);
      } else if (cleanUrl.startsWith("/championships/championship-reigns/")) {
        setRouteLoading("detail");
      } else {
        setRouteLoading("full");
      }
    };
    const handleComplete = () => setRouteLoading(null);

    router.events.on("routeChangeStart", handleStart);
    router.events.on("routeChangeComplete", handleComplete);
    router.events.on("routeChangeError", handleComplete);

    return () => {
      router.events.off("routeChangeStart", handleStart);
      router.events.off("routeChangeComplete", handleComplete);
      router.events.off("routeChangeError", handleComplete);
    };
  }, [router]);

  const tabClasses = (isActive) =>
    `pb-2 px-1 border-b-2 font-medium text-base md:text-lg transition-colors cursor-pointer ${
      isActive
        ? "border-blue-500 text-blue-600 dark:text-sky-400"
        : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
    }`;

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta
          name="description"
          content={pageDescription}
        />
      </Head>

      <div className="px-3 py-6 md:p-6 max-w-5xl mx-auto">
        <style jsx global>{`
          .no-scrollbar {
            -ms-overflow-style: none;
            scrollbar-width: none;
          }
          .no-scrollbar::-webkit-scrollbar {
            display: none;
          }
        `}</style>

          <div className="mb-8">
            <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tight mb-2">
              Championships
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Select a championship to view its stats:
            </p>
          </div>

          <div className="flex gap-6 border-b border-gray-200 dark:border-gray-800 mb-6">
            <Link href="/championships/championship-reigns" className={tabClasses(true)}>
              Championship Reigns
            </Link>
            <Link href="/championships/championship-records" className={tabClasses(false)}>
              Championship Records
            </Link>
          </div>

          {routeLoading === "full" ? (
            <div className="space-y-4">
              <BeltButtonsSkeleton />
              <ChampionshipReignDetailSkeleton />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex gap-6 border-b border-gray-200 dark:border-gray-800 mb-6">
                {CATEGORY_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={tabClasses(activeCategory === tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {!Array.isArray(championsList) ? (
                <BeltButtonsSkeleton count={7} />
              ) : (
                <div className="flex flex-wrap items-center gap-3 md:gap-4 mb-6">
                  {filteredChampions.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      No championships in this category.
                    </p>
                  ) : (
                    filteredChampions.map((c) => {
                      const isSelected = sel === c.id;
                      return (
                        <Link
                          key={c.id}
                          href={`/championships/championship-reigns/${slugifyChampionship(c.title_name)}`}
                          title={c.title_name}
                          aria-label={c.title_name}
                          aria-current={isSelected ? "page" : undefined}
                          className={`group relative p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer ${
                            isSelected
                              ? "bg-blue-50 dark:bg-blue-950/40 ring-2 ring-blue-500 shadow-md scale-105"
                              : "bg-gray-100/80 dark:bg-zinc-900/80 hover:bg-gray-200/80 dark:hover:bg-zinc-800/80 opacity-75 hover:opacity-100 hover:scale-105"
                          }`}
                        >
                          {c.image_url ? (
                            <div className="relative w-16 h-11 md:w-20 md:h-13 flex items-center justify-center">
                              <Image
                                src={c.image_url}
                                alt={c.title_name}
                                width={80}
                                height={52}
                                className="object-contain max-h-11 md:max-h-13 w-auto drop-shadow transition-transform duration-200 group-hover:scale-105"
                              />
                            </div>
                          ) : (
                            <span className="text-xs font-semibold px-2 py-1">
                              {c.title_name}
                            </span>
                          )}
                        </Link>
                      );
                    })
                  )}
                </div>
              )}

              {error ? (
                <div className="p-8 text-center bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg">
                  <h2 className="text-xl font-bold mb-2 text-red-600 dark:text-red-400">
                    Error loading championship
                  </h2>
                  <p className="text-gray-600 dark:text-gray-400 text-sm">
                    There was a problem connecting to the database.
                  </p>
                </div>
              ) : routeLoading === "detail" ? (
                <ChampionshipReignDetailSkeleton />
              ) : sel ? (
                <div key={sel} className="space-y-4">
                  {!champ || !reignsArr.length ? (
                    <ChampionshipReignDetailSkeleton />
                  ) : (
                    <>
                      {currentReignText && (
                        <div className="mb-4 p-4 rounded">
                          <h3 className="text-xl font-semibold mb-2">Current champion</h3>
                          <p className="text-sm">
                            {sel === 5 ? (
                              <>
                                The current champions are{" "}
                                <Link
                                  href={`/stables/${currentReignText.tagTeamId}`}
                                  className="text-blue-600 dark:text-blue-400 font-semibold"
                                >
                                  {currentReignText.teamName}
                                </Link>{" "}
                                {currentReignText.teamMembers.map((m, i, arr) => (
                                  <React.Fragment key={m.wrestlerId}>
                                    <span className="inline-flex items-center whitespace-nowrap">
                                      {i === 0 && <span>(</span>}
                                      {i > 0 && i === arr.length - 1 && (
                                        <span className="mr-1">&amp;</span>
                                      )}
                                      <Link
                                        href={`/wrestlers/${m.wrestlerId}`}
                                        className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold"
                                      >
                                        <FlagWithName code={m.country} name={m.wrestler} />
                                      </Link>
                                      {i < arr.length - 2 && <span>,</span>}
                                      {i === arr.length - 1 && <span>),</span>}
                                    </span>
                                    {i < arr.length - 1 && " "}
                                  </React.Fragment>
                                ))}
                                {" "}who are in their {currentReignText.ordinalWord}{" "}
                                reign as a team.
                              </>
                            ) : (
                              <>
                                The current champion is{" "}
                                <span className="inline-flex items-center whitespace-nowrap">
                                  <Link
                                    href={`/wrestlers/${currentReignText.wrestlerId}`}
                                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold"
                                  >
                                    <FlagWithName
                                      code={currentReignText.wrestlerCountry}
                                      name={currentReignText.wrestlerName}
                                    />
                                  </Link>
                                  <span>,</span>
                                </span>{" "}
                                who is in his {currentReignText.ordinalWord} reign.
                              </>
                            )}{" "}
                            He won the title after defeating{" "}
                            {sel === 5 && currentReignText.opponentTeamId ? (
                              <>
                                <Link
                                  href={`/stables/${currentReignText.opponentTeamId}`}
                                  className="text-blue-600 dark:text-blue-400 font-semibold"
                                >
                                  {currentReignText.opponentTeamName}
                                </Link>{" "}
                                {currentReignText.opponentTeamMembers.map((m, i, arr) => (
                                  <React.Fragment key={m.wrestlerId}>
                                    <span className="inline-flex items-center whitespace-nowrap">
                                      {i === 0 && <span>(</span>}
                                      {i > 0 && i === arr.length - 1 && (
                                        <span className="mr-1">&amp;</span>
                                      )}
                                      <Link
                                        href={`/wrestlers/${m.wrestlerId}`}
                                        className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                                      >
                                        <FlagWithName code={m.country} name={m.wrestler} />
                                      </Link>
                                      {i < arr.length - 2 && <span>,</span>}
                                      {i === arr.length - 1 && <span>)</span>}
                                    </span>
                                    {i < arr.length - 1 && " "}
                                  </React.Fragment>
                                ))}
                              </>
                            ) : currentReignText.defeatedOpponents?.length > 0 ? (
                              currentReignText.defeatedOpponents.map((opp, idx, arr) => (
                                <React.Fragment key={opp.id}>
                                  <span className="inline-flex items-center whitespace-nowrap">
                                    {arr.length > 1 && idx === arr.length - 1 && (
                                      <span className="mr-1">&amp;</span>
                                    )}
                                    <Link
                                      href={`/wrestlers/${opp.id}`}
                                      className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold"
                                    >
                                      <FlagWithName code={opp.country} name={opp.name} />
                                    </Link>
                                    {idx < arr.length - 2 && <span>,</span>}
                                  </span>
                                  {idx < arr.length - 1 && " "}
                                </React.Fragment>
                              ))
                            ) : (
                              <strong>—</strong>
                            )}{" "}
                            on {currentReignText.formattedDate} at{" "}
                            {currentReignText.eventId ? (
                              <Link
                                href={`/events/${currentReignText.eventId}`}
                                className="text-blue-600 dark:text-blue-400 font-semibold"
                              >
                                {currentReignText.eventName}
                              </Link>
                            ) : (
                              <strong>{currentReignText.eventName}</strong>
                            )}
                            .
                          </p>

                          {currentDefenses.length > 0 && (
                            <div className="mt-4">
                              <p className="text-sm mb-2">
                                {sel === 5
                                  ? currentReignText.teamMembers
                                      .map((m) => m.wrestler)
                                      .join(" & ")
                                  : currentReignText.wrestlerName}{" "}
                                records the following televised defenses as of{" "}
                                {todayString}:
                              </p>
                              <ol className="list-decimal list-inside ml-4 space-y-1 text-sm">
                                {currentDefenses.map((d, i) => {
                                  let opponentBlock;
                                  if (sel === 5 && d.opponent_tag_team_id) {
                                    const members = (d.opponent_team_members_raw || "")
                                      .split(",")
                                      .map((raw) => {
                                        const [id, name, country] = raw.split("|");
                                        return { id, name, country };
                                      })
                                      .filter(Boolean);

                                    opponentBlock = (
                                      <>
                                        <Link
                                          href={`/stables/${d.opponent_tag_team_id}`}
                                          className="text-blue-600 dark:text-blue-400"
                                        >
                                          {d.opponent_team_name}
                                        </Link>{" "}
                                        (
                                        {members.map((m, idx) => (
                                          <span key={m.id} className="items-center gap-1">
                                            <Link
                                              href={`/wrestlers/${m.id}`}
                                              className="items-center gap-1 text-blue-600 dark:text-blue-400"
                                            >
                                              <FlagWithName code={m.country} name={m.name} />
                                            </Link>
                                            {idx === 0 && members.length > 1 && (
                                              <span className="mx-1">&amp;</span>
                                            )}
                                          </span>
                                        ))}
                                        )
                                      </>
                                    );
                                  } else {
                                    const opponents = d.opponents_raw
                                      ? d.opponents_raw.split(",").map((raw) => {
                                          const [id, name, country] = raw.split("|");
                                          return { id, name, country };
                                        })
                                      : [];

                                    opponentBlock = opponents.map((opp, idx, arr) => (
                                      <React.Fragment key={opp.id}>
                                        <Link
                                          href={`/wrestlers/${opp.id}`}
                                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                                        >
                                          <FlagWithName code={opp.country} name={opp.name} />
                                        </Link>
                                        {idx < arr.length - 2 && ", "}
                                        {idx === arr.length - 2 && " & "}
                                      </React.Fragment>
                                    ));
                                  }

                                  return (
                                    <li key={i}>
                                      ({d.score}) vs {opponentBlock} on{" "}
                                      {new Date(d.event_date).toLocaleDateString("en-US", {
                                        month: "long",
                                        day: "numeric",
                                        timeZone: "UTC",
                                      })}
                                      ,{" "}
                                      <Link
                                        href={`/events/${d.event_id}`}
                                        className="text-blue-600 dark:text-blue-400"
                                      >
                                        {d.event_name}
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ol>
                            </div>
                          )}
                        </div>
                      )}

                      <div data-screenshot-target="true" className="space-y-2 mb-8">
                        {renderScreenshotCover("Championship Reigns")}
                        <div className="no-screenshot flex items-center justify-between">
                          <h2 className="text-2xl font-semibold">{champTitle}</h2>
                          <TableScreenshotButton
                            title={`${champTitle} - Reigns`}
                          />
                        </div>

                        <div className="overflow-x-auto no-scrollbar">
                          <table className="table-auto w-full border-collapse text-xs md:text-sm md:min-w-[800px]">
                            <thead>
                              <tr className="bg-gray-100 dark:bg-gray-700">
                                {tableColumns
                                  .filter(
                                    (c) =>
                                      !(c.key === "interpreter" && sel === 5) &&
                                      !(c.key === "days_held" && sel === 8),
                                  )
                                  .map(({ label, key, widthClass }) => {
                                    const colClass =
                                      key === "champion" && sel === 5
                                        ? "md:w-[20%]"
                                        : (widthClass || "");
                                    return (
                                      <th
                                        key={key}
                                        onClick={() => handleSort(label)}
                                        className={`cursor-pointer border px-2 py-1 text-center ${colClass}`}
                                      >
                                        {label}
                                        {renderSortIcon(label)}
                                      </th>
                                    );
                                  })}
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {sortKey === null ? (
                                (() => {
                                  let globalCounter = 0;
                                  const erasWithReigns = orderedEraNames
                                    .map((eraName) => ({
                                      name: eraName,
                                      rows: sortedReigns.filter((r) => r.era_name === eraName),
                                    }))
                                    .filter((era) => era.rows.length > 0);

                                  return erasWithReigns.map(({ name: eraName, rows }) => (
                                    <React.Fragment key={eraName}>
                                      <tr className="bg-gray-200 dark:bg-gray-800">
                                        <td
                                          className="border px-2 py-1 font-semibold text-center"
                                          colSpan={visibleColumnsCount}
                                        >
                                          {eraName}
                                        </td>
                                      </tr>
                                      {rows.map((r) => {
                                        const displayIndex = r.isVacant ? "—" : ++globalCounter;
                                        return renderReignRow(r, displayIndex);
                                      })}
                                    </React.Fragment>
                                  ));
                                })()
                              ) : (
                                (() => {
                                  let globalCounter = 0;
                                  return sortedReigns.map((r) => {
                                    const displayIndex = r.isVacant ? "—" : ++globalCounter;
                                    return renderReignRow(r, displayIndex);
                                  });
                                })()
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div
                        data-screenshot-target={!hasMultipleWrestlersPerInterpreter && sel !== 5 ? "true" : undefined}
                        className="mt-8 mb-6"
                      >
                        {!hasMultipleWrestlersPerInterpreter &&
                          sel !== 5 &&
                          renderScreenshotCover(
                            "Total days with the title",
                            `Updated as of ${todayString}.`,
                          )}
                        <div
                          className={`flex items-center justify-between mb-4 ${
                            !hasMultipleWrestlersPerInterpreter && sel !== 5 ? "no-screenshot" : ""
                          }`}
                        >
                          <div>
                            <h3 className="text-xl font-semibold mb-1">Total days with the title</h3>
                            <p className="text-sm">Updated as of {todayString}.</p>
                          </div>
                          {!hasMultipleWrestlersPerInterpreter && sel !== 5 && (
                            <TableScreenshotButton
                              title={`${champTitle} - Total Days`}
                            />
                          )}
                        </div>

                        {sel === 5 && teamStats.length > 0 && (
                          <div data-screenshot-target="true" className="mb-8">
                            {renderScreenshotCover(
                              "Total days with the title — By Tag Team",
                              `Updated as of ${todayString}.`,
                            )}
                            <div className="no-screenshot flex items-center justify-between mb-2">
                              <h4 className="text-lg font-semibold">By Tag Team</h4>
                              <TableScreenshotButton
                                title={`${champTitle} - By Tag Team`}
                              />
                            </div>
                            <div className="overflow-x-auto no-scrollbar">
                              <table className="table-auto w-full border-collapse text-xs md:text-sm md:min-w-[600px]">
                                <thead>
                                  <tr className="bg-gray-100 dark:bg-gray-700">
                                    {aggColumns
                                      .filter((c) => c.label !== "Interpreter")
                                      .map(({ label, widthClass }) => (
                                        <th
                                          key={label}
                                          onClick={() => handleTeamSort(label)}
                                          className={`border px-2 py-1 text-center cursor-pointer select-none ${
                                            label === "Champion"
                                              ? "min-w-[190px] md:min-w-0"
                                              : (widthClass || "")
                                          }`}
                                        >
                                          {label}
                                          {renderTeamSortIcon(label)}
                                        </th>
                                      ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y">
                                  {teamStats.map((row, idx) => (
                                    <tr
                                      key={row.tagTeamId}
                                      className={
                                        row.isCurrent
                                          ? "bg-yellow-100 dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800"
                                          : "hover:bg-gray-50 dark:hover:bg-gray-800"
                                      }
                                    >
                                      <td className="border px-2 py-1 text-center">{idx + 1}</td>
                                      <td className="border px-2 py-1 min-w-[190px] md:min-w-0">
                                        <Link
                                          href={`/stables/${row.tagTeamId}`}
                                          className="font-bold text-blue-600 dark:text-blue-400"
                                        >
                                          {row.teamName}
                                        </Link>
                                        <br />
                                        <div className="text-xs flex flex-col gap-0.5 md:inline md:gap-0">
                                          {Array.from(row.members.values()).map((m, i, arr) => (
                                            <React.Fragment key={m.id}>
                                              <span className="inline-flex items-center gap-1 md:inline-flex whitespace-nowrap">
                                                {i === 0 && (
                                                  <span className="hidden md:inline">(</span>
                                                )}
                                                <Link
                                                  href={`/wrestlers/${m.id}`}
                                                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                                                >
                                                  <FlagWithName code={m.country} name={m.name} />
                                                </Link>
                                                {i < arr.length - 1 && (
                                                  <span className="hidden md:inline">,</span>
                                                )}
                                                {i === arr.length - 1 && (
                                                  <span className="hidden md:inline">)</span>
                                                )}
                                              </span>
                                              {i < arr.length - 1 && (
                                                <span className="hidden md:inline"> </span>
                                              )}
                                            </React.Fragment>
                                          ))}
                                        </div>
                                      </td>
                                      <td className="border px-2 py-1 text-center">{row.reignCount}</td>
                                      <td className="border px-2 py-1 text-center">{row.defenses}</td>
                                      <td className="border px-2 py-1 text-center">{row.totalDaysLabel}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {sel === 5 && tagIndividualStats.length > 0 && (
                          <div data-screenshot-target="true" className="mb-8">
                            {renderScreenshotCover(
                              "Total days with the title — By Individual Wrestler",
                              `Updated as of ${todayString}.`,
                            )}
                            <div className="no-screenshot flex items-center justify-between mb-2">
                              <h4 className="text-lg font-semibold">By Individual Wrestler</h4>
                              <TableScreenshotButton
                                title={`${champTitle} - By Individual Wrestler`}
                              />
                            </div>
                            <div className="overflow-x-auto no-scrollbar">
                              <table className="table-auto w-full border-collapse text-xs md:text-sm md:min-w-[600px]">
                                <thead>
                                  <tr className="bg-gray-100 dark:bg-gray-700">
                                    {["#", "Champion", "Interpreter", "Reigns", "Successful defenses", "Total days"].map(
                                      (label) => (
                                        <th
                                          key={label}
                                          onClick={() => handleIndSort(label)}
                                          className={`border px-2 py-1 text-center cursor-pointer select-none ${label === "Champion" ? "whitespace-nowrap" : ""}`}
                                        >
                                          {label}
                                          {renderIndSortIcon(label)}
                                        </th>
                                      ),
                                    )}
                                  </tr>
                                </thead>
                                <tbody className="divide-y">
                                  {sortedIndStats.map((row, idx) => (
                                    <tr
                                      key={row.wrestlerId}
                                      className={
                                        row.isCurrent
                                          ? "bg-yellow-100 dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800"
                                          : "hover:bg-gray-50 dark:hover:bg-gray-800"
                                      }
                                    >
                                      <td className="border px-2 py-1 text-center">{idx + 1}</td>
                                      <td className="border px-2 py-1 text-left font-semibold whitespace-nowrap">
                                        <Link
                                          href={`/wrestlers/${row.wrestlerId}`}
                                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold"
                                        >
                                          <FlagWithName code={row.country} name={row.wrestlerName} />
                                        </Link>
                                      </td>
                                      <td className="border px-2 py-1 text-left">
                                        {row.interpreterId ? (
                                          <Link
                                            href={`/interpreters/${row.interpreterId}`}
                                            className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                                          >
                                            <FlagWithName
                                              code={row.interpreterCountry}
                                              name={row.interpreterName}
                                            />
                                          </Link>
                                        ) : (
                                          "—"
                                        )}
                                      </td>
                                      <td className="border px-2 py-1 text-center">{row.reignCount}</td>
                                      <td className="border px-2 py-1 text-center">{row.defenses}</td>
                                      <td className="border px-2 py-1 text-center">{row.totalDaysLabel}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {sel === 5 && tagInterpreterStats.length > 0 && (
                          <div data-screenshot-target="true" className="mb-8">
                            {renderScreenshotCover(
                              "Total days with the title — By Individual Interpreter",
                              `Updated as of ${todayString}.`,
                            )}
                            <div className="no-screenshot flex items-center justify-between mb-2">
                              <h4 className="text-lg font-semibold">By Individual Interpreter</h4>
                              <TableScreenshotButton
                                title={`${champTitle} - By Individual Interpreter`}
                              />
                            </div>
                            <div className="overflow-x-auto no-scrollbar">
                              <table className="table-auto w-full border-collapse text-xs md:text-sm md:min-w-[600px]">
                                <thead>
                                  <tr className="bg-gray-100 dark:bg-gray-700">
                                    {[
                                      "#,none",
                                      "Interpreter,Interpreter",
                                      "Champion(s),none",
                                      "Reigns,Reigns",
                                      "Successful defenses,Successful defenses",
                                      "Total days,Total days",
                                    ].map((headerInfo) => {
                                      const [label, sortKey] = headerInfo.split(",");
                                      return (
                                        <th
                                          key={label}
                                          onClick={() =>
                                            sortKey !== "none" && handleInterpreterSort(sortKey)
                                          }
                                          className={`border px-2 py-1 text-center select-none ${
                                            sortKey !== "none" ? "cursor-pointer" : ""
                                          } ${label.startsWith("Champion") ? "md:whitespace-nowrap" : ""}`}
                                        >
                                          {label}
                                          {sortKey !== "none" && renderInterpreterSortIcon(sortKey)}
                                        </th>
                                      );
                                    })}
                                  </tr>
                                </thead>
                                <tbody className="divide-y">
                                  {tagInterpreterStats.map((row, idx) => (
                                    <tr
                                      key={row.interpreterId}
                                      className={
                                        row.isCurrent
                                          ? "bg-yellow-100 dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800"
                                          : "hover:bg-gray-50 dark:hover:bg-gray-800"
                                      }
                                    >
                                      <td className="border px-2 py-1 text-center">{idx + 1}</td>
                                      <td className="border px-2 py-1 text-left font-semibold">
                                        <Link
                                          href={`/interpreters/${row.interpreterId}`}
                                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                                        >
                                          <FlagWithName
                                            code={row.interpreterCountry}
                                            name={row.interpreterName}
                                          />
                                        </Link>
                                      </td>
                                      <td className="border px-2 py-1 text-left md:whitespace-nowrap">
                                        {row.champions.map((c, cIdx) => (
                                          <React.Fragment key={c.id}>
                                            <Link
                                              href={`/wrestlers/${c.id}`}
                                              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold"
                                            >
                                              <FlagWithName code={c.country} name={c.name} breakOnSpace />
                                            </Link>
                                            {cIdx < row.champions.length - 1 && <br />}
                                          </React.Fragment>
                                        ))}
                                      </td>
                                      <td className="border px-2 py-1 text-center">{row.reignCount}</td>
                                      <td className="border px-2 py-1 text-center">{row.defenses}</td>
                                      <td className="border px-2 py-1 text-center">{row.totalDaysLabel}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {sel !== 5 && fighterStats.length > 0 && (
                          <>
                            {hasMultipleWrestlersPerInterpreter ? (
                              <>
                                <div data-screenshot-target="true" className="mb-8">
                                  {renderScreenshotCover(
                                    "Total days with the title — Per wrestler",
                                    `Updated as of ${todayString}.`,
                                  )}
                                  <div className="no-screenshot flex items-center justify-between mb-2">
                                    <h4 className="text-lg font-semibold">Per wrestler</h4>
                                    <TableScreenshotButton
                                      title={`${champTitle} - Per Wrestler`}
                                    />
                                  </div>
                                  <div className="overflow-x-auto no-scrollbar">
                                    <table className="table-auto w-full border-collapse text-xs md:text-sm md:min-w-[600px]">
                                      <thead>
                                        <tr className="bg-gray-100 dark:bg-gray-700">
                                          {aggColumns
                                            .filter(
                                              (c) =>
                                                !(
                                                  sel === 8 &&
                                                  (c.label === "Successful defenses" ||
                                                    c.label === "Total days")
                                                ),
                                            )
                                            .map(({ label, widthClass }) => (
                                              <th
                                                key={label}
                                                onClick={() => handleAggSort(label)}
                                                className={`border px-2 py-1 text-center cursor-pointer select-none ${widthClass || ""}`}
                                              >
                                                {label}
                                                {renderAggSortIcon(label)}
                                              </th>
                                            ))}
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y">
                                        {fighterStats.map((row, idx) => (
                                          <tr
                                            key={row.wrestlerId}
                                            className={
                                              row.isCurrent
                                                ? "bg-yellow-100 dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800"
                                                : "hover:bg-gray-50 dark:hover:bg-gray-800"
                                            }
                                          >
                                            <td className="border px-2 py-1 text-center">{idx + 1}</td>
                                            <td className="border px-2 py-1 font-semibold md:whitespace-nowrap">
                                              <Link
                                                href={`/wrestlers/${row.wrestlerId}`}
                                                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold"
                                              >
                                                <FlagWithName code={row.country} name={row.wrestlerName} breakOnSpace />
                                              </Link>
                                            </td>
                                            <td className="border px-2 py-1">
                                              {row.interpreterId ? (
                                                <Link
                                                  href={`/interpreters/${row.interpreterId}`}
                                                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                                                >
                                                  <FlagWithName
                                                    code={row.interpreterCountry}
                                                    name={row.interpreterName}
                                                  />
                                                </Link>
                                              ) : (
                                                "—"
                                              )}
                                            </td>
                                            <td className="border px-2 py-1 text-center">{row.reignCount}</td>
                                            {sel !== 8 && (
                                              <>
                                                <td className="border px-2 py-1 text-center">{row.defenses}</td>
                                                <td className="border px-2 py-1 text-center">{row.totalDaysLabel}</td>
                                              </>
                                            )}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>

                                <div data-screenshot-target="true" className="mb-8">
                                  {renderScreenshotCover(
                                    "Total days with the title — Per interpreter",
                                    `Updated as of ${todayString}.`,
                                  )}
                                  <div className="no-screenshot flex items-center justify-between mb-2">
                                    <h4 className="text-lg font-semibold">Per interpreter</h4>
                                    <TableScreenshotButton
                                      title={`${champTitle} - Per Interpreter`}
                                    />
                                  </div>
                                  <div className="overflow-x-auto no-scrollbar">
                                    <table className="table-auto w-full border-collapse text-xs md:text-sm md:min-w-[600px]">
                                      <thead>
                                        <tr className="bg-gray-100 dark:bg-gray-700">
                                          {[
                                            "#,none",
                                            "Interpreter,Interpreter",
                                            "Champion(s),none",
                                            "Reigns,Reigns",
                                            "Successful defenses,Successful defenses",
                                            "Total days,Total days",
                                          ]
                                            .filter((headerInfo) => {
                                              if (sel === 8) {
                                                const label = headerInfo.split(",")[0];
                                                if (
                                                  label === "Successful defenses" ||
                                                  label === "Total days"
                                                ) {
                                                  return false;
                                                }
                                              }
                                              return true;
                                            })
                                            .map((headerInfo) => {
                                              const [label, sortKey] = headerInfo.split(",");
                                              return (
                                                <th
                                                  key={label}
                                                  onClick={() =>
                                                    sortKey !== "none" && handleInterpreterSort(sortKey)
                                                  }
                                                  className={`border px-2 py-1 text-center select-none ${
                                                    sortKey !== "none" ? "cursor-pointer" : ""
                                                  } ${label.startsWith("Champion") ? "md:whitespace-nowrap" : ""}`}
                                                >
                                                  {label}
                                                  {sortKey !== "none" && renderInterpreterSortIcon(sortKey)}
                                                </th>
                                              );
                                            })}
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y">
                                        {interpreterStats.map((row, idx) => (
                                          <tr
                                            key={row.interpreterId}
                                            className={
                                              row.isCurrent
                                                ? "bg-yellow-100 dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800"
                                                : "hover:bg-gray-50 dark:hover:bg-gray-800"
                                            }
                                          >
                                            <td className="border px-2 py-1 text-center">{idx + 1}</td>
                                            <td className="border px-2 py-1 font-semibold">
                                              <Link
                                                href={`/interpreters/${row.interpreterId}`}
                                                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                                              >
                                                <FlagWithName
                                                  code={row.interpreterCountry}
                                                  name={row.interpreterName}
                                                />
                                              </Link>
                                            </td>
                                            <td className="border px-2 py-1 md:whitespace-nowrap">
                                              {row.champions.map((champ, cIdx) => (
                                                <React.Fragment key={champ.id}>
                                                  <Link
                                                    href={`/wrestlers/${champ.id}`}
                                                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold"
                                                  >
                                                    <FlagWithName code={champ.country} name={champ.name} breakOnSpace />
                                                  </Link>
                                                  {cIdx < row.champions.length - 1 && <br />}
                                                </React.Fragment>
                                              ))}
                                            </td>
                                            <td className="border px-2 py-1 text-center">{row.reigns}</td>
                                            {sel !== 8 && (
                                              <>
                                                <td className="border px-2 py-1 text-center">{row.defenses}</td>
                                                <td className="border px-2 py-1 text-center">{row.totalDaysLabel}</td>
                                              </>
                                            )}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </>
                            ) : (
                              <div className="mb-8 overflow-x-auto no-scrollbar">
                                <table className="table-auto w-full border-collapse text-xs md:text-sm md:min-w-[600px]">
                                  <thead>
                                    <tr className="bg-gray-100 dark:bg-gray-700">
                                      {aggColumns
                                        .filter(
                                          (c) =>
                                            !(
                                              sel === 8 &&
                                              (c.label === "Successful defenses" ||
                                                c.label === "Total days")
                                            ),
                                        )
                                        .map(({ label, widthClass }) => (
                                          <th
                                            key={label}
                                            onClick={() => handleAggSort(label)}
                                            className={`border px-2 py-1 text-center cursor-pointer select-none ${widthClass || ""}`}
                                          >
                                            {label}
                                            {renderAggSortIcon(label)}
                                          </th>
                                        ))}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y">
                                    {fighterStats.map((row, idx) => (
                                      <tr
                                        key={row.wrestlerId}
                                        className={
                                          row.isCurrent
                                            ? "bg-yellow-100 dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800"
                                            : "hover:bg-gray-50 dark:hover:bg-gray-800"
                                        }
                                      >
                                        <td className="border px-2 py-1 text-center">{idx + 1}</td>
                                        <td className="border px-2 py-1 font-semibold md:whitespace-nowrap">
                                          <Link
                                            href={`/wrestlers/${row.wrestlerId}`}
                                            className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold"
                                          >
                                            <FlagWithName code={row.country} name={row.wrestlerName} breakOnSpace />
                                          </Link>
                                        </td>
                                        <td className="border px-2 py-1">
                                          {row.interpreterId ? (
                                            <Link
                                              href={`/interpreters/${row.interpreterId}`}
                                              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400"
                                            >
                                              <FlagWithName
                                                code={row.interpreterCountry}
                                                name={row.interpreterName}
                                              />
                                            </Link>
                                          ) : (
                                            "—"
                                          )}
                                        </td>
                                        <td className="border px-2 py-1 text-center">{row.reignCount}</td>
                                        {sel !== 8 && (
                                          <>
                                            <td className="border px-2 py-1 text-center">{row.defenses}</td>
                                            <td className="border px-2 py-1 text-center">{row.totalDaysLabel}</td>
                                          </>
                                        )}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ) : null}
          </div>
        )}
      </div>
    </>
  );
}