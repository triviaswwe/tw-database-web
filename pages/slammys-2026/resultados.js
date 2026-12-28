// pages/slammys-2026/resultados.js

import { useCallback, useEffect, useState } from "react";
import Head from "next/head";
import {
  AlertCircle,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  Trophy,
} from "lucide-react";
import { SLAMMY_2026_CATEGORIES } from "../../lib/slammys2026";

function formatTimestamp(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Slammys2026ResultsPage() {
  const [adminKey, setAdminKey] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchSessionResults = useCallback(async (silent = false) => {
    setLoading(true);
    if (!silent) setError(null);
    try {
      const res = await fetch("/api/slammys-2026/results", {
        method: "GET",
        credentials: "same-origin",
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          setData(null);
          if (!silent) {
            setError(payload.error || "Sesión expirada. Ingresa la clave nuevamente.");
          }
          return;
        }
        setError(payload.error || "No se pudieron cargar los resultados.");
        return;
      }

      setData(payload);
      setError(null);
    } catch {
      if (!silent) {
        setError("Error de conexión al consultar los resultados.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const handleUnlock = useCallback(
    async (e) => {
      e.preventDefault();
      if (!adminKey.trim()) {
        setError("Ingresa la clave de administrador.");
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/slammys-2026/results", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ key: adminKey }),
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (res.status === 401) setData(null);
          setError(payload.error || "No se pudieron cargar los resultados.");
          return;
        }

        setData(payload);
        setAdminKey("");
      } catch {
        setError("Error de conexión al consultar los resultados.");
      } finally {
        setLoading(false);
      }
    },
    [adminKey]
  );

  useEffect(() => {
    try {
      sessionStorage.removeItem("slammy_2026_admin_key");
    } catch {
      // ignore
    }
    fetchSessionResults(true);
  }, [fetchSessionResults]);

  async function handleLogout() {
    try {
      await fetch("/api/slammys-2026/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ action: "logout" }),
      });
    } catch {
      // ignore network error on logout cleanup
    }
    setData(null);
    setAdminKey("");
    setError(null);
  }

  return (
    <div className="py-6 px-4 max-w-7xl mx-auto">
      <Head>
        <title>Resultados Slammy Awards 2026 — Trivias WWE</title>
        <meta name="robots" content="noindex,nofollow" />
      </Head>

      {!data ? (
        <div className="max-w-md mx-auto mt-10 rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-12 h-12 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center mb-3">
              <Lock size={24} />
            </div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">
              Resultados Slammy Awards 2026
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Acceso privado para administradores.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-4">
            <div>
              <label
                htmlFor="admin-key"
                className="block text-sm font-semibold text-gray-800 dark:text-gray-200 mb-1.5"
              >
                Clave de administrador
              </label>
              <input
                id="admin-key"
                type="password"
                value={adminKey}
                onChange={(e) => {
                  setAdminKey(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Ingresa SLAMMY_ADMIN_KEY"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-950 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200"
              >
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-zinc-950 font-bold text-sm transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Verificando...
                </>
              ) : (
                "Ver resultados"
              )}
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Summary Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-white dark:bg-zinc-900 p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center">
                <Trophy size={22} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                  Resultados Slammy Awards 2026
                </h1>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  Total de votos: <strong>{data.totalVotes}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fetchSessionResults(false)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 dark:border-zinc-700 hover:bg-gray-100 dark:hover:bg-zinc-800 text-xs font-semibold transition-colors"
              >
                <RefreshCw
                  size={14}
                  className={loading ? "animate-spin" : ""}
                />
                Actualizar
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white text-xs font-semibold transition-colors"
              >
                <LogOut size={14} />
                Cerrar
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-800 dark:text-red-200"
            >
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Category Standings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {data.categories.map((cat) => (
              <section
                key={cat.key}
                className="rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm"
              >
                <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4">
                  {cat.title}
                </h2>
                <div className="space-y-3.5">
                  {cat.standings.map((item, idx) => (
                    <div key={item.nominee}>
                      <div className="flex items-start justify-between gap-2 text-xs sm:text-sm mb-1">
                        <span
                          className={`leading-snug ${
                            idx === 0 && item.count > 0
                              ? "font-bold text-gray-900 dark:text-white"
                              : "text-gray-700 dark:text-gray-300"
                          }`}
                        >
                          {item.nominee}
                        </span>
                        <span className="shrink-0 font-mono font-semibold text-gray-900 dark:text-gray-100">
                          {item.count} ({item.percentage}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-gray-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            idx === 0 && item.count > 0
                              ? "bg-amber-500"
                              : "bg-gray-400 dark:bg-zinc-500"
                          }`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Individual Votes Audit Table */}
          <section className="rounded-2xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-zinc-800">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                Registro individual de votos ({data.votes.length})
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-100 dark:bg-zinc-950 text-gray-700 dark:text-gray-300 uppercase tracking-wider font-bold">
                    <th className="px-3 py-3 border-b border-gray-200 dark:border-zinc-800">
                      #
                    </th>
                    <th className="px-3 py-3 border-b border-gray-200 dark:border-zinc-800 whitespace-nowrap">
                      Fecha
                    </th>
                    <th className="px-3 py-3 border-b border-gray-200 dark:border-zinc-800">
                      Intérprete
                    </th>
                    <th className="px-3 py-3 border-b border-gray-200 dark:border-zinc-800">
                      PJ
                    </th>
                    <th className="px-3 py-3 border-b border-gray-200 dark:border-zinc-800">
                      Correo
                    </th>
                    <th className="px-3 py-3 border-b border-gray-200 dark:border-zinc-800 whitespace-nowrap">
                      IP
                    </th>
                    {SLAMMY_2026_CATEGORIES.map((cat) => (
                      <th
                        key={cat.key}
                        className="px-3 py-3 border-b border-gray-200 dark:border-zinc-800 min-w-[160px]"
                      >
                        {cat.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-zinc-800">
                  {data.votes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6 + SLAMMY_2026_CATEGORIES.length}
                        className="px-4 py-10 text-center text-gray-500 dark:text-gray-400"
                      >
                        Todavía no hay votos registrados.
                      </td>
                    </tr>
                  ) : (
                    data.votes.map((v, idx) => (
                      <tr
                        key={v.id}
                        className={
                          v.duplicatePj
                            ? "bg-amber-50/70 dark:bg-amber-950/20"
                            : "hover:bg-gray-50 dark:hover:bg-zinc-800/40"
                        }
                      >
                        <td className="px-3 py-3 font-mono text-gray-500 dark:text-gray-400">
                          {data.votes.length - idx}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-gray-600 dark:text-gray-400">
                          {formatTimestamp(v.createdAt)}
                        </td>
                        <td className="px-3 py-3 font-semibold text-gray-900 dark:text-white whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{v.voterName}</span>
                            {v.duplicateInterpreter && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300">
                                Intérprete repetido
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{v.pjName}</span>
                            {v.duplicatePj && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300">
                                PJ repetido
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-gray-700 dark:text-gray-300 whitespace-nowrap">
                          {v.email}
                        </td>
                        <td className="px-3 py-3 font-mono text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          {v.ipAddress}
                        </td>
                        {SLAMMY_2026_CATEGORIES.map((cat) => (
                          <td
                            key={cat.key}
                            className="px-3 py-3 text-gray-700 dark:text-gray-300"
                          >
                            {v.votes[cat.key]}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
