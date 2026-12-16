import { BEATS, ELEMENTS, ROLES } from "./data.js";
import { clock, crest, portrait } from "./ui.js";

const TAP_MUL = 1.35;
const SLIDE_MUL = 2.15;
const DRIVE_MUL = 3.2;
const BASIC_MUL = 0.34;
const GRADE_MUL = { PERFECT: 1.5, GREAT: 1.2, GOOD: 1, BAD: 0.8 };
const GRADE_FEVER = { PERFECT: 40, GREAT: 30, GOOD: 15, BAD: 8 };

function elementMul(from, to) {
  if (BEATS[from] === to) return 1.25;
  if (BEATS[to] === from) return 0.85;
  return 1;
}

function mitigation(def) {
  return 100 / (100 + def * 0.35);
}

export function attachBattle(host, config, hooks) {
  const allies = config.allies.map((a, i) => ({
    ...a,
    gauge: [100, 58, 74, 36, 86][i] ?? 40,
    slideCd: 0,
    atkCd: 0.6 + i * 0.15,
    alive: true,
    shield: 0,
    fullFor: 0,
    buffAtk: 1,
    buffUntil: 0,
  }));
  const enemies = config.enemies.map((e) => ({ ...e, hp: e.maxHp, alive: true, atkCd: 1.2, defDown: 1 }));
  const battle = {
    host,
    allies,
    enemies,
    support: config.support ? { ...config.support, used: false } : null,
    title: config.title,
    mode: config.mode,
    timeLeft: config.time || 90,
    timeMax: config.time || 90,
    speed: config.speed || 1,
    autoMode: 0,
    drive: 8,
    fever: 0,
    feverLeft: 0,
    feverReady: false,
    judging: false,
    judgeT: 0,
    driveUnit: 0,
    paused: false,
    ended: false,
    dead: false,
    held: -1,
    down: null,
    castLock: 0,
    damage: 0,
    log: config.intro || "基本攻击会自动打出。点按是普通技能，上滑是滑动技能。",
    orderKey: "",
    autoJudge: 0,
    hooks,
  };

  host.innerHTML = `
    <section class="battle">
      <header class="bhud">
        <button type="button" class="hud-btn" data-act="cycle-speed" id="b-speed">×${battle.speed}</button>
        <div class="etime">
          <b>${escapeHtml(config.title)}</b>
          <span id="b-time">${clock(battle.timeLeft)}</span>
          <div class="hpbar enemy"><i id="b-ehp"></i></div>
        </div>
        <button type="button" class="hud-btn" data-act="cycle-auto" id="b-auto">手动</button>
        <button type="button" class="hud-btn ghost" data-act="pause-battle">暂停</button>
      </header>
      <div class="order" id="b-order" aria-label="就绪序"></div>
      <div class="field">
        <div class="enemy-row" id="b-enemies"></div>
        <div class="ally-row" id="b-allies"></div>
        <div class="tide-line"></div>
        <p class="combat-log" id="b-log"></p>
        <div class="fx" id="b-fx"></div>
      </div>
      <footer class="bfoot">
        <div class="meters">
          <div class="meter"><span>驱动 <b id="b-drive">0%</b></span><div class="bar"><i id="b-drivebar"></i></div></div>
          <div class="meter"><span>狂热 <b id="b-fever">0%</b></span><div class="bar fever"><i id="b-feverbar"></i></div></div>
          <div class="meter allym"><span>我方</span><div class="bar ally"><i id="b-ahp"></i></div></div>
        </div>
        <div class="skills" id="b-skills"></div>
        <div class="battle-actions">
          <button type="button" class="drive-go" data-act="drive" id="b-drivebtn" hidden>驱动</button>
          <button type="button" class="fever-go" data-act="fever" id="b-feverbtn" hidden>进入狂热</button>
        </div>
      </footer>
      <div class="judge" id="b-judge" hidden>
        <p>拨动潮尺，在中央停下</p>
        <div class="track"><i class="zone great"></i><i class="zone perfect"></i><i class="needle" id="b-needle"></i></div>
        <button type="button" class="primary" data-act="judge">判定</button>
      </div>
    </section>`;

  const q = (sel) => host.querySelector(sel);
  const nodes = {
    time: q("#b-time"),
    ehp: q("#b-ehp"),
    ahp: q("#b-ahp"),
    drive: q("#b-drive"),
    drivebar: q("#b-drivebar"),
    fever: q("#b-fever"),
    feverbar: q("#b-feverbar"),
    speed: q("#b-speed"),
    auto: q("#b-auto"),
    order: q("#b-order"),
    enemies: q("#b-enemies"),
    allies: q("#b-allies"),
    skills: q("#b-skills"),
    log: q("#b-log"),
    fx: q("#b-fx"),
    driveBtn: q("#b-drivebtn"),
    feverBtn: q("#b-feverbtn"),
    judge: q("#b-judge"),
    needle: q("#b-needle"),
  };

  nodes.enemies.innerHTML = displayOrder(enemies).map((e) => enemyNode(e)).join("");
  nodes.skills.innerHTML = allies.map((a, i) => skillNode(a, i)).join("");

  function paintSkill(a, i) {
    const el = nodes.skills.children[i];
    if (!el) return;
    el.style.setProperty("--g", String(Math.max(0, Math.min(100, a.gauge))));
    el.classList.toggle("ready", a.alive && a.gauge >= 100 && a.slideCd <= 0 && battle.feverLeft <= 0);
    el.classList.toggle("cool", a.slideCd > 0);
    el.classList.toggle("down", !a.alive);
    el.classList.toggle("crit", a.critUntil && performance.now() < a.critUntil && a.gauge >= 100);
    const cd = el.querySelector(".cd");
    if (cd) cd.textContent = a.slideCd > 0 ? a.slideCd.toFixed(1) : "";
    const hp = el.querySelector(".mini");
    if (hp) hp.style.setProperty("--p", String(a.alive ? (a.hp / a.maxHp) * 100 : 0));
  }

  function paint() {
    const ehp = sum(enemies, "hp");
    const emax = sum(enemies, "maxHp");
    const ahp = sum(allies, "hp");
    const amax = sum(allies, "maxHp");
    nodes.time.textContent = clock(battle.timeLeft);
    nodes.ehp.style.width = `${emax ? (ehp / emax) * 100 : 0}%`;
    nodes.ahp.style.width = `${amax ? (ahp / amax) * 100 : 0}%`;
    nodes.drive.textContent = `${Math.floor(battle.drive)}%`;
    nodes.drivebar.style.width = `${battle.drive}%`;
    nodes.fever.textContent = `${Math.floor(battle.fever)}%`;
    nodes.feverbar.style.width = `${battle.fever}%`;
    nodes.speed.textContent = `×${battle.speed}`;
    nodes.auto.textContent = ["手动", "半自动", "全自动"][battle.autoMode];
    nodes.driveBtn.hidden = battle.drive < 100 || battle.judging || battle.feverLeft > 0;
    nodes.feverBtn.hidden = !battle.feverReady || battle.feverLeft > 0;
    nodes.judge.hidden = !battle.judging;
    nodes.log.textContent = battle.log;
    if (battle.judging) {
      const p = needlePos(battle);
      nodes.needle.style.left = `${p * 100}%`;
    }
    allies.forEach(paintSkill);
    [...nodes.enemies.children].forEach((el) => {
      const enemy = enemies.find((e) => e.id === el.dataset.id);
      if (!enemy) return;
      el.classList.toggle("down", !enemy.alive);
      const bar = el.querySelector("i");
      if (bar) bar.style.width = `${enemy.alive ? (enemy.hp / enemy.maxHp) * 100 : 0}%`;
    });
    const allyKey = allies.map((a) => `${a.id}:${a.alive ? 1 : 0}`).join("|");
    if (allyKey !== battle.allyKey) {
      battle.allyKey = allyKey;
      nodes.allies.innerHTML = allies.map((a) => `<div class="stand ${a.alive ? "" : "down"}" data-id="${escapeHtml(a.id)}">${faceOf(a)}</div>`).join("");
    }
    host.querySelector(".battle")?.classList.toggle("fever-on", battle.feverLeft > 0);
    const order = readyOrder();
    const key = order.map((u) => u.key).join("|");
    if (key !== battle.orderKey) {
      battle.orderKey = key;
      nodes.order.innerHTML = `<span>就绪序</span>${order.slice(0, 8).map((u) => `<i class="${u.side}" title="${escapeHtml(u.name)}">${escapeHtml(u.name.slice(0, 1))}</i>`).join("")}`;
    }
  }

  function readyOrder() {
    const rows = [];
    for (const a of allies) {
      if (!a.alive) continue;
      const t = a.slideCd > 0 ? a.slideCd + 100 / a.regen : (100 - a.gauge) / a.regen;
      rows.push({ key: a.id, name: a.name, side: "ally", t });
    }
    for (const e of enemies) {
      if (!e.alive) continue;
      const regen = 12 + e.agi / 20;
      rows.push({ key: e.id, name: e.name, side: "enemy", t: (100 - e.gauge) / regen });
    }
    rows.sort((a, b) => a.t - b.t);
    return rows;
  }

  function frame(now) {
    if (battle.dead) return;
    const dt = Math.min(0.05, (now - (battle.last || now)) / 1000) * battle.speed;
    battle.last = now;
    if (!battle.paused && !battle.ended) step(dt);
    if (battle.dead) return;
    paint();
    if (battle.pending) {
      const result = battle.pending;
      battle.pending = null;
      hooks.onFinish?.(result);
      return;
    }
    battle.raf = requestAnimationFrame(frame);
  }
  battle.last = performance.now();
  battle.raf = requestAnimationFrame(frame);

  function step(dt) {
    if (battle.judging || battle.castLock > 0) {
      if (battle.castLock > 0) battle.castLock = Math.max(0, battle.castLock - dt);
      return;
    }
    if (battle.feverLeft > 0) {
      battle.feverLeft -= dt;
      if (battle.autoMode === 2 && battle.held < 0) {
        const pick = allies.findIndex((a) => a.alive && a.role === "atk");
        battle.held = pick >= 0 ? pick : allies.findIndex((a) => a.alive);
      }
      if (battle.held >= 0) feverHit(battle.held, dt);
      if (battle.feverLeft <= 0) {
        battle.held = -1;
        battle.log = "狂热结束";
      }
      checkEnd();
      return;
    }
    battle.timeLeft -= dt;
    for (const a of allies) {
      if (!a.alive) continue;
      if (a.buffUntil > 0) {
        a.buffUntil -= dt;
        if (a.buffUntil <= 0) a.buffAtk = 1;
      }
      if (a.slideCd > 0) a.slideCd = Math.max(0, a.slideCd - dt);
      else a.gauge = Math.min(100, a.gauge + a.regen * dt);
      if (a.gauge >= 100) a.fullFor += dt;
      else a.fullFor = 0;
      a.atkCd -= dt;
      if (a.atkCd <= 0) {
        basic(a);
        a.atkCd = 1.7;
      }
    }
      maybeCritWindow(dt);
    for (const e of enemies) {
      if (!e.alive) continue;
      e.gauge = Math.min(100, e.gauge + (12 + e.agi / 20) * dt);
      e.atkCd -= dt;
      if (e.atkCd <= 0 && e.gauge >= 100) {
        enemyStrike(e);
        e.gauge = 0;
        e.atkCd = 2.3;
      }
    }
    autoPlay(dt);
    if (battle.drive >= 100 && battle.autoMode === 2 && !battle.judging) startDrive(true);
    checkEnd();
  }

  function maybeCritWindow(dt) {
    battle.critAcc = (battle.critAcc || 0) + dt;
    if (battle.critAcc < 6) return;
    battle.critAcc = 0;
    const pool = allies.filter((a) => a.alive && a.gauge > 72 && a.slideCd <= 0);
    if (!pool.length) return;
    const unit = pool[Math.floor(Math.random() * pool.length)];
    unit.critUntil = performance.now() + 1200;
  }

  function livingEnemies() {
    return enemies.filter((e) => e.alive);
  }
  function livingAllies() {
    return allies.filter((a) => a.alive);
  }

  function strikeEnemy(source, mul, label, quiet = false) {
    const pool = livingEnemies();
    if (!pool.length) return 0;
    const target = pool[Math.floor(Math.random() * pool.length)];
    let amount = source.atk * source.buffAtk * mul * mitigation(target.def * target.defDown) * elementMul(source.element, target.element);
    const crit = Math.random() * 100 < source.crit;
    if (crit) amount *= 1.7;
    if (source.critUntil && performance.now() < source.critUntil) amount *= 1.8;
    amount = Math.max(1, Math.round(amount));
    target.hp -= amount;
    battle.damage += amount;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
    }
    const foe = nodes.enemies.querySelector(`[data-id="${CSS.escape(target.id)}"]`);
    floater((crit ? "要害 " : "") + amount, crit ? "crit" : "hit", foe);
    fxHit(source, target, !quiet);
    if (!quiet) {
      battle.log = `${source.name} · ${label}${crit ? " · 要害" : ""}`;
      banner(label);
      hooks.onCast?.();
    }
    return amount;
  }

  function basic(a) {
    strikeEnemy(a, BASIC_MUL, "攻击", true);
    battle.drive = Math.min(100, battle.drive + 2);
  }

  function healTarget(source, mul) {
    const pool = livingAllies().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    if (!pool.length) return;
    const target = pool[0];
    const amount = Math.round(source.atk * mul);
    target.hp = Math.min(target.maxHp, target.hp + amount);
    floater("+" + amount, "heal", nodes.allies?.querySelector(`[data-id="${CSS.escape(target.id)}"]`));
    flashStand(target.id, "mend");
    hooks.onHeal?.();
    battle.log = `${source.name} 治疗 ${target.name}`;
    banner(source.tapName);
  }

  function applySkill(unit, kind) {
    if (!unit.alive || battle.feverLeft > 0 || battle.judging) return false;
    if (unit.gauge < 100 || unit.slideCd > 0) {
      shake(allies.indexOf(unit));
      battle.log = "技能槽未满";
      return false;
    }
    const slide = kind === "slide";
    const mul = slide ? SLIDE_MUL : TAP_MUL;
    if (unit.role === "heal") healTarget(unit, slide ? 1.7 : 1.15);
    else if (unit.role === "def") {
      unit.shield += Math.round(unit.def * (slide ? 1.4 : 0.8));
      strikeEnemy(unit, mul * 0.45, slide ? unit.slideName : unit.tapName);
      battle.log = `${unit.name} 展开护盾`;
    } else if (unit.role === "sup") {
      const friends = livingAllies();
      for (const f of friends) {
        f.buffAtk = Math.max(f.buffAtk, slide ? 1.25 : 1.12);
        f.buffUntil = slide ? 8 : 5;
      }
      battle.log = `${unit.name} 强化了全队`;
      banner(slide ? unit.slideName : unit.tapName);
    } else if (unit.role === "deb") {
      for (const e of livingEnemies()) e.defDown = slide ? 0.72 : 0.85;
      strikeEnemy(unit, mul * 0.85, slide ? unit.slideName : unit.tapName);
    } else {
      strikeEnemy(unit, mul, slide ? unit.slideName : unit.tapName);
    }
    unit.gauge = 0;
    unit.fullFor = 0;
    unit.critUntil = 0;
    if (slide) unit.slideCd = unit.role === "def" || unit.role === "sup" ? 6.5 : 8;
    battle.drive = Math.min(100, battle.drive + (slide ? 10 : 6));
    battle.castLock = 0.28;
    return true;
  }

  function autoPlay() {
    if (!battle.autoMode) return;
    for (const unit of allies) {
      if (!unit.alive || unit.gauge < 100 || unit.slideCd > 0) continue;
      const critNow = unit.critUntil && performance.now() < unit.critUntil;
      if (!critNow && unit.fullFor < 0.45) continue;
      const kind = pickAutoKind(unit);
      applySkill(unit, kind);
      return;
    }
  }

  function pickAutoKind(unit) {
    if (unit.role === "heal") {
      const hurt = livingAllies().some((a) => a.hp / a.maxHp < 0.72);
      return hurt ? "tap" : "slide";
    }
    if (unit.role === "def" && unit.shield > unit.def) return "tap";
    return "slide";
  }

  function enemyStrike(enemy) {
    const pool = livingAllies();
    if (!pool.length) return;
    const target = pool[Math.floor(Math.random() * pool.length)];
    let amount = Math.max(1, Math.round(enemy.atk * mitigation(target.def) * elementMul(enemy.element, target.element)));
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, amount);
      target.shield -= absorbed;
      amount -= absorbed;
    }
    target.hp -= amount;
    battle.drive = Math.min(100, battle.drive + 3);
    floater(String(amount), "hurt", nodes.allies?.querySelector(`[data-id="${CSS.escape(target.id)}"]`));
    flashStand(target.id, "hurt");
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      trySupport(target);
    }
  }

  function trySupport(deadUnit) {
    if (!battle.support || battle.support.used) return;
    const idx = allies.indexOf(deadUnit);
    if (idx < 0) return;
    battle.support.used = true;
    const s = battle.support;
    allies[idx] = {
      ...deadUnit,
      id: s.id,
      name: s.name,
      role: s.role,
      element: s.element,
      skin: "base",
      hp: s.hp,
      maxHp: s.hp,
      atk: s.atk,
      def: s.def,
      agi: s.agi,
      crit: s.crit,
      tapName: s.tapName,
      slideName: s.slideName,
      driveName: s.driveName,
      regen: s.regen,
      gauge: 100,
      slideCd: 0,
      atkCd: 0.8,
      alive: true,
      shield: 0,
      fullFor: 0,
      buffAtk: 1,
      buffUntil: 0,
    };
    const el = nodes.skills.children[idx];
    if (el) el.outerHTML = skillNode(allies[idx], idx);
    battle.log = `助战加入 · ${s.name}`;
    banner("助战 · " + s.name);
  }

  function startDrive(auto) {
    if (battle.drive < 100 || battle.judging || battle.feverLeft > 0) return;
    const pool = livingAllies();
    if (!pool.length) return;
    const unit = pool.slice().sort((a, b) => b.atk - a.atk)[0];
    battle.driveUnit = allies.indexOf(unit);
    battle.judging = true;
    battle.judgeT = 0;
    battle.log = `${unit.name} 准备驱动`;
    clearTimeout(battle.autoJudge);
    if (auto) battle.autoJudge = setTimeout(() => resolveJudge(0.4), 460);
  }

  function resolveJudge(forced) {
    if (!battle.judging || battle.ended) return;
    clearTimeout(battle.autoJudge);
    const pos = forced == null ? needlePos(battle) : forced;
    const grade = gradeOf(pos);
    const unit = allies[battle.driveUnit];
    battle.judging = false;
    battle.drive = 0;
    battle.fever = Math.min(100, battle.fever + GRADE_FEVER[grade]);
    if (unit?.alive) {
      if (unit.role === "heal") healTarget(unit, 2.4 * GRADE_MUL[grade]);
      else if (unit.role === "sup") {
        for (const f of livingAllies()) {
          f.buffAtk = Math.max(f.buffAtk, 1.18 * GRADE_MUL[grade]);
          f.buffUntil = 9;
        }
      } else if (unit.role === "def") {
        for (const f of livingAllies()) f.shield += Math.round(unit.def * GRADE_MUL[grade]);
      } else {
        const hits = Math.min(livingEnemies().length, unit.role === "atk" ? 3 : 2);
        for (let i = 0; i < hits; i++) strikeEnemy(unit, DRIVE_MUL * GRADE_MUL[grade] * 0.72, unit.driveName, true);
      }
      banner(`${unit.driveName} · ${grade}`);
      hooks.onCast?.();
    }
    battle.log = `驱动 ${grade}`;
    floater(grade, "grade");
    const stage = host.querySelector(".battle");
    if (stage) {
      stage.classList.remove("flash");
      void stage.offsetWidth;
      stage.classList.add("flash");
    }
    if (battle.fever >= 100) {
      battle.feverReady = true;
      if (battle.autoMode === 2) startFever();
      else battle.log = "狂热已满。半自动不会自动进入。";
    }
    checkEnd();
  }

  function startFever() {
    if (!battle.feverReady && battle.fever < 100) return;
    battle.fever = 0;
    battle.feverReady = false;
    battle.feverLeft = 6;
    battle.log = "狂热时刻 · 按住孩子";
    banner("狂热时刻");
  }

  let feverAcc = 0;
  function feverHit(index, dt) {
    feverAcc += dt;
    const unit = allies[index];
    if (!unit?.alive) return;
      while (feverAcc > 0.09) {
        feverAcc -= 0.09;
        strikeEnemy(unit, 0.55, "狂热", true);
      }
  }

  function checkEnd() {
    if (battle.ended) return;
    const enemiesDead = livingEnemies().length === 0;
    const alliesDead = livingAllies().length === 0;
    const timeout = battle.timeLeft <= 0;
    if (!enemiesDead && !alliesDead && !timeout) return;
    let outcome = "lose";
    if (enemiesDead) outcome = "win";
    else if (battle.mode === "boss" || battle.mode === "raid") outcome = "settle";
    else outcome = "lose";
    const ratio = battle.timeLeft / battle.timeMax;
    const stars = outcome === "win" ? (ratio > 0.5 ? 3 : ratio > 0.22 ? 2 : 1) : 0;
    battle.ended = true;
    const reason = enemiesDead ? "清空了敌方生命。" : timeout ? "时间到了。" : "我方无法继续战斗。";
    battle.pending = {
      outcome,
      stars,
      damage: battle.damage,
      reason,
      timeLeft: Math.max(0, battle.timeLeft),
    };
  }

  function floater(text, cls, anchor) {
    const d = document.createElement("span");
    d.className = `floater ${cls}`;
    d.textContent = text;
    const field = nodes.fx.getBoundingClientRect();
    const box = anchor?.getBoundingClientRect();
    if (box && field.width) {
      d.style.left = `${Math.max(8, box.left - field.left + box.width * 0.15)}px`;
      d.style.top = `${Math.max(8, box.top - field.top)}px`;
    } else {
      d.style.left = "46%";
      d.style.top = "28%";
    }
    nodes.fx.appendChild(d);
    while (nodes.fx.children.length > 6) nodes.fx.firstChild.remove();
    setTimeout(() => d.remove(), 700);
  }

  function banner(text) {
    const d = document.createElement("div");
    d.className = "skill-banner";
    d.textContent = text;
    host.querySelector(".battle").appendChild(d);
    setTimeout(() => d.remove(), 680);
  }

  function flashStand(id, cls) {
    const ally = nodes.allies?.querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (!ally) return;
    ally.classList.remove(cls);
    void ally.offsetWidth;
    ally.classList.add(cls);
  }

  function fxHit(source, target, big) {
    if (big) flashStand(source.id, "lunge");
    const foe = nodes.enemies.querySelector(`[data-id="${CSS.escape(target.id)}"]`);
    if (!foe) return;
    foe.classList.remove("hit");
    void foe.offsetWidth;
    foe.classList.add("hit");
    if (!big) return;
    const burst = document.createElement("i");
    burst.className = `burst el-${source.element || "light"}`;
    foe.appendChild(burst);
    setTimeout(() => burst.remove(), 420);
    hooks.onHit?.();
  }

  function shake(index) {
    const el = nodes.skills.children[index];
    if (!el) return;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }

  host.addEventListener("pointerdown", (e) => {
    const sk = e.target.closest(".sk");
    if (!sk) return;
    e.preventDefault();
    battle.down = { i: Number(sk.dataset.i), y: e.clientY };
    if (battle.feverLeft > 0) battle.held = battle.down.i;
  });
  host.addEventListener("pointerup", (e) => {
    const start = battle.down;
    if (battle.feverLeft > 0) {
      battle.held = -1;
      battle.down = null;
      return;
    }
    battle.down = null;
    if (!start) return;
    const dy = start.y - e.clientY;
    applySkill(allies[start.i], dy > 36 ? "slide" : "tap");
  });
  host.addEventListener("pointercancel", () => {
    battle.held = -1;
    battle.down = null;
  });

  paint();

  return {
    get speed() { return battle.speed; },
    get paused() { return battle.paused; },
    cycleSpeed() {
      battle.speed = battle.speed >= 3 ? 1 : battle.speed + 1;
    },
    cycleAuto() {
      battle.autoMode = (battle.autoMode + 1) % 3;
      battle.log = ["改为手动。", "半自动：会放普通和滑动，不放驱动与狂热。", "全自动：连驱动和狂热一起处理。"][battle.autoMode];
    },
    pause() { battle.paused = true; },
    resume() { battle.paused = false; battle.last = performance.now(); },
    startDrive() { startDrive(false); },
    resolveJudge() { resolveJudge(null); },
    startFever() { startFever(); },
    snapshot() {
      return {
        title: battle.title,
        timeLeft: battle.timeLeft,
        drive: battle.drive,
        fever: battle.fever,
        allies: allies.map((a) => ({ name: a.name, hp: a.hp, maxHp: a.maxHp, alive: a.alive, shield: a.shield, role: ROLES[a.role]?.zh || "" })),
        enemies: enemies.map((e) => ({ name: e.name, hp: e.hp, maxHp: e.maxHp, alive: e.alive, element: ELEMENTS[e.element]?.zh || "" })),
      };
    },
    finish(reason) {
      if (battle.ended) return;
      battle.ended = true;
      battle.paused = false;
      battle.pending = { outcome: "lose", stars: 0, damage: battle.damage, reason, timeLeft: battle.timeLeft };
    },
    destroy() {
      if (battle.dead) return;
      battle.dead = true;
      cancelAnimationFrame(battle.raf);
      clearTimeout(battle.autoJudge);
    },
  };
}

function sum(list, key) {
  return list.reduce((n, u) => n + (u.alive || key === "maxHp" ? u[key] : 0), 0);
}

function displayOrder(list) {
  if (list.length === 5) return [3, 1, 0, 2, 4].map((i) => list[i]);
  if (list.length === 3) return [1, 0, 2].map((i) => list[i]);
  return list;
}

function needlePos(battle) {
  return 0.5 + 0.48 * Math.sin(battle.judgeT * 2.4 + performance.now() / 280);
}

function gradeOf(p) {
  const d = Math.abs(p - 0.5);
  if (d < 0.045) return "PERFECT";
  if (d < 0.11) return "GREAT";
  if (d < 0.22) return "GOOD";
  return "BAD";
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function enemyNode(e) {
  const color = ELEMENTS[e.element]?.color || "#ccc";
  return `<div class="enemy" data-id="${escapeHtml(e.id)}">${crest(e.id, color, 54)}<b>${escapeHtml(e.name)}</b><div class="hpbar thin"><i></i></div></div>`;
}

function faceOf(unit) {
  if (/^[a-z]+$/.test(unit.id)) return portrait(unit.id, unit.skin || "base");
  const color = ELEMENTS[unit.element]?.color || "#ccc";
  return crest(unit.id, color, 48, unit.skin);
}

function skillNode(a, i) {
  return `<button type="button" class="sk" data-i="${i}" style="--g:0" aria-label="${escapeHtml(a.name)}">
    <span class="dial"></span>
    <span class="face">${faceOf(a)}</span>
    <span class="cd"></span>
    <em>${escapeHtml(a.name)}</em>
    <span class="mini"></span>
  </button>`;
}
