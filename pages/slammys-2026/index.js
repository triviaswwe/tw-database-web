// pages/slammys-2026/index.js

import { useEffect, useMemo, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import {
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
} from "@headlessui/react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Lock,
  Trophy,
} from "lucide-react";
import { query } from "../../lib/db";
import { WRESTLER_ALIASES } from "../../lib/matchUtils";
import {
  SLAMMY_2026_CATEGORIES,
  SLAMMY_2026_CLOSE_LABEL,
  isSlammy2026VotingClosed,
  splitNomineeLabel,
} from "../../lib/slammys2026";

const RECEIPT_STORAGE_KEY = "slammy_2026_receipt";

export default function Slammys2026Page({
  interpreters = [],
  wrestlers = [],
  initialVotingClosed = false,
}) {
  const [isClosed, setIsClosed] = useState(initialVotingClosed);
  const [selectedInterpreter, setSelectedInterpreter] = useState(null);
  const [interpreterQuery, setInterpreterQuery] = useState("");
  const [selectedWrestler, setSelectedWrestler] = useState(null);
  const [wrestlerQuery, setWrestlerQuery] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [votes, setVotes] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    setIsClosed(isSlammy2026VotingClosed());
    try {
      const saved = localStorage.getItem(RECEIPT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.votes) setReceipt(parsed);
      }
    } catch {
      // ignore corrupted localStorage
    }
  }, []);

  const filteredInterpreters = useMemo(() => {
    const q = interpreterQuery.trim().toLowerCase();
    if (!q) return interpreters;
    return interpreters.filter((i) => i.name.toLowerCase().includes(q));
  }, [interpreters, interpreterQuery]);

  const filteredWrestlers = useMemo(() => {
    const q = wrestlerQuery.trim().toLowerCase();
    if (!q) return wrestlers;
    return wrestlers.filter((w) => {
      const alias = WRESTLER_ALIASES[w.id]?.search || "";
      return w.name.toLowerCase().includes(q) || alias.includes(q);
    });
  }, [wrestlers, wrestlerQuery]);

  const selectedCount = SLAMMY_2026_CATEGORIES.filter(
    (cat) => Boolean(votes[cat.key])
  ).length;
  const totalCategories = SLAMMY_2026_CATEGORIES.length;

  function handleSelectNominee(categoryKey, nominee) {
    setVotes((prev) => ({ ...prev, [categoryKey]: nominee }));
    if (error) setError(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!selectedInterpreter?.id) {
      setError("Selecciona tu intérprete de la lista.");
      return;
    }
    if (!selectedWrestler?.id) {
      setError("Selecciona tu PJ utilizado en Trivias de la lista.");
      return;
    }
    if (!email.trim()) {
      setError("Ingresa tu correo electrónico.");
      return;
    }
    const missingCategory = SLAMMY_2026_CATEGORIES.find(
      (cat) => !votes[cat.key]
    );
    if (missingCategory) {
      setError(`Te falta votar en la categoría "${missingCategory.title}".`);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/slammys-2026/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interpreterId: selectedInterpreter.id,
          wrestlerId: selectedWrestler.id,
          email: email.trim(),
          website,
          votes,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 403) setIsClosed(true);
        setError(data.error || "No se pudo registrar tu voto.");
        return;
      }

      const nextReceipt = {
        voterName: data.voterName || selectedInterpreter.name,
        pjName: data.pjName || selectedWrestler.name,
        email: email.trim().toLowerCase(),
        votes,
        submittedAt: new Date().toISOString(),
      };
      setReceipt(nextReceipt);
      try {
        localStorage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(nextReceipt));
      } catch {
        // ignore storage quota errors
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("Error de conexión. Verifica tu internet e intenta de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="py-6 px-4 max-w-4xl mx-auto">
      <Head>
        <title>Slammy Awards 2026 — Trivias WWE</title>
        <meta
          name="description"
          content="Vota en los Slammy Awards 2026 de Trivias WWE."
        />
      </Head>

      {/* Header */}
      <div className="mb-8 rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-gradient-to-br from-amber-50 via-yellow-50 to-white dark:from-zinc-900 dark:via-amber-950/30 dark:to-zinc-900 p-6 sm:p-8 text-center shadow-sm">
        <div className="mx-auto mb-3 w-14 h-14 rounded-2xl bg-amber-500 text-zinc-950 flex items-center justify-center shadow">
          <Trophy size={30} />
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white">
          Slammy Awards 2026
        </h1>
        <p className="mt-3 text-sm sm:text-base text-gray-700 dark:text-gray-300 max-w-2xl mx-auto">
          En esta votación recopilaremos lo mejor del año 2026 en Trivias WWE,
          para premiar a los mejores luchadores, tag teams, luchas y momentos.
          Recuerda votar con objetividad.
        </p>
      </div>

      {isClosed && !receipt ? (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-white dark:bg-zinc-900 p-6 sm:p-8 shadow-sm text-center">
          <div className="mx-auto mb-3 w-12 h-12 rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 flex items-center justify-center">
            <Lock size={24} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Votaciones cerradas
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 max-w-lg mx-auto">
            El plazo para votar en los Slammy Awards 2026 finalizó el{" "}
            <strong>{SLAMMY_2026_CLOSE_LABEL}</strong>. ¡Gracias a todos los que participaron!
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm transition-colors"
            >
              Volver al inicio
            </Link>
            <Link
              href="/records/slammy-awards"
              className="px-5 py-2.5 rounded-xl border border-gray-300 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-800 dark:text-gray-200 font-semibold text-sm transition-colors"
            >
              Ver historial de Slammys
            </Link>
          </div>
        </div>
      ) : receipt ? (
        <div className="rounded-2xl border border-green-300 dark:border-green-700/60 bg-white dark:bg-zinc-900 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col items-center text-center mb-6">
            <CheckCircle2
              size={48}
              className="text-green-600 dark:text-green-400 mb-3"
            />
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              ¡Tu voto ya fue registrado!
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
              Gracias por participar, <strong>{receipt.voterName}</strong>
              {receipt.pjName ? ` (${receipt.pjName})` : ""}.
            </p>
          </div>

          <div className="border-t border-gray-200 dark:border-zinc-800 pt-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Resumen de tu votación
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SLAMMY_2026_CATEGORIES.map((cat) => (
                <div
                  key={cat.key}
                  className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-950/60 p-3.5"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                    {cat.title}
                  </p>
                  <p className="mt-1 text-sm font-medium text-gray-900 dark:text-white">
                    {receipt.votes?.[cat.key] || "—"}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm transition-colors"
            >
              Volver al inicio
            </Link>
            <Link
              href="/records/slammy-awards"
              className="px-5 py-2.5 rounded-xl border border-gray-300 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-800 dark:text-gray-200 font-semibold text-sm transition-colors"
            >
              Ver historial de Slammys
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* Honeypot anti-bot field */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="website">Website</label>
            <input
              id="website"
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          {/* Voter Data Card */}
          <section className="rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
              Tus datos
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
              Completa tus datos para validar tu voto. No se mostrarán públicamente.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Interpreter */}
              <div>
                <label
                  htmlFor="voter-interpreter"
                  className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5"
                >
                  Intérprete <span className="text-red-500">*</span>
                </label>
                <Combobox
                  value={selectedInterpreter}
                  onChange={(val) => {
                    setSelectedInterpreter(val);
                    if (error) setError(null);
                  }}
                  onClose={() => setInterpreterQuery("")}
                >
                  <div className="relative">
                    <ComboboxInput
                      id="voter-interpreter"
                      displayValue={(i) => i?.name || ""}
                      onChange={(e) => setInterpreterQuery(e.target.value)}
                      placeholder="Busca y selecciona tu intérprete..."
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-950 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                    />
                    <ComboboxButton
                      aria-label="Desplegar lista de intérpretes"
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 dark:text-gray-400"
                    >
                      <ChevronDown size={18} />
                    </ComboboxButton>

                    <ComboboxOptions className="absolute z-40 mt-1.5 max-h-60 w-full overflow-auto rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1 shadow-xl focus:outline-none text-sm">
                      {filteredInterpreters.length === 0 ? (
                        <div className="px-3 py-2 text-gray-500 dark:text-gray-400 text-xs">
                          No se encontraron intérpretes.
                        </div>
                      ) : (
                        filteredInterpreters.map((i) => (
                          <ComboboxOption
                            key={i.id}
                            value={i}
                            className={({ focus }) =>
                              `flex items-center justify-between gap-2 rounded-lg px-3 py-2 cursor-pointer select-none ${
                                focus
                                  ? "bg-amber-100 text-amber-950 dark:bg-amber-500/20 dark:text-amber-100"
                                  : "text-gray-900 dark:text-gray-100"
                              }`
                            }
                          >
                            {({ selected }) => (
                              <>
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`truncate ${
                                      selected ? "font-bold" : "font-medium"
                                    }`}
                                  >
                                    {i.name}
                                  </span>
                                  {i.status && (
                                    <span
                                      className={`shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${
                                        i.status === "Active"
                                          ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
                                          : "bg-gray-200 text-gray-700 dark:bg-zinc-800 dark:text-gray-300"
                                      }`}
                                    >
                                      {i.status}
                                    </span>
                                  )}
                                </div>
                                {selected && (
                                  <Check
                                    size={16}
                                    className="shrink-0 text-amber-600 dark:text-amber-400"
                                  />
                                )}
                              </>
                            )}
                          </ComboboxOption>
                        ))
                      )}
                    </ComboboxOptions>
                  </div>
                </Combobox>
              </div>

              {/* Correo electrónico */}
              <div>
                <label
                  htmlFor="voter-email"
                  className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5"
                >
                  Correo electrónico <span className="text-red-500">*</span>
                </label>
                <input
                  id="voter-email"
                  type="email"
                  required
                  maxLength={191}
                  placeholder="tu@correo.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-950 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>

              {/* PJ utilizado en Trivias */}
              <div className="md:col-span-2">
                <label
                  htmlFor="voter-pj"
                  className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5"
                >
                  PJ utilizado en Trivias <span className="text-red-500">*</span>
                </label>
                <Combobox
                  value={selectedWrestler}
                  onChange={(val) => {
                    setSelectedWrestler(val);
                    if (error) setError(null);
                  }}
                  onClose={() => setWrestlerQuery("")}
                >
                  <div className="relative">
                    <ComboboxInput
                      id="voter-pj"
                      displayValue={(w) => w?.name || ""}
                      onChange={(e) => setWrestlerQuery(e.target.value)}
                      placeholder="Busca y selecciona tu luchador..."
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-950 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                    />
                    <ComboboxButton
                      aria-label="Desplegar lista de luchadores"
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 dark:text-gray-400"
                    >
                      <ChevronDown size={18} />
                    </ComboboxButton>

                    <ComboboxOptions className="absolute z-40 mt-1.5 max-h-60 w-full overflow-auto rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-1 shadow-xl focus:outline-none text-sm">
                      {filteredWrestlers.length === 0 ? (
                        <div className="px-3 py-2 text-gray-500 dark:text-gray-400 text-xs">
                          No se encontraron luchadores.
                        </div>
                      ) : (
                        filteredWrestlers.map((w) => (
                          <ComboboxOption
                            key={w.id}
                            value={w}
                            className={({ focus }) =>
                              `flex items-center justify-between gap-2 rounded-lg px-3 py-2 cursor-pointer select-none ${
                                focus
                                  ? "bg-amber-100 text-amber-950 dark:bg-amber-500/20 dark:text-amber-100"
                                  : "text-gray-900 dark:text-gray-100"
                              }`
                            }
                          >
                            {({ selected }) => (
                              <>
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`truncate ${
                                      selected ? "font-bold" : "font-medium"
                                    }`}
                                  >
                                    {w.name}
                                  </span>
                                  {w.brand && (
                                    <span className="shrink-0 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 dark:bg-zinc-800 dark:text-gray-300">
                                      {w.brand}
                                    </span>
                                  )}
                                </div>
                                {selected && (
                                  <Check
                                    size={16}
                                    className="shrink-0 text-amber-600 dark:text-amber-400"
                                  />
                                )}
                              </>
                            )}
                          </ComboboxOption>
                        ))
                      )}
                    </ComboboxOptions>
                  </div>
                </Combobox>
              </div>
            </div>
          </section>

          {/* Progress Bar */}
          <div className="flex items-center justify-between gap-3 px-1">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">
              Categorías
            </h2>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
              {selectedCount} / {totalCategories} seleccionadas
            </span>
          </div>

          {/* Categories */}
          <div className="space-y-5">
            {SLAMMY_2026_CATEGORIES.map((cat, idx) => {
              const currentPick = votes[cat.key];
              return (
                <fieldset
                  key={cat.key}
                  className="rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 shadow-sm"
                >
                  <legend className="sr-only">{cat.title}</legend>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2.5">
                      <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-gray-900 text-amber-400 dark:bg-amber-500 dark:text-zinc-950 font-bold text-xs flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                        {cat.title}
                      </h3>
                    </div>
                    {currentPick && (
                      <CheckCircle2
                        size={18}
                        className="shrink-0 text-amber-600 dark:text-amber-400"
                        aria-label="Categoría completada"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {cat.nominees.map((nominee) => {
                      const isSelected = currentPick === nominee;
                      const { main, sub } = splitNomineeLabel(nominee);
                      return (
                        <label
                          key={nominee}
                          className={`relative flex items-start justify-between gap-3 rounded-xl border p-4 cursor-pointer transition-all select-none ${
                            isSelected
                              ? "border-amber-500 bg-amber-50 dark:bg-amber-500/15 ring-1 ring-amber-500"
                              : "border-gray-200 dark:border-zinc-700 bg-gray-50/70 dark:bg-zinc-950/50 hover:border-amber-300 dark:hover:border-amber-500/50 hover:bg-amber-50/40 dark:hover:bg-zinc-800/60"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`category-${cat.key}`}
                            value={nominee}
                            checked={isSelected}
                            onChange={() =>
                              handleSelectNominee(cat.key, nominee)
                            }
                            className="sr-only"
                          />
                          <div className="min-w-0">
                            <span
                              className={`block text-sm font-semibold leading-snug ${
                                isSelected
                                  ? "text-amber-950 dark:text-amber-100"
                                  : "text-gray-900 dark:text-gray-100"
                              }`}
                            >
                              {main}
                            </span>
                            {sub && (
                              <span
                                className={`block mt-1 text-xs leading-snug ${
                                  isSelected
                                    ? "text-amber-800 dark:text-amber-300"
                                    : "text-gray-500 dark:text-gray-400"
                                }`}
                              >
                                {sub}
                              </span>
                            )}
                          </div>
                          <span
                            className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                              isSelected
                                ? "border-amber-500 bg-amber-500 text-zinc-950"
                                : "border-gray-300 dark:border-zinc-600"
                            }`}
                          >
                            {isSelected && <Check size={12} strokeWidth={3} />}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </div>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-800 dark:text-red-200"
            >
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Submit */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <Link
              href="/"
              className="text-sm font-medium text-gray-600 dark:text-gray-400 hover:underline"
            >
              ← Volver al inicio
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-zinc-950 font-bold text-sm sm:text-base transition-colors shadow-sm"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Enviando voto...
                </>
              ) : (
                <>
                  <Trophy size={18} />
                  Enviar votación
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export async function getStaticProps() {
  const [interpreterRows, wrestlerRows] = await Promise.all([
    query(
      "SELECT id, interpreter AS name, status FROM interpreters ORDER BY interpreter ASC"
    ),
    query(
      "SELECT id, wrestler AS name, brand FROM wrestlers ORDER BY wrestler ASC"
    ),
  ]);
  return {
    props: {
      interpreters: interpreterRows.map((r) => ({
        id: r.id,
        name: r.name,
        status: r.status || null,
      })),
      wrestlers: wrestlerRows.map((r) => ({
        id: r.id,
        name: r.name,
        brand: r.brand || null,
      })),
      initialVotingClosed: isSlammy2026VotingClosed(),
    },
    revalidate: 300,
  };
}
