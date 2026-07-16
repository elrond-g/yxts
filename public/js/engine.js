// 英雄坛说 — 主引擎: 移动/碰撞/朝向/菜单/时间
'use strict';
(function(){
const D = window.YXTS_DATA;
const Y = window.YXTS;

Y.LCD_BG = '#9a9a6a';
Y.LCD_FG = '#1a2a1a';

Y.game = null;

// 瓦片是否可通行
function walkable(map, x, y){
  if(x<0||y<0||x>=map.w||y>=map.h) return false;
  const t = map.tiles[y][x];
  // 通行: 草0 路1 地板5 山石洞内? 井6 是障碍 门7通行 特殊
  if(t===0||t===1||t===5) return true;
  if(t===7) return true; // 门(踩上触发)
  return false;
}

Y.startGame = function(playerData){
  const p = playerData || Y.newPlayer({});
  // 字段兜底: 旧存档可能缺新字段, 全部补默认, 避免显示 undefined
  const defs = {name:'无名',pwd:'',picId:0,gender:Y.GENDER_M,age:Y.START_AGE,
    str_base:15,dex_base:15,int_base:15,con_base:15,per_base:15,kar_base:15,
    str:15,dex:15,int:15,con:15,per:15,kar:15,
    pai:Y.I?Y.I.pai.NONE_PAI:0,master:null,daode:0,nickname:'江湖小虾',
    hp:100,maxhp:100,effhp:100,force:0,maxforce:0,fp:0,maxfp:0,
    food:100,maxfood:100,water:100,maxwater:100,exp:0,pot:0,money:0,
    skills:[],usekf:[-1,-1,-1,-1,-1],weapon:null,equip:{},inv:[],bleed:0,
    quests:{},npcKills:{},flags:{},shiban:0,map:'pingan_center',x:30,y:0,dir:1,
    married:null,spouse:null,ageTicks:0,playSec:0,lastSave:0,pflvl:0};
  for(const k in defs){ if(p[k]===undefined||p[k]===null) p[k]=defs[k]; }
  if(!p.equip) p.equip={}; if(!p.inv) p.inv=[]; if(!p.skills) p.skills=[];
  if(!p.flags) p.flags={}; if(!p.quests) p.quests={}; if(!p.quests) p.quests={}; if(!p.npcKills) p.npcKills={};
  Y.game = {
    player: p,
    state: 'map',
    cursor: 0,
    msg: null, msgClose:null,
    menu: null,           // 当前菜单结构
    menuStack: [],
    battle: null,
    time: 0,              // 游戏秒
    lastTick: Date.now() ? 0 : 0, // 无法用Date，用计数
    tickCount: 0,
  };
  // 初始化各地图NPC实例
  Y.spawnNPCs();
};

// 在每张地图生成NPC实例
Y.spawnNPCs = function(){
  for(const key in Y.MAPS){
    const m=Y.MAPS[key];
    m._npcs=(m.npcs||[]).map(n=>{
      let inst;
      if(n.label!==undefined){ const id=Y.indexOfNPC(n.label); if(id<0) return null; inst=Y.cloneNPC(id); }
      else { if(n.id<0) return null; inst=Y.cloneNPC(n.id); inst.label=(D.npcs[n.id]&&D.npcs[n.id].label)||inst.label; }
      inst.x=n.x; inst.y=n.y; inst.label=inst.label||n.label;
      return inst;
    }).filter(Boolean);  }
};

// 朝某方向移动
Y.movePlayer = function(dir){
  const g=Y.game, p=g.player, m=Y.MAPS[p.map];
  if(g.state!=="map") return;
  p.dir = dir;
  if(m.type==="scene"){ return moveScene(m, dir); }
  const dx=[0,1,0,-1][dir], dy=[-1,0,1,0][dir];
  const nx=p.x+dx, ny=p.y+dy;
  if(!walkable(m,nx,ny)){ Y.needsRender=true; return; }
  const door=(m.doors||[]).find(d=>d.x===nx&&d.y===ny);
  if(door){ if(door.cmd==="enter"){ Y.enterDoor(door); return; } p.map=door.to; p.x=door.tx; p.y=door.ty; Y.needsRender=true; Y.tick(5); return; }
  p.x=nx; p.y=ny; Y.needsRender=true; Y.tick();
};
// 街景移动: 逻辑坐标, 左右走动, 碰墙止, 撞门换屏
function moveScene(m, dir){
  const p=Y.game.player, lay=m._layout||{};
  const step=4;
  if(dir===0||dir===2){ Y.needsRender=true; return; } // 上下只改朝向
  const d=(dir===1)?step:-step;
  const nx=p.x+d;
  const faceX=nx+(dir===1?6:-6);
  // 街景物件是背景层, 不挡路(玩家从房屋前面走过). 仅门(EXIT)换屏:
  const ex=(lay.objs||[]).find(o=>o.kind==="exit" && faceX>o.x-2 && faceX<o.x+o.w+2);
  if(ex){
    const src=window.YXTS_MAPS_SRC||{}; const doors=src.__doors||{};
    const dr=(doors[m.screen]||[])[0];
    if(dr){ m.screen=dr.exit; m._layout=null; m._npcs=null; p.x=10; }
    Y.needsRender=true; Y.tick(5); return;
  }
  // 出屏到野外
  const maxX=(lay.w||m.w||32);
  if(nx<=0){ const e=(m.exits||[]).find(x=>x.dir===3); if(e){ goExit(p,e); return; } p.x=0; }
  else if(nx>=maxX){ const e=(m.exits||[]).find(x=>x.dir===1); if(e){ goExit(p,e); return; } p.x=maxX; }
  else p.x=nx;
  Y.needsRender=true; Y.tick();
}
function goExit(p,e){ p.map=e.to; p.x=e.tx; p.y=e.ty; Y.needsRender=true; Y.tick(5); }
// 检测玩家面前的实体(NPC/门/井)
Y.facingEntity = function(){
  const g=Y.game, p=g.player, m=Y.MAPS[p.map];
  if(m.type==="scene"){
    const lay=m._layout||{};
    const fx=p.x+(p.dir===1?6:p.dir===3?-6:0);
    const npc=(lay.npcs||[]).find(n=>n.alive!==false && Math.abs(n.x-fx)<12);
    if(npc) return {type:"npc", obj:npc};
    const well=(lay.objs||[]).find(o=>o.well && fx>o.x-2 && fx<o.x+o.w+2);
    if(well) return {type:"special", obj:{type:"well", label:"水井(喝水)"}};
    const exit=(lay.objs||[]).find(o=>o.kind==="exit" && fx>o.x-2 && fx<o.x+o.w+2);
    if(exit) return {type:"door", obj:{label:"进门(→下屏)", exit:true}};
    return null;
  }
  const dx=[0,1,0,-1][p.dir], dy=[-1,0,1,0][p.dir];
  const fx=p.x+dx, fy=p.y+dy;
  const sp=(m.special||[]).find(s=>s.x===fx&&s.y===fy);
  if(sp) return {type:"special", obj:sp};
  const door=(m.doors||[]).find(d=>d.x===fx&&d.y===fy);
  if(door) return {type:"door", obj:door};
  const npc=(m._npcs||[]).find(n=>n.alive&&n.x===fx&&n.y===fy);
  if(npc) return {type:"npc", obj:npc};
  return null;
};
// 确认键
Y.onConfirm = function(){
  const g=Y.game;
  if(g.state==='map'){
    const e=Y.facingEntity();
    if(!e){ Y.openMenu('main'); return; }
    if(e.type==='special') return Y.useSpecial(e.obj);
    if(e.type==='door'){ Y.enterDoor(e.obj); return; }
    if(e.type==='npc') return Y.openMenu('npc', e.obj);
    return;
  }
  if(g.state==='menu') return Y.activateMenu();
  if(g.state==='message') return Y.closeMessage();
  if(g.state==='battle') return Y.battleConfirm();
  if(g.state==='create') return Y.createConfirm();
};

Y.onCancel = function(){
  const g=Y.game;
  if(g.state==='menu'){ return Y.closeMenu(); }
  if(g.state==='map'){ Y.openMenu('main'); return; }
  if(g.state==='message'){ Y.closeMessage(); return; }
};

// 菜单方向
Y.menuMove = function(dir){
  const g=Y.game;
  if(g.state==='menu'){
    const m=g.menu;
    if(!m||!m.items) return;
    if(dir===0) g.cursor=(g.cursor + m.items.length -1)%m.items.length;
    if(dir===2) g.cursor=(g.cursor +1)%m.items.length;
    if(dir===3) g.cursor=(g.cursor + m.items.length -1)%m.items.length;
    if(dir===1) g.cursor=(g.cursor +1)%m.items.length;
    Y.needsRender=true;
  }
};

// 时间推进(步)
Y.tick = function(steps){
  steps=steps||1;
  const g=Y.game, p=g.player;
  g.time+=steps;
  g.tickCount+=steps;
  // 饥饿口渴
  p.food=Math.max(0,p.food-steps*0.02);
  p.water=Math.max(0,p.water-steps*0.03);
  // 内力与生命缓慢恢复(打坐/站立)
  p.force=Math.min(p.maxforce,p.force+steps*0.1);
  // 年龄: 每 AGE_TIME 步+1岁
  if(g.time % Y.AGE_TIME === 0) Y.ageUp(p);
  Y.recompute(p);
  Y.needsRender=true;
};

Y.recompute = function(p){
  const d=Y.derivedAttr(p);
  p.str=d.str; p.dex=d.dex; p.int=d.int; p.con=d.con; p.per=d.per; p.kar=d.kar;
  p.maxforce=Y.maxForce(p);
  p.maxhp=Y.maxHP(p);
  p.effhp = Math.min(p.effhp||p.maxhp, p.maxhp);
  if(p.hp>p.effhp) p.hp=p.effhp;
};

// 显示消息
Y.showMessage = function(lines, onClose){
  Y.game.state='message';
  Y.game.msg=lines; Y.game.msgClose=onClose||null;
  Y.needsRender=true;
};
Y.closeMessage = function(){
  const cb=Y.game.msgClose;
  Y.game.msg=null; Y.game.msgClose=null;
  Y.game.state='map';
  Y.needsRender=true;
  if(cb) cb();
};

Y.needsRender=true;
})();
