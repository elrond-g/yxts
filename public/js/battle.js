// 英雄坛说 — 回合制战斗 (复刻 fight.s: AP/DP/PP)
'use strict';
(function(){
const D = window.YXTS_DATA;
const Y = window.YXTS;
Y.B = {};

Y.startBattle = function(npc){
  Y.closeMenu();
  const p = Y.game.player;
  // 克隆对手当前状态
  const src = npc._source || npc;
  const e = JSON.parse(JSON.stringify(src)); e._source=src;
  Y.game.battle = {
    enemy: e, log: [], round: 0, enemyBusy:0, playerBusy:0,
    effect: null, selectedKf: p.usekf.filter(x=>x>=0)[0]||bestCombatSkill(p),
    waitInput: true, menuCur:0, msg:null,
  };
  Y.game.state='battle';
  Y.game.log=[];
  Y._battleLog(`你与${e.name}交起手来！`);
  Y.needsRender=true;
};
Y._battleLog = function(s){ Y.game.log.push(s); if(Y.game.log.length>4)Y.game.log.shift(); };

function bestCombatSkill(p){
  // 选最高等级的空手/兵器武功
  const avail=p.skills.filter(s=>!Y.isBasicKf(s.id)).sort((a,b)=>b.lvl-a.lvl)[0];
  return avail?avail.id:1;
}

// 计算攻击点/闪避点/招架点
function computePoints(att, def, kfId, isPlayer){
  const lvl = (id)=>{ const s=att.skills.find(s=>s.id===id); return s?s.lvl:0; };
  const d = isPlayer ? Y.derivedAttr(att) : {str:att.str,dex:att.dex,int:att.int,con:att.con,per:att.per,kar:att.kar};
  // AP
  let ap = lvl(kfId!==undefined?kfId:(att.usekf?att.usekf[0]:1)) * 2 + d.dex;
  ap += att.attack||0;
  if(isPlayer){ ap += Y.combatStats(att).attack; }
  // randomize
  let dp = lvl(7/*dodge*/) * 2 + d.int;
  if(def.busy) dp = Math.floor(dp/3);
  // 暂存parry由调用方另算
  return { ap: ap + randmod(ap), dp: dp + randmod(dp), str:d.str, dex:d.dex };
}
function randmod(base){ return Math.floor((Math.random()-0.5)*base*0.3); }

// 一回合: 玩家攻击
Y.playerAttack = function(mode){
  const g=Y.game, b=g.battle, p=g.player, e=b.enemy;
  if(b.playerBusy>0){ Y._battleLog('你被制住，动弹不得！'); b.playerBusy--; return endTurn(true); }
  if(mode==='normal'){
    const pts = computePoints(p, e, b.selectedKf, true);
    const pp = parryPoints(e, p);
    // 调用点调整:labora
    let desc = pickAttackDesc(b.selectedKf, p, e);
    const hitThresh = pts.dp * 0.8;
    const parryThresh = pp * 1.1;
    if(pts.ap < hitThresh){ Y._battleLog(`${desc}，但${e.name}身法了得，避开了。`); }
    else if(pts.ap < parryThresh){ Y._battleLog(`${desc}，被${e.name}招架化解。`); }
    else {
      const dmg = calcDamage(p, e, b.selectedKf);
      let dmgr=dmg; if(e.exp> p.exp*2){ dmgr=Math.max(1,Math.floor(dmg*0.5)); Y._battleLog(`${desc}，正中${e.name}，但功力悬殊仅造成${dmgr}点伤害！`);} else { Y._battleLog(`${desc}，正中${e.name}，造成${dmgr}点伤害！`);} e.hp-=dmgr;
      if(isWounded(p,e)){ e.effhp=Math.max(1,e.effhp-dmg); Y._battleLog(`${e.name}受了伤！`); }
      // 吸血大法
      if(hasKf(p,41)){ const heal=Math.floor(dmg*lvl(p,41)/100); p.hp=Math.min(p.effhp,p.hp+heal); if(heal>0)Y._battleLog(`你吸取${heal}点生命。`); }
    }
  } else if(mode==='neili'){ recoverInBattle(p); }
  else if(mode==='item'){ Y.openMenu&&0; useBattleItem(); }
  else if(mode==='skill'){ usePerform(p,e); }
  else if(mode==='adjustkf'){ adjustBattleKf(); return; }
  if(e.hp<=0) return battleWin();
  endTurn(true);
};
function parryPoints(def, att){ const d={str:def.str,dex:def.dex,int:def.int,con:def.con}; let pp=lvl(def,8)*2+d.str; if(def.busy)pp=Math.floor(pp/3); return pp+randmod(pp); }
function lvl(ent,id){ const s=ent.skills.find(s=>s.id===id); return s?s.lvl:0; }
function hasKf(p,id){ return p.skills.some(s=>s.id===id); }

function calcDamage(att, def, kfId){
  const d = att===Y.game.player ? Y.derivedAttr(att) : {str:att.str};
  let dmg = (att.attack||0) + d.str;
  dmg = (dmg + Math.random()*dmg)/2; // (damage+rand)/2
  const kf = D.kfs[kfId];
  if(kf && kf.levels && kf.levels.length){
    // 取当前等级对应的招式dmg
    const myLvl = lvl(att,kfId);
    const move = kf.levels.filter(m=>m.lvl<=myLvl).pop() || kf.levels[0];
    if(move && move.dmg){ dmg = dmg + dmg*move.dmg/100; }
    if(move && move.force){ dmg += move.force; }
  }
  // 扣护甲
  const armor = def.armor||0;
  for(const s in (def.equip||{})){ if(def.equip[s]!=null) {} }
  if(def.weapon!=null) {} // npc防御来自armor字段
  dmg = Math.max(1, Math.floor(dmg - armor*0.3));
  return dmg;
}
function isWounded(att, def){ const dmg=10; return def.armor!==undefined && Math.random()*dmg > def.armor; }

function pickAttackDesc(kfId, p, e){
  const kf=D.kfs[kfId];
  if(kf && D.kfDesc){
    const myLvl=lvl(p,kfId); const move=kf.levels.filter(m=>m.lvl<=myLvl).pop()||kf.levels[0];
    const descKey = `${kf.key.toLowerCase().replace('_kf','')}${(kf.levels.indexOf(move)+1)}_desc`;
    let t=D.kfDesc[descKey];
    if(t){ t=t.replace(/\$N/g,p.name).replace(/\$n/g,e.name).replace(/\$1/g,'要害'); return t; }
  }
  const verbs=['一掌劈向','一拳打向','挥掌击向','出招攻向'];
  return `${p.name}${verbs[Math.floor(Math.random()*verbs.length)]}${e.name}`;
}

function recoverInBattle(p){ if(p.force<10){ Y._battleLog('内力不足。'); return; } p.force-=10; const h=Math.floor(p.maxforce*0.3)+5; p.hp=Math.min(p.effhp,p.hp+h); Y._battleLog(`你运功吸气，生命+${h}。`); }

function useBattleItem(){ /* 打开物品选择简易 */ Y.game.battle._pickItem=true; Y._battleLog('选择物品(数字键待定先用丹药)'); const p=Y.game.player; if(Y.G.has(p,Y.I.goods.DAN)){ const r=Y.G.use(p,Y.I.goods.DAN); Y._battleLog(r); } else if(Y.G.has(p,Y.I.goods.YAO)){ const r=Y.G.use(p,Y.I.goods.YAO); Y._battleLog(r); } else Y._battleLog('无可用药品。'); }

function usePerform(p,e){ Y._battleLog('你使出绝招！(简化:造成1.5倍伤害)'); const old=e.armor; e.armor=0; Y.playerAttack('normal'); e.armor=old; }

function adjustBattleKf(){ const p=Y.game.player; const nonBasic=p.skills.filter(s=>!Y.isBasicKf(s.id)); if(!nonBasic.length){Y._battleLog('无门派武功可换。');return;} const i=nonBasic.findIndex(s=>s.id===Y.game.battle.selectedKf); Y.game.battle.selectedKf=nonBasic[(i+1)%nonBasic.length].id; Y._battleLog('改用'+Y.kfName(Y.game.battle.selectedKf)+'应战。'); }

// 敌方回合
function enemyTurn(){
  const g=Y.game,b=g.battle,e=b.enemy,p=g.player;
  if(b.enemyBusy>0){ Y._battleLog(`${e.name}被制住无法行动。`); b.enemyBusy--; return; }
  const pts = computePoints(e, p, bestNPCSkill(e), false);
  const pp = parryPoints(p, e);
  let verb = `${e.name}出招攻来`;
  if(pts.ap < pts.dp){ Y._battleLog(`${verb}，你闪身避过。`); }
  else if(pts.ap < pp){ Y._battleLog(`${verb}，你招架化解。`); }
  else { const dmg=calcDamage(e,p,bestNPCSkill(e)); p.hp-=dmg; Y._battleLog(`${verb}，命中你${dmg}点伤害！`); }
  if(p.hp<=0) return battleLose();
}
function bestNPCSkill(e){
  const cs=e.skills.filter(s=>{ const c=Y.kfClass(s.id); return c==='hand'||c==='weapon'; }).sort((a,b)=>b.lvl-a.lvl)[0];
  return cs?cs.id:1;
}

function endTurn(playerActed){
  const g=Y.game,b=g.battle;
  b.round++;
  // 敌方行动
  enemyTurn();
  if(g.state!=='battle') return; // 已败
  b.waitInput=true;
  Y.needsRender=true;
}
function battleWin(){
  const g=Y.game,b=g.battle,p=g.player,e=b.enemy;
  Y._battleLog(`你打败了${e.name}！获得经验${e.exp}潜能${Math.floor(e.exp/10)}。`);
  p.exp+=e.exp; p.pot+=Math.floor(e.exp/10); p.money+=e.money||0;
  // 例掉落
  if(e.inv&&e.inv.length){ const drop=e.inv[Math.floor(Math.random()*e.inv.length)]; if(Y.G.add(p,drop)) Y._battleLog(`你从${e.name}处获得${Y.goodsName(drop)}。`); }
  // 是否杀死
  setTimeout(()=>{ if(confirm(`是否杀死${e.name}?(杀死影响名声且NPC不可复活)`)){ killNPC(e); } finishBattle(); },50);
}
function killNPC(e){ Y.game.player.npcKills[e.npcId]=true; Y.game.player.daode-=2; const m=Y.MAPS[Y.game.player.map]; const inst=m._npcs.find(n=>n.label===e.label); if(inst) inst.alive=false; Y._battleLog(`你杀死了${e.name}，名声受损(道德-2)。`); }
function battleLose(){
  Y._battleLog('你被击败了……');
  setTimeout(()=>{ Y.game.state='map'; Y.game.battle=null; Y.game.player.hp=Math.floor(Y.game.player.maxhp*0.3); Y.game.player.map='pingan_center'; Y.game.player.x=8;Y.game.player.y=6; Y._menuPopMsg&&Y._menuPopMsg('你被人送回平安镇的家中休养。'); Y.needsRender=true; },100);
}
function finishBattle(){ Y.game.state='map'; Y.game.battle=null; Y.needsRender=true; }

Y.battleConfirm = function(){
  const g=Y.game;
  // 战斗菜单的选项索引
  const opts=['普通攻击','使用绝招','使用内力','使用物品','调整招式','逃跑'];
  Y.playerAttack(g.battle.menuCur===0?'normal':g.battle.menuCur===1?'skill':g.battle.menuCur===2?'neili':g.battle.menuCur===3?'item':g.battle.menuCur===4?'adjustkf':'escape');
  if(g.battle.menuCur===5){ tryEscape(); }
};
function tryEscape(){
  const g=Y.game,b=g.battle,p=g.player,e=b.enemy;
  const esc=p.dex + (b._escFactor||0); b._escFactor=(b._escFactor||0)+10;
  if(Math.random()*(esc+e.dex*0.5) > e.dex*0.7 || (p.hp < p.maxhp*0.3)){ Y._battleLog('你成功逃离战斗！'); finishBattle(); }
  else { Y._battleLog('你未能逃脱！'); endTurn(true); }
}
})();
