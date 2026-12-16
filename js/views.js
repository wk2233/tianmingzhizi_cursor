import {
  BANNERS, BY_ID, CATALOG, CHAPTERS, CURRENCY_ZH, DUNGEONS, ELEMENTS, FRIENDS,
  ITEM_BY_ID, ITEM_TABS, ITEMS, LOOKS, NOTICES, QUESTS, ROLES, RUMBLE, SHOP, STAGE_BY_ID,
  enemyCount, evolveCost, levelCap, powerOf, skillCap, stageReward, statsOf,
} from "./data.js";
import { clock, crest, esc, fmt, portrait, stars } from "./ui.js";

const ICONS = {
  bell: "M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 19a2 2 0 0 0 2-2",
  bag: "M6 8h12l-1 12H7L6 8zm3 0V6a3 3 0 0 1 6 0v2",
  mail: "M3 6h18v12H3zM3 7l9 7 9-7",
  book: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 0-3 3V4z",
  box: "M3 8l9-4 9 4-9 4-9-4zm0 0v8l9 4 9-4V8",
  gear: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0-5v2m0 14v2m7-9h2M3 12H1m15.5-6.5 1.5-1.5M5 19l1.5-1.5M19 19l-1.5-1.5M5 5l1.5 1.5",
  spark: "M12 2l1.6 6.2L20 10l-6.4 1.8L12 18l-1.6-6.2L4 10l6.4-1.8L12 2z",
  home: "M4 11l8-7 8 7v9H4z",
  users: "M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 1a2.5 2.5 0 1 0 0-5M3 19c1-3 3-4 5-4s4 1 5 4m1-4c2 0 4 1 5 4",
  door: "M6 20V5h9v15M15 12h2",
  card: "M7 3h10l3 5-8 13L4 8l3-5z",
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name] || ICONS.spark}"/></svg>`;
}

function btn(act, label, attrs = "", cls = "") {
  return `<button type="button" class="${cls}" data-act="${act}" ${attrs}>${label}</button>`;
}

function back(title, extra = "") {
  return `<div class="subhead">${btn("pop", "‹", 'aria-label="返回"', "icon-btn")}<h1>${esc(title)}</h1>${extra}</div>`;
}

function seg(buttons) {
  return `<div class="seg" role="tablist">${buttons}</div>`;
}

function kidPower(def, o) {
  return powerOf(statsOf(def, o));
}

export function partyPower(state) {
  return state.party.reduce((sum, id) => {
    const def = BY_ID[id];
    const o = state.owned[id];
    return def && o ? sum + kidPower(def, o) : sum;
  }, 0);
}

function visibleKids(state) {
  let list = Object.keys(state.owned).map((id) => ({ id, def: BY_ID[id], o: state.owned[id] })).filter((x) => x.def);
  const f = state.filter;
  if (f.element !== "all") list = list.filter((x) => x.def.element === f.element);
  if (f.role !== "all") list = list.filter((x) => x.def.role === f.role);
  list.sort((a, b) => {
    if (f.sort === "level") return b.o.level - a.o.level || b.o.star - a.o.star;
    if (f.sort === "power") return kidPower(b.def, b.o) - kidPower(a.def, a.o);
    if (f.sort === "element") return a.def.element.localeCompare(b.def.element) || b.o.star - a.o.star;
    return b.o.star - a.o.star || b.o.level - a.o.level;
  });
  return list;
}

function dot(on) {
  return on ? '<i class="dot"></i>' : "";
}

function claimable(state) {
  return QUESTS.some((q) => q.tab === "daily" && state.q[q.id] && state.q[q.id].prog >= q.goal && !state.q[q.id].claimed);
}

function boxReady(state) {
  const now = Date.now();
  return state.boxes.goldAt <= now || state.boxes.gemAt <= now;
}

export function homeHTML(state) {
  const def = BY_ID[state.displayId];
  const o = state.owned[state.displayId];
  const el = ELEMENTS[def.element];
  const note = state.seenNote ? "" : `<div class="study-note"><p>原创学习样本。卡面、名字和句子都是新的，不是官方素材。</p><span>${btn("modal", "对照说明", 'data-id="about"', "linkish")}${btn("dismiss-note", "收起", "", "linkish")}</span></div>`;
  const squad = state.party.map((id) => {
    const d = BY_ID[id];
    const owned = state.owned[id];
    return btn("feature", `${portrait(id, owned.skin)}<small>${esc(d.name)}</small>`, `data-id="${id}"`, id === state.displayId ? "on" : "");
  }).join("");
  return `<div class="home ${state.seenNote ? "" : "has-note"}">
    ${note}
    <div class="rail l">
      ${btn("modal", `${icon("bell")}<span>公告</span>${dot(NOTICES.some((n) => !state.flags.read[n.id]))}`, 'data-id="notice"')}
      ${btn("go-shop", `${icon("bag")}<span>商店</span>`, 'data-id="pack"')}
      ${btn("go-room", `${icon("door")}<span>日常</span>${dot(claimable(state))}`)}
      ${btn("modal", `${icon("spark")}<span>活动</span>${dot(!state.flags.eventClaimed)}`, 'data-id="event"')}
    </div>
    <div class="rail r">
      ${btn("modal", `${icon("gear")}<span>设置</span>`, 'data-id="settings"')}
      ${btn("modal", `${icon("mail")}<span>邮箱</span>${dot(state.mail.some((m) => !m.claimed))}`, 'data-id="mail"')}
      ${btn("push", `${icon("book")}<span>图鉴</span>`, 'data-id="codex"')}
      ${btn("modal", `${icon("box")}<span>宝箱</span>${dot(boxReady(state))}`, 'data-id="boxes"')}
      ${btn("sheet", `${icon("spark")}<span>外观</span>`, 'data-id="look"')}
    </div>
    <div class="hero">
      <button type="button" class="charm" style="--accent:${el.color}" data-act="open-child" data-id="${def.id}" aria-label="查看${esc(def.name)}">
        ${portrait(def.id, o.skin)}
        <span class="vname">${esc(def.name)}</span>
      </button>
      <p class="hero-meta">${esc(el.zh)} · ${esc(ROLES[def.role].zh)} · ${esc(stars(o.star))} · 原创卡面</p>
    </div>
    <div class="squad">
      ${squad}
      <div class="power"><span>战力</span><b>${fmt(partyPower(state))}</b>${btn("sheet", "编队", 'data-id="party"', "tiny")}</div>
    </div>
    <div class="doors">
      ${btn("push", "<b>主线</b><small>章节与出战</small>", 'data-id="world"', "door")}
      ${btn("push", "<b>夜世界</b><small>擂台 · 地下城 · 首领</small>", 'data-id="night"', "door alt")}
    </div>
  </div>`;
}

export function childHTML(state) {
  const list = visibleKids(state);
  const chips = [["all", "全部"], ...Object.values(ELEMENTS).map((e) => [e.id, e.zh])].map(([id, label]) =>
    btn("filter-el", esc(label), `data-id="${id}"`, state.filter.element === id ? "on" : "")).join("");
  const cards = list.map(({ id, def, o }) => {
    const el = ELEMENTS[def.element];
    const marks = `${state.party.includes(id) ? '<i class="mark">队</i>' : ""}${o.lock ? '<i class="lock">锁</i>' : ""}${o.plus ? `<i class="plus">+${o.plus}</i>` : ""}`;
    return btn("open-child", `${portrait(id, o.skin)}<span class="card-foot"><b>${esc(def.name)}</b><small>${esc(stars(o.star))}</small></span><i class="el-pip" style="background:${el.color}"></i>${marks}<em class="lv">Lv.${o.level}</em>`, `data-id="${id}"`, "unit card");
  }).join("");
  return `<div class="pad page">
    <div class="subhead flat"><h1>孩子</h1><span class="muted">${list.length}/${state.capacity}</span>${btn("modal", "扩充", 'data-id="expand"', "tiny")}</div>
    <div class="seg wrap">${chips}</div>
    <div class="row gap">
      ${btn("sheet", `筛选 · ${esc(ROLES[state.filter.role]?.zh || "全部职责")}`, 'data-id="filter"', "ghost tiny")}
      ${btn("sheet", `排序 · ${esc({ star: "星级", level: "等级", power: "战力", element: "属性" }[state.filter.sort])}`, 'data-id="sort"', "ghost tiny")}
    </div>
    <div class="grid cards">${cards || '<p class="empty">没有符合条件的孩子。</p>'}</div>
  </div>`;
}

function statRows(s) {
  const rows = [["生命", s.hp], ["攻击", s.atk], ["防御", s.def], ["敏捷", s.agi], ["暴击", s.crit]];
  return rows.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${fmt(v)}</b></div>`).join("");
}

export function detailPanel(state) {
  const id = state.focusId;
  const def = BY_ID[id];
  const o = state.owned[id];
  if (!def || !o) return `<p class="empty">找不到这名孩子。</p>`;
  const s = statsOf(def, o);
  const el = ELEMENTS[def.element];
  if (state.childTab === "skills") {
    return ["lead", "tap", "slide", "drive"].map((key) => {
      const skill = def.skills[key];
      const label = { lead: "队长", tap: "普通", slide: "滑动", drive: "驱动" }[key];
      const lv = key === "lead" ? "" : ` Lv.${o.skills[key]} / ${skillCap(o.plus)}`;
      const up = key === "lead" ? "" : btn("skill-ask", "升级", `data-id="${key}"`, "tiny");
      return `<article class="block"><header><b>${esc(label)} · ${esc(skill.name)}</b><span>${esc(lv)}</span></header><p>${esc(skill.text)}</p>${up}</article>`;
    }).join("") + `<p class="muted">滑动技能更强，之后有一段冷却。驱动要等驱动槽满，再做时机判定。</p>`;
  }
  if (state.childTab === "skins") {
    return def.skins.map((skin) => `<article class="skin ${o.skin === skin.id ? "on" : ""}">${portrait(id, skin.id)}<div><b>${esc(skin.name)}</b><p class="muted">${skin.id === "base" ? "默认卡面" : "只改变色调，不加属性。"}</p>${btn("set-skin", o.skin === skin.id ? "使用中" : "更换", `data-id="${skin.id}"`, "tiny")}</div></article>`).join("");
  }
  if (state.childTab === "gear") {
    const slots = [["weapon", "武器"], ["armor", "防具"], ["trinket", "饰品"], ["carta", "魂卡"]];
    return slots.map(([slot, label]) => {
      const item = ITEM_BY_ID[o.equip[slot]];
      return `<button type="button" class="equip" data-act="sheet" data-id="equip" data-slot="${slot}"><span>${label}</span><b>${item ? esc(item.name) : "空"}</b><small>${item ? "更换" : "装备"}</small></button>`;
    }).join("") + `<p class="muted">装备会直接加在属性上。正在被别人穿上的装备可以交换。</p>`;
  }
  const cap = levelCap(o.star);
  const exp = o.level >= cap ? 1 : o.exp / 80;
  const hearts = Array.from({ length: 5 }, (_, i) => `<i class="${i < o.awaken ? "on" : ""}"></i>`).join("");
  return `<div class="kv-grid">${statRows(s)}<div class="kv"><span>战力</span><b>${fmt(kidPower(def, o))}</b></div></div>
    <div class="exp"><span>Lv.${o.level} / ${cap}</span><div class="bar"><i style="width:${Math.min(100, exp * 100)}%"></i></div></div>
    <p>${esc(def.blurb)}</p>
    <p class="muted">觉醒手记 ${hearts}</p>
    <p>${esc(o.awaken ? def.awakenText[o.awaken - 1] : "还没有写下觉醒手记。")}</p>
    <div class="row gap">${btn("set-display", "设为展示", "", "ghost tiny")}${btn("toggle-lock", o.lock ? "已锁定" : "锁定", "", "ghost tiny")}</div>`;
}

export function detailHTML(state) {
  const def = BY_ID[state.focusId];
  const o = state.owned[state.focusId];
  if (!def || !o) return `${back("孩子")}<p class="empty">这名孩子不在名册里。</p>`;
  const el = ELEMENTS[def.element];
  const tabs = [["profile", "资料"], ["skills", "技能"], ["skins", "造型"], ["gear", "装备"]].map(([id, label]) =>
    btn("child-tab", esc(label), `data-id="${id}"`, state.childTab === id ? "on" : "")).join("");
  return `<div class="detail">
    <div class="stage-art" style="--accent:${el.color}">
      ${back(def.name)}
      ${portrait(def.id, o.skin)}
      <div class="stage-cap"><b>${esc(def.name)}</b><span>${esc(def.title)} · ${esc(el.zh)} · ${esc(ROLES[def.role].zh)} · ${esc(stars(o.star))}${o.plus ? " +" + o.plus : ""} · 重复 ${o.dupes}</span></div>
    </div>
    <div class="detail-sheet">
    ${seg(tabs)}
    <div id="panel" class="detail-body tabfade">${detailPanel(state)}</div>
    <div class="actionbar">
      ${btn("sheet", "强化", 'data-id="enhance"')}
      ${btn("evolve-ask", "进化")}
      ${btn("uncap-ask", "突破")}
      ${btn("awaken-ask", "觉醒")}
    </div>
    </div>
  </div>`;
}

export function itemsHTML(state) {
  const tabs = ITEM_TABS.map(([id, label]) => btn("item-tab", esc(label), `data-id="${id}"`, state.itemTab === id ? "on" : "")).join("");
  const list = ITEMS.filter((it) => it.tab === state.itemTab);
  const rows = list.map((it) => {
    const n = state.items[it.id] || 0;
    return btn("open-item", `<span class="item-mark">${esc(it.name.slice(0, 1))}</span><span><b>${esc(it.name)}</b><small>${esc(it.desc)}</small></span><em>×${n}</em>`, `data-id="${it.id}"`, "rowline");
  }).join("");
  return `<div class="page">${back("物品")}${seg(tabs)}<div id="panel" class="tabfade list">${rows}</div></div>`;
}

export function roomPanel(state) {
  const rows = QUESTS.filter((q) => q.tab === state.roomTab).map((q) => {
    const prog = state.q[q.id];
    const done = prog.prog >= q.goal;
    const label = prog.claimed ? "已领取" : done ? "领取" : `${prog.prog}/${q.goal}`;
    return `<article class="rowline static"><span><b>${esc(q.name)}</b><small>${grantText(q.grant)}</small></span>${btn("claim-quest", esc(label), `data-id="${q.id}"`, prog.claimed ? "tiny" : "tiny primary")}</article>`;
  }).join("");
  return rows;
}

export function roomHTML(state) {
  const tabs = [["daily", "每日"], ["chal", "挑战"], ["pass", "潮证"]].map(([id, label]) =>
    btn("room-tab", esc(label), `data-id="${id}"`, state.roomTab === id ? "on" : "")).join("");
  return `<div class="page"><div class="subhead flat"><h1>我的房间</h1></div>${seg(tabs)}<div id="panel" class="tabfade list">${roomPanel(state)}</div><p class="muted pad-note">每日、挑战和潮证都在这里领取。侧栏「日常」会直接打开这一页。</p></div>`;
}

function grantText(g) {
  if (!g) return "";
  const parts = [];
  for (const [k, label] of Object.entries({ gem: "钻石", gold: "金币", onyx: "玛瑙", stamina: "体力", friend: "友情", rumble: "擂台币" })) {
    if (g[k]) parts.push(`${label} ${fmt(g[k])}`);
  }
  if (g.items) parts.push(Object.entries(g.items).map(([id, n]) => `${ITEM_BY_ID[id]?.name || id}×${n}`).join("、"));
  return parts.join(" · ");
}

export function summonPanel(state) {
  const banner = BANNERS.find((b) => b.id === state.summonTab) || BANNERS[0];
  const cur = CURRENCY_ZH[banner.currency];
  const featured = (banner.featured || []).map((id) => {
    const def = BY_ID[id];
    return `<span class="feat">${portrait(id, "base")}${esc(def.name)}</span>`;
  }).join("");
  const pityReady = state.pity >= 100;
  return `<article class="banner-card" data-swipe="banner">
      <p class="kicker">${esc(cur)}池</p>
      <h2>${esc(banner.zh)}</h2>
      <p>${esc(banner.blurb)}</p>
      <div class="feats">${featured || `<p class="muted">${banner.kind === "gear" ? "装备与魂卡" : "友情与材料"}</p>`}</div>
      <div class="pity"><span>潮缘 ${Math.min(state.pity, 100)}/100</span><div class="bar"><i style="width:${Math.min(100, state.pity)}%"></i></div>${btn("pity-ask", pityReady ? "领取" : "查看", "", "tiny")}</div>
    </article>
    <div class="row gap center">
      ${btn("modal", "概率", 'data-id="rates"', "ghost tiny")}
      ${btn("modal", "提示", 'data-id="hint"', "ghost tiny")}
      ${btn("modal", state.onAir ? "观战中" : "观战", 'data-id="onair"', "ghost tiny")}
    </div>
    <div class="pulls">
      ${btn("summon", `<b>召唤 ×1</b><small>${banner.one ? fmt(banner.one) + " " + cur : ""}</small>`, 'data-n="1"', "ghost")}
      ${banner.ten ? btn("summon", `<b>十连召唤</b><small>${fmt(banner.ten)} ${cur}</small>`, 'data-n="10"', "primary") : ""}
    </div>
    <p class="muted center">${banner.id === "focus" ? (state.freeSummon ? "今日免费单抽还在。" : "今日免费单抽已用。") : ""}${banner.id === "gold" ? ` 金币十连剩余 ${state.goldTens} 次。` : ""}${banner.id === "focus" ? btn("free-summon", "免费单抽", "", "linkish") : ""}</p>`;
}

export function summonHTML(state) {
  const tabs = BANNERS.map((b) => btn("summon-tab", esc(b.zh.replace("召唤", "")), `data-id="${b.id}"`, state.summonTab === b.id ? "on" : "")).join("");
  return `<div class="page summon">${seg(tabs)}<div id="panel" class="tabfade">${summonPanel(state)}</div></div>`;
}

export function friendsView(state) {
  const rows = FRIENDS.map((f) => {
    const el = ELEMENTS[f.element];
    const on = state.supportId === f.id;
    return `<article class="rowline static">${crest(f.id, el.color, 42)}<span><b>${esc(f.name)}</b><small>${esc(el.zh)} · ${esc(ROLES[f.role].zh)} · ${esc(stars(f.star))} · ${esc(f.last)}</small><small>${esc(f.line)}</small></span>${btn("set-support", on ? "助战中" : "设为助战", `data-id="${f.id}"`, "tiny")}</article>`;
  }).join("");
  return `<div class="page"><div class="subhead flat"><h1>好友</h1><span class="muted">友情 ${fmt(state.curr.friend)}</span></div>
    <div class="row gap">${btn("send-friend", state.flags.sentFriends ? "今日已赠送" : "全部赠送", "", "primary tiny")}</div>
    <div class="list">${rows}</div>
    <p class="muted pad-note">助战会在我方有人倒下时登场一次，并带上上面写的队长技说明。</p></div>`;
}

export function worldBody(state) {
  const hard = state.worldDiff === "hard";
  return CHAPTERS.map((ch) => {
    const stages = ch.stages.map(([id, name]) => {
      const starsNow = state.stars[hard ? id + ":h" : id] || 0;
      const stage = STAGE_BY_ID[id];
      return btn("open-stage", `<b>${esc(id)} ${esc(name)}</b><small>推荐 ${fmt(Math.round(stage.rec * (hard ? 1.65 : 1)))} · 体力 ${stage.cost} · 敌方 ${enemyCount(stage)}</small><em>${"★".repeat(starsNow)}${"☆".repeat(3 - starsNow)}</em>`, `data-id="${id}"`, "rowline");
    }).join("");
    const ownedStars = ch.stages.reduce((n, [id]) => n + (state.stars[id] || 0), 0);
    return `<section class="chapter"><header><h2>${esc(ch.name)}</h2>${btn("star-ask", `星数 ${ownedStars}/12`, `data-id="${ch.id}"`, "tiny")}</header><p class="muted">${esc(ch.line)}</p>${stages}</section>`;
  }).join("");
}

export function worldHTML(state) {
  const tabs = btn("world-diff", "普通", 'data-id="normal"', state.worldDiff === "normal" ? "on" : "")
    + btn("world-diff", "困难", 'data-id="hard"', state.worldDiff === "hard" ? "on" : "");
  return `<div class="page">${back("主线")}${seg(tabs)}<div id="panel" class="tabfade">${worldBody(state)}</div></div>`;
}

export function prepHTML(state, stageId) {
  const stage = STAGE_BY_ID[stageId];
  if (!stage) return `${back("出战")}<p class="empty">没有这一关。</p>`;
  const hard = state.worldDiff === "hard";
  const rec = Math.round(stage.rec * (hard ? 1.65 : 1));
  const ours = partyPower(state);
  const starKey = hard ? `${stage.id}:h` : stage.id;
  const reward = stageReward(stage, hard, !state.stars[starKey]);
  const slots = state.party.map((id) => {
    const def = BY_ID[id];
    const o = state.owned[id];
    return btn("sheet", `${portrait(id, o.skin)}<b>${esc(def.name)}</b><small>${id === state.leader ? "队长" : "队员"}</small>`, 'data-id="party"', "slot");
  }).join("");
  const friend = FRIENDS.find((f) => f.id === state.supportId) || FRIENDS[0];
  return `<div class="page">${back("出战")}
    <article class="block"><h2>${esc(stage.id)} ${esc(stage.name)}</h2><p>${esc(stage.chapterName)} · ${hard ? "困难" : "普通"} · 敌方 ${enemyCount(stage)} 名</p>
      <p class="${ours >= rec ? "ok" : "low"}">我方战力 ${fmt(ours)} / 推荐 ${fmt(rec)} · 体力 ${stage.cost}</p>
      <p class="muted">星级看剩余时间：过半三星，超过两成二星，只是获胜一星。撤退不返还体力。</p>
      <p class="muted">奖励 ${esc(grantText(reward))}</p>
      <p class="muted">属性克制：水火木循环克制，光与暗互克。克制时伤害提高。</p>
    </article>
    <h3 class="pad-h">队伍</h3>
    <div class="slots">${slots}</div>
    <button type="button" class="rowline" data-act="sheet" data-id="support">${crest(friend.id, ELEMENTS[friend.element].color, 42)}<span><b>助战 · ${esc(friend.name)}</b><small>${esc(friend.line)}</small></span><em>更换</em></button>
    <label class="check">${btn("toggle-repeat", state.repeatOn ? "连续战斗：开" : "连续战斗：关", "", "ghost")}</label>
    <div class="row gap">
      ${btn("modal", "剧情", `data-id="story" data-arg="${stage.id}"`, "ghost")}
      ${btn("start-story", `出战 · 体力 ${stage.cost}`, "", "primary grow")}
    </div>
  </div>`;
}

export function resultHTML(state) {
  const r = state.result || { outcome: "lose", title: "战斗", reason: "", stars: 0 };
  const win = r.outcome === "win" || r.outcome === "settle";
  const star = r.outcome === "win" ? "★".repeat(r.stars) + "☆".repeat(3 - r.stars) : "";
  const reward = r.reward ? grantText(r.reward) : "没有结算奖励";
  const repeat = state.repeatLeft != null ? `<p class="repeat">连续战斗 <b data-repeat-count>${state.repeatLeft}</b> 秒后继续 ${btn("cancel-repeat", "取消", "", "tiny")}</p>` : "";
  return `<div class="page result ${win ? "win" : "lose"}">
    <p class="kicker">${esc(r.mode === "boss" || r.mode === "raid" ? "伤害结算" : "战斗结果")}</p>
    <h1 class="stamp">${r.outcome === "win" ? "胜利" : r.outcome === "settle" ? "结算" : "失败"}</h1>
    <p>${esc(r.title || "")}</p>
    <p class="stars">${esc(star)}</p>
    <p>${esc(r.reason || "")}</p>
    <p class="muted">伤害 ${fmt(r.damage || 0)}</p>
    <article class="block"><b>获得</b><p>${esc(reward)}</p></article>
    ${repeat}
    <div class="row gap">${btn("pop", "返回", "", "ghost grow")}${btn("retry", "再战", "", "primary grow")}</div>
  </div>`;
}

export function nightHTML() {
  const cards = [
    ["rumble", "恶斗擂台", "消耗擂台券，和三名样本对手战斗。"],
    ["dungeon", "活动地下城", "经验、金币、纹石三种每日本。"],
    ["explore", "探索", "派出孩子，样本把数小时收成数秒。"],
    ["maze", "地下迷宫", "三层，通过后才开下一层。"],
    ["boss", "世界首领", "限时打一只高血量目标，按伤害结算。"],
    ["raid", "破袭战", "限时打一队强化目标，按伤害结算。"],
  ];
  return `<div class="page">${back("夜世界")}<div class="night-grid">${cards.map(([id, name, desc]) =>
    btn(id === "boss" || id === "raid" ? id + "-go" : "push", `<b>${esc(name)}</b><small>${esc(desc)}</small>`, id === "boss" || id === "raid" ? "" : `data-id="${id}"`, "night-card")).join("")}</div></div>`;
}

export function shopPanel(state) {
  const items = SHOP.filter((it) => it.tab === state.shopTab);
  return items.map((it) => {
    const ownedLook = it.look && state.appearance === it.look;
    const claimed = it.daily && state.flags.freePack;
    const price = it.currency === "look" ? (ownedLook ? "使用中" : "更换") : it.currency === "sample" ? "记入样本" : it.cost ? `${fmt(it.cost)} ${CURRENCY_ZH[it.currency] || ""}` : "免费";
    return btn("buy-ask", `<span><b>${esc(it.name)}</b><small>${esc(it.desc)}</small></span><em>${esc(claimed ? "已领取" : price)}</em>`, `data-id="${it.id}"`, "rowline");
  }).join("");
}

export function shopHTML(state) {
  const tabs = [["pack", "礼包"], ["gem", "钻石"], ["gold", "金币"], ["blood", "血石"], ["look", "造型"]].map(([id, label]) =>
    btn("shop-tab", esc(label), `data-id="${id}"`, state.shopTab === id ? "on" : "")).join("");
  return `<div class="page">${back("商店")}${seg(tabs)}<div id="panel" class="tabfade list">${shopPanel(state)}</div><p class="muted pad-note">钻石页不会产生真实支付，确认后只改样本里的数字。</p></div>`;
}

export function codexHTML(state) {
  const cards = CATALOG.map((def) => {
    const owned = !!state.owned[def.id];
    const el = ELEMENTS[def.element];
    return btn("codex-open", `${portrait(def.id, "base")}<span class="card-foot"><b>${esc(def.name)}</b><small>${esc(el.zh)} ${esc(stars(def.baseStar))}</small></span><i class="el-pip" style="background:${el.color}"></i>${owned ? "" : '<i class="veil"></i>'}`, `data-id="${def.id}"`, `unit card ${owned ? "" : "dim"}`);
  }).join("");
  return `<div class="page">${back("图鉴")}<p class="muted pad-note">二十张原创卡面都在这里。未拥有的会压暗，点开可以看职责；已拥有的可以去养成。金币召唤能抽到每一张。</p><div class="grid cards">${cards}</div></div>`;
}

export function dungeonHTML() {
  const rows = DUNGEONS.map((d) => btn("dungeon-go", `<b>${esc(d.name)}</b><small>${esc(d.desc)} · 体力 ${d.cost}</small>`, `data-id="${d.id}"`, "rowline")).join("");
  return `<div class="page">${back("活动地下城")}<div class="list">${rows}</div></div>`;
}

export function mazeHTML(state) {
  const rows = [1, 2, 3].map((floor) => {
    const open = floor <= state.mazeFloor;
    return btn("maze-go", `<b>第 ${floor} 层</b><small>${open ? "可以进入" : "先通过上一层"}</small>`, `data-i="${floor}"`, "rowline");
  }).join("");
  return `<div class="page">${back("地下迷宫")}<p class="muted pad-note">样本只做三层。倒下的孩子不会真的永久损失。</p><div class="list">${rows}</div></div>`;
}

export function exploreHTML(state) {
  const left = state.explore ? Math.max(0, Math.ceil((state.explore.until - Date.now()) / 1000)) : 0;
  const status = state.explore
    ? `<article class="block"><b>${esc(BY_ID[state.explore.id]?.name || "")} 在外面</b><p data-explore-left>${left > 0 ? left + " 秒" : "可领取"}</p>${btn("explore-claim", "领取收获", "", "primary")}</article>`
    : `<p class="muted">选择一名孩子派出。样本把长时间探索收成大约 8 秒。</p>`;
  const rows = Object.keys(state.owned).filter((id) => state.owned[id].star >= 2).map((id) => {
    const def = BY_ID[id];
    return btn("explore-go", `${portrait(id, state.owned[id].skin)}<b>${esc(def.name)}</b>`, `data-id="${id}"`, "rowline");
  }).join("");
  return `<div class="page">${back("探索")}${status}<div class="list">${rows}</div></div>`;
}

export function rumbleHTML(state) {
  const rows = RUMBLE.map((r) => btn("rumble-go", `<b>${esc(r.name)}</b><small>推荐大约 ${fmt(r.threat)}</small>`, `data-id="${r.id}"`, "rowline")).join("");
  return `<div class="page">${back("恶斗擂台")}
    <article class="block"><b>擂台券 ${state.rumbleTicket}</b><p class="muted">擂台币 ${fmt(state.curr.rumble)}。赢了加币，输了只扣券。</p>${btn("rumble-shop", "用 30 币换经验果", "", "tiny")}</article>
    <div class="list">${rows}</div></div>`;
}

export function battleHost() {
  return `<div id="battle-root" class="battle-fill"></div>`;
}

export function screenHTML(view, state) {
  switch (view.id) {
    case "home": return homeHTML(state);
    case "child": return childHTML(state);
    case "items": return itemsHTML(state);
    case "room": return roomHTML(state);
    case "summon": return summonHTML(state);
    case "friends": return friendsView(state);
    case "detail": return detailHTML(state);
    case "world": return worldHTML(state);
    case "prep": return prepHTML(state, view.arg);
    case "battle": return battleHost();
    case "result": return resultHTML(state);
    case "night": return nightHTML();
    case "shop": return shopHTML(state);
    case "codex": return codexHTML(state);
    case "dungeon": return dungeonHTML();
    case "maze": return mazeHTML(state);
    case "explore": return exploreHTML(state);
    case "rumble": return rumbleHTML(state);
    default: return homeHTML(state);
  }
}

function modalCard(title, body, dismiss = true) {
  return `<section class="modal" role="dialog" aria-modal="true"><header><h2>${esc(title)}</h2>${dismiss ? btn("close", "×", 'aria-label="关闭"', "icon-btn") : ""}</header><div class="modal-body">${body}</div></section>`;
}

export function modalHTML(modal, state) {
  const id = modal.id;
  if (id === "about") {
    return modalCard("对照说明", `<p>这是原创界面学习样本，用来看清一层层界面怎么点开。参照的是《天命之子》客户端在公开说明里的结构，不是官方客户端。</p>
      <ul>
        <li>底部六键：主页、孩子、物品、房间、召唤、好友。</li>
        <li>商店不在底栏，从侧栏或钻石进入。</li>
        <li>召唤在扣费时决定结果。火花只提示本次最高稀有度，右上角可以跳过。</li>
        <li>孩子页有资料、技能、造型、装备，以及强化、进化、突破、觉醒。</li>
        <li>战斗里圆槽转满后点按是普通技能，上滑是滑动技能。驱动槽满了再做时机判定。半自动不放驱动和狂热。</li>
      </ul>
      <p class="muted">画面、名字、概率和句子都是新写的占位，不能当作官方数据。</p>`);
  }
  if (id === "mail") {
    const rows = state.mail.map((m) => `<article class="mail"><b>${esc(m.title)}</b><p>${esc(m.body)}</p><small>${esc(m.from)} · 剩余 ${esc(m.ttl)}</small><p class="muted">${esc(grantText(m.grant))}</p>${btn("claim-mail", m.claimed ? "已领取" : "领取", `data-id="${m.id}"`, "tiny")}</article>`).join("");
    return modalCard("邮箱", `${btn("claim-all-mail", "全部领取", "", "primary tiny")}<div class="list">${rows}</div>`);
  }
  if (id === "notice") {
    const rows = NOTICES.map((n) => btn("open-notice", `<small>${esc(n.tag)}</small><b>${esc(n.title)}</b>${state.flags.read[n.id] ? "" : '<i class="dot"></i>'}`, `data-id="${n.id}"`, "rowline")).join("");
    return modalCard("公告", `<div class="list">${rows}</div>`);
  }
  if (id === "notice-detail") {
    const n = NOTICES.find((x) => x.id === modal.arg);
    return modalCard(n?.title || "公告", `<p>${esc(n?.body || "")}</p>`);
  }
  if (id === "settings") {
    const q = state.settings.quality;
    return modalCard("设置", `
      <label class="slider">音效<input id="vol" type="range" min="0" max="1" step="0.05" value="${state.settings.volume}"></label>
      <div class="seg">${["low", "mid", "high"].map((level, i) => btn("set-quality", ["低", "中", "高"][i], `data-id="${level}"`, q === level ? "on" : "")).join("")}</div>
      ${toggle("toggle-motion", state.settings.motion, "动效")}
      ${toggle("toggle-metro", state.settings.metro, "地铁模式")}
      <p class="muted">账号 8302-1146 · ${esc(state.rank)}</p>
      <div class="row gap"><input id="coupon" maxlength="16" placeholder="序列号" aria-label="序列号">${btn("redeem", "兑换", "", "tiny")}</div>
      <div class="row gap">${btn("cycle-rank", "更换头衔", "", "ghost tiny")}${btn("reset-ask", "重置样本", "", "ghost tiny")}</div>`);
  }
  if (id === "player") {
    const def = BY_ID[state.displayId];
    return modalCard("玩家", `<p><b>潮生</b> · Lv.12</p><p class="muted">${esc(state.rank)}</p><div class="exp"><span>距离下一级</span><div class="bar"><i style="width:42%"></i></div></div><p>展示中的孩子：${esc(def?.name || "")}</p><p class="muted">样本账号没有服务器。</p>`);
  }
  if (id === "wallet") {
    const rows = [["体力", `${state.curr.stamina}/${state.curr.staminaMax}`], ["钻石", fmt(state.curr.gem)], ["金币", fmt(state.curr.gold)], ["玛瑙", fmt(state.curr.onyx)], ["血石", fmt(state.curr.blood)], ["友情点", fmt(state.curr.friend)], ["擂台币", fmt(state.curr.rumble)]];
    return modalCard("持有", rows.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join(""));
  }
  if (id === "rates") {
    const banner = BANNERS.find((b) => b.id === state.summonTab) || BANNERS[0];
    const lines = banner.kind === "blood"
      ? "<p>血石召唤：五星 100%。</p>"
      : banner.kind === "gear"
        ? "<p>装备：三星常见，四星较少，五星很少。均为样本权重。</p>"
        : banner.kind === "friend"
          ? "<p>友情召唤大多是金币、经验果和体力蜜，约有一成机会出现孩子。</p>"
          : Object.entries(banner.rate).sort((a, b) => b[0] - a[0]).map(([star, rate]) => `<div class="kv"><span>${star}★</span><b>${Math.round(rate * 1000) / 10}%</b></div>`).join("");
    return modalCard("召唤概率", `${lines}<p class="muted">样本概率，不是官方公示。图鉴里同一星级的孩子都会出现；精选五星有一半落在当期精选上。十连最后一枚至少四星。</p>`);
  }
  if (id === "hint") {
    return modalCard("召唤提示", `<p>花费的那一刻结果就已经记入名册。火花只看本次最高稀有度：没有火花是一到二星，暖金是三星，潮蓝是四星或五星。跳过不会改结果。</p><p>潮缘积满 100 可以自选一名精选五星，领取后清零。</p>`);
  }
  if (id === "onair") {
    return modalCard("观战", `<p>正式环境里，观战会打开一条旁路，把少量货币分给围观的人。这里只保留这个开关，不连接直播。</p><p>当前：${state.onAir ? "开" : "关"}。打开后，每次孩子召唤额外记入 5 钻石。</p>${btn("toggle-onair", state.onAir ? "关闭观战" : "打开观战", "", "primary")}`);
  }
  if (id === "event") {
    return modalCard("盐风补给", `<p>一份占位活动。领取一次金币和钻石，用来看活动弹层和侧栏红点。</p>${btn("claim-event", state.flags.eventClaimed ? "已领取" : "领取", "", "primary")}`);
  }
  if (id === "boxes") {
    const now = Date.now();
    const gold = Math.max(0, Math.ceil((state.boxes.goldAt - now) / 1000));
    const gem = Math.max(0, Math.ceil((state.boxes.gemAt - now) / 1000));
    return modalCard("宝箱", `<p class="muted">公开说明里金币箱和钻石箱有各自的冷却。样本把冷却缩成 20 秒。</p>
      ${btn("open-box", `金币箱 · ${gold ? "冷却中" : "可开启"}`, 'data-id="gold"', "rowline")}
      <p data-box-wait="${state.boxes.goldAt}" class="muted">${gold ? "" : "现在可以打开"}</p>
      ${btn("open-box", `钻石箱 · ${gem ? "冷却中" : "可开启"}`, 'data-id="gem"', "rowline")}`);
  }
  if (id === "loot") return modalCard(modal.arg?.title || "获得", `<p>${esc(modal.arg?.text || "")}</p>`);
  if (id === "story") {
    const stage = STAGE_BY_ID[modal.arg];
    return modalCard(stage ? stage.name : "剧情", `<p>${esc(stage?.line || "")}</p><p class="muted">这是为这一关写的两句占位，不是原作剧情。</p>`);
  }
  if (id === "need") {
    const label = CURRENCY_ZH[modal.arg] || "资源";
    const shop = modal.arg === "gem" || modal.arg === "gold" || modal.arg === "blood" || modal.arg === "stamina";
    return modalCard(`${label}不足`, `<p>现在的${label}不够支付这一步。</p>${shop ? btn("go-shop", "去商店", `data-id="${modal.arg === "stamina" ? "pack" : modal.arg}"`, "primary") : ""}`);
  }
  if (id === "refill") {
    return modalCard("补充体力", `<p>用 50 钻石恢复 60 体力。也可以去物品里使用体力蜜。</p><p class="muted">当前体力 ${state.curr.stamina}/${state.curr.staminaMax} · 钻石 ${fmt(state.curr.gem)}</p>${btn("do-refill", "确认补充", "", "primary")}`);
  }
  if (id === "expand") {
    return modalCard("扩充栏位", `<p>花费 100 钻石，栏位 +5。当前 ${Object.keys(state.owned).length}/${state.capacity}，上限 80。</p>${btn("do-expand", "确认扩充", "", "primary")}`);
  }
  if (id === "reset") return modalCard("重置样本", `<p>名册、货币和关卡星数会回到初始。这个操作只影响本机浏览器。</p>${btn("do-reset", "确认重置", "", "danger")}`);
  if (id === "buy") {
    const item = SHOP.find((s) => s.id === modal.arg);
    if (!item) return modalCard("商店", "<p>没有这件商品。</p>");
    return modalCard(item.name, `<p>${esc(item.desc)}</p><p>${esc(grantText(item.grant) || "更换大厅气色")}</p>${btn("do-buy", "确认", `data-id="${item.id}"`, "primary")}`);
  }
  if (id === "pause") {
    const snap = modal.arg || { allies: [], enemies: [] };
    const pair = (hp, max) => `${Math.round(hp)} / ${Math.round(max)}`;
    const rows = (snap.allies || []).map((a) => `<div class="kv"><span>${esc(a.name)} · ${esc(a.role)}</span><b>${a.alive ? pair(a.hp, a.maxHp) : "无法战斗"}${a.shield ? " · 盾 " + Math.round(a.shield) : ""}</b></div>`).join("");
    const foes = (snap.enemies || []).map((e) => `<div class="kv"><span>${esc(e.name)} · ${esc(e.element)}</span><b>${e.alive ? pair(e.hp, e.maxHp) : "已击倒"}</b></div>`).join("");
    return modalCard("暂停", `${rows}<hr>${foes}<div class="row gap">${btn("close", "继续", "", "primary")}${btn("modal", "撤退", 'data-id="retreat"', "ghost")}</div>`);
  }
  if (id === "retreat") return modalCard("撤退", `<p>离开后本场算失败，已经扣除的体力不返还。</p>${btn("do-retreat", "确认撤退", "", "danger")}`);
  if (id === "item") {
    const item = ITEM_BY_ID[modal.arg];
    const n = state.items[modal.arg] || 0;
    if (!item) return modalCard("物品", "<p>没有这件物品。</p>");
    const usable = item.id === "ticket" || item.id === "potion";
    return modalCard(item.name, `<p>${esc(item.desc)}</p><p>持有 ${n}</p>${item.bonus ? `<p class="muted">${Object.entries(item.bonus).map(([k, v]) => `${{ hp: "生命", atk: "攻击", def: "防御", agi: "敏捷", crit: "暴击" }[k]} +${v}`).join(" · ")}</p>` : ""}${usable ? btn("use-item", "使用", `data-id="${item.id}"`, "primary") : ""}`);
  }
  if (id === "star") {
    const ch = CHAPTERS.find((c) => c.id === modal.arg);
    const ownedStars = ch ? ch.stages.reduce((n, [sid]) => n + (state.stars[sid] || 0), 0) : 0;
    const claimed = state.flags.starClaims[modal.arg];
    return modalCard("章节星数", `<p>${esc(ch?.name || "")}</p><p>普通难度合计 ${ownedStars} / 12。满 6 星可领 30 钻石。</p>${btn("claim-stars", claimed ? "已领取" : "领取", `data-id="${modal.arg}"`, "primary")}`);
  }
  if (id === "codex") {
    const def = BY_ID[modal.arg];
    if (!def) return modalCard("图鉴", "<p>没有这条记录。</p>");
    const owned = !!state.owned[def.id];
    return modalCard(def.name, `<p>${esc(ELEMENTS[def.element].zh)} · ${esc(ROLES[def.role].zh)} · ${esc(stars(def.baseStar))}</p><p>${esc(def.blurb)}</p><p class="muted">队长技 ${esc(def.skills.lead.name)}：${esc(def.skills.lead.text)}</p>${owned ? btn("goto-child", "去养成", `data-id="${def.id}"`, "primary") : "<p class=\"muted\">名册里还没有。</p>"}`);
  }
  if (id === "pity") {
    const banner = BANNERS.find((b) => b.id === "focus");
    if (state.pity < 100) return modalCard("潮缘", `<p>还差 ${100 - state.pity} 点。孩子召唤会累计，装备召唤不计入。</p>`);
    const picks = banner.featured.map((pid) => btn("do-pity", esc(BY_ID[pid].name), `data-id="${pid}"`, "rowline")).join("");
    return modalCard("领取五星", `<p>领取后潮缘清零，并获得下面一名精选五星。如果已经拥有，会变成重复。</p><div class="list">${picks}</div>`);
  }
  if (id === "evolve" || id === "uncap" || id === "awaken" || id === "skill") {
    return growthModal(id, modal.arg, state);
  }
  return modalCard("提示", "<p>这个窗口没有内容。</p>");
}

function toggle(act, on, label) {
  return btn(act, `<span>${label}</span><b>${on ? "开" : "关"}</b>`, "", `toggle ${on ? "on" : ""}`);
}

function growthModal(id, arg, state) {
  const def = BY_ID[state.focusId];
  const o = state.owned[state.focusId];
  if (!def || !o) return modalCard("养成", "<p>先从名册选一名孩子。</p>");
  if (id === "evolve") {
    const cost = evolveCost(def, o);
    const stone = ITEM_BY_ID[cost.stone];
    const ready = o.star < 6 && o.level >= levelCap(o.star) && (state.items[cost.stone] || 0) >= cost.stoneN && (state.items.fodder || 0) >= cost.fodder && state.curr.gold >= cost.gold;
    return modalCard("进化", `<p>${esc(def.name)} · 当前 ${o.star}★ · Lv.${o.level}/${levelCap(o.star)}</p><p>需要 ${esc(stone.name)} ×${cost.stoneN}（持有 ${state.items[cost.stone] || 0}）、同星素材 ×${cost.fodder}（持有 ${state.items.fodder || 0}）、金币 ${fmt(cost.gold)}。</p>${ready ? btn("do-evolve", "确认进化", "", "primary") : '<p class="muted">条件还没齐。</p>'}`);
  }
  if (id === "uncap") {
    const cap = Math.min(6, o.star);
    const ready = o.plus < cap && o.dupes >= 1 && state.curr.gold >= 8000;
    return modalCard("突破", `<p>当前 +${o.plus}，上限 +${cap}。消耗 1 个重复和 8000 金币。重复还剩 ${o.dupes}。</p><p class="muted">突破会提高属性，并提高技能等级上限。</p>${ready ? btn("do-uncap", "确认突破", "", "primary") : `<p class="muted">${o.dupes < 1 ? "没有重复的同名孩子。" : o.plus >= cap ? "已到当前星级上限。" : "金币不足。"}</p>`}${o.dupes < 1 ? btn("go-summon", "去召唤", "", "ghost") : ""}`);
  }
  if (id === "awaken") {
    const costs = [25, 40, 60, 90, 120];
    if (o.awaken >= 5) return modalCard("觉醒", "<p>手记已经写满。</p>");
    const cost = costs[o.awaken];
    return modalCard("觉醒", `<p>下一则手记消耗玛瑙 ${cost}。当前玛瑙 ${fmt(state.curr.onyx)}。</p><p>${esc(def.awakenText[o.awaken])}</p>${state.curr.onyx >= cost ? btn("do-awaken", "确认", "", "primary") : '<p class="muted">玛瑙不足。</p>'}`);
  }
  const key = arg || "tap";
  const lv = o.skills[key];
  const cap = skillCap(o.plus);
  const cost = 18 * lv;
  const name = def.skills[key].name;
  return modalCard("技能升级", `<p>${esc(name)} Lv.${lv} / ${cap}</p><p>消耗玛瑙 ${fmt(cost)}。当前 ${fmt(state.curr.onyx)}。</p>${lv >= cap ? "<p class=\"muted\">先突破才能继续升级。</p>" : state.curr.onyx >= cost ? btn("do-skill", "确认升级", `data-id="${key}"`, "primary") : "<p class=\"muted\">玛瑙不足。</p>"}`);
}

export function sheetHTML(sheet, state) {
  if (!sheet) return "";
  if (sheet.id === "filter") {
    const roles = [["all", "全部"], ...Object.values(ROLES).map((r) => [r.id, r.zh])];
    return sheetFrame("职责", `<div class="seg wrap">${roles.map(([id, label]) => btn("filter-role", esc(label), `data-id="${id}"`, state.filter.role === id ? "on" : "")).join("")}</div>`);
  }
  if (sheet.id === "sort") {
    const sorts = [["star", "星级"], ["level", "等级"], ["power", "战力"], ["element", "属性"]];
    return sheetFrame("排序", `<div class="list">${sorts.map(([id, label]) => btn("sort-by", esc(label), `data-id="${id}"`, state.filter.sort === id ? "rowline on" : "rowline")).join("")}</div>`);
  }
  if (sheet.id === "look") {
    return sheetFrame("大厅气色", `<div class="list">${LOOKS.map((look) => btn("set-look", `${esc(look.name)}${state.appearance === look.id ? " · 使用中" : ""}`, `data-id="${look.id}"`, "rowline")).join("")}</div><p class="muted">对应首页换装，样本只换三套配色。</p>`);
  }
  if (sheet.id === "party") return partySheet(state);
  if (sheet.id === "support") {
    const rows = FRIENDS.map((f) => btn("set-support", `${esc(f.name)} · ${esc(f.bonus)}`, `data-id="${f.id}"`, state.supportId === f.id ? "rowline on" : "rowline")).join("");
    return sheetFrame("选择助战", `<div class="list">${rows}</div>`);
  }
  if (sheet.id === "enhance") return enhanceSheet(state);
  if (sheet.id === "equip") return equipSheet(state, sheet.slot);
  return sheetFrame("菜单", "<p>没有可选项。</p>");
}

function sheetFrame(title, body) {
  return `<section class="sheet" role="dialog" aria-modal="true"><header><h2>${esc(title)}</h2>${btn("close-sheet", "完成", "", "tiny")}</header>${body}</section>`;
}

function partySheet(state) {
  const slots = state.party.map((id, i) => {
    const def = BY_ID[id];
    return btn("party-slot", `${i + 1} ${esc(def.name)}${id === state.leader ? " · 队长" : ""}`, `data-i="${i}"`, state.partyEdit === i ? "on" : "");
  }).join("");
  const picks = Object.keys(state.owned).map((id) => {
    const def = BY_ID[id];
    const disabled = state.party.includes(id) ? " dim" : "";
    return btn("party-pick", `${portrait(id, state.owned[id].skin)}<span><b>${esc(def.name)}</b><small>${esc(stars(state.owned[id].star))} · Lv.${state.owned[id].level}</small></span>`, `data-id="${id}"`, `rowline${disabled}`);
  }).join("");
  return sheetFrame("编队", `<div class="seg wrap">${slots}</div>${btn("set-leader", "把当前格设为队长", "", "tiny")}<div class="list">${picks}</div>`);
}

function enhanceSheet(state) {
  const def = BY_ID[state.focusId];
  const o = state.owned[state.focusId];
  if (!def || !o) return sheetFrame("强化", "<p>先打开一名孩子。</p>");
  const cap = levelCap(o.star);
  if (o.level >= cap) return sheetFrame("强化", `<p>${esc(def.name)} 已满级，可以去进化。</p>${btn("goto-evolve", "查看进化", "", "primary")}`);
  const room = (cap - o.level) * 80 - o.exp;
  const maxN = Math.max(0, Math.min(Math.ceil(room / 100), state.items.jelly || 0, Math.floor(state.curr.gold / 400), 20));
  return sheetFrame("强化", `<p>${esc(def.name)} Lv.${o.level}，经验果 ${state.items.jelly || 0}，每个 400 金币、100 经验。</p>
    <div class="stepper">${btn("enhance-dec", "−", "", "icon-btn")}<b>${state.enhanceN}</b>${btn("enhance-inc", "+", "", "icon-btn")}</div>
    <p class="muted">最多还能用 ${maxN} 个。</p>
    ${btn("do-enhance", "确认强化", "", "primary")}`);
}

function equipSheet(state, slot) {
  const labels = { weapon: "武器", armor: "防具", trinket: "饰品", carta: "魂卡" };
  const o = state.owned[state.focusId];
  const worn = o?.equip?.[slot];
  const options = ITEMS.filter((it) => it.slot === slot).map((it) => {
    const bag = state.items[it.id] || 0;
    const holder = Object.entries(state.owned).find(([id, unit]) => unit.equip?.[slot] === it.id);
    const where = holder ? `装备于${BY_ID[holder[0]]?.name || ""}` : `持有 ${bag}`;
    return btn("do-equip", `<b>${esc(it.name)}</b><small>${esc(where)}</small>`, `data-id="${it.id}" data-slot="${slot}"`, "rowline");
  }).join("");
  return sheetFrame(labels[slot] || "装备", `${worn ? btn("do-unequip", "卸下当前装备", `data-slot="${slot}"`, "ghost tiny") : ""}<div class="list">${options}</div>`);
}

export function ritualHTML(ritual) {
  if (!ritual) return "";
  const skip = btn("skip-ritual", "跳过", "", "skip");
  if (ritual.phase === "grid") {
    const cards = ritual.pulls.map((p, i) => {
      const el = ELEMENTS[p.element] || ELEMENTS.light;
      const art = p.kind === "child" ? portrait(p.id, "base") : `<span class="item-mark big">${esc((p.name || "?").slice(0, 1))}</span>`;
      const tags = `${p.isNew ? '<em class="tag">新</em>' : ""}${p.dup ? '<em class="tag">重复</em>' : ""}${p.lost ? '<em class="tag">折算</em>' : ""}`;
      return `<article class="pull r${p.star || 2}" style="animation-delay:${i * 70}ms">${art}<b>${esc(p.name)}</b><small>${esc(stars(p.star || 1))}</small>${tags}</article>`;
    }).join("");
    return `<div class="ritual grid-phase">${skip}<p class="kicker">结果已记入名册</p><div class="result-grid ${ritual.pulls.length > 1 ? "ten" : "one"}">${cards}</div><div class="row gap">${btn("close-ritual", "确认", "", "ghost")}${btn("again-pull", "再次召唤", "", "primary")}</div></div>`;
  }
  if (ritual.phase === "seal") {
    const fives = ritual.pulls.filter((p) => p.kind === "child" && p.star >= 5);
    const card = fives[ritual.sealAt] || fives[0];
    const el = ELEMENTS[card.element];
    return `<div class="ritual seal-phase">${skip}<div class="seal">${portrait(card.id, "base")}<p>五星</p><h2>${esc(card.name)}</h2><p>${esc(el.zh)} · ${esc(ROLES[card.role].zh)}</p></div></div>`;
  }
  const tier = ritual.best >= 4 ? "high" : ritual.best === 3 ? "low" : "none";
  const text = tier === "high" ? "潮蓝色的火花" : tier === "low" ? "暖金的火花" : "水面很静";
  return `<div class="ritual ring-phase">${skip}<div class="ring spark-${tier}"></div><p>${text}</p><p class="muted">最高稀有度的提示，不是逐张预告</p></div>`;
}

export function tabHTML(state, id) {
  const tabs = [["home", "主页", "home"], ["child", "孩子", "card"], ["items", "物品", "bag"], ["room", "房间", "door"], ["summon", "召唤", "spark"], ["friends", "好友", "users"]];
  return tabs.map(([key, label, ic]) => `<button type="button" data-act="tab" data-id="${key}" class="${state.tab === key && !state.stack.length ? "on" : ""}" ${state.tab === key && !state.stack.length ? 'aria-current="page"' : ""}>${icon(ic)}<span>${label}</span></button>`).join("");
}

export function topHTML(state) {
  const c = state.curr;
  const def = BY_ID[state.displayId];
  const left = c.stamina >= c.staminaMax ? "已满" : clock(300 - (state._stam || 0));
  return `<button type="button" class="who" data-act="modal" data-id="player">${portrait(def.id, state.owned[def.id]?.skin)}<span><b>潮生</b><small>Lv.12</small></span></button>
    ${btn("modal", "样本", 'data-id="about"', "sample-link")}
    <div class="pills">
      ${btn("modal", `<em>体力</em><b>${c.stamina}/${c.staminaMax}</b><small data-stam-timer>${esc(left)}</small>`, 'data-id="refill"', "pill")}
      ${btn("go-shop", `<em>钻石</em><b>${fmt(c.gem)}</b><small>+</small>`, 'data-id="gem"', "pill")}
      ${btn("modal", `<em>金币</em><b>${fmt(c.gold)}</b>`, 'data-id="wallet"', "pill")}
      ${btn("modal", `<em>玛瑙</em><b>${fmt(c.onyx)}</b>`, 'data-id="wallet"', "pill")}
      ${btn("go-shop", `<em>血石</em><b>${fmt(c.blood)}</b><small>+</small>`, 'data-id="blood"', "pill")}
    </div>`;
}
