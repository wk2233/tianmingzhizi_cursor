export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

export function fmt(n) {
  const v = Math.floor(Number(n) || 0);
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  if (a >= 10000) {
    const text = (a / 10000).toFixed(a >= 1000000 ? 0 : 1).replace(/\.0$/, "");
    return sign + text + "万";
  }
  return sign + a.toLocaleString("zh-CN");
}

export function clock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export function hash(str) {
  let h = 2166136261;
  const s = String(str);
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const SKIN_WASH = { night: "#9ec4d4", rite: "#e7c98a" };

export function portrait(id, skin = "base") {
  const safe = String(id).replace(/[^a-z0-9-]/gi, "");
  const wash = skin === "night" || skin === "rite" ? skin : "base";
  return `<img class="portrait wash-${wash}" src="cards/${safe}.jpg" alt="" draggable="false">`;
}

export function crest(id, color, size = 64, skin = "base") {
  const h = hash(String(id) + skin);
  const wash = SKIN_WASH[skin] || color || "#e0b15a";
  const gid = "g" + (h % 1e9).toString(16);
  const v = h % 4;
  const rot = (h % 36) - 18;
  const shape = v === 0
    ? `<circle cx="40" cy="38" r="15" fill="${wash}"/>`
    : v === 1
      ? `<polygon points="40,18 56,50 24,50" fill="${wash}"/>`
      : v === 2
        ? `<rect x="25" y="20" width="30" height="30" rx="7" transform="rotate(${rot} 40 35)" fill="${wash}"/>`
        : `<path d="M40 16c8 8 14 12 14 22a14 14 0 1 1-28 0c0-10 6-14 14-22z" fill="${wash}"/>`;
  const cut = (h % 2)
    ? `<rect x="18" y="46" width="44" height="3" fill="#f3efe4" opacity=".55"/>`
    : `<circle cx="40" cy="38" r="6" fill="#10161c" opacity=".45"/>`;
  return `<svg class="crest" viewBox="0 0 80 80" width="${size}" height="${size}" aria-hidden="true"><defs><radialGradient id="${gid}"><stop offset="0" stop-color="#f3efe4" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".15"/></radialGradient></defs><rect width="80" height="80" rx="18" fill="#121920"/><rect width="80" height="80" rx="18" fill="url(#${gid})"/><circle cx="40" cy="40" r="29" fill="none" stroke="${color || "#e0b15a"}" stroke-width="2"/><circle cx="${20 + (h % 16)}" cy="${16 + (h % 8)}" r="2" fill="#f3efe4" opacity=".75"/>${shape}${cut}</svg>`;
}

export function stars(n) {
  const c = Math.max(0, Math.min(6, n | 0));
  if (c >= 6) return "6★";
  return "★".repeat(c) + "☆".repeat(Math.max(0, 5 - c));
}

let audioCtx;
const CUES = {
  ui: [[680, 0.045, "sine", 0.04, 0]],
  spark: [[240, 0.18, "sine", 0.04, 0, 640], [820, 0.12, "triangle", 0.028, 0.14]],
  reveal: [[392, 0.1, "sine", 0.04, 0], [523, 0.14, "sine", 0.034, 0.08]],
  seal: [[523, 0.09, "triangle", 0.042, 0], [659, 0.11, "triangle", 0.036, 0.09], [784, 0.2, "sine", 0.032, 0.18]],
  skill: [[188, 0.08, "sawtooth", 0.028, 0, 86], [540, 0.1, "triangle", 0.03, 0.04]],
  hit: [[128, 0.05, "square", 0.022, 0, 64]],
  heal: [[494, 0.08, "sine", 0.034, 0], [698, 0.12, "sine", 0.028, 0.07]],
  win: [[523, 0.11, "sine", 0.04, 0], [659, 0.11, "sine", 0.038, 0.1], [784, 0.22, "sine", 0.036, 0.2]],
  lose: [[220, 0.16, "sine", 0.04, 0, 108], [130, 0.22, "triangle", 0.032, 0.12]],
};

export function tone(kind, volume = 0.5) {
  if (!volume) return;
  const notes = CUES[kind] || CUES.ui;
  try {
    audioCtx = audioCtx || new AudioContext();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const now = audioCtx.currentTime;
    for (const [freq, dur, type, gain, delay, slide] of notes) {
      const t = now + (delay || 0);
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur);
      g.gain.setValueAtTime(gain * volume, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(audioCtx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  } catch {
    /* sample keeps working with sound blocked */
  }
}
