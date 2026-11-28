"use client";

import { ink } from "../lib/theme";
import { useEffect, useRef, useState } from "react";
import { useAccount } from "wagmi";
import MapView from "./MapView";
import Providers from "./Providers";
import TestLab from "./TestLab";
import WalletButton from "./WalletButton";
import ThemeToggle from "./ThemeToggle";
import { useTheme } from "../lib/theme";
import { chainError, connectCity, isLiveCity, savedCity } from "../lib/chain";
import { formatCountdown } from "../lib/romeTime";
import Logo, { Rosette } from "./Logo";
import { FeedPanel, FeedTab } from "./Feed";
import Guide from "./Guide";
import WhitePaper from "./WhitePaper";
import { BuildTab, MyPalazzoTab, RankingsTab, SindacoTab, TreasuryTab } from "./Panels";
import { DistrictId } from "../lib/config";
import { DISTRICTS, GAME, LIVE, MAX_BUILDINGS, PRELAUNCH, TICKER } from "../lib/config";
import { getCity, onCityEvent, setLive, setMode, settleIfDue, tick, ui, useCity } from "../lib/store";

const TABS = [
  { key: "mine", label: "My homes", title: "My homes" },
  { key: "feed", label: "Oracle", title: "The Oracle" },
  { key: "rank", label: "Games", title: "The Games" },
  { key: "build", label: "Found a home", title: "Found a home" },
  { key: "treasury", label: "Treasury", title: "The Treasury" },
  { key: "paper", label: "Laws", title: "The Laws" },
  { key: "sindaco", label: "Akropolis", title: "The Akropolis" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

/** Fine line icons for the index. */
function TabIcon({ k }: { k: string }) {
  const p = {
    mine: "M5 20V10l7-5 7 5v10M9 20v-5h6v5",
    feed: "M12 4v16M8 8c0-2 1.8-3 4-3s4 1 4 3-1.8 3-4 3-4 1-4 3 1.8 3 4 3 4-1 4-3",
    rank: "M7 4h10v3a5 5 0 01-10 0zM12 12v4M8 20h8M7 6H4c0 2 1.3 3.5 3 3.8M17 6h3c0 2-1.3 3.5-3 3.8",
    treasury: "M12 3l8 4v2H4V7zM6 10v7M10 10v7M14 10v7M18 10v7M3 20h18",
    paper: "M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4",
    sindaco: "M4 9l8-5 8 5M5 9h14M6 10v8M10 10v8M14 10v8M18 10v8M4 19h16M3 21h18",
  }[k];
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={p} />
    </svg>
  );
}

const compact = (n: number) =>
  n.toLocaleString("en-US", { notation: n >= 100_000 ? "compact" : "standard", maximumFractionDigits: n >= 100_000 ? 1 : 2 });

export default function App() {
  return (
    <Providers>
      <Game />
    </Providers>
  );
}

/** Keeps the store in step with the wallet and the loaded test city. */
function ChainSync() {
  const city = useCity();
  const { address } = useAccount();
  useEffect(() => {
    if (city.mode !== "testnet") {
      connectCity(null, null);
      return;
    }
    connectCity(savedCity(), address ?? null).catch(() => {});
  }, [city.mode, address]);
  return null;
}

function Game() {
  const city = useCity();
  useTheme(); // re-render every panel when the theme changes (city and token inks)
  const [tab, setTab] = useState<TabKey | null>(null);
  const [lab, setLab] = useState(false);
  // Triple click / tap detection on the mode chip (counted by hand so touch screens work too).
  // Times come from the event itself (when the finger touched), so a busy frame cannot
  // stretch the gaps; the single-click action waits until the tapping stops.
  const taps = useRef<number[]>([]);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onModeChipClick = (e: React.MouseEvent) => {
    const now = e.timeStamp;
    taps.current = [...taps.current.filter((t) => now - t < 1500), now];
    if (pending.current) clearTimeout(pending.current);
    pending.current = null;
    if (taps.current.length >= 3) {
      taps.current = [];
      setLab(true);
      return;
    }
    // Single click: pause / resume the sample activity (preview only).
    pending.current = setTimeout(() => {
      pending.current = null;
      if (getCity().mode === "preview") setLive(!getCity().live);
    }, 450);
  };
  const [copied, setCopied] = useState(false);
  const [index, setIndex] = useState(false);

  // "Show on the ring" (and tapping a home in a list) flies the camera there: close the panel so
  // the move and the home are visible.
  useEffect(() => onCityEvent((e) => { if (e.type === "focus") setTab(null); }), []);
  // "Found a home here" on a colony card opens Found with that colony chosen.
  useEffect(() => {
    const open = (e: Event) => { ui.foundColony = (e as CustomEvent<number>).detail as DistrictId; setTab("build"); };
    window.addEventListener("elysion:found", open);
    return () => window.removeEventListener("elysion:found", open);
  }, []);

  useEffect(() => {
    // After launch the real city loads by default; a shared test-city link (?city=0x…) opens that one.
    if (LIVE.vault || new URLSearchParams(window.location.search).get("city")) setMode("testnet");
    const a = setInterval(tick, 3200);
    const b = setInterval(() => settleIfDue(Math.floor(Date.now() / 1000)), 1000);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, []);

  ui.panelOpen = tab !== null;
  // The real city (after launch), also while it is still loading.
  const liveCity = city.chain ? isLiveCity(city.chain.vault) : !!LIVE.vault && typeof window !== "undefined" && !new URLSearchParams(window.location.search).get("city");
  // The colony leading this week's Games (most new homes; none on a tie).
  const top = Math.max(0, ...city.newBuilds);
  const leader = top > 0 && city.newBuilds.filter((n) => n === top).length === 1 ? DISTRICTS[city.newBuilds.indexOf(top)] : null;
  const current = TABS.find((t) => t.key === tab);

  return (
    <main className={`app${tab ? " paging" : ""}`}>
      <ChainSync />
      <MapView />

      {/* The spine: the game's index down the left edge (desktop). */}
      <aside className="spine" aria-label="Index">
        <span className="spine-mark"><Rosette size={34} /></span>
        <nav className="spine-nav">
          {TABS.filter((t) => t.key !== "build").map((t) => (
            <button key={t.key} className={tab === t.key ? "on" : ""} onClick={() => setTab(tab === t.key ? null : t.key)} aria-label={t.title}>
              <TabIcon k={t.key} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
        <div className="spine-foot"><ThemeToggle /></div>
      </aside>

      {/* The crown: the name, centred over the ring, and the ledger under it. */}
      <header className="crown">
        <Logo />
        <div className="crown-meta">
          <span>{TICKER}</span>
          <button
            className="ca"
            onClick={() => {
              if (LIVE.elysion) navigator.clipboard?.writeText(LIVE.elysion).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1200);
            }}
          >
            {LIVE.elysion ? (copied ? "copied" : `${LIVE.elysion.slice(0, 6)}…${LIVE.elysion.slice(-4)}`) : copied ? "announced at launch" : "contract at launch"}
          </button>
          {GAME.x && (
            <a className="x-link" href={GAME.x} target="_blank" rel="noreferrer" aria-label={`${GAME.name} on X`} title={`${GAME.xHandle ?? GAME.name} on X`}>
              <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden>
                <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z" />
              </svg>
            </a>
          )}
          <span className="via">on Montra</span>
        </div>
        <section className="ledger" aria-label="The ring today">
          <span className="lg"><b>{city.buildings.length.toLocaleString()}</b> of {MAX_BUILDINGS.toLocaleString()} homes<i className="lg-bar"><i style={{ width: `${(city.buildings.length / MAX_BUILDINGS) * 100}%` }} /></i></span>
          <span className="lg"><b>{compact(city.totalTax)}</b> HYPE of tax</span>
          <span className="lg"><b>{city.totalPurchases.toLocaleString()}</b> supply runs</span>
          <span className="lg">{leader ? <><b className="lg-lead">{leader.city}</b> leads the Games</> : <>The Games are <b>tied</b></>}<small> · {formatCountdown(Math.max(0, city.weekEnd - Math.floor(Date.now() / 1000)))}</small></span>
        </section>
        {/* Test mode is hidden: a triple click / tap here opens the test lab. */}
        <button className={`lg-mode ${city.mode === "testnet" || city.live ? "on" : ""}`} onClick={onModeChipClick} title={chainError() ?? undefined}>
          <i className="lg-dot" />
          {city.mode === "preview"
            ? PRELAUNCH ? "Opening soon" : city.live ? "Sample data" : "Sample data, paused"
            : liveCity ? (city.chain ? "Live on Elysium" : chainError() ? "Can't reach Elysium" : "Reading Elysium") : "Test ring"}
        </button>
      </header>

      {/* Pages open out of the spine, on the left. */}
      <section className={`sheet ${tab ? "open" : ""}`} aria-hidden={!tab}>
        {current && (
          <>
            <div className="sheet-head">
              <span className="folio-kicker">{GAME.name}</span>
              <h2>{current.title}</h2>
              <button className="close" onClick={() => setTab(null)} aria-label="Close">×</button>
            </div>
            <div className="sheet-body">
              {tab === "feed" && <FeedTab />}
              {tab === "build" && <BuildTab />}
              {tab === "mine" && <MyPalazzoTab />}
              {tab === "rank" && <RankingsTab />}
              {tab === "treasury" && <TreasuryTab />}
              {tab === "paper" && <WhitePaper />}
              {tab === "sindaco" && <SindacoTab />}
            </div>
          </>
        )}
      </section>

      {lab && (
        <div className="lab-dialog" role="dialog" aria-modal="true" aria-label="Test lab" onClick={(e) => e.target === e.currentTarget && setLab(false)}>
          <div className="lab-panel">
            <div className="sheet-head">
              <h2>Test lab</h2>
              {city.mode === "testnet" && (
                <button className="btn small" onClick={() => setMode("preview")}>Back to preview</button>
              )}
              <button className="close" onClick={() => setLab(false)} aria-label="Close">×</button>
            </div>
            <div className="sheet-body">
              <TestLab />
            </div>
          </div>
        </div>
      )}

      {!tab && <Guide onTab={(t) => setTab(t)} />}
      <FeedPanel />

      {/* The one action, alone at the foot of the ring. */}
      <button className={`found-cta${tab === "build" ? " on" : ""}`} onClick={() => setTab(tab === "build" ? null : "build")}>
        <span>Found a home</span>
      </button>

      {/* Phones: the index opens the same pages. */}
      <button className={`index-btn${index ? " on" : ""}`} onClick={() => setIndex(!index)} aria-label="Index" aria-expanded={index}>
        <i /><i /><i />
      </button>
      {index && (
        <nav className="index-sheet" onClick={() => setIndex(false)}>
          {TABS.filter((t) => t.key !== "build").map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)}>
              <TabIcon k={t.key} />
              <span>{t.title}</span>
            </button>
          ))}
          <div className="index-foot" onClick={(e) => e.stopPropagation()}><ThemeToggle /></div>
        </nav>
      )}

      {/* The seal: the wallet, in the corner. */}
      <div className="seal"><WalletButton /></div>
    </main>
  );
}
