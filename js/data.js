import { hash } from "./ui.js";

export const ELEMENTS = {
  fire: { id: "fire", zh: "火", color: "#e07048" },
  water: { id: "water", zh: "水", color: "#4c8fd4" },
  wood: { id: "wood", zh: "木", color: "#6a9a52" },
  light: { id: "light", zh: "光", color: "#e2c15a" },
  dark: { id: "dark", zh: "暗", color: "#8a6bb5" },
};

export const ROLES = {
  atk: { id: "atk", zh: "攻击" },
  def: { id: "def", zh: "防御" },
  sup: { id: "sup", zh: "辅助" },
  deb: { id: "deb", zh: "拘束" },
  heal: { id: "heal", zh: "回复" },
};

export const BEATS = { water: "fire", fire: "wood", wood: "water", light: "dark", dark: "light" };

const ROLE_TEXT = {
  atk: ["我方攻击提高。", "对一名敌人造成伤害。", "造成较高伤害，随后进入冷却。", "依判定对敌人造成大额伤害。"],
  def: ["我方防御提高。", "获得护盾并造成少量伤害。", "获得更厚的护盾，随后进入冷却。", "依判定展开团队护盾。"],
  sup: ["我方速度提高。", "短暂提高一名同伴的攻击。", "提高全队攻击，随后进入冷却。", "依判定大幅提高全队攻击。"],
  deb: ["我方异常命中提高。", "降低一名敌人的防御。", "降低多名敌人的防御，随后进入冷却。", "依判定施加更强的破防。"],
  heal: ["我方受疗提高。", "治疗生命最低的同伴。", "治疗全队，随后进入冷却。", "依判定进行强力治疗。"],
};

const ROLE_BIAS = {
  atk: { hp: 0.92, atk: 1.22, def: 0.84, agi: 1.05, crit: 1.15 },
  def: { hp: 1.28, atk: 0.78, def: 1.32, agi: 0.82, crit: 0.7 },
  sup: { hp: 1.0, atk: 0.9, def: 0.96, agi: 1.12, crit: 0.85 },
  deb: { hp: 0.96, atk: 1.05, def: 0.9, agi: 1.18, crit: 1.0 },
  heal: { hp: 1.08, atk: 0.72, def: 1.02, agi: 0.96, crit: 0.65 },
};

const RAW = [
  ["lange", "澜歌", "听潮", "water", "atk", 5, ["涨潮", "拍岸", "折浪", "满潮"], "把第一阵冲击留在栈桥外。"],
  ["jinheng", "烬衡", "炉卫", "fire", "def", 5, ["炉心", "抵焰", "封炉", "回火"], "守着埠口的火，不让它漫到仓里。"],
  ["qingsui", "青穗", "田祀", "wood", "heal", 5, ["露生", "抚穗", "回青", "成林"], "负责把倒下的人重新扶回队列。"],
  ["zhoubai", "昼白", "昼铃", "light", "sup", 5, ["启昼", "振铃", "放白", "正午"], "开场时把同伴的节奏对齐。"],
  ["yeheng", "夜桁", "桥影", "dark", "deb", 5, ["落桥", "牵索", "沉桁", "夜闸"], "让对面的防线先松一寸。"],
  ["shuangbai", "霜白", "薄冰", "water", "def", 5, ["薄冰", "护岸", "封江", "潮停"], "用一层冷岸挡住回潮。"],
  ["chiyan", "赤焰", "燎火", "fire", "atk", 5, ["迸火", "燎原", "奔焰", "炉裂"], "专冲被破开的那一道缝。"],
  ["shanhu", "珊瑚", "潮医", "water", "heal", 4, ["缓潮", "贴贝", "涌回", "潮疗"], "在短暂停顿里补上伤口。"],
  ["chishan", "赤缮", "补焰", "fire", "sup", 4, ["添柴", "鼓风", "连炉", "旺火"], "把攻击的间隔缩短。"],
  ["tongying", "桐影", "落叶", "wood", "deb", 4, ["遮荫", "缠根", "落桐", "林深"], "让对手的脚步变沉。"],
  ["zhaoning", "昭宁", "灯盾", "light", "def", 4, ["举灯", "守圈", "长明", "不灭"], "把灯举在队列前面。"],
  ["chenxing", "沉星", "夜行", "dark", "atk", 4, ["坠星", "划空", "连坠", "沉夜"], "挑着缝隙连续出手。"],
  ["wuting", "雾汀", "引雾", "water", "sup", 3, ["起雾", "送帆", "漫堤", "失岸"], "用雾把队形藏起来。"],
  ["xiaoyan", "小焰", "火花", "fire", "atk", 3, ["吹火", "扑焰", "连扑", "星火"], "火力不大，出手很快。"],
  ["dougu", "豆鼓", "田鼓", "wood", "heal", 3, ["轻敲", "回响", "齐奏", "丰年"], "用稳定的节拍帮忙回复。"],
  ["zhiguang", "纸光", "纸符", "light", "deb", 3, ["贴符", "封口", "连贴", "空白"], "暂时封住对方的强化。"],
  ["doujia", "豆荚", "新芽", "wood", "heal", 2, ["露水", "抱茎", "分枝", "结果"], "还在学习怎么照顾同伴。"],
  ["zhideng", "纸灯", "夜灯", "light", "atk", 2, ["点火", "扑灯", "连火", "灯花"], "灯光晃一下，造成轻微伤害。"],
  ["mochen", "墨尘", "墨守", "dark", "def", 2, ["落墨", "罩住", "浓墨", "封存"], "用一层薄墨挡住擦伤。"],
  ["yanli", "盐粒", "细盐", "water", "sup", 2, ["撒盐", "结晶", "成层", "返潮"], "让武器握起来更稳。"],
];

function awakenLines(name, salt) {
  const bank = [
    `${name}记住了港口的风向。`,
    `${name}把技能收得更稳。`,
    `${name}愿意把位置让给同伴。`,
    `${name}的驱动不再迟疑。`,
    `${name}能说清自己的职责。`,
    `${name}在夜航时把灯举稳。`,
    `${name}开始称呼同伴的名字。`,
    `${name}完成了这次契约。`,
  ];
  const out = [];
  let h = hash(name + salt);
  while (out.length < 5) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const line = bank[h % bank.length];
    if (!out.includes(line)) out.push(line);
  }
  return out;
}

function skinsFor(star) {
  const base = [{ id: "base", name: "常服" }];
  if (star >= 4) base.push({ id: "night", name: "夜航" });
  if (star >= 5) base.push({ id: "rite", name: "盐祭" });
  return base;
}

export const CATALOG = RAW.map(([id, name, title, element, role, baseStar, skillNames, blurb]) => ({
  id,
  name,
  title,
  element,
  role,
  baseStar,
  blurb,
  skills: {
    lead: { name: skillNames[0], text: ROLE_TEXT[role][0] },
    tap: { name: skillNames[1], text: ROLE_TEXT[role][1] },
    slide: { name: skillNames[2], text: ROLE_TEXT[role][2] },
    drive: { name: skillNames[3], text: ROLE_TEXT[role][3] },
  },
  awakenText: awakenLines(name, id),
  skins: skinsFor(baseStar),
}));

export const BY_ID = Object.fromEntries(CATALOG.map((c) => [c.id, c]));

export const ITEMS = [
  { id: "blade", tab: "weapon", slot: "weapon", name: "潮刃", desc: "占位武器，攻击略增。", bonus: { atk: 28 } },
  { id: "hammer", tab: "weapon", slot: "weapon", name: "炉锤", desc: "占位武器，攻击增加。", bonus: { atk: 22, crit: 2 } },
  { id: "bow", tab: "weapon", slot: "weapon", name: "竹弓", desc: "占位武器，敏捷略增。", bonus: { atk: 16, agi: 6 } },
  { id: "saltmail", tab: "armor", slot: "armor", name: "盐织甲", desc: "占位防具，防御增加。", bonus: { def: 20 } },
  { id: "lampmail", tab: "armor", slot: "armor", name: "灯甲", desc: "占位防具，生命增加。", bonus: { def: 12, hp: 220 } },
  { id: "shell", tab: "trinket", slot: "trinket", name: "贝坠", desc: "占位饰品。", bonus: { hp: 260 } },
  { id: "seal", tab: "trinket", slot: "trinket", name: "纸印", desc: "占位饰品，暴击略增。", bonus: { crit: 4, agi: 4 } },
  { id: "chart", tab: "carta", slot: "carta", name: "港图", desc: "占位魂卡。", bonus: { atk: 14, hp: 120 } },
  { id: "score", tab: "carta", slot: "carta", name: "夜谱", desc: "占位魂卡，防御略增。", bonus: { def: 14, crit: 2 } },
  { id: "jelly", tab: "mat", name: "经验果", desc: "强化时消耗的占位材料。每枚提供 100 经验。" },
  { id: "fodder", tab: "mat", name: "同星素材", desc: "进化时消耗的占位素材。" },
  { id: "stone-fire", tab: "mat", name: "火纹石", desc: "火属性进化材料。" },
  { id: "stone-water", tab: "mat", name: "水纹石", desc: "水属性进化材料。" },
  { id: "stone-wood", tab: "mat", name: "木纹石", desc: "木属性进化材料。" },
  { id: "stone-light", tab: "mat", name: "光纹石", desc: "光属性进化材料。" },
  { id: "stone-dark", tab: "mat", name: "暗纹石", desc: "暗属性进化材料。" },
  { id: "ticket", tab: "goods", name: "召唤券", desc: "代替钻石进行一次精选单抽。" },
  { id: "potion", tab: "goods", name: "体力蜜", desc: "恢复 30 点体力。" },
  { id: "cloth", tab: "skin", name: "夜航布样", desc: "造型用的占位布料，没有属性。" },
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((it) => [it.id, it]));

export const ITEM_TABS = [
  ["weapon", "武器"],
  ["armor", "防具"],
  ["trinket", "饰品"],
  ["carta", "魂卡"],
  ["mat", "素材"],
  ["goods", "道具"],
  ["skin", "造型"],
];

export const BANNERS = [
  {
    id: "focus",
    zh: "潮祀精选",
    currency: "gem",
    one: 300,
    ten: 2700,
    kind: "child",
    blurb: "精选契约。十连的最后一枚至少为四星。同一星级的孩子都会进池。",
    rate: { 5: 0.03, 4: 0.12, 3: 0.35, 2: 0.5 },
    featured: ["lange", "qingsui", "yeheng", "shuangbai", "chiyan"],
  },
  {
    id: "gold",
    zh: "金币召唤",
    currency: "gold",
    one: 10000,
    ten: 90000,
    kind: "child",
    blurb: "消耗金币。样本里十连每天可进行 3 次。",
    rate: { 5: 0.008, 4: 0.07, 3: 0.322, 2: 0.6 },
    featured: [],
  },
  {
    id: "gear",
    zh: "装备召唤",
    currency: "gem",
    one: 150,
    ten: 1350,
    kind: "gear",
    blurb: "获得武器、防具、饰品或魂卡。",
    rate: {},
  },
  {
    id: "friend",
    zh: "友情召唤",
    currency: "friend",
    one: 200,
    ten: 1800,
    kind: "friend",
    blurb: "消耗友情点，多数是金币和材料，偶尔出现孩子。",
    rate: {},
  },
  {
    id: "blood",
    zh: "血石召唤",
    currency: "blood",
    one: 120,
    ten: null,
    kind: "blood",
    blurb: "消耗 120 血石，必定获得一名精选五星。",
    rate: { 5: 1 },
    featured: ["lange", "qingsui", "yeheng", "shuangbai", "chiyan", "jinheng"],
  },
];

export const CURRENCY_ZH = {
  gem: "钻石",
  gold: "金币",
  blood: "血石",
  onyx: "玛瑙",
  friend: "友情点",
  stamina: "体力",
  rumble: "擂台币",
};

export const SHOP = [
  { id: "free-pack", tab: "pack", name: "埠口日包", desc: "钻石与金币，样本每日一次。", cost: 0, currency: "free", grant: { gem: 30, gold: 5000 }, daily: true },
  { id: "stamina-pack", tab: "pack", name: "灯油补给", desc: "恢复体力。", cost: 60, currency: "gem", grant: { stamina: 60, gold: 8000 } },
  { id: "ticket-pack", tab: "pack", name: "契约小匣", desc: "一张召唤券。", cost: 300, currency: "gem", grant: { items: { ticket: 1 } } },
  { id: "gem-60", tab: "gem", name: "星钻一份", desc: "样本不连接支付，确认后直接记入钻石。", cost: 0, currency: "sample", grant: { gem: 600 } },
  { id: "gem-300", tab: "gem", name: "星钻一匣", desc: "样本不连接支付。", cost: 0, currency: "sample", grant: { gem: 3000 } },
  { id: "gold-bag", tab: "gold", name: "金币袋", desc: "用钻石兑换金币。", cost: 100, currency: "gem", grant: { gold: 40000 } },
  { id: "jelly-bag", tab: "gold", name: "经验果篮", desc: "一篮经验果。", cost: 8000, currency: "gold", grant: { items: { jelly: 10 } } },
  { id: "potion-shop", tab: "gold", name: "体力蜜", desc: "恢复 30 体力的道具。", cost: 5000, currency: "gold", grant: { items: { potion: 1 } } },
  { id: "stone-mix", tab: "gold", name: "纹石杂袋", desc: "每种纹石两枚。", cost: 12000, currency: "gold", grant: { items: { "stone-fire": 2, "stone-water": 2, "stone-wood": 2, "stone-light": 2, "stone-dark": 2 } } },
  { id: "blood-fodder", tab: "blood", name: "素材匣", desc: "用血石换同星素材。", cost: 20, currency: "blood", grant: { items: { fodder: 5 } } },
  { id: "blood-cloth", tab: "blood", name: "布样", desc: "造型页的占位布料。", cost: 30, currency: "blood", grant: { items: { cloth: 1 } } },
  { id: "look-market", tab: "look", name: "灯市气色", desc: "把大厅换成暖色。不消耗货币。", cost: 0, currency: "look", look: "market" },
  { id: "look-mist", tab: "look", name: "雾晨气色", desc: "把大厅换成冷色。", cost: 0, currency: "look", look: "mist" },
  { id: "look-night", tab: "look", name: "夜潮气色", desc: "默认的夜色大厅。", cost: 0, currency: "look", look: "night" },
];

export const QUESTS = [
  { id: "d-battle", tab: "daily", name: "赢得一场战斗", goal: 1, grant: { gem: 20, gold: 3000 } },
  { id: "d-summon", tab: "daily", name: "进行一次召唤", goal: 1, grant: { gold: 4000 } },
  { id: "d-box", tab: "daily", name: "打开一个宝箱", goal: 1, grant: { stamina: 15 } },
  { id: "c-uncap", tab: "chal", name: "完成一次突破", goal: 1, grant: { onyx: 30, gold: 5000 } },
  { id: "c-skin", tab: "chal", name: "更换一次造型", goal: 1, grant: { gem: 15 } },
  { id: "c-equip", tab: "chal", name: "装备一件武器", goal: 1, grant: { gold: 6000 } },
  { id: "p1", tab: "pass", name: "潮证 · 一", goal: 1, grant: { gem: 30 }, need: null },
  { id: "p2", tab: "pass", name: "潮证 · 二", goal: 1, grant: { gold: 8000 }, need: "p1" },
  { id: "p3", tab: "pass", name: "潮证 · 三", goal: 1, grant: { items: { jelly: 5 } }, need: "p2" },
  { id: "p4", tab: "pass", name: "潮证 · 四", goal: 1, grant: { onyx: 20 }, need: "p3" },
  { id: "p5", tab: "pass", name: "潮证 · 五", goal: 1, grant: { gem: 50 }, need: "p4" },
];

export const CHAPTERS = [
  {
    id: "c1",
    name: "第一章 · 盐风埠",
    line: "盐风从栈桥底下钻上来。向导说，先把灯点上。",
    stages: [
      ["1-1", "栈桥", 8000, 6, 0],
      ["1-2", "货棚", 11000, 6, 1],
      ["1-3", "盐仓", 14000, 6, 2],
      ["1-4", "埠门", 18000, 8, 3],
    ],
  },
  {
    id: "c2",
    name: "第二章 · 灯塔折",
    line: "灯塔的楼梯是湿的。每上一层，风就更直。",
    stages: [
      ["2-1", "梯角", 20000, 6, 1],
      ["2-2", "灯室", 24000, 8, 2],
      ["2-3", "外廊", 28000, 8, 3],
      ["2-4", "折光", 32000, 8, 3],
    ],
  },
  {
    id: "c3",
    name: "第三章 · 沉钟湾",
    line: "湾里的钟不敲也响。队伍在雾里保持距离。",
    stages: [
      ["3-1", "浅湾", 34000, 8, 2],
      ["3-2", "钟架", 38000, 8, 3],
      ["3-3", "暗涌", 42000, 8, 3],
      ["3-4", "沉钟", 48000, 10, 4],
    ],
  },
];

export const STAGE_BY_ID = {};
for (const ch of CHAPTERS) {
  for (const [id, name, rec, cost, tier] of ch.stages) {
    STAGE_BY_ID[id] = { id, name, rec, cost, tier, chapterId: ch.id, chapterName: ch.name, line: ch.line };
  }
}

export function enemyCount(stage) {
  return stage.tier <= 1 ? 3 : 5;
}

export function stageReward(stage, hard, first) {
  const mul = hard ? 1.65 : 1;
  const reward = { gold: Math.round(stage.cost * 700 * mul), items: { jelly: hard ? 2 : 1 } };
  if (first) reward.gem = 8 + stage.tier * 4;
  return reward;
}

export const DUNGEONS = [
  { id: "slime", name: "经验果林", desc: "取得经验果。", reward: { items: { jelly: 4 } }, threat: 12000, cost: 8 },
  { id: "vault", name: "沉金湾", desc: "取得金币。", reward: { gold: 18000 }, threat: 12000, cost: 8 },
  { id: "pit", name: "纹石坑", desc: "取得纹石。", reward: { items: { "stone-fire": 2, "stone-water": 2, "stone-wood": 1 } }, threat: 15000, cost: 8 },
];

export const MAIL = [
  { id: "m1", title: "潮证结算", from: "样本信使", body: "附件是钻石和金币，用来演示领取。", grant: { gem: 50, gold: 8000 }, ttl: "29 天" },
  { id: "m2", title: "好友回礼", from: "泊舟", body: "友情点随这封信一起到了。", grant: { friend: 200 }, ttl: "6 天" },
  { id: "m3", title: "埠口配给", from: "港务", body: "体力蜜和经验果，请在过期前收下。", grant: { items: { potion: 2, jelly: 5 } }, ttl: "12 天" },
  { id: "m4", title: "维护补偿", from: "样本", body: "虚构的维护已经结束。这是一份玛瑙。", grant: { onyx: 25 }, ttl: "3 天" },
];

export const NOTICES = [
  { id: "n1", tag: "说明", title: "这是界面学习样本", body: "卡面、名字和句子都是原创。操作分层参照公开的玩法说明：底部六键、侧栏入口、召唤揭示、养成页签，以及战斗里的圆槽、上滑、驱动判定和自动档。" },
  { id: "n2", tag: "召唤", title: "潮祀精选开启", body: "这是样本卡池，不是官方卡池。概率写在召唤页的「概率」里，并标明为样本概率。十连最后一枚至少四星。潮缘满 100 可自选一名精选五星。" },
  { id: "n3", tag: "日程", title: "示意维护时间", body: "样本不连接服务器。若按公开说明里的节奏，维护示意为每周三下午。这里不会真的关闭。" },
];

export const FRIENDS = [
  { id: "f1", name: "泊舟", element: "water", role: "atk", star: 5, last: "3 小时前", bonus: "攻击提高", line: "队长技：攻击提高。" },
  { id: "f2", name: "拾灯", element: "light", role: "sup", star: 5, last: "1 小时前", bonus: "速度提高", line: "队长技：速度提高。" },
  { id: "f3", name: "盖盐", element: "fire", role: "def", star: 4, last: "昨天", bonus: "防御提高", line: "队长技：防御提高。" },
  { id: "f4", name: "慢潮", element: "wood", role: "heal", star: 5, last: "5 小时前", bonus: "受疗提高", line: "队长技：受疗提高。" },
  { id: "f5", name: "折页", element: "dark", role: "deb", star: 4, last: "2 日前", bonus: "破防提高", line: "队长技：破防提高。" },
  { id: "f6", name: "坞口", element: "water", role: "def", star: 3, last: "刚刚", bonus: "生命提高", line: "队长技：生命提高。" },
];

export const RUMBLE = [
  { id: "r1", name: "泊舟的影子", threat: 11000 },
  { id: "r2", name: "灯塔看守", threat: 18000 },
  { id: "r3", name: "沉钟来客", threat: 26000 },
];

export const LOOKS = [
  { id: "night", name: "夜潮" },
  { id: "market", name: "灯市" },
  { id: "mist", name: "雾晨" },
];

export function levelCap(star) {
  if (star >= 5) return 60;
  return star * 10 + 10;
}

export function skillCap(plus) {
  return Math.min(10, 4 + plus);
}

export function statsOf(def, o) {
  const star = o.star;
  const bias = ROLE_BIAS[def.role];
  const starMul = 0.75 + star * 0.1;
  const lvMul = 1 + (o.level - 1) * 0.035;
  const plusMul = 1 + o.plus * 0.08;
  const awkMul = 1 + o.awaken * 0.03;
  const s = {
    hp: Math.round(900 * bias.hp * starMul * lvMul * plusMul * awkMul),
    atk: Math.round(130 * bias.atk * starMul * lvMul * plusMul * awkMul),
    def: Math.round(95 * bias.def * starMul * lvMul * plusMul * awkMul),
    agi: Math.round(72 * bias.agi * (1 + (o.level - 1) * 0.008) * (1 + o.plus * 0.03)),
    crit: Math.round(7 * bias.crit + o.plus * 1.2 + o.awaken * 0.4),
  };
  for (const id of Object.values(o.equip || {})) {
    const bonus = ITEM_BY_ID[id]?.bonus;
    if (!bonus) continue;
    for (const key of Object.keys(bonus)) s[key] = (s[key] || 0) + bonus[key];
  }
  return s;
}

export function powerOf(s) {
  return Math.round(s.hp * 0.12 + s.atk * 3.1 + s.def * 2.2 + s.agi * 2 + s.crit * 12);
}

export function blankOwned(def) {
  return {
    level: 1,
    exp: 0,
    star: def.baseStar,
    plus: 0,
    dupes: 0,
    awaken: 0,
    skin: "base",
    lock: false,
    skills: { tap: 1, slide: 1, drive: 1 },
    equip: { weapon: null, armor: null, trinket: null, carta: null },
  };
}

export function expToNext() {
  return 80;
}

export function evolveCost(def, o) {
  return {
    stone: `stone-${def.element}`,
    stoneN: o.star,
    fodder: o.star,
    gold: 5000 * o.star,
  };
}

function pickStar(rate, rng) {
  const x = rng();
  let acc = 0;
  for (const star of [5, 4, 3, 2, 1]) {
    acc += rate[star] || 0;
    if (x < acc) return star;
  }
  return 2;
}

function childCard(banner, star, rng, featuredOnly) {
  let pool = CATALOG.filter((c) => c.baseStar === star);
  if (featuredOnly) {
    pool = CATALOG.filter((c) => banner.featured?.includes(c.id));
  } else if (star === 5 && banner.featured?.length && rng() < 0.5) {
    const featured = CATALOG.filter((c) => banner.featured.includes(c.id) && c.baseStar === 5);
    if (featured.length) pool = featured;
  }
  if (!pool.length) pool = CATALOG.filter((c) => c.baseStar === star);
  const def = pool[Math.floor(rng() * pool.length)];
  return { kind: "child", id: def.id, name: def.name, star: def.baseStar, element: def.element, role: def.role };
}

const GEAR_POOL = ["blade", "hammer", "bow", "saltmail", "lampmail", "shell", "seal", "chart", "score"];

function gearCard(rng) {
  const id = GEAR_POOL[Math.floor(rng() * GEAR_POOL.length)];
  const item = ITEM_BY_ID[id];
  const star = rng() < 0.12 ? 5 : rng() < 0.4 ? 4 : 3;
  return { kind: "gear", id, name: item.name, star, element: "light", grant: { items: { [id]: 1 } } };
}

function friendCard(rng) {
  const x = rng();
  if (x < 0.08) return childCard(BANNERS[0], 3, rng, false);
  if (x < 0.18) return { kind: "loot", name: "玛瑙碎", star: 3, grant: { onyx: 8 } };
  if (x < 0.4) return { kind: "loot", name: "体力蜜", star: 3, grant: { items: { potion: 1 } } };
  if (x < 0.7) return { kind: "loot", name: "金币袋", star: 2, grant: { gold: 4000 } };
  return { kind: "loot", name: "经验果", star: 2, grant: { items: { jelly: 2 } } };
}

export function rollPull(banner, n, rng = Math.random) {
  const pulls = [];
  for (let i = 0; i < n; i++) {
    if (banner.kind === "blood") {
      pulls.push(childCard(banner, 5, rng, true));
      continue;
    }
    if (banner.kind === "gear") {
      pulls.push(gearCard(rng));
      continue;
    }
    if (banner.kind === "friend") {
      pulls.push(friendCard(rng));
      continue;
    }
    let star = pickStar(banner.rate, rng);
    if (n >= 10 && i === n - 1 && star < 4) star = 4;
    pulls.push(childCard(banner, star, rng, false));
  }
  return pulls;
}

const ENEMY_NAMES = ["礁卫", "漂饵", "夜鳗", "盐蟹", "灯蛾", "钟锈", "雾傀", "潮蛭", "锈铃", "浦妖"];
const ENEMY_ELS = ["fire", "water", "wood", "light", "dark"];

export function buildEnemies(seed, count, threat) {
  let h = hash(String(seed));
  const list = [];
  const hpEach = Math.round(threat * (count === 1 ? 1.15 : 0.5));
  for (let i = 0; i < count; i++) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const element = ENEMY_ELS[h % 5];
    list.push({
      id: `e${seed}-${i}`,
      name: ENEMY_NAMES[h % ENEMY_NAMES.length],
      element,
      hp: hpEach,
      maxHp: hpEach,
      atk: Math.round(90 + threat / 35),
      def: Math.round(40 + threat / 180),
      agi: 46 + (h % 28),
      gauge: h % 60,
      alive: true,
    });
  }
  return list;
}

export function combatant(def, owned) {
  const s = statsOf(def, owned);
  return {
    id: def.id,
    name: def.name,
    role: def.role,
    element: def.element,
    skin: owned.skin || "base",
    hp: s.hp,
    maxHp: s.hp,
    atk: s.atk,
    def: s.def,
    agi: s.agi,
    crit: s.crit,
    tapName: def.skills.tap.name,
    slideName: def.skills.slide.name,
    driveName: def.skills.drive.name,
    regen: 16 + s.agi / 18,
  };
}

export function createState() {
  const owned = {};
  const seed = {
    lange: { level: 60, plus: 2, dupes: 2, lock: true },
    jinheng: { level: 48, plus: 1, dupes: 1, lock: true },
    qingsui: { level: 42, plus: 0, dupes: 0 },
    zhoubai: { level: 40, plus: 0, dupes: 0 },
    yeheng: { level: 36, plus: 0, dupes: 1 },
    shanhu: { level: 28, plus: 0, dupes: 0 },
    chishan: { level: 24, plus: 0, dupes: 0 },
    tongying: { level: 22, plus: 0, dupes: 0 },
    wuting: { level: 16, plus: 0, dupes: 0 },
    xiaoyan: { level: 12, plus: 0, dupes: 0 },
    doujia: { level: 8, plus: 0, dupes: 0 },
  };
  for (const [id, extra] of Object.entries(seed)) {
    owned[id] = { ...blankOwned(BY_ID[id]), ...extra };
  }
  const q = {};
  for (const quest of QUESTS) {
    q[quest.id] = { prog: quest.tab === "pass" ? 1 : 0, claimed: false };
  }
  return {
    tab: "home",
    stack: [],
    modals: [],
    sheet: null,
    childTab: "profile",
    itemTab: "weapon",
    shopTab: "pack",
    roomTab: "daily",
    summonTab: "focus",
    worldDiff: "normal",
    filter: { element: "all", role: "all", sort: "star" },
    appearance: "night",
    displayId: "lange",
    rank: "听潮人",
    party: ["lange", "jinheng", "qingsui", "zhoubai", "yeheng"],
    leader: "lange",
    supportId: "f1",
    partyEdit: 0,
    enhanceN: 1,
    capacity: 40,
    pity: 12,
    freeSummon: true,
    goldTens: 3,
    onAir: false,
    repeatOn: false,
    repeatLeft: null,
    seenNote: false,
    mazeFloor: 1,
    rumbleTicket: 5,
    boxes: { goldAt: 0, gemAt: 0 },
    explore: null,
    curr: {
      stamina: 86,
      staminaMax: 120,
      gem: 3200,
      gold: 128000,
      onyx: 180,
      blood: 150,
      friend: 860,
      rumble: 20,
    },
    items: {
      blade: 1,
      saltmail: 1,
      shell: 1,
      chart: 1,
      hammer: 1,
      jelly: 24,
      fodder: 20,
      "stone-fire": 8,
      "stone-water": 12,
      "stone-wood": 8,
      "stone-light": 8,
      "stone-dark": 8,
      ticket: 1,
      potion: 3,
    },
    owned,
    mail: MAIL.map((m) => ({ ...m, claimed: false })),
    q,
    stars: {},
    flags: { eventClaimed: false, freePack: false, sentFriends: false, read: {}, starClaims: {} },
    settings: {
      volume: 0.55,
      sound: true,
      quality: "high",
      motion: true,
      metro: false,
      battleSpeed: 1,
    },
    fight: null,
    result: null,
    ritual: null,
    _stam: 42,
  };
}
