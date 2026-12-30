// pages/index.js

import { useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import Script from "next/script";
import { ArrowRight, Trophy } from "lucide-react";
import ChampionsSection from "../components/ChampionsSection";
import { getCurrentChampions } from "../lib/champions";
import {
  getSlammy2026Countdown,
  isSlammy2026VotingClosed,
} from "../lib/slammys2026";


const SHOW_SLAMMY_BANNER = false;

export default function Home({ champions, isDark, initialSlammyClosed = false }) {
  const [isSlammyClosed, setIsSlammyClosed] = useState(initialSlammyClosed);
  const [countdown, setCountdown] = useState(null);

  useEffect(() => {
    if (!SHOW_SLAMMY_BANNER) return;
    const update = () => {
      const next = getSlammy2026Countdown();
      setIsSlammyClosed(next.closed);
      setCountdown(next.closed ? null : next);
      return next.closed;
    };
    if (update()) return;
    const id = setInterval(() => {
      if (update()) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="py-6 px-4 max-w-5xl mx-auto overflow-hidden">
      <Head>
        <title>Trivias WWE</title>
        <meta
          name="description"
          content="Join the Trivias WWE Championship and show the world how much you know about wrestling."
        />
      </Head>

      {SHOW_SLAMMY_BANNER && (
        <section className="mb-8 rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 dark:from-zinc-900 dark:via-amber-950/30 dark:to-zinc-900 p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center shadow-sm">
                <Trophy size={26} />
              </div>
              <div>
                <span className="inline-block mb-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-200 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
                  Slammy Awards 2026
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white leading-tight">
                  {isSlammyClosed
                    ? "Las votaciones a los Slammy Awards 2026 ya cerraron"
                    : "¡Ya están abiertas las votaciones a los Slammy Awards 2026!"}
                </h2>
                <p className="text-sm text-gray-700 dark:text-gray-300 mt-1">
                  {isSlammyClosed
                    ? "Gracias a todos por participar. Pronto se anunciarán los ganadores."
                    : "Elige lo mejor del año en las 6 categorías oficiales de Trivias WWE."}
                </p>
                {!isSlammyClosed && countdown && (
                  <div
                    className="mt-3 flex items-center justify-center md:justify-start gap-2"
                    aria-label="Tiempo restante para votar"
                  >
                    <span className="text-xs font-semibold uppercase tracking-wide text-amber-900/80 dark:text-amber-300/90">
                      Cierra en:
                    </span>
                    <div className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold">
                      {[
                        { value: countdown.days, unit: "d" },
                        { value: countdown.hours, unit: "h" },
                        { value: countdown.minutes, unit: "m" },
                        { value: countdown.seconds, unit: "s" },
                      ].map(({ value, unit }) => (
                        <span
                          key={unit}
                          className="px-2 py-0.5 rounded-md bg-amber-200/80 dark:bg-zinc-800 text-amber-950 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/30"
                        >
                          {String(value).padStart(2, "0")}
                          {unit}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {!isSlammyClosed && (
              <Link
                href="/slammys-2026"
                className="flex-shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm transition-colors shadow-sm"
              >
                Votar ahora
                <ArrowRight size={18} />
              </Link>
            )}
          </div>
        </section>
      )}

      <h1 className="text-4xl font-bold mb-6 text-center">
        Welcome to Trivias WWE
      </h1>

      <p className="text-lg mb-10 max-w-3xl mx-auto text-center">
        This is the official page of the <strong>Trivias WWE Championship</strong>,
        a competitive tournament where wrestling fans answer questions about
        wrestlers, historic events, championships, moves, and much more. Represent
        your favorite wrestler on RAW, SmackDown, or NXT and rack up wins to reach
        the top of the rankings.
      </p>

      <ChampionsSection champions={champions} />

      {/* ── Instagram section ─────────────────────────────────────────────── */}
      <h2 className="text-2xl font-semibold mb-6 text-center">
        LATEST INSTAGRAM POSTS
      </h2>

      {/*
        Definitive, professional solution:
        To get AUTOMATION (the latest 9 posts) + DARK MODE without breaking the UI,
        the industry uses specialized widgets, since Meta/Instagram blocks both
        features in its official code.

        Instructions:
        1. Create a free account at https://elfsight.com/es/instagram-feed-instashow/
        2. Set up your widget with your "@triviaswwe" username.
        3. Set the layout to a 3x3 "Grid" (9 posts).
        4. Set the color scheme to Dark Mode.
        5. Copy the widget ID they provide and replace "YOUR_ELFSIGHT_ID" below.
      */}
      <div className="flex justify-center mb-10 w-full">
        <Script
          src="https://static.elfsight.com/platform/platform.js"
          strategy="lazyOnload"
        />
        <div
          className="elfsight-app-4e326772-6b71-4b56-ba86-7ad04e59735e w-full max-w-4xl"
          data-elfsight-app-lazy
          style={{ "--ig-text": isDark ? "#ffffff" : "#000000" }}
        />
      </div>

    </div>
  );
}

export async function getStaticProps() {
  const champions = await getCurrentChampions();
  return {
    props: {
      champions,
      initialSlammyClosed: isSlammy2026VotingClosed(),
    },
    revalidate: 300,
  };
}