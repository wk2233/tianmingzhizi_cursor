import { attachBattle } from "./battle.js";
import {
  BANNERS, BY_ID, DUNGEONS, FRIENDS, ITEM_BY_ID, QUESTS, RUMBLE, SHOP, STAGE_BY_ID,
  blankOwned, buildEnemies, combatant, createState, enemyCount, levelCap, rollPull, skillCap, stageReward,
} from "./data.js";
import { clock, tone } from "./ui.js";
import {
  detailPanel, modalHTML, ritualHTML, screenHTML, sheetHTML, shopPanel,
  summonPanel, tabHTML, topHTML, worldBody, roomPanel,
} from "./views.js";

const KEY = "xiating-ui-sample-v1";
const RANKS = ["听潮人", "埠口学徒", "夜航记录"];
const PERSIST = ["tab", "childTab", "itemTab", "shopTab", "roomTab", "summonTab", "worldDiff", "filter", "appearance", "displayId", "rank", "party", "leader", "supportId", "capacity", "pity", "freeSummon", "goldTens", "onAir", "repeatOn", "seenNote", "mazeFloor", "rumbleTicket", "boxes", "explore", "curr", "items", "owned", "mail", "q", "stars", "flags", "settings"];

const state = loadState();
let mountedKey = "";
let currentBattle = null;
let ritualTimers = [];
let saveTimer = 0;
let ignoreClick = false;
const bezel = document.getElementById("bezel");
const stage = document.getElementById("stage");
const overlay = document.getElementById("overlay");
const toastEl = document.getElementById("toast");

function loadState() {
  const fresh = createState();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!saved || saved.v !== 1) return fresh;
    for (const key of PERSIST) if (saved[key] !== undefined) fresh[key] = saved[key];
    fresh.curr = { ...createState().curr, ...saved.curr };
    fresh.settings = { ...createState().settings, ...saved.settings };
    fresh.flags = { ...createState().flags, ...saved.flags, read: saved.flags?.read || {}, starClaims: saved.flags?.starClaims || {} };
    fresh.filter = { ...createState().filter, ...saved.filter };
    fresh.boxes = { ...createState().boxes, ...saved.boxes };
    fresh.q = { ...createState().q, ...saved.q };
    const owned = {};
    for (const [id, unit] of Object.entries(fresh.owned || {})) {
      if (!BY_ID[id]) continue;
      owned[id] = { ...blankOwned(BY_ID[id]), ...unit, skills: { ...blankOwned(BY_ID[id]).skills, ...(unit.skills || {}) }, equip: { weapon: null, armor: null, trinket: null, carta: null, ...(unit.equip || {}) } };
    }
    fresh.owned = Object.keys(owned).length ? owned : createState().owned;
    if (!fresh.owned[fresh.displayId]) fresh.displayId = Object.keys(fresh.owned)[0];
    fresh.party = (fresh.party || []).filter((id) => fresh.owned[id]).slice(0, 5);
    while (fresh.party.length < 5) {
      const extra = Object.keys(fresh.owned).find((id) => !fresh.party.includes(id));
      if (!extra) break;
      fresh.party.push(extra);
    }
    if (!fresh.party.includes(fresh.leader)) fresh.leader = fresh.party[0];
  } catch {
    return createState();
  }
  fresh.stack = [];
  fresh.modals = [];
  fresh.sheet = null;
  fresh.ritual = null;
  fresh.fight = null;
  fresh.result = null;
  fresh.repeatLeft = null;
  fresh.tab = fresh.tab || "home";
  return fresh;
}

function save() {
  try {
    const data = { v: 1 };
    for (const key of PERSIST) data[key] = state[key];
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* private mode can refuse storage; the sample still runs */
  }
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 120);
}

function vol() {
  return state.settings.sound ? state.settings.volume : 0;
}

function current() {
  return state.stack.length ? state.stack[state.stack.length - 1] : { id: state.tab };
}

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.remove("show"), 1700);
}

function applyLook() {
  bezel.classList.remove("skin-night", "skin-market", "skin-mist", "q-low", "q-mid", "metro", "reduce");
  bezel.classList.add(`skin-${state.appearance || "night"}`);
  if (state.settings.quality === "low") bezel.classList.add("q-low");
  if (state.settings.quality === "mid") bezel.classList.add("q-mid");
  if (state.settings.metro) bezel.classList.add("metro");
  if (!state.settings.motion) bezel.classList.add("reduce");
}

function render(opts = {}) {
  const overlayOn = opts.overlay !== false;
  applyLook();
  const view = current();
  document.getElementById("topbar").hidden = view.id === "battle";
  document.getElementById("tabbar").hidden = state.stack.length > 0;
  if (view.id !== "battle") document.getElementById("topbar").innerHTML = topHTML(state);
  document.getElementById("tabbar").innerHTML = tabHTML(state);
  const key = `${view.id}:${view.arg || ""}`;
  const entered = key !== mountedKey;
  if (entered || (opts.screen && view.id !== "battle")) {
    if (currentBattle) {
      currentBattle.destroy();
      currentBattle = null;
    }
    mountedKey = key;
    const anim = entered ? (opts.anim || "fade") : "none";
    stage.innerHTML = `<div class="screen trans-${anim}" data-screen="${view.id}">${screenHTML(view, state)}</div>`;
    if (view.id === "battle") mountBattle();
  }
  if (overlayOn) {
    const layers = [];
    if (state.sheet) layers.push(`<div class="layer sheet-layer"><div class="backdrop" data-act="close-sheet"></div>${sheetHTML(state.sheet, state)}</div>`);
    for (const modal of state.modals) layers.push(`<div class="layer"><div class="backdrop" data-act="close"></div>${modalHTML(modal, state)}</div>`);
    if (state.ritual) layers.push(`<div class="layer ritual-layer">${ritualHTML(state.ritual)}</div>`);
    overlay.innerHTML = layers.join("");
  }
  scheduleSave();
}

function partyCombat() {
  return state.party.map((id) => {
    const unit = combatant(BY_ID[id], state.owned[id]);
    if (id === state.leader) unit.atk = Math.round(unit.atk * 1.08);
    unit.hp = Math.round(unit.hp * 1.04);
    unit.maxHp = unit.hp;
    return unit;
  });
}

function supportUnit() {
  const friend = FRIENDS.find((f) => f.id === state.supportId) || FRIENDS[0];
  return {
    id: friend.id,
    name: friend.name,
    role: friend.role,
    element: friend.element,
    skin: "base",
    hp: 3400,
    maxHp: 3400,
    atk: 560,
    def: 260,
    agi: 74,
    crit: 10,
    tapName: "助战",
    slideName: "协力",
    driveName: "来援",
    regen: 18,
  };
}

function mountBattle() {
  const fight = state.fight;
  const root = document.getElementById("battle-root");
  if (!fight || !root) return;
  currentBattle = attachBattle(root, {
    title: fight.title,
    time: fight.time,
    mode: fight.mode,
    speed: state.settings.battleSpeed || 1,
    allies: partyCombat(),
    enemies: fight.enemies.map((enemy) => ({ ...enemy, hp: enemy.maxHp, alive: true })),
    support: supportUnit(),
    intro: fight.intro,
  }, {
    onFinish: onBattleDone,
    onCast: () => tone("skill", vol()),
    onHit: () => tone("hit", vol()),
    onHeal: () => tone("heal", vol()),
  });
}

function onBattleDone(result) {
  const fight = state.fight || {};
  if (currentBattle) {
    const live = currentBattle;
    currentBattle = null;
    live.destroy();
  }
  state.modals = [];
  state.sheet = null;
  if (result.outcome === "win" || result.outcome === "settle") {
    const reward = { ...(fight.reward || {}) };
    if (fight.mode === "boss" || fight.mode === "raid") {
      reward.gem = Math.max(8, Math.round((result.damage || 0) / 4000));
      reward.gold = (reward.gold || 0) + Math.round((result.damage || 0) / 2);
    }
    applyGrant(reward);
    result.reward = reward;
    if (fight.starKey && result.outcome === "win") {
      state.stars[fight.starKey] = Math.max(state.stars[fight.starKey] || 0, result.stars || 1);
    }
    if (result.outcome === "win") bump("d-battle");
    if (fight.maze && result.outcome === "win" && fight.maze === state.mazeFloor && state.mazeFloor < 3) state.mazeFloor += 1;
  } else {
    result.reward = null;
  }
  state.result = { ...result, title: fight.title, mode: fight.mode };
  if (state.stack.at(-1)?.id === "battle") state.stack.pop();
  state.stack.push({ id: "result" });
  state.repeatLeft = fight.repeat && result.outcome === "win" ? 3 : null;
  tone(result.outcome === "lose" ? "lose" : "win", vol());
  render({ screen: true, anim: "fade", overlay: true });
}

function push(id, arg) {
  state.stack.push({ id, arg });
  render({ screen: true, anim: "push", overlay: true });
}

function pop() {
  if (!state.stack.length) return;
  state.repeatLeft = null;
  state.stack.pop();
  render({ screen: true, anim: "pop", overlay: true });
}

function openModal(id, arg = null) {
  state.modals.push({ id, arg });
  tone("ui", vol());
  render({ screen: false, overlay: true });
}

function closeModal() {
  const closed = state.modals.pop();
  if (closed?.id === "pause") currentBattle?.resume();
  render({ screen: false, overlay: true });
}

function applyGrant(grant) {
  if (!grant) return;
  for (const key of ["gem", "gold", "onyx", "blood", "friend", "stamina", "rumble"]) {
    if (grant[key]) state.curr[key] += grant[key];
  }
  if (grant.items) {
    for (const [id, count] of Object.entries(grant.items)) state.items[id] = (state.items[id] || 0) + count;
  }
}

function bump(id, amount = 1) {
  const quest = QUESTS.find((q) => q.id === id);
  const prog = state.q[id];
  if (!quest || !prog || prog.claimed) return;
  prog.prog = Math.min(quest.goal, prog.prog + amount);
}

function grantPull(card) {
  if (card.kind === "child") {
    if (state.owned[card.id]) {
      state.owned[card.id].dupes += 1;
      card.dup = true;
    } else if (Object.keys(state.owned).length >= state.capacity) {
      card.lost = true;
      state.curr.onyx += 10;
    } else {
      state.owned[card.id] = blankOwned(BY_ID[card.id]);
      card.isNew = true;
    }
    return;
  }
  if (card.grant) applyGrant(card.grant);
}

function clearRitual() {
  ritualTimers.forEach(clearTimeout);
  ritualTimers = [];
}

function later(fn, ms) {
  const timer = setTimeout(fn, state.settings.motion ? ms : Math.min(ms, 180));
  ritualTimers.push(timer);
}

function beginRitual(pulls, n, bannerId) {
  clearRitual();
  const best = Math.max(...pulls.map((p) => p.star || 1));
  state.ritual = { phase: "ring", pulls, best, n, bannerId, sealAt: 0 };
  tone(best >= 5 ? "seal" : best >= 3 ? "spark" : "ui", vol());
  render({ screen: false, overlay: true });
  const dur = best >= 4 ? 2100 : best === 3 ? 1100 : 650;
  later(stepRitual, dur);
}

function stepRitual() {
  const ritual = state.ritual;
  if (!ritual || ritual.phase === "grid") return;
  const fives = ritual.pulls.filter((p) => p.kind === "child" && p.star >= 5);
  if (ritual.phase === "ring" && ritual.sealAt < fives.length) {
    ritual.phase = "seal";
    tone("seal", vol());
    render({ screen: false, overlay: true });
    later(stepRitual, 900);
    return;
  }
  if (ritual.phase === "seal" && ritual.sealAt < fives.length - 1) {
    ritual.sealAt += 1;
    tone("seal", vol());
    render({ screen: false, overlay: true });
    later(stepRitual, 900);
    return;
  }
  ritual.phase = "grid";
  tone("reveal", vol());
  render({ screen: false, overlay: true });
}

function doSummon(bannerId, n, opts = {}) {
  if (state.ritual) return;
  const banner = BANNERS.find((b) => b.id === bannerId) || BANNERS[0];
  const count = opts.free || opts.ticket ? 1 : n;
  if (!opts.free && !opts.ticket && count === 10 && !banner.ten) {
    toast("这个池没有十连");
    return;
  }
  if (banner.id === "gold" && count === 10 && state.goldTens <= 0) {
    toast("今日金币十连已用完");
    return;
  }
  if (opts.free) {
    if (!state.freeSummon) { toast("今日免费单抽已用"); return; }
    state.freeSummon = false;
  } else if (opts.ticket) {
    if ((state.items.ticket || 0) < 1) { toast("没有召唤券"); return; }
    state.items.ticket -= 1;
  } else {
    const cost = count === 10 ? banner.ten : banner.one;
    if ((state.curr[banner.currency] || 0) < cost) {
      openModal("need", banner.currency);
      return;
    }
    state.curr[banner.currency] -= cost;
    if (banner.id === "gold" && count === 10) state.goldTens -= 1;
  }
  const pulls = rollPull(banner, count);
  pulls.forEach(grantPull);
  if (banner.kind !== "gear") state.pity += pulls.filter((p) => p.kind === "child").length;
  if (state.onAir && pulls.some((p) => p.kind === "child")) state.curr.gem += 5;
  bump("d-summon");
  beginRitual(pulls, count, banner.id);
}

function launch(fight) {
  if (fight.cost && state.curr.stamina < fight.cost) {
    openModal("need", "stamina");
    return;
  }
  if (fight.ticket && state.rumbleTicket < 1) {
    toast("擂台券不足");
    return;
  }
  if (fight.cost) state.curr.stamina -= fight.cost;
  if (fight.ticket) state.rumbleTicket -= 1;
  state.fight = fight;
  state.repeatLeft = null;
  push("battle");
}

function storyFight() {
  const stage = STAGE_BY_ID[current().arg];
  if (!stage) return;
  const hard = state.worldDiff === "hard";
  const mul = hard ? 1.65 : 1;
  const starKey = hard ? `${stage.id}:h` : stage.id;
  launch({
    title: `${stage.id} ${stage.name}`,
    cost: stage.cost,
    starKey,
    reward: stageReward(stage, hard, !state.stars[starKey]),
    enemies: buildEnemies(stage.id + (hard ? "h" : ""), enemyCount(stage), Math.round(stage.rec * mul)),
    time: 90,
    mode: "story",
    repeat: state.repeatOn,
    intro: "队长技已生效。圆槽满后点按放普通技能，向上滑放滑动技能。",
  });
}

function maxEnhance() {
  const owned = state.owned[state.focusId];
  if (!owned) return 0;
  const room = (levelCap(owned.star) - owned.level) * 80 - owned.exp;
  if (room <= 0) return 0;
  return Math.max(0, Math.min(Math.ceil(room / 100), state.items.jelly || 0, Math.floor(state.curr.gold / 400), 20));
}

function addExp(id, amount) {
  const owned = state.owned[id];
  if (!owned) return;
  owned.exp += amount;
  const cap = levelCap(owned.star);
  while (owned.level < cap && owned.exp >= 80) {
    owned.exp -= 80;
    owned.level += 1;
  }
  if (owned.level >= cap) owned.exp = 0;
}

function flashPanel(html) {
  const panel = document.querySelector("#panel");
  if (!panel) {
    render({ screen: true, overlay: false });
    return;
  }
  panel.innerHTML = html;
  panel.classList.remove("tabfade");
  void panel.offsetWidth;
  panel.classList.add("tabfade");
  scheduleSave();
}

const handlers = {
  tab(d) {
    if (state.ritual) return;
    state.tab = d.id;
    state.stack = [];
    state.sheet = null;
    state.modals = [];
    tone("ui", vol());
    render({ screen: true, anim: "fade" });
  },
  push(d) { push(d.id, d.arg); },
  pop() { pop(); },
  modal(d) {
    if (d.id === "pause") return;
    openModal(d.id, d.arg || null);
  },
  close() { closeModal(); },
  sheet(d) {
    if (d.id === "enhance") state.enhanceN = 1;
    if (d.id === "party") state.partyEdit = state.partyEdit || 0;
    state.sheet = { id: d.id, slot: d.slot || null };
    render({ screen: false, overlay: true });
  },
  "close-sheet"() {
    state.sheet = null;
    render({ screen: false, overlay: true });
  },
  "dismiss-note"() {
    state.seenNote = true;
    render({ screen: true, overlay: false });
  },
  "go-shop"(d) {
    state.modals = [];
    state.sheet = null;
    state.shopTab = d.id || "pack";
    if (current().id === "shop") render({ screen: true, overlay: true });
    else push("shop");
  },
  "go-room"() {
    state.modals = [];
    state.sheet = null;
    state.stack = [];
    state.tab = "room";
    state.roomTab = "daily";
    render({ screen: true, anim: "fade" });
  },
  "go-summon"() {
    state.modals = [];
    state.sheet = null;
    state.stack = [];
    state.tab = "summon";
    state.summonTab = "focus";
    render({ screen: true, anim: "fade" });
  },
  "open-child"(d) {
    state.focusId = d.id;
    state.childTab = "profile";
    push("detail", d.id);
  },
  "goto-child"(d) {
    state.modals = [];
    state.focusId = d.id;
    state.childTab = "profile";
    push("detail", d.id);
  },
  feature(d) {
    state.displayId = d.id;
    toast(`大厅展示换成了${BY_ID[d.id].name}`);
    render({ screen: true, overlay: false });
  },
  "filter-el"(d) {
    state.filter.element = d.id;
    render({ screen: true, overlay: false });
  },
  "filter-role"(d) {
    state.filter.role = d.id;
    state.sheet = null;
    render({ screen: true, overlay: true });
  },
  "sort-by"(d) {
    state.filter.sort = d.id;
    state.sheet = null;
    render({ screen: true, overlay: true });
  },
  "child-tab"(d) {
    state.childTab = d.id;
    flashPanel(detailPanel(state));
    document.querySelectorAll('[data-act="child-tab"]').forEach((b) => b.classList.toggle("on", b.dataset.id === d.id));
  },
  "item-tab"(d) {
    state.itemTab = d.id;
    render({ screen: true, overlay: false });
  },
  "room-tab"(d) {
    state.roomTab = d.id;
    flashPanel(roomPanel(state));
    document.querySelectorAll('[data-act="room-tab"]').forEach((b) => b.classList.toggle("on", b.dataset.id === d.id));
  },
  "shop-tab"(d) {
    state.shopTab = d.id;
    flashPanel(shopPanel(state));
    document.querySelectorAll('[data-act="shop-tab"]').forEach((b) => b.classList.toggle("on", b.dataset.id === d.id));
  },
  "summon-tab"(d) {
    state.summonTab = d.id;
    flashPanel(summonPanel(state));
    document.querySelectorAll('[data-act="summon-tab"]').forEach((b) => b.classList.toggle("on", b.dataset.id === d.id));
  },
  "world-diff"(d) {
    state.worldDiff = d.id;
    flashPanel(worldBody(state));
    document.querySelectorAll('[data-act="world-diff"]').forEach((b) => b.classList.toggle("on", b.dataset.id === d.id));
  },
  summon(d) { doSummon(state.summonTab, Number(d.n || 1)); },
  "free-summon"() { doSummon("focus", 1, { free: true }); },
  "skip-ritual"() {
    if (!state.ritual) return;
    clearRitual();
    state.ritual.phase = "grid";
    render({ screen: false, overlay: true });
  },
  "close-ritual"() {
    clearRitual();
    state.ritual = null;
    render({ screen: true, overlay: true });
  },
  "again-pull"() {
    if (!state.ritual) return;
    const { n, bannerId } = state.ritual;
    clearRitual();
    state.ritual = null;
    doSummon(bannerId, n);
  },
  "pity-ask"() { openModal("pity"); },
  "do-pity"(d) {
    if (state.pity < 100) { toast("潮缘还没满"); return; }
    const def = BY_ID[d.id];
    if (!def) return;
    state.pity = 0;
    const card = { kind: "child", id: def.id, name: def.name, star: def.baseStar, element: def.element, role: def.role };
    grantPull(card);
    state.modals = [];
    toast(card.dup ? `${def.name} 变成了重复` : `获得 ${def.name}`);
    render({ screen: true, overlay: true });
  },
  "toggle-onair"() {
    state.onAir = !state.onAir;
    render({ screen: current().id === "summon", overlay: true });
  },
  "set-display"() {
    state.displayId = state.focusId;
    toast("已设为大厅展示");
    render({ screen: false, overlay: false });
  },
  "toggle-lock"() {
    const owned = state.owned[state.focusId];
    if (!owned) return;
    owned.lock = !owned.lock;
    toast(owned.lock ? "已锁定，不会被当成素材" : "已解除锁定");
    render({ screen: true, overlay: false });
  },
  "set-skin"(d) {
    const owned = state.owned[state.focusId];
    if (!owned) return;
    if (owned.skin === d.id) { toast("已经是这套造型"); return; }
    owned.skin = d.id;
    bump("c-skin");
    toast("已更换造型");
    render({ screen: true, overlay: false });
  },
  "enhance-inc"() {
    state.enhanceN = Math.min(maxEnhance(), state.enhanceN + 1);
    render({ screen: false, overlay: true });
  },
  "enhance-dec"() {
    state.enhanceN = Math.max(1, state.enhanceN - 1);
    render({ screen: false, overlay: true });
  },
  "do-enhance"() {
    const owned = state.owned[state.focusId];
    const count = Math.min(state.enhanceN, maxEnhance());
    if (!owned || count < 1) { toast("材料或等级不够"); return; }
    state.items.jelly -= count;
    state.curr.gold -= count * 400;
    const before = owned.level;
    addExp(state.focusId, count * 100);
    state.sheet = null;
    toast(owned.level > before ? `升到了 ${owned.level} 级` : "经验增加了");
    render({ screen: true, overlay: true });
  },
  "goto-evolve"() {
    state.sheet = null;
    openModal("evolve");
  },
  "evolve-ask"() { openModal("evolve"); },
  "do-evolve"() {
    const def = BY_ID[state.focusId];
    const owned = state.owned[state.focusId];
    if (!def || !owned || owned.star >= 6 || owned.level < levelCap(owned.star)) { toast("还不能进化"); return; }
    const stone = `stone-${def.element}`;
    const need = owned.star;
    const gold = 5000 * owned.star;
    if ((state.items[stone] || 0) < need || (state.items.fodder || 0) < need || state.curr.gold < gold) {
      toast("材料不足");
      return;
    }
    state.items[stone] -= need;
    state.items.fodder -= need;
    state.curr.gold -= gold;
    owned.star += 1;
    state.modals = [];
    toast(`进化为 ${owned.star}★`);
    render({ screen: true, overlay: true });
  },
  "uncap-ask"() { openModal("uncap"); },
  "do-uncap"() {
    const owned = state.owned[state.focusId];
    if (!owned || owned.plus >= Math.min(6, owned.star) || owned.dupes < 1 || state.curr.gold < 8000) {
      toast("还不能突破");
      return;
    }
    owned.dupes -= 1;
    owned.plus += 1;
    state.curr.gold -= 8000;
    bump("c-uncap");
    state.modals = [];
    toast(`突破到 +${owned.plus}`);
    render({ screen: true, overlay: true });
  },
  "awaken-ask"() { openModal("awaken"); },
  "do-awaken"() {
    const owned = state.owned[state.focusId];
    const costs = [25, 40, 60, 90, 120];
    if (!owned || owned.awaken >= 5) return;
    const cost = costs[owned.awaken];
    if (state.curr.onyx < cost) { toast("玛瑙不足"); return; }
    state.curr.onyx -= cost;
    owned.awaken += 1;
    state.modals = [];
    toast("写下了一则手记");
    render({ screen: true, overlay: true });
  },
  "skill-ask"(d) { openModal("skill", d.id); },
  "do-skill"(d) {
    const owned = state.owned[state.focusId];
    const key = d.id;
    if (!owned || !owned.skills[key]) return;
    const cap = skillCap(owned.plus);
    const cost = 18 * owned.skills[key];
    if (owned.skills[key] >= cap || state.curr.onyx < cost) { toast("还不能升级"); return; }
    state.curr.onyx -= cost;
    owned.skills[key] += 1;
    state.modals.pop();
    toast("技能升级了");
    const panel = document.querySelector("#panel");
    if (panel && current().id === "detail") panel.innerHTML = detailPanel(state);
    render({ screen: false, overlay: true });
  },
  "do-equip"(d) {
    const owned = state.owned[state.focusId];
    const item = ITEM_BY_ID[d.id];
    if (!owned || !item || item.slot !== d.slot) return;
    const holderId = Object.keys(state.owned).find((id) => state.owned[id].equip?.[d.slot] === item.id);
    if ((state.items[item.id] || 0) < 1 && holderId !== state.focusId && !holderId) {
      toast("背包里没有这件装备");
      return;
    }
    if (holderId && holderId !== state.focusId) state.owned[holderId].equip[d.slot] = null;
    else if ((state.items[item.id] || 0) > 0) state.items[item.id] -= 1;
    else if (owned.equip[d.slot] === item.id) { toast("已经装备着"); return; }
    if (owned.equip[d.slot]) state.items[owned.equip[d.slot]] = (state.items[owned.equip[d.slot]] || 0) + 1;
    owned.equip[d.slot] = item.id;
    if (d.slot === "weapon") bump("c-equip");
    state.sheet = null;
    toast(`装备了${item.name}`);
    render({ screen: true, overlay: true });
  },
  "do-unequip"(d) {
    const owned = state.owned[state.focusId];
    const id = owned?.equip?.[d.slot];
    if (!id) return;
    owned.equip[d.slot] = null;
    state.items[id] = (state.items[id] || 0) + 1;
    state.sheet = null;
    toast("已卸下");
    render({ screen: true, overlay: true });
  },
  "open-item"(d) { openModal("item", d.id); },
  "use-item"(d) {
    if (d.id === "ticket") {
      if ((state.items.ticket || 0) < 1) { toast("没有召唤券"); return; }
      state.modals = [];
      doSummon("focus", 1, { ticket: true });
      return;
    }
    if (d.id === "potion") {
      if ((state.items.potion || 0) < 1) return;
      state.items.potion -= 1;
      state.curr.stamina += 30;
      toast("恢复了 30 体力");
      render({ screen: true, overlay: true });
    }
  },
  "claim-mail"(d) {
    const mail = state.mail.find((m) => m.id === d.id);
    if (!mail || mail.claimed) { toast("没有可领的附件"); return; }
    mail.claimed = true;
    applyGrant(mail.grant);
    toast("已领取");
    render({ screen: true, overlay: true });
  },
  "claim-all-mail"() {
    const pending = state.mail.filter((m) => !m.claimed);
    if (!pending.length) { toast("没有可领的邮件"); return; }
    for (const mail of pending) {
      mail.claimed = true;
      applyGrant(mail.grant);
    }
    toast(`领取了 ${pending.length} 封`);
    render({ screen: true, overlay: true });
  },
  "open-notice"(d) {
    state.flags.read[d.id] = true;
    openModal("notice-detail", d.id);
  },
  "claim-event"() {
    if (state.flags.eventClaimed) { toast("已经领过了"); return; }
    state.flags.eventClaimed = true;
    applyGrant({ gold: 2000, gem: 20 });
    toast("领到了活动补给");
    render({ screen: true, overlay: true });
  },
  "open-box"(d) {
    const key = d.id === "gem" ? "gemAt" : "goldAt";
    if (state.boxes[key] > Date.now()) { toast("还在冷却"); return; }
    if (d.id === "gem") applyGrant({ gem: 15 });
    else applyGrant({ gold: 5000 });
    state.boxes[key] = Date.now() + 20000;
    bump("d-box");
    openModal("loot", { title: d.id === "gem" ? "钻石箱" : "金币箱", text: d.id === "gem" ? "获得 15 钻石" : "获得 5,000 金币" });
    render({ screen: true, overlay: true });
  },
  "claim-quest"(d) {
    const quest = QUESTS.find((q) => q.id === d.id);
    const prog = state.q[d.id];
    if (!quest || !prog) return;
    if (quest.need && !state.q[quest.need]?.claimed) { toast("请先领取上一档"); return; }
    if (prog.claimed) { toast("已经领过了"); return; }
    if (prog.prog < quest.goal) { toast("还没完成"); return; }
    prog.claimed = true;
    applyGrant(quest.grant);
    toast("已领取");
    if (document.querySelector("#panel") && current().id === "room") flashPanel(roomPanel(state));
    render({ screen: current().id !== "room", overlay: false });
  },
  "buy-ask"(d) { openModal("buy", d.id); },
  "do-buy"(d) {
    const item = SHOP.find((s) => s.id === d.id);
    if (!item) return;
    if (item.daily && state.flags.freePack) { toast("今日已领取"); return; }
    if (item.look) {
      state.appearance = item.look;
      state.modals = [];
      toast("换好了大厅气色");
      render({ screen: true, overlay: true });
      return;
    }
    if (item.currency !== "free" && item.currency !== "sample" && item.cost) {
      if ((state.curr[item.currency] || 0) < item.cost) {
        openModal("need", item.currency);
        return;
      }
      state.curr[item.currency] -= item.cost;
    }
    if (item.daily) state.flags.freePack = true;
    applyGrant(item.grant);
    state.modals = [];
    toast("已放入样本背包");
    render({ screen: true, overlay: true });
  },
  "open-stage"(d) { push("prep", d.id); },
  "start-story"() { storyFight(); },
  "toggle-repeat"() {
    state.repeatOn = !state.repeatOn;
    render({ screen: true, overlay: false });
  },
  retry() {
    const fight = state.fight;
    if (!fight) return;
    state.repeatLeft = null;
    if (current().id === "result") state.stack.pop();
    launch(fight);
  },
  "cancel-repeat"() {
    state.repeatLeft = null;
    render({ screen: true, overlay: false });
  },
  "dungeon-go"(d) {
    const dungeon = DUNGEONS.find((x) => x.id === d.id);
    if (!dungeon) return;
    launch({
      title: dungeon.name,
      cost: dungeon.cost,
      reward: dungeon.reward,
      enemies: buildEnemies(dungeon.id, 3, dungeon.threat),
      time: 90,
      mode: "dungeon",
      intro: "地下城和主线用的是同一套战斗操作。",
    });
  },
  "maze-go"(d) {
    const floor = Number(d.i);
    if (floor > state.mazeFloor) { toast("上一层还没通过"); return; }
    const reward = { gold: 4000 + floor * 1000, items: { [floor === 1 ? "bow" : floor === 2 ? "lampmail" : "score"]: 1 } };
    launch({
      title: `地下迷宫 ${floor} 层`,
      cost: 0,
      maze: floor,
      reward,
      enemies: buildEnemies(`maze${floor}`, floor === 3 ? 5 : 3, 9000 + floor * 7000),
      time: 90,
      mode: "maze",
    });
  },
  "rumble-go"(d) {
    const opp = RUMBLE.find((r) => r.id === d.id);
    if (!opp) return;
    launch({
      title: `恶斗 · ${opp.name}`,
      ticket: true,
      reward: { rumble: 40, gold: 3000 },
      enemies: buildEnemies(opp.id, 5, opp.threat),
      time: 75,
      mode: "pvp",
    });
  },
  "rumble-shop"() {
    if (state.curr.rumble < 30) { toast("擂台币不足"); return; }
    state.curr.rumble -= 30;
    applyGrant({ items: { jelly: 4 } });
    toast("换到 4 个经验果");
    render({ screen: true, overlay: false });
  },
  "boss-go"() {
    launch({
      title: "世界首领",
      reward: {},
      enemies: buildEnemies("boss", 1, 62000),
      time: 45,
      mode: "boss",
      intro: "时间到也会按造成的伤害结算。",
    });
  },
  "raid-go"() {
    launch({
      title: "破袭战",
      reward: {},
      enemies: buildEnemies("raid", 3, 42000),
      time: 45,
      mode: "raid",
      intro: "时间到也会按造成的伤害结算。",
    });
  },
  "explore-go"(d) {
    if (state.explore && state.explore.until > Date.now()) { toast("已经有人在外面"); return; }
    state.explore = { id: d.id, until: Date.now() + 8000 };
    toast("出发了");
    render({ screen: true, overlay: false });
  },
  "explore-claim"() {
    if (!state.explore) return;
    if (state.explore.until > Date.now()) { toast("还没回来"); return; }
    applyGrant({ gold: 8000, items: { jelly: 2 } });
    addExp(state.explore.id, 160);
    state.explore = null;
    toast("探索回来了");
    render({ screen: true, overlay: false });
  },
  "send-friend"() {
    if (state.flags.sentFriends) { toast("今天已经送过"); return; }
    state.flags.sentFriends = true;
    state.curr.friend += 120;
    toast("送出了友情，并收到 120 点");
    render({ screen: true, overlay: false });
  },
  "set-support"(d) {
    state.supportId = d.id;
    state.sheet = null;
    toast(`助战换成了${FRIENDS.find((f) => f.id === d.id)?.name || ""}`);
    render({ screen: true, overlay: true });
  },
  "party-slot"(d) {
    state.partyEdit = Number(d.i);
    render({ screen: false, overlay: true });
  },
  "party-pick"(d) {
    if (state.party.includes(d.id)) { toast("已经在队伍里"); return; }
    state.party[state.partyEdit] = d.id;
    if (!state.party.includes(state.leader)) state.leader = d.id;
    render({ screen: true, overlay: true });
  },
  "set-leader"() {
    state.leader = state.party[state.partyEdit] || state.party[0];
    toast("队长已更换");
    render({ screen: true, overlay: true });
  },
  "set-look"(d) {
    state.appearance = d.id;
    toast("已更换大厅气色");
    render({ screen: true, overlay: true });
  },
  "star-ask"(d) { openModal("star", d.id); },
  "claim-stars"(d) {
    const stageIds = Object.values(STAGE_BY_ID).filter((s) => s.chapterId === d.id).map((s) => s.id);
    const count = stageIds.reduce((n, id) => n + (state.stars[id] || 0), 0);
    if (state.flags.starClaims[d.id]) { toast("已经领过了"); return; }
    if (count < 6) { toast(`还差 ${6 - count} 星`); return; }
    state.flags.starClaims[d.id] = true;
    applyGrant({ gem: 30 });
    toast("领到 30 钻石");
    render({ screen: true, overlay: true });
  },
  "codex-open"(d) { openModal("codex", d.id); },
  "do-refill"() {
    if (state.curr.gem < 50) { openModal("need", "gem"); return; }
    state.curr.gem -= 50;
    state.curr.stamina += 60;
    state.modals = [];
    toast("恢复了 60 体力");
    render({ screen: true, overlay: true });
  },
  "do-expand"() {
    if (state.capacity >= 80) { toast("栏位已满"); return; }
    if (state.curr.gem < 100) { openModal("need", "gem"); return; }
    state.curr.gem -= 100;
    state.capacity += 5;
    state.modals = [];
    toast(`栏位变为 ${state.capacity}`);
    render({ screen: true, overlay: true });
  },
  "reset-ask"() { openModal("reset"); },
  "do-reset"() {
    clearRitual();
    if (currentBattle) currentBattle.destroy();
    currentBattle = null;
    localStorage.removeItem(KEY);
    const next = createState();
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, next);
    mountedKey = "";
    toast("样本已重置");
    render({ screen: true, anim: "fade" });
  },
  redeem() {
    const input = document.getElementById("coupon");
    const code = input?.value.trim();
    if (!code) { toast("先写一个序列号"); return; }
    if (input) input.value = "";
    toast("样本不核销序列号");
  },
  "cycle-rank"() {
    const index = Math.max(0, RANKS.indexOf(state.rank));
    state.rank = RANKS[(index + 1) % RANKS.length];
    toast(state.rank);
    render({ screen: false, overlay: true });
  },
  "set-quality"(d) {
    state.settings.quality = d.id;
    render({ screen: false, overlay: true });
  },
  "toggle-motion"() {
    state.settings.motion = !state.settings.motion;
    render({ screen: false, overlay: true });
  },
  "toggle-metro"() {
    state.settings.metro = !state.settings.metro;
    render({ screen: false, overlay: true });
  },
  "cycle-speed"() {
    if (!currentBattle) return;
    currentBattle.cycleSpeed();
    state.settings.battleSpeed = currentBattle.speed;
    scheduleSave();
  },
  "cycle-auto"() { currentBattle?.cycleAuto(); },
  "pause-battle"() {
    if (!currentBattle) return;
    currentBattle.pause();
    openModal("pause", currentBattle.snapshot());
  },
  "do-retreat"() {
    state.modals = [];
    render({ screen: false, overlay: true });
    currentBattle?.finish("已撤退，体力不返还。");
  },
  drive() { currentBattle?.startDrive(); },
  fever() { currentBattle?.startFever(); },
  judge() { currentBattle?.resolveJudge(); },
};

function handle(act, dataset) {
  const fn = handlers[act];
  if (!fn) {
    console.warn("unknown act", act);
    return;
  }
  fn(dataset);
}

bezel.addEventListener("click", (event) => {
  if (ignoreClick) {
    ignoreClick = false;
    return;
  }
  const target = event.target.closest("[data-act]");
  if (!target || !bezel.contains(target)) return;
  handle(target.dataset.act, target.dataset);
});

bezel.addEventListener("input", (event) => {
  if (event.target.id !== "vol") return;
  state.settings.volume = Number(event.target.value);
  state.settings.sound = state.settings.volume > 0;
  scheduleSave();
});

let swipe = null;
bezel.addEventListener("pointerdown", (event) => {
  const card = event.target.closest("[data-swipe='banner']");
  if (!card) return;
  swipe = { x: event.clientX, y: event.clientY };
});
bezel.addEventListener("pointerup", (event) => {
  if (!swipe) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
  ignoreClick = true;
  setTimeout(() => { ignoreClick = false; }, 50);
  const index = BANNERS.findIndex((b) => b.id === state.summonTab);
  const next = BANNERS[(index + (dx < 0 ? 1 : BANNERS.length - 1)) % BANNERS.length];
  handlers["summon-tab"]({ id: next.id });
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (state.ritual) { handlers["skip-ritual"](); return; }
  if (state.modals.length) { closeModal(); return; }
  if (state.sheet) { handlers["close-sheet"](); return; }
  if (state.stack.length && current().id !== "battle") pop();
});

setInterval(() => {
  if (state.curr.stamina < state.curr.staminaMax) {
    state._stam = (state._stam || 0) + 1;
    const label = document.querySelector("[data-stam-timer]");
    if (label) label.textContent = clock(Math.max(0, 300 - state._stam));
    if (state._stam >= 300) {
      state._stam = 0;
      state.curr.stamina += 1;
      render({ screen: false, overlay: false });
    }
  }
  document.querySelectorAll("[data-box-wait]").forEach((el) => {
    const left = Math.ceil((Number(el.dataset.boxWait) - Date.now()) / 1000);
    el.textContent = left > 0 ? `冷却 ${clock(left)}` : "可以打开";
  });
  const explore = document.querySelector("[data-explore-left]");
  if (explore && state.explore) {
    const left = Math.ceil((state.explore.until - Date.now()) / 1000);
    explore.textContent = left > 0 ? `${left} 秒` : "可领取";
  }
  if (current().id === "result" && state.repeatLeft != null && !state.modals.length) {
    const node = document.querySelector("[data-repeat-count]");
    if (node) node.textContent = String(state.repeatLeft);
    state.repeatLeft -= 1;
    if (state.repeatLeft < 0) {
      state.repeatLeft = null;
      handlers.retry();
    }
  }
}, 1000);

render({ screen: true, anim: "fade" });
