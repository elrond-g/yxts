// 英雄坛说 — LCD 渲染器 (纯物理像素, 瓦片网格 + 明显角色)
'use strict';
(function(){
const Y = window.YXTS;
Y.R = {};
let ctx, cav, CW, CH;
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","WenQuanYi Micro Hei",sans-serif';

Y.R.init = function(canvas, scale){
  cav = canvas; CW = Y.SCREEN_W*5; CH = Y.SCREEN_H*5;
  cav.width = CW; cav.height = CH; cav.style.width = CW+'px'; cav.style.height = CH+'px';
  ctx = cav.getContext('2d'); ctx.imageSmoothingEnabled = false;
  Y.R.CW = CW; Y.R.CH = CH; Y.R.S = 5;
};
Y.R.clear = function(){ ctx.fillStyle = Y.LCD_BG; ctx.fillRect(0,0,CW,CH); };

function rect(x,y,w,h,c){ ctx.fillStyle=c; ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h)); }
function gridBox(x,y,w,h,fill,edge){ rect(x,y,w,h,fill); ctx.strokeStyle=edge; ctx.lineWidth=2; ctx.strokeRect(x+1,y+1,w-2,h-2); }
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
  // 玩家(居中, 放大显眼)
  drawRole(halfX*TS+TS/2, halfY*TS+TS/2, Y.game?Y.game.player.dir:2, Y.game?Y.game.player.gender:0, TS);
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
function drawRole(cx,cy,dir,gender,T){
  const u=T/16;
  const head=gender===Y.GENDER_F?'#d85aa0':'#5a8ad8';
  // 阴影
  rect(cx-7*u,cy+8*u,14*u,2*u,'rgba(0,0,0,0.3)');
  // 头(圆方块+黑边)
  gridBox(cx-6*u,cy-7*u,12*u,11*u,head,'#1a1a2a');
  // 眼
  rect(cx-3*u,cy-3*u,2*u,2*u,'#1a1a2a'); rect(cx+1*u,cy-3*u,2*u,2*u,'#1a1a2a');
  // 身(绿袍+黑边)
  gridBox(cx-7*u,cy+4*u,14*u,8*u,'#3a7a3a','#1a3a1a');
  // 腿
  rect(cx-4*u,cy+12*u,3*u,3*u,'#3a3a2a'); rect(cx+1*u,cy+12*u,3*u,3*u,'#3a3a2a');
  // 方向箭头(鲜明黄)
  ctx.fillStyle='#ffea3a';
  if(dir===0){ ctx.beginPath(); ctx.moveTo(cx,cy-10*u); ctx.lineTo(cx-3*u,cy-7*u); ctx.lineTo(cx+3*u,cy-7*u); ctx.fill(); }       // 上
  if(dir===2){ ctx.beginPath(); ctx.moveTo(cx,cy+16*u); ctx.lineTo(cx-3*u,cy+13*u); ctx.lineTo(cx+3*u,cy+13*u); ctx.fill(); }      // 下
  if(dir===1){ ctx.beginPath(); ctx.moveTo(cx+10*u,cy); ctx.lineTo(cx+7*u,cy-3*u); ctx.lineTo(cx+7*u,cy+3*u); ctx.fill(); }        // 右
  if(dir===3){ ctx.beginPath(); ctx.moveTo(cx-10*u,cy); ctx.lineTo(cx-7*u,cy-3*u); ctx.lineTo(cx-7*u,cy+3*u); ctx.fill(); }        // 左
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
