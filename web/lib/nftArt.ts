// The home's painting, exactly as the NFT contract draws it on chain (src/ElysionNFT.sol, _svg):
// the ring at golden hour, a marble terrace and the home in isometric marble, one floor per level
// (12 drawn), its style's crown in the colony accent, gold lanterns for invites. Kept in step
// with the contract by hand; integer maths mirrors Solidity's (division rounds down).

const TOP = "#f4f2ea", LIT = "#e7e5dc", SHADE = "#b9b7ae";
const ACCENT = ["#c9a96a", "#8e97b8", "#c08f7c", "#7f9f82", "#6fa3a8"];
const COLONY = ["Heliopolis", "Astropolis", "Neapolis", "Kallipolis", "Thalassa"];
const STYLE = ["Villa", "Tower", "Temple"];
const d = (a: number, b: number) => Math.floor(a / b);
const pt = (x: number, y: number) => `${x} ${y}`;
const quad = (a: string, b: string, c: string, e: string, fill: string) => `<path d="M${a}L${b}L${c}L${e}Z" fill="${fill}"/>`;

function box(cx: number, y: number, w: number, h: number, top: string, left: string, right: string) {
  return (
    quad(pt(cx - w, y - h), pt(cx, y - h - d(w, 2)), pt(cx + w, y - h), pt(cx, y - h + d(w, 2)), top) +
    quad(pt(cx - w, y - h), pt(cx, y - h + d(w, 2)), pt(cx, y + d(w, 2)), pt(cx - w, y), left) +
    quad(pt(cx, y - h + d(w, 2)), pt(cx + w, y - h), pt(cx + w, y), pt(cx, y + d(w, 2)), right)
  );
}
function glass(cx: number, y: number, w: number, h: number) {
  return (
    quad(pt(cx - w + 5, y - h + 6), pt(cx - 5, y - h + d(w, 2) + 1), pt(cx - 5, y + d(w, 2) - 5), pt(cx - w + 5, y - 2), "#5d7480") +
    quad(pt(cx + 5, y - h + d(w, 2) + 1), pt(cx + w - 5, y - h + 6), pt(cx + w - 5, y - 2), pt(cx + 5, y + d(w, 2) - 5), "#3d4f58") +
    `<path d="M${pt(cx + d(w, 2), y - d(h, 2) - d(w, 4) + 3)}l6 -3v5l-6 3z" fill="#ffd99a" fill-opacity=".85"/>`
  );
}
function columns(cx: number, y: number, w: number, h: number) {
  let out = quad(pt(cx - w + 3, y - h + 2), pt(cx - 3, y - h + d(w, 2)), pt(cx - 3, y + d(w, 2) - 2), pt(cx - w + 3, y), "#4a5a60");
  for (let i = 0; i < 6; i++) {
    const x = cx - w + 4 + d(i * (w - 8), 5);
    out += `<rect x="${x - 2}" y="${y - h + d(x - (cx - w), 2)}" width="4" height="${h}" fill="#f4f2ea"/>`;
  }
  return out;
}
function pediment(cx: number, y: number, w: number, accent: string) {
  const ax = cx - d(w, 2), ay = y - d(w, 4) - 11;
  return (
    quad(pt(cx, y + d(w, 2)), pt(ax, ay), pt(ax + w, ay - d(w, 2)), pt(cx + w, y), accent) +
    quad(pt(cx - w, y), pt(cx, y + d(w, 2)), pt(ax, ay), pt(ax, ay), "#f4f2ea") +
    quad(pt(cx - w + 12, y + 1), pt(cx - 10, y + d(w, 2) - 4), pt(ax, ay + 10), pt(ax, ay + 10), "#c5b28a")
  );
}
const cypress = (x: number, y: number) => `<path d="M${x} ${y}c-6 0-7-10-5-20c1-8 4-16 5-22c1 6 4 14 5 22c2 10 1 20-5 20z" fill="#2f4a32"/>`;

function backdrop(accent: string, uid: string) {
  return (
    `<defs><linearGradient id="s${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14252d"/><stop offset=".45" stop-color="#4f6f7f"/><stop offset=".8" stop-color="#9fb6bf"/><stop offset="1" stop-color="#d9d4c3"/></linearGradient>` +
    `<linearGradient id="g${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8aa173"/><stop offset="1" stop-color="#4d6343"/></linearGradient>` +
    `<radialGradient id="u${uid}" cx=".2" cy=".52" r=".42"><stop offset="0" stop-color="#fff6e0"/><stop offset=".12" stop-color="#ffe9bd" stop-opacity=".8"/><stop offset="1" stop-color="#ffe9bd" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="h${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d4c3" stop-opacity="0"/><stop offset="1" stop-color="#d9d4c3" stop-opacity=".75"/></linearGradient></defs>` +
    `<rect width="400" height="400" fill="url(#s${uid})"/><rect width="400" height="400" fill="url(#u${uid})"/>` +
    `<path d="M0 292C150 286 280 250 352 150C380 110 396 60 400 20V400H0Z" fill="url(#g${uid})"/>` +
    `<path d="M0 292C150 286 280 250 352 150C380 110 396 60 400 20" fill="none" stroke="#e8efe2" stroke-opacity=".55"/>` +
    `<g fill="#f1efe6" fill-opacity=".85"><rect x="300" y="196" width="7" height="5"/><rect x="309" y="192" width="5" height="7"/><rect x="331" y="166" width="6" height="4"/><rect x="339" y="160" width="4" height="7"/><rect x="361" y="116" width="5" height="4"/><rect x="383" y="64" width="4" height="3"/><rect x="216" y="262" width="8" height="5"/><rect x="226" y="259" width="5" height="8"/></g>` +
    `<rect y="230" width="400" height="80" fill="url(#h${uid})"/>` +
    `<g fill="none" stroke="#f4f2ea" stroke-opacity=".7" stroke-width="1.2"><path d="M200 128l5 3 5-3M218 120l4 2 4-2M232 132l4 2 4-2"/></g>` +
    box(200, 334, 112, 14, TOP, LIT, SHADE) + box(200, 320, 92, 10, "#8ea47a", accent, SHADE) +
    cypress(122, 318) + cypress(134, 324) + cypress(266, 324) + cypress(278, 318)
  );
}

function home(style: number, floors: number, accent: string, invites: number) {
  const w = style === 1 ? 30 : style === 0 ? 60 : 50, fh = style === 1 ? 15 : 13;
  let y = 306, out = "";
  for (let i = 0; i < floors; i++) {
    out += box(200, y, w, fh, TOP, LIT, SHADE) + (style === 2 ? columns(200, y, w, fh) : glass(200, y, w, fh));
    y -= fh;
  }
  if (style === 0) out += box(200, y, w + 8, 4, TOP, LIT, SHADE) + box(200, y - 4, d(w, 2), 9, TOP, accent, SHADE) + box(200, y - 13, d(w, 2) + 6, 3, TOP, LIT, SHADE);
  else if (style === 1)
    out += box(200, y, w + 6, 4, TOP, LIT, SHADE) +
      `<ellipse cx="200" cy="${y - 4}" rx="26" ry="10" fill="${SHADE}"/><path d="M174 ${y - 4}a26 24 0 0 1 52 0a26 10 0 0 1-52 0z" fill="${accent}"/>` +
      `<path d="M182 ${y - 12}a20 18 0 0 1 14-12" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2"/><path d="M200 ${y - 28}v-18" stroke="#c5b28a" stroke-width="2"/>`;
  else out += box(200, y, w + 4, 6, TOP, LIT, SHADE) + pediment(200, y - 6, w + 4, accent);
  for (let i = 0; i < Math.min(5, invites); i++) {
    const x = 212 + i * 16, ly = 344 - i * 8;
    out += `<path d="M${x} ${ly}v-14" stroke="#c5b28a"/><circle cx="${x}" cy="${ly - 16}" r="3" fill="#ffe2a8"/>`;
  }
  return out;
}

function frame(id: number, colony: number, style: number, level: number, earlyBird: boolean, archon: boolean) {
  return (
    `<rect x="10" y="10" width="380" height="380" fill="none" stroke="#e7e5dc" stroke-opacity=".55"/><rect x="15" y="15" width="370" height="370" fill="none" stroke="#e7e5dc" stroke-opacity=".2"/>` +
    `<text x="32" y="44" font-family="Georgia,serif" font-size="11" letter-spacing="4" fill="#e7e5dc" fill-opacity=".75">ELYSION</text>` +
    `<text x="32" y="74" font-family="Georgia,serif" font-size="27" fill="#ffffff">${archon ? "Akropolis" : COLONY[colony]}</text>` +
    `<text x="32" y="94" font-family="Helvetica,Arial,sans-serif" font-size="11" fill="#e7e5dc" fill-opacity=".8">${archon ? "The Archon's Hall" : STYLE[style] + (earlyBird ? " · early bird" : "")}</text>` +
    `<text x="368" y="44" text-anchor="end" font-family="Georgia,serif" font-size="18" fill="#ffffff">No. ${archon ? 0 : id}</text>` +
    `<text x="368" y="62" text-anchor="end" font-family="Helvetica,Arial,sans-serif" font-size="10" letter-spacing="2" fill="#c5b28a">LEVEL ${level}</text>`
  );
}

export interface ArtInput { id: number; colony: number; style: number; level: number; invites: number; earlyBird: boolean }

/** The NFT image as an SVG string. `framed: false` leaves out the lettering (the card prints it). */
export function homeArt(a: ArtInput, framed = true): string {
  const archon = a.id === 0;
  const accent = archon ? "#c5b28a" : ACCENT[a.colony];
  const style = archon ? 2 : a.style;
  const floors = archon ? 3 : Math.min(12, a.level);
  const uid = `${a.id}x${a.level}x${framed ? 1 : 0}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">${backdrop(accent, uid)}${home(style, floors, accent, a.invites)}${framed ? frame(a.id, a.colony, a.style, a.level, a.earlyBird, archon) : ""}</svg>`;
}

/** A data URL for <img src>. */
export function homeArtUrl(a: ArtInput, framed = true): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(homeArt(a, framed))}`;
}
