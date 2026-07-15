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
  Y.game = {
    player: playerData || Y.newPlayer({}),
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
    const m = Y.MAPS[key];
    m._npcs = (m.npcs||[]).map(n=>{
      if(n.id<0) return null;
      const inst = Y.cloneNPC(n.id);
      inst.x=n.x; inst.y=n.y;
      inst.label = n.label || (D.npcs[n.id]&&D.npcs[n.id].label) || inst.label;
      return inst;
    }).filter(Boolean);
  }
};

// 朝某方向移动
Y.movePlayer = function(dir){
  const g=Y.game, p=g.player;
  if(g.state!=='map') return;
  p.dir = dir;
  const dx=[0,1,0,-1][dir], dy=[-1,0,1,0][dir];
  const m = Y.MAPS[p.map];
  const nx=p.x+dx, ny=p.y+dy;
  // 检测NPC阻挡(面朝但不可穿过)
  if(!walkable(m,nx,ny)){ Y.needsRender=true; return; }
  // 检测门
  const door = (m.doors||[]).find(d=>d.x===nx&&d.y===ny);
  if(door){
    if(door.cmd==='enter'){ Y.enterDoor(door); return; }
    p.map=door.to; p.x=door.tx; p.y=door.ty;
    Y.needsRender=true; Y.tick(5); return;
  }
  p.x=nx; p.y=ny;
  Y.needsRender=true;
  Y.tick();
};

// 检测玩家面前的NPC或门
Y.facingEntity = function(){
  const g=Y.game, p=g.player, m=Y.MAPS[p.map];
  const dx=[0,1,0,-1][p.dir], dy=[-1,0,1,0][p.dir];
  const fx=p.x+dx, fy=p.y+dy;
  // 特殊物
  const sp = (m.special||[]).find(s=>s.x===fx&&s.y===fy);
  if(sp) return {type:'special', obj:sp};
  const door=(m.doors||[]).find(d=>d.x===fx&&d.y===fy);
  if(door) return {type:'door', obj:door};
  const npc=(m._npcs||[]).find(n=>n.alive&&n.x===fx&&n.y===fy);
  if(npc) return {type:'npc', obj:npc};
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
