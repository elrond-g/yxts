// 英雄坛说 — 街景渲染(忠于原版: spaceID间隔排版, 单屏, 门换屏)
'use strict';
(function(){
const Y = window.YXTS;
const SP = () => (window.YXTS_SPRITES||{});
const SRC = () => (window.YXTS_MAPS_SRC||{});
const FONT = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';

// 屏幕常量(原版): 160逻辑宽, 物件每空间格单元 Unit_Width=32 逻辑? 实际物件按图宽.
// 我们用"逻辑像素"排版: 屏宽 SCREENW_LOGIC=160, 物件按其精灵宽(逻辑)逐个累加 + gap*SPACE。
// 但原版图宽已是逻辑像素(img_house2 64), 一个屏装不下多个! 所以原版实际是 滚动/切屏.
// 简化模型: 一条街 = street_map全部物件水平排开(间隔累加), 玩家在其中走, 屏幕窗口160逻辑宽跟随滚动; 门(EXIT)切换相邻街景屏.

const LOGIC_W = 160;     // 一屏逻辑宽(原版)
const SPACE = 8;         // gap 单位对应的逻辑像素(约一格空间)

// 将一个街景屏的物件序列(layout) 布局成带x坐标的物件数组(间隔累加)
Y.layoutScene = function(screenName){
  const src = SRC();
  const scr = src[screenName];
  if(!scr) return {objs:[], npcs:[], w:LOGIC_W, name:screenName};
  let x = 0;
  const objs = []; const npcs = [];
  (scr.objs||[]).forEach(o=>{
    x += o.gap * SPACE;
    const sp = SP()[o.sprite]; const w = sp?sp.w:16;
    if(o.kind==='npc'){
      // 用 cloneNPC 取真实属性(str/dex/int/con/hp/maxhp/exp/daode/desc...), 再叠加街景坐标
      const spLabel = (src.__npcLabels && src.__npcLabels[o.id]) || o.id;
      // 找到该 NPC 在 data 里的真实 id(按 codename)
      const npcId = Y.indexOfNPC(spLabel);
      const base = (npcId>=0 && Y.cloneNPC) ? Y.cloneNPC(npcId) : null;
      const inst = base || {};
      inst.id = o.id;
      inst.label = o.label||o.id;
      inst.name = base && base.name ? base.name : (o.label||o.id);
      inst.spLabel = spLabel;
      inst.x = x + w/2;
      inst.alive = true;
      npcs.push(inst);
    } else if(o.kind==='exit'){
      objs.push({sprite:o.sprite, x:x, w, kind:'exit', raw:o, hitW:w});
    } else if(o.sprite || o.kind==='sign'){
      objs.push({sprite:o.sprite||'img_sign', x:x, w, kind:o.kind, raw:o, hitW:w, well:o.id==='WELL_ID'});
    }
    x += w;
  });
  return {objs, npcs, w:Math.max(x, LOGIC_W), name:screenName};
};

// 渲染: 玩家在screenName屏, px=玩家逻辑x(0..w). 相机窗口跟随.
Y.R.drawScene = function(sceneLayout, px){
  const ctx = Y.R._ctx;
  const CW = Y.R.CW, CH = Y.R.CH, S = Y.R.S;   // S=5
  const W = sceneLayout.w || LOGIC_W;
  // 相机: 玩家居中, clamp
  let camX = px - LOGIC_W/2;
  camX = Math.max(0, Math.min(camX, W - LOGIC_W));
  if(W <= LOGIC_W) camX = 0;
  const ox = -camX * S;
  // 天空+地面(原版基线50/80)
  const groundY = 50;
  ctx.fillStyle = '#aeb878'; ctx.fillRect(0,0,CW,CH);
  ctx.fillStyle = '#9aa86a'; ctx.fillRect(0, groundY*S, CW, CH-groundY*S);
  ctx.fillStyle = '#6a7a3a'; ctx.fillRect(0, groundY*S, CW, 2);
  // 招牌+物件(按Y排序:物件先画,人物后)
  const draws=[];
  sceneLayout.objs.forEach(o=>draws.push({t:'o',d:o,sortY:0}));
  sceneLayout.npcs.forEach(n=>draws.push({t:'n',d:n,sortY:groundY+2}));
  const p = Y.game? Y.game.player:null;
  if(p) draws.push({t:'p',d:p,sortY:groundY+1});
  draws.forEach(it=>{
    if(it.t==='o'){
      const o=it.d, sp=SP()[o.sprite]; if(!sp)return;
      const sc = S; const dx=ox+o.x*S, dy=groundY*S-sp.h*sc;
      Y.R.drawSprite(o.sprite, dx, dy, sc, '#1a1a1a');
      if(o.well){ ctx.strokeStyle='#cde';ctx.lineWidth=2;ctx.strokeRect(dx,dy,sp.w*sc,sp.h*sc); }
      if(o.kind==='exit'){ ctx.strokeStyle='#ffea3a';ctx.lineWidth=3;ctx.strokeRect(dx,dy,sp.w*sc,sp.h*sc); }
    } else if(it.t==='n'){
      const n=it.d; const spName='img_'+((window.YXTS_NPC_SPRITES||{})[n.spLabel]||'boy1');
      const sp=SP()[spName]||SP().img_boy1; if(!sp)return;
      const sc=S; const dx=ox+(n.x-sp.w/2)*S, dy=groundY*S-sp.h*sc;
      Y.R.drawSprite(spName, dx, dy, sc, '#1a1a1a');
      ctx.fillStyle='#0a1a0a';ctx.font='11px '+FONT;ctx.textAlign='center';
      ctx.fillText(n.name||n.label||n.id, dx+sp.w*sc/2, dy-2); ctx.textAlign='left';
    } else if(it.t==='p'){
      const pl=it.d; const set=(pl.gender===Y.GENDER_F)?'man2':'man';
      const dir=pl.dir;
      const sprName = dir===3 ? ('img_'+set+'_left')
                   : dir===1 ? ('img_'+set+'_right')
                   : dir===0 ? ('img_'+set+'_behind')
                   : ('img_'+set+'_front');
      const sp=SP()[sprName]||SP().img_man_front; const sc=S;
      const dx=ox+(pl.x-sp.w/2)*S, dy=groundY*S-sp.h*sc;
      ctx.fillStyle='rgba(40,20,40,0.2)';ctx.fillRect(dx-2,dy,sp.w*sc+4,sp.h*sc);
      Y.R.drawSprite(sprName, dx, dy, sc, '#1a1430');
      ctx.strokeStyle='#ffd84a';ctx.lineWidth=2;ctx.strokeRect(dx-2,dy-2,sp.w*sc+4,sp.h*sc+4);
    }
  });
};

})();
