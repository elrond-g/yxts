// 英雄坛说 — LCD 渲染器 (纯物理像素, 瓦片网格 + 明显角色)
'use strict';
(function(){
const Y = window.YXTS;
Y.R = {};
// 点阵图绘制(文曲星原版 sprites.js)
Y.R.drawSprite = function(name, dx, dy, scale, color, bg){
  scale=scale||1;
  const sp=(window.YXTS_SPRITES||{})[name];
  if(!sp){ // 找不到则画个占位
    rect(dx,dy,16*scale,16*scale,(color||"#f0f").replace(/^#/, "#aa"));
    return false;
  }
  const rb=Math.ceil(sp.w/8);
  for(let r=0;r<sp.h;r++){
    const row=sp.rows[r]||[];
    for(let c=0;c<sp.w;c++){
      const byte=row[Math.floor(c/8)]||0;
      const bit=(byte>>(7-(c%8)))&1;
      if(bit) rect(dx+c*scale, dy+r*scale, scale, scale, color||Y.LCD_FG);
      else if(bg) rect(dx+c*scale, dy+r*scale, scale, scale, bg);
    }
  }
  return true;
};
// 已知 sprite 名?选男/女精灵
Y.R.spriteName = {};

let ctx, cav, CW, CH;
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","WenQuanYi Micro Hei",sans-serif';

Y.R.init = function(canvas, scale){
  cav = canvas; CW = Y.SCREEN_W*5; CH = Y.SCREEN_H*5;
  cav.width = CW; cav.height = CH; cav.style.width = CW+'px'; cav.style.height = CH+'px';
  ctx = cav.getContext('2d'); ctx.imageSmoothingEnabled = false;
  Y.R.CW = CW; Y.R.CH = CH; Y.R.S = 5; Y.R._ctx = ctx; Y.R.FONT = "\"PingFang SC\",\"Microsoft YaHei\",\"Noto Sans CJK SC\",sans-serif";
};
Y.R.clear = function(){ ctx.fillStyle = Y.LCD_BG; ctx.fillRect(0,0,CW,CH); };

function rect(x,y,w,h,c){ ctx.fillStyle=c; ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h)); }
function gridBox(x,y,w,h,fill,edge){ rect(x,y,w,h+1,fill); }  // 去掉瓦片描边,纯填色
function text(s,x,y,size,color,align){
  ctx.fillStyle=color||Y.LCD_FG; ctx.font=(size||15)+'px '+FONT;
  ctx.textBaseline='top'; ctx.textAlign=align||'left'; ctx.fillText(String(s),Math.floor(x),Math.floor(y));
}
Y.R.text=text; Y.R.fillText=(s,x,y)=>text(s,x,y,15);

// 瓦片配色: 鲜明拉开, 加深色边
const TILE_COL = {
  0:{f:'#7faa55',e:'#4a7a2a'}, // 草地
  1:{f:'#d4c878',e:'#8a7e3a'}, // 土路
  2:{f:'#3a6a9a',e:'#1a3a5a'}, // 水
  3:{f:'#2d5a2d',e:'#143d14'}, // 树/林
  4:{f:'#6a6a5a',e:'#2a2a2a'}, // 墙
  5:{f:'#b89a6a',e:'#6a4a2a'}, // 房地板
  6:{f:'#2a4a7a',e:'#10283a'}, // 井
  7:{f:'#e0c878',e:'#8a6a2a'}, // 门
  8:{f:'#8a5e2a',e:'#4a2a0a'}, // 桌
  9:{f:'#8a3a3a',e:'#4a1414'}, // 床
  10:{f:'#9a9a5a',e:'#5a5a2a'},// 旗杆
  11:{f:'#4a4a4a',e:'#1a1a1a'},// 山石
  12:{f:'#9a8a6a',e:'#5a4a2a'},// 桥
  13:{f:'#d4b878',e:'#8a6a2a'},// 沙
  14:{f:'#dce4ec',e:'#9aa0b0'},// 雪
  15:{f:'#b85a9a',e:'#6a2a5a'} // 花
};

Y.R.drawMap = function(map, cx, cy){
  Y.R._ctx = ctx;
  if(map.type==="scene" && map.screen && Y.layoutScene && Y.R.drawScene){
    Y.R.clear();
    const lay = Y.layoutScene(map.screen);
    map._layout = lay;
    if(!map._npcs && lay.npcs) map._npcs = lay.npcs;
    Y.R.drawScene(lay, cx);
    return;
  }
  Y.R.clear();
  const TS = Math.max(28, Math.floor(CW/13));   // ~61px/瓦片,约13列3行铺满
  const PCOLS = Math.ceil(CW/TS), PROWS = Math.ceil(CH/TS);
  const halfX = Math.floor(PCOLS/2), halfY = Math.floor(PROWS/2);
  const startX = cx-halfX, startY = cy-halfY;
  for(let vy=0; vy<PROWS+1; vy++){
    for(let vx=0; vx<PCOLS+1; vx++){
      const mx=startX+vx, my=startY+vy;
      let t=3; if(my>=0&&my<map.h&&mx>=0&&mx<map.w) t=map.tiles[my][mx];
      const px=vx*TS, py=vy*TS; const c=TILE_COL[t]||{f:Y.LCD_BG,e:'#888'};
      gridBox(px,py,TS+1,TS+1,c.f,c.e);
      drawDeco(px,py,t,TS);
    }
  }
  // 特殊点高亮(白框)
  (map.special||[]).forEach(s=>{
    const sx=(s.x-startX)*TS, sy=(s.y-startY)*TS;
    if(sx>=-TS&&sy>=-TS&&sx<CW&&sy<CH){ ctx.strokeStyle='#ffffff';ctx.lineWidth=3; ctx.strokeRect(sx+3,sy+3,TS-6,TS-6); rect(sx+TS/2-4,sy+TS/2-4,8,8,'#fff'); }
  });
  // 画 NPC(用原版点阵形象)
  (map._npcs||[]).forEach(n=>{
    if(!n||!n.alive) return;
    const nx=(n.x-startX)*TS, ny=(n.y-startY)*TS;
    if(nx>=-TS&&ny>=TS-30&&nx<CW&&ny<CH){
      drawNPCSprite(nx, ny, n, TS);
    }
  });
  // 玩家(居中, 原版点阵)
  drawRole(halfX*TS+TS/2-halfNPCw(TS), halfY*TS+TS/2-spriteH(16,TS), Y.game?Y.game.player.dir:2, Y.game?Y.game.player.gender:0, TS);
};

function drawDeco(x,y,t,T){
  const u=T/20;
  if(t===3){ rect(x+5*u,y+8*u,12*u,9*u,'#1f3a1a'); rect(x+7*u,y+3*u,8*u,6*u,'#2f5a2f'); rect(x+10*u,y+1*u,3*u,4*u,'#3f6a3f'); }   // 树
  if(t===2){ rect(x+4*u,y+8*u,14*u,8*u,'#2a5a8a'); rect(x+6*u,y+12*u,4*u,3*u,'#4a7aaa'); rect(x+11*u,y+11*u,3*u,2*u,'#4a7aaa'); } // 水
  if(t===6){ rect(x+4*u,y+4*u,14*u,14*u,'#1a2a4a'); rect(x+8*u,y+2*u,4*u,6*u,'#cde'); rect(x+9*u,y+9*u,4*u,6*u,'#1a3a5a'); } // 井
  if(t===7){ rect(x+7*u,y+4*u,6*u,16*u,'#caa060'); rect(x+8*u,y+1*u,4*u,6*u,'#8a6a2a'); rect(x+9*u,y+8*u,3*u,3*u,'#4a2a0a'); } // 门
  if(t===8){ rect(x+3*u,y+8*u,16*u,3*u,'#6a3a1a'); rect(x+3*u,y+5*u,16*u,3*u,'#6a3a1a'); rect(x+5*u,y+11*u,3*u,4*u,'#4a2a0a'); rect(x+13*u,y+11*u,3*u,4*u,'#4a2a0a'); } // 桌
  if(t===9){ rect(x+2*u,y+5*u,16*u,11*u,'#7a2a2a'); rect(x+3*u,y+6*u,7*u,3*u,'#cda'); rect(x+10*u,y+6*u,7*u,3*u,'#cda'); } // 床
  if(t===10){ rect(x+9*u,y+2*u,2*u,16*u,'#8a8a4a'); rect(x+4*u,y+2*u,12*u,3*u,'#b8b86a'); rect(x+8*u,y+5*u,4*u,2*u,'#cdee'); } // 旗杆
  if(t===11){ rect(x+3*u,y+3*u,14*u,14*u,'#2a2a2a'); rect(x+6*u,y+6*u,8*u,8*u,'#5a5a5a'); rect(x+8*u,y+8*u,4*u,4*u,'#8a8a8a'); } // 山石
  if(t===12){ rect(x+2*u,y+5*u,18*u,3*u,'#c8b890'); rect(x+2*u,y+12*u,18*u,3*u,'#c8b890'); } // 桥
  if(t===15){ rect(x+6*u,y+6*u,5*u,5*u,'#c84a9a'); rect(x+10*u,y+8*u,4*u,4*u,'#e87aca'); rect(x+13*u,y+6*u,3*u,3*u,'#9a3a7a'); } // 花
}

// 角色: 大头+身+腿+黑边框+方向箭头
function drawRole(x,y,dir,gender,T){
  // 文曲星原版主角精灵: 男用 img_man_*, 女用 img_man2_*(或自选形象)
  const su=T/16;                       // 缩放: 16px源 → T
  const set = (gender===Y.GENDER_F) ? "man2" : "man";
  const dirMap={0:"behind",1:"right",2:"front",3:"left"};
  const walk=( (Math.floor(Date.now()/300))%2===0 ) ? "walk":"";
  let name = (dir===3) ? `img_${set}_left${walk}` : (dir===1) ? `img_${set}_right${walk}` : (dir===0) ? `img_${set}_behind` : `img_${set}_front`;
  // 精灵宽14, 高16, 居中放置(减去半个宽差)
  const sp=(window.YXTS_SPRITES||{})[name];
  const sw=sp?sp.w:14, sh=sp?sp.h:16;
  const px = x + (T - sw*su)/2;
  const py = y + (T - sh*su);
  // 阴影
  rect(px, py+sh*su-2, sw*su, 3, "rgba(0,0,0,0.35)");
  Y.R.drawSprite(name, px, py, su, "#0a1a0a");
  // 方向箭头(鲜亮, 便于辨识朝向)
  ctx.fillStyle = gender===Y.GENDER_F ? "#ff8ace" : "#5aa0ff";
  const cx=x+T/2; if(dir===0){tri(cx,y-4,cx-5,y+2,cx+5,y+2);} if(dir===2){tri(cx,y+T+4,cx-5,y+T-2,cx+5,y+T-2);}
}
function tri(x1,y1,x2,y2,x3,y3){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineTo(x3,y3);ctx.closePath();ctx.fill();}
function halfNPCw(T){const sp=(window.YXTS_SPRITES||{}).img_man_front;return ((T-(sp?sp.w:14)*(T/16))/2);}
function spriteH(h16,T){return (T-16*(T/16))/2;}
// 画NPC: 用映射到该NPC的原版形象点阵
function drawNPCSprite(nx, ny, n, T){
  const su=T/16;
  const spName = "img_"+((window.YXTS_NPC_SPRITES||{})[n.label]||"boy1");
  const sp=(window.YXTS_SPRITES||{})[spName]||(window.YXTS_SPRITES||{}).img_boy1;
  if(!sp)return;
  const sw=sp.w, sh=sp.h;
  const px = nx + (T - sw*su)/2;
  const py = ny + (T - sh*su);
  // 暗色底色矩形让NPC在地图上更醒目
  rect(px-1, py-1, sw*su+2, sh*su+2, "rgba(40,20,40,0.25)");
  Y.R.drawSprite(spName, px, py, su, "#1a1a1a");
}
// HUD: 顶部黑底白字
Y.R.drawHUD = function(p){
  ctx.fillStyle='rgba(8,16,8,0.92)'; ctx.fillRect(0,0,CW,52);
  ctx.strokeStyle='#7a9a7a'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(0,52); ctx.lineTo(CW,52); ctx.stroke();
  text('['+Y.paiName(p.pai)+'] '+p.name+'  '+p.age+'岁', 6, 4, 16, '#eef');
  text('气 '+p.hp+'/'+p.maxhp+'   内 '+Math.floor(p.force)+'   经验 '+p.exp+'   潜能 '+p.pot, 6, 23, 14, '#cde');
  text('食'+Math.floor(p.food)+' 水'+Math.floor(p.water)+' 金'+p.money+' 德'+p.daode+'  ◈'+(Y.MAPS[p.map]&&Y.MAPS[p.map].name||''), 6, 40, 13, '#9fb');
};

Y.R.drawTextBox = function(lines, opts){
  opts=opts||{}; const fs=Math.max(16,Math.floor(CH/22)), lh=fs+5, pad=8;
  const boxH=lines.length*lh+pad*2, y0=CH-boxH-6;
  ctx.fillStyle='rgba(8,16,8,0.95)'; ctx.fillRect(0,y0,CW,boxH);
  ctx.strokeStyle='#9fbf7f'; ctx.lineWidth=2; ctx.strokeRect(2,y0+2,CW-4,boxH-4);
  lines.forEach((ln,i)=>{ if(ln!==undefined) text(ln,pad,y0+pad+i*lh,fs); });
  if(opts.cursor!==undefined) text('▶',2,y0+pad+opts.cursor*lh,fs,'#ffea3a');
};

Y.R.drawMenuBox = function(x,y,w,h,items,sel,title){
  ctx.fillStyle='rgba(8,16,8,0.95)'; ctx.fillRect(x,y,w,h);
  ctx.strokeStyle='#9fbf7f'; ctx.lineWidth=2; ctx.strokeRect(x+2,y+2,w-4,h-4);
  if(title) text(title,x+10,y+6,17,'#ffea3a');
  items.forEach((it,i)=>{ text((i===sel?'▶  ':'    ')+it,x+14,y+34+i*22,i===sel?16:15,i===sel?'#fff':'#cde'); });
};

})();
