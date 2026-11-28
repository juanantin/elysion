"use client";

import { useEffect, useState } from "react";
import { DISTRICTS, TOKENS } from "../lib/config";
import { ago, startFeed, useFeed, type Post } from "../lib/feed";
import { ink } from "../lib/theme";

/** One line of the chronicle: when, who, and what happened, in the colony's accent. */
export function PostCard({ p, now }: { p: Post; now: number }) {
  const D = p.city === null ? null : DISTRICTS[p.city];
  return (
    <div className={`entry ${p.kind}`} style={{ ["--c" as string]: D ? D.colour : "var(--gold)", ...(p.token !== undefined ? { ["--t" as string]: ink(TOKENS[p.token]) } : {}) }}>
      <i className="entry-node" />
      <div className="entry-head">
        <span className="entry-who">{D ? D.city : "The Oracle"}</span>
        <span className="entry-when">{ago(p.at, now)}</span>
      </div>
      <p>{p.text}</p>
    </div>
  );
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** The chronicle on wide screens: a gold thread down the left edge, newest at the bottom. */
export function FeedPanel() {
  const posts = useFeed();
  const now = useNow();
  useEffect(() => startFeed(), []);
  return (
    <aside className="chronicle" aria-label="The Oracle">
      <div className="chronicle-title"><span>The Oracle</span><i className="live-dot" /></div>
      <div className="chronicle-list">
        {posts.slice(0, 3).reverse().map((p) => (
          <PostCard key={p.id} p={p} now={now} />
        ))}
      </div>
    </aside>
  );
}

/** The full feed, as a tab (used on phones). */
export function FeedTab() {
  const posts = useFeed();
  const now = useNow();
  useEffect(() => startFeed(), []);
  return (
    <div className="tab feed-list chronicle-full">
      {posts.map((p) => (
        <PostCard key={p.id} p={p} now={now} />
      ))}
    </div>
  );
}
