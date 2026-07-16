// 英雄坛说 — 状态对象 (按 gmud.h 字段)
'use strict';
(function(){
const D = window.YXTS_DATA;
const Y = window.YXTS;

// 克隆一个 NPC 数据为实例
Y.cloneNPC = function(id){
  const src = D.npcs[id];
  return {
    npcId: id,
    label: src.label,
    name: src.name,
    desc: src.desc,
    busy: src.busy, pai: src.pai, gender: src.gender, age: src.age, daode: src.daode,
    attack: src.attack, defense: src.defense, damage: src.damage, armor: src.armor,
    exp: src.exp, force: src.force,
    str: src.str, dex: src.dex, int: src.int, con: src.con, per: src.per, kar: src.kar,
    hp: src.hp, maxhp: src.maxhp, fp: src.fp||0, maxfp: src.maxfp||0, effhp: src.effhp||src.maxhp,
    // 装备与武功
    skills: src.skills.map(s=>({id:s.id, lvl:s.lvl})),
    weapon: (src.gear[0]&&src.gear[0].on)?src.gear[0].id:null,
    armorEq: src.gear.slice(1).filter(g=>g.on).map(g=>g.id),
    money: src.money, inv: src.inv.map(g=>({id:g, count:1})),
    alive: true,
  };
};

// 创建新玩家
Y.newPlayer = function(opts){
  opts = opts||{};
  const p = {
    name: opts.name||'无名',
    pwd: opts.pwd||'',
    picId: opts.picId||0,
    gender: opts.gender||Y.GENDER_M,
    age: Y.START_AGE,
    // 先天属性 (创建时分配)
    str_base: opts.str||15, dex_base: opts.dex||15, int_base: opts.int||15, con_base: opts.con||15,
    per_base: opts.per||15, kar_base: opts.kar||15,
    // 后天属性 = 先天 + 技能加成
    // 派系/道德
    pai: Y.I.pai.NONE_PAI, master: null, daode: 0,
    nickname: '江湖小虾',
    // 生命/内力/法力
    hp: 100, maxhp: 100, effhp: 100,
    force: 0, maxforce: 0,
    fp: 0, maxfp: 0,  // 法力
    // 饥饿口渴
    food: 100, maxfood: 100, water: 100, maxwater: 100,
    // 经验潜能金钱
    exp: 0, pot: 0, money: 50,
    // 武功列表: {id, lvl, pts, on}
    skills: [
      {id:0, lvl:5, pts:0, on:false},  // 基本内功
      {id:1, lvl:5, pts:0, on:false},  // 基本拳脚
      {id:7, lvl:5, pts:0, on:false},  // 基本轻功
      {id:8, lvl:5, pts:0, on:false},  // 基本招架
    ],
    usekf: [-1,-1,-1,-1,-1],  // 装备的武功槽
    // 装备 (武器+各部位)
    weapon: null,
    equip: { head:null, neck:null, cloth:null, armor:null, surcoat:null, waist:null, wrists:null, shield:null, finger:null, hands:null, boots:null },
    inv: [], // [{id,count}]
    bleed: 0,  // 受伤程度
    // 任务标记
    quests: {},
    npcKills: {},            // 已杀死的NPC {id:true}
    flags: {},               // 通用剧情标志
    shiban: 0,               // 三角石板数(主线)
    // 位置
    map: 'pingan_center', x: 30, y: 0, dir: 1,
    married: null, spouse: null,
    ageTicks: 0,
    // 时间
    playSec: 0, lastSave: 0,
    pflvl: 0, // 加力等级
  };
  p.str = p.str_base; p.dex = p.dex_base; p.int = p.int_base; p.con = p.con_base;
  p.per = p.per_base; p.kar = p.kar_base;
  return p;
};

// 有效属性(含技能加成): 后天 = 先天 + 相关技能等级
Y.derivedAttr = function(p){
  const lvlOf = (id)=>{ const s=p.skills.find(s=>s.id===id); return s?s.lvl:0; };
  // 内功增力(根骨相关,年龄相关), 这里简化: 力量 = 先天力 + 基本拳脚/2
  let strEffect = Math.floor(lvlOf(1)/4) + (p.age>30?2:0);
  let dexEffect = Math.floor(lvlOf(7)/4);
  let intEffect = Math.floor(lvlOf(Y.KF_LITERATE)/3);
  let conEffect = Math.floor(lvlOf(0)/4);
  let perEffect = 0, karEffect = 0;
  if(p.skills.find(s=>s.id===Y.KF_LOOKS)) perEffect += Math.floor(lvlOf(Y.KF_LOOKS)/2);
  return {
    str: p.str_base + strEffect,
    dex: p.dex_base + dexEffect,
    int: p.int_base + intEffect,
    con: p.con_base + conEffect,
    per: p.per_base + perEffect,
    kar: p.kar_base + karEffect,
  };
};

// 战斗属性: 命中/闪避/攻击/防御 (含装备加成)
Y.combatStats = function(p){
  const d = Y.derivedAttr(p);
  let attack = 0, defense = 0, hitDex = d.dex, dodgeDex = d.dex;
  // 武器
  const w = p.weapon!=null?Y.goodsAttr(p.weapon):null;
  if(w){ attack += w.attack; dodgeDex -= Math.floor(w.weight/3); }
  // 防具
  for(const slot in p.equip){ const id=p.equip[slot]; if(id!=null){ defense += Y.goodsAttr(id).armor; dodgeDex -= Math.floor(Y.goodsAttr(id).weight/4);} }
  attack += Math.floor(p.force/100); // 内力加持攻击
  const dodge = dodgeDex + Math.floor(lvlOf(p,7)/2);
  const parry = d.str + Math.floor(lvlOf(p,8)/2);
  return { attack, defense, hitDex, dodgeDex, dodge, parry };
  function lvlOf(pp,id){ const s=pp.skills.find(s=>s.id===id); return s?s.lvl:0; }
};

// 武功等级 → 成语
Y.kfLvlDesc = function(lvl){ return Y.rankOf(lvl); };

// 当前最大内力 (随内功等级+年龄+根骨)
Y.maxForce = function(p){
  const fLvl = lvlOf(p,0); // 基本内功
  const d=Y.derivedAttr(p);
  let f = (fLvl + d.con) * 5;
  if(p.age>30) f += (p.age-30)*8;
  // 门派内功加成
  const mpForce = highestKfOfClass(p,'force');
  if(mpForce>=0) f += lvlOf(p,mpForce)*6;
  return Math.max(0, f);
  function lvlOf(pp,id){ const s=pp.skills.find(s=>s.id===id); return s?s.lvl:0; }
  function highestKfOfClass(pp,cls){ return pp.skills.filter(s=>!Y.isBasicKf(s.id)&&Y.kfClass(s.id)===cls).sort((a,b)=>b.lvl-a.lvl)[0]?.id ?? -1; }
};

// 当前最大生命 (随内力而上限)
Y.maxHP = function(p){
  const mf = Y.maxForce(p);
  let m = 100 + mf + (Y.derivedAttr(p).con)*3;
  return Math.max(100, m);
};

// 当前最大法力 (茅山, 随法力相关) — 简化: 驻颜/其它不增法力; 茅山法术系另算
Y.maxFP = function(p){ return 0; };

// 年龄增长(每游戏年)
Y.ageUp = function(p){
  p.age++;
  // 30岁前每长一岁体质(力/根骨)微涨
  if(p.age<=30){ p.str_base += (p.age%2===0)?1:0; p.con_base += 1; }
  // 60岁后内力增长变慢已在 maxForce 处理
};

})();
