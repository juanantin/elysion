"use client";

import { useEffect, useRef, useState } from "react";
import { RingScene } from "../lib/ring";
import { DISTRICTS, GAME, LIVE, TOKENS, cityToken, levelForUsd } from "../lib/config";
import { focus, getCity, onCityEvent, useCity, type CityEvent } from "../lib/store";
import { ago as agoShort } from "../lib/feed";
import { ink, useTheme } from "../lib/theme";

const fmtTokens = (n: number) =>
  n.toLocaleString("en-US", { notation: n >= 100_000 ? "compact" : "standard", maximumFractionDigits: n >= 100 ? 0 : 2 });

type Card = { kicker: string; big: string; sub: string; color: string };

export default function MapView() {
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<RingScene | null>(null);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const [ready, setReady] = useState(false);
  const [noGL, setNoGL] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [colony, setColony] = useState<number | null>(null);
  const [toast, setToast] = useState<(Card & { key: number }) | null>(null);
  // Cards wait their turn: several events in a row show one after another.
  const cardQueue = useRef<Card[]>([]);
  const showing = useRef(false);
  const showCard = (c: Card) => {
    if (!showing.current) {
      showing.current = true;
      setToast({ key: Date.now() + Math.random(), ...c });
    } else if (cardQueue.current.length < 8) cardQueue.current.push(c);
  };
  const nextCard = () => {
    const n = cardQueue.current.shift();
    if (n) setToast({ key: Date.now() + Math.random(), ...n });
    else {
      showing.current = false;
      setToast(null);
    }
  };
  const city = useCity();
  const theme = useTheme();

  // One scene for the page's life: the theme only relights it.
  useEffect(() => {
    const scene = new RingScene({
      onSelect: (id) => { setSelected(id); if (id) setColony(null); },
      onColony: (c) => { setColony(c); setSelected(null); scene.select(null); if (c !== null) scene.flyToColony(c); },
    });
    if (!scene.init(host.current!, theme)) {
      setNoGL(true);
      return;
    }
    sceneRef.current = scene;
    scene.setLabels(labels.current);
    const s = getCity();
    scene.sync(s.buildings, false, s.me);
    setReady(true);

    const cardFor = (e: CityEvent, ago?: string): Card | null => {
      const live = getCity().mode === "testnet";
      const when = ago ? ` · ${ago}` : "";
      if (e.type === "bought") {
        const on = DISTRICTS.filter((d) => cityToken(d) === e.token).map((d) => d.city).join(" and ");
        return { kicker: `A supply ship docked${when}`, big: `${Math.round(e.tokens).toLocaleString()} ${TOKENS[e.token].token}`, sub: e.buildings === 1 ? `for the 1 home in ${on}` : `shared by ${e.buildings.toLocaleString()} homes in ${on}`, color: ink(TOKENS[e.token]) };
      }
      // Live city: a card for every new home and level-up (the preview has its own pace).
      if (!live) return null;
      if (e.type === "built") {
        const D = DISTRICTS[e.building.district];
        return { kicker: `A new home${when}`, big: `No. ${e.building.id} · ${D.city}`, sub: D.styles[e.building.style], color: ink(D) };
      }
      if (e.type === "levelUp") {
        const D = DISTRICTS[e.building.district];
        return { kicker: `A new floor${when}`, big: `No. ${e.building.id} · level ${e.from + 1}`, sub: `${D.city} grows`, color: ink(D) };
      }
      return null;
    };
    const off = onCityEvent((e) => {
      if (e.type === "invited") scene.burstAt(e.building.id);
      if (e.type === "bought") scene.celebrate(DISTRICTS.filter((d) => cityToken(d) === e.token).map((d) => d.id));
      // Someone just arrived: replay the latest real events as cards (not on the map), one after another.
      if (e.type === "history") {
        for (const h of e.events.slice(-6)) {
          const a = agoShort(h.at);
          const c = cardFor(h.event, a === "now" ? "just now" : `${a} ago`);
          if (c) showCard(c);
        }
      }
      const c = cardFor(e);
      if (c) showCard(c);
      if (e.type === "focus") {
        scene.flyTo(e.id);
        scene.select(e.id);
        setSelected(e.id);
        setColony(null);
      }
    });
    return () => {
      off();
      scene.destroy();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setTheme(theme);
  }, [theme]);

  // Share link: ?home=12 flies to home No. 12 and opens its card once it has loaded.
  const deepLinked = useRef(false);
  useEffect(() => {
    if (!ready || deepLinked.current) return;
    const q = new URLSearchParams(window.location.search);
    // A link into the real (or a test) ring waits for that ring, not the sample data shown first.
    if ((LIVE.vault || q.get("city")) && city.mode !== "testnet") return;
    const want = Number(q.get("home") ?? q.get("palazzo"));
    const col = q.get("colony");
    if (col !== null && !want) {
      deepLinked.current = true;
      const i = DISTRICTS.findIndex((d) => d.city.toLowerCase() === col.toLowerCase());
      if (i >= 0) setTimeout(() => { setColony(i); sceneRef.current?.flyToColony(i, true); }, 50);
      return;
    }
    if (!want) {
      deepLinked.current = true;
      return;
    }
    if (city.buildings.some((b) => b.id === want)) {
      deepLinked.current = true;
      setTimeout(() => focus(want), 600);
    }
  }, [ready, city.buildings, city.mode]);

  const shownMode = useRef(city.mode);
  useEffect(() => {
    if (!ready) return;
    const sc = sceneRef.current;
    if (!sc) return;
    if (shownMode.current !== city.mode) {
      shownMode.current = city.mode;
      sc.reset();
      setSelected(null);
      setColony(null);
      sc.sync(city.buildings, false, city.me);
      return;
    }
    sc.sync(city.buildings, true, city.me);
  }, [city.buildings, city.mode, city.me, ready]);

  // The colony leading this week's Games (most new homes; none on a tie).
  const top = Math.max(0, ...city.newBuilds);
  const leader = top > 0 && city.newBuilds.filter((n) => n === top).length === 1 ? city.newBuilds.indexOf(top) : -1;
  useEffect(() => {
    sceneRef.current?.setLeader(leader);
  }, [leader, ready]);

  const sel = selected ? city.buildings[selected - 1] : null;
  const d = sel ? DISTRICTS[sel.district] : null;
  const col = colony !== null ? DISTRICTS[colony] : null;
  const closeAll = () => {
    setSelected(null);
    setColony(null);
    sceneRef.current?.select(null);
    sceneRef.current?.flyHome();
  };

  return (
    <div className="map">
      <div ref={host} className="map-canvas" />
      <div className="map-overlay">
        <div ref={(el) => { labels.current[0] = el; }} className="place-label main" onClick={closeAll}>
          <span className="pl-name">Akropolis</span>
          <span className="pl-line" />
        </div>
        {DISTRICTS.map((D, i) => (
          <div
            key={D.city}
            ref={(el) => { labels.current[i + 1] = el; }}
            className={`place-label${colony === i ? " sel" : ""}`}
            style={{ ["--c" as string]: D.colour }}
            onClick={() => { setColony(i); setSelected(null); sceneRef.current?.select(null); sceneRef.current?.flyToColony(i); }}
          >
            {leader === D.id && <span className="pl-lead">Leads the Games</span>}
            <span className="pl-name">{D.city}</span>
            <span className="pl-sub">
              {(city.districtCount[D.id] ?? 0).toLocaleString()} {GAME.buildings}
              <i style={{ ["--t" as string]: ink(TOKENS[cityToken(D)]) }} />
              {TOKENS[cityToken(D)].token}
            </span>
            <span className="pl-line" />
          </div>
        ))}
      </div>
      {!ready && !noGL && <div className="map-loading">Raising the ring…</div>}
      {noGL && <div className="map-loading">This device can&apos;t draw the 3D ring. Everything else works from the menu.</div>}
      {(colony !== null || selected) && (
        <button className="ring-back" onClick={closeAll}>← The whole ring</button>
      )}
      {toast && (
        <div key={toast.key} className="buy-toast" style={{ ["--c" as string]: toast.color }} onAnimationEnd={(e) => { if (e.target === e.currentTarget) nextCard(); }}>
          <span className="kicker">{toast.kicker}</span>
          <b>{toast.big}</b>
          <span className="kicker">{toast.sub}</span>
        </div>
      )}
      {col && !sel && (
        <div className="building-card colony-card" style={{ ["--c" as string]: col.colour }}>
          <button className="close" onClick={closeAll} aria-label="Close">×</button>
          <div className="bc-kicker">Colony</div>
          <div className="bc-title">{col.city}</div>
          <div className="bc-sub">{col.role}</div>
          <div className="bc-earns"><i style={{ ["--t" as string]: ink(TOKENS[cityToken(col)]) }} />Earns {TOKENS[cityToken(col)].token}</div>
          {leader === col.id && <div className="bc-lead">First in this week&apos;s Games</div>}
          <div className="bc-grid">
            <span>Homes</span><b>{(city.districtCount[col.id] ?? 0).toLocaleString()}</b>
            <span>New this week</span><b>+{city.newBuilds[col.id] ?? 0}</b>
            <span>Landmark</span><b>{col.landmark}</b>
          </div>
          <button className="primary bc-found" onClick={() => window.dispatchEvent(new CustomEvent("elysion:found", { detail: col.id }))}>
            Found a home here
          </button>
        </div>
      )}
      {sel && d && (
        <div className="building-card" style={{ ["--c" as string]: d.colour }}>
          <button className="close" onClick={() => { setSelected(null); sceneRef.current?.select(null); }} aria-label="Close">×</button>
          <div className="bc-kicker">{d.city} · {d.styles[sel.style]}</div>
          <div className="bc-title">Home No. {sel.id}</div>
          <div className="bc-earns"><i style={{ ["--t" as string]: ink(TOKENS[cityToken(d)]) }} />Earns {TOKENS[cityToken(d)].token}</div>
          <div className="bc-grid">
            <span>Earned</span><b>${(sel.claimedUsd + sel.pendingUsd).toFixed(2)}</b>
            <span>Level</span><b>{levelForUsd(sel.claimedUsd)}</b>
            <span>Claimed</span><b>${sel.claimedUsd.toFixed(2)}</b>
            <span>Pending</span><b>${sel.pendingUsd.toFixed(2)}</b>
            {TOKENS.filter((t) => (sel.pendingTokens?.[t.id] ?? 0) > 0 || t.id === cityToken(d)).map((t) => (
              [<span key={`l${t.id}`}>{t.token}</span>, <b key={`v${t.id}`}>{fmtTokens(sel.pendingTokens?.[t.id] ?? 0)}</b>]
            ))}
            <span>Invites</span><b>{sel.invites}</b>
            <span>Plot</span><b>{d.city} {sel.plot + 1}</b>
            <span>Owner</span><b>{sel.owner === city.me ? "You" : sel.owner.length > 20 ? `${sel.owner.slice(0, 6)}…${sel.owner.slice(-4)}` : sel.owner}</b>
          </div>
        </div>
      )}
    </div>
  );
}
