// 英雄坛说 — 主入口: 绑定输入、渲染循环、角色创建
'use strict';
(function(){
const Y = window.YXTS;

Y.enterDoor = function(door){
  const p=Y.game.player;
  // 街景建筑门 → 进入房间地图
  if(door.enterRoom){
    const room = Y.MAPS[door.enterRoom];
    if(room){ p.map = door.enterRoom; p.x = room.w?Math.floor(room.w/2):3; p.y = room.h?room.h-2:5; p.dir=0; Y.game.state='map'; Y.needsRender=true; Y.tick(3); return; }
  }
  // 街景屏之间的门(EXIT, 换到下一街景屏)
  if(door.isSceneExit){
    const m=Y.MAPS[p.map];
    const doors=(window.YXTS_MAPS_SRC.__doors||{})[m.screen]||[];
    const dr=doors.find(x=>x.exit)||doors[0];
    if(dr){ m.screen=dr.exit; m._layout=null; m._npcs=null; p.x=10; Y.game.state='map'; Y.needsRender=true; Y.tick(5); return; }
  }
  // 中段出口(midExit): 街道中段的路标,换到第3邻居屏
  if(door.midExit){
    const tgt=Y.MAPS[door.toMap]; if(tgt && tgt.type==='scene'){
      const lay=tgt._layout||(Y.layoutScene&&Y.layoutScene(tgt.screen))||{w:140};
      p.map=door.toMap; p.x=Math.floor(lay.w*0.5); p.y=0; p.dir=1; Y.game.state='map'; Y.needsRender=true; Y.tick(5); return;
    }
  }
  // 普通/网格地图门: 切到目标图, 并优先落到"指回来源图"的反向门旁边(避免每次回起点)
  const ex = door.exit || door;
  const fromMap = p.map;
  const toMap = ex.to||ex.enterRoom||p.map;
  let nx = ex.tx!=null?ex.tx:p.x, ny = ex.ty!=null?ex.ty:p.y;
  const tgt = Y.MAPS[toMap];
  // 目标是街景(scene): 用街道逻辑坐标, 走到来源对应的一端
  if(tgt && tgt.type==='scene'){
    const tgtLay = tgt._layout || (Y.layoutScene && Y.layoutScene(tgt.screen));
    const sw = tgtLay ? tgtLay.w : 140;
    // 来源是房间→回到街中部; 来源是pingan(镇中心)→门派街左端(回镇); 来源是门派街→回镇上接近原出口处
    if(fromMap==='pingan_center'){
      // 从平安镇进门派街, 落街道中部
      nx = Math.floor(sw*0.4); ny=0; p.dir=1;
    } else {
      // 从门派街回平安镇, 落平安镇街尾(原出门处对面)
      nx = (toMap==='pingan_center')? (tgtLay?Math.min(20, Math.floor(sw*0.05)):30) : Math.floor(sw*0.5); ny=0; p.dir=3;
    }
  } else if(tgt && (tgt.doors||tgt.exits)){
    // 找目标图里指向 fromMap 的门
    const rev = (tgt.doors||[]).find(d=>d.to===fromMap) || (tgt.exits||[]).find(d=>d.to===fromMap);
    if(rev){
      // 落在反向门"外侧一格"(远离该门的方向), 让玩家面朝出口
      if(rev.x!=null && rev.y!=null){
        if(rev.x<=1) nx=3; else if(rev.x>=(tgt.w||18)-1) nx=(tgt.w||18)-3;
        if(rev.y<=1) ny=3; else if(rev.y>=(tgt.h||10)-1) ny=(tgt.h||10)-3;
        p.dir = (rev.x<=1)?0 : (rev.x>=(tgt.w||18)-1)?2 : (rev.y<=1)?0 : 2;
      }
    }
  }
  p.map=toMap; p.x=nx; p.y=ny;
  Y.game.state='map'; Y.needsRender=true; Y.tick(3);
};

Y.useSpecial = function(sp){
  const p=Y.game.player;
  if(sp.type==='well'){ p.water=Math.min(p.maxwater,p.water+80); Y._menuPopMsg('你舀了一碗井水喝下，解了渴。(饮水+80)'); return; }
  if(sp.type==='bed'){ if(p.map==='home_player'){ p.hp=p.effhp; p.food=Math.min(p.maxfood,p.food+30); Y._menuPopMsg('你在自家床上睡了一觉，精神焕发。'); } else Y._menuPopMsg('这不是你的床。'); return; }
  if(sp.type==='mat'){ Y._menuPopMsg('草席上躺了一会儿。'); return; }
  if(sp.type==='suicide_tree'){
    if(!Y.G.has(p,Y.I.goods.ROPE)){ Y._menuPopMsg('歪脖树前你若想自尽，需先备好「麻绳」。(去杂货铺买)'); return; }
    if(confirm('在此了断一生?将返回现实世界(存档删除)。')){ Y.clearSave(); alert('你自缢于歪脖树……魂归现实世界。'); location.reload(); }
    return;
  }
  if(sp.type==='cave'){
    const altar=Y.P.ALTARS.find(a=>a.map===p.map&&a.x===sp.x&&a.y===sp.y);
    if(altar) return Y.handleAltar(altar);
    Y._menuPopMsg('山洞黑黢黢的。');
    return;
  }
  if(sp.type==='ferry'){ Y._menuPopMsg('渡船前往冰火岛。'); p.map='yinghe_dock'; p.x=8;p.y=8; Y.needsRender=true; return; }
  Y._menuPopMsg('什么也没发生。'+(sp.label||''));
};

// ===== 角色创建 =====
Y.startCreate = function(){
  Y.game={state:'create', cursor:0, create:{pic:0,name:'',pwd:'',str:20,dex:20,int:20,con:20,per:0,kar:0,attrSel:'str'}, player:null, tickCount:0, time:0};
  // 80点分配: str/dex/int/con 各10-30, 总≤80, per/kar固定
  Y.recompute=Y.recompute||function(){};
  Y.needsRender=true;
  Y._createStep=0; // 0形象 1姓名 2密码 3属性 4确认
};
function boot(){
  const canvas=document.getElementById('screen');
  Y.R.init(canvas, 5);
  Y.KEY.install(window);
  // 全局分发
  Y.KEY.on('up',()=>{ const g=Y.game; if(g.state==='map'){Y.movePlayer(0);} else if(g.state==='menu'){Y.menuMove(0);} else if(g.state==='battle'){Y.game.battle.menuCur=(Y.game.battle.menuCur+5)%6; Y.needsRender=true;} else if(g.state==='create'){createNav(0);} else if(g.state==='message'){} });
  Y.KEY.on('down',()=>{ const g=Y.game; if(g.state==='map'){Y.movePlayer(2);} else if(g.state==='menu'){Y.menuMove(2);} else if(g.state==='battle'){Y.game.battle.menuCur=(Y.game.battle.menuCur+1)%6; Y.needsRender=true;} else if(g.state==='create'){createNav(2);} });
  Y.KEY.on('left',()=>{ const g=Y.game; if(g.state==='map'){Y.movePlayer(3);} else if(g.state==='menu'){Y.menuMove(3);} else if(g.state==='create'){createNav(3);} else if(g.state==='battle'){} });
  Y.KEY.on('right',()=>{ const g=Y.game; if(g.state==='map'){Y.movePlayer(1);} else if(g.state==='menu'){Y.menuMove(1);} else if(g.state==='create'){createNav(1);} });
  Y.KEY.on('confirm',()=>{ const g=Y.game; if(g.state==='create'){createConfirm();} else Y.onConfirm(); });
  Y.KEY.on('cancel',()=>{ const g=Y.game; if(g.state==='create'){} else Y.onCancel(); });
  Y.KEY.on('menu',()=>{ const g=Y.game; if(g.state==='map') Y.openMenu('main'); });
  Y.KEY.on('num', (n)=>{ if(Y.game.state==='create' && Y._createStep===1){ if(Y.game.create.name.length<20) Y.game.create.name+=n; Y.needsRender=true; }});

  // 启动: 存档则直接进, 否则创建
  if(Y.hasSave()){
    const data=Y.load();
    Y.startGame(data);
    Y.game.state='map';
  } else {
    Y.startCreate();
  }
  // 渲染循环
  function loop(){ render(); requestAnimationFrame(loop); }
  loop();
  // 兜底: headless/某些环境下 RAF 可能不触发, 用 50ms 定时器持续渲染
  if(!window.__yxtsInterval) window.__yxtsInterval=setInterval(function(){ try{render();}catch(e){} }, 50);
  loop();
}
// DOM 可能已就绪(脚本在body底部), 故兜底立即启动
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

// ===== 渲染分发 =====
function render(){
  try{
  const g=Y.game;
  if(!g){ Y.R.clear(); return; }
  // 每帧重绘(map/battle/create 菜单需持续刷新)
  if(g.state==='create'){ Y.R.clear(); renderCreate(); }
  else if(g.state==='map'){ const m=Y.MAPS[g.player.map]; Y.R.drawMap(m, g.player.x, g.player.y); Y.R.drawHUD(g.player); renderFacing(); }
  else if(g.state==='menu'){ const m=Y.MAPS[g.player.map]; Y.R.drawMap(m,g.player.x,g.player.y); Y.R.drawHUD(g.player); renderMenu(); }
  else if(g.state==='message'){ const m=Y.MAPS[g.player.map]; Y.R.drawMap(m,g.player.x,g.player.y); Y.R.drawHUD(g.player); Y.R.drawTextBox(g.msg||[]); }
  else if(g.state==='battle'){ renderBattle(); }
  Y.needsRender=true; // 持续渲染,简化状态机
  }catch(e){}
}
function renderFacing(){
  const g=Y.game; const e=Y.facingEntity();
  let hint='';
  const nameOf=o=>o.name||o.label||o.nickname||o.id||'';
  if(e){ if(e.type==='special') hint='[Enter]'+nameOf(e.obj); else if(e.type==='npc') hint='面对 '+(e.obj.name||e.obj.label||e.obj.id||''); else if(e.type==='door') hint='[Enter]'+nameOf(e.obj)+'进入'; }
  if(hint){ Y.R.text(hint, Y.R.CW/2-60, Y.R.CH-26, 14, '#eef'); }
}
function renderMenu(){
  const g=Y.game; const m=g.menu; if(!m) return;
  const items=m.items.map(i=>i.label);
  const cnt=items.length;
  const menuW=210, menuH=cnt*20+50;
  const mx=Y.R.CW-menuW-8, my=58;
  Y.R.drawMenuBox(mx,my,menuW,menuH, items, g.cursor, m.title||'菜单');
}
function renderBattle(){
  const g=Y.game; const b=g.battle; if(!b) return;
  Y.R.clear();
  const p=g.player,e=b.enemy;
  // 标题
  Y.R.text('★ 战 斗 ★', Y.R.CW/2-50, 6, 20, '#ffea7a');
  Y.R.text('你 vs '+e.name, 16, 40, 18);
  // 双方状态(左右)
  Y.R.text('【你】'+p.name, 16, 70, 14);
  Y.R.text('气'+p.hp+'/'+p.maxhp, 16, 92, 13);
  Y.R.text('内'+Math.floor(p.force)+' 加力'+(p.pflvl||0), 16, 110, 13);
  Y.R.text('【敌】'+e.name, Y.R.CW/2+20, 70, 14);
  Y.R.text('气'+e.hp+'/'+e.maxhp, Y.R.CW/2+20, 92, 13);
  // 作战选项(左侧列表)
  const opts=['普通攻击','使用绝招','使用内力','使用物品','调整招式','逃跑'];
  Y.R.text('─你的行动─', 16, 140, 13);
  opts.forEach((o,i)=>{ Y.R.text((i===b.menuCur?'▶ ':'   ')+o, 20, 160+i*22, 16); });
  // 战斗日志(底部)
  Y.R.drawTextBox((g.log||[]).slice(-3));
}
function renderCreate(){
  const g=Y.game, c=g.create;
  const W=Y.R.CW, H=Y.R.CH;
  const cx=W/2; // 居中横坐标
  const step=Y._createStep;
  // 上方标题
  Y.R.text('★ 英 雄 坛 说 ★', cx, 24, 30, '#ffea7a', 'center');
  Y.R.text('— 角色创建 —', cx, 62, 18, '#a8c08a', 'center');
  // 画一个居中的内容面板背景(加深)
  const ctx=document.getElementById('screen').getContext('2d');
  ctx.fillStyle='#16221a';
  ctx.fillRect(60, 100, W-120, H-150);
  ctx.strokeStyle='#5a7a5a'; ctx.lineWidth=2;
  ctx.strokeRect(62,102, W-124, H-154);
  if(step===0){
    Y.R.text('选 择 形 象', cx, 122, 20, '#cde', 'center');
    Y.R.text('（←→ 选择，Enter 确认）', cx, 152, 13, '#8a9a7a', 'center');
    Y.R.text((c.pic===0?'▶ ':'   ')+'男  ·  侠 客', cx, 200, 24, c.pic===0?'#fff':'#9fb09a', 'center');
    Y.R.text((c.pic===1?'▶ ':'   ')+'女  ·  侠 女', cx, 240, 24, c.pic===1?'#fff':'#9fb09a', 'center');
  } else if(step===1){
    Y.R.text('输 入 姓 名', cx, 122, 20, '#cde', 'center');
    Y.R.text('(汉字/字母/数字, Enter 确认)', cx, 152, 13, '#8a9a7a', 'center');
    Y.R.text(c.name+'_', cx, 210, 28, '#fff', 'center');
  } else if(step===2){
    Y.R.text('设 置 密 码', cx, 122, 20, '#cde', 'center');
    Y.R.text('(可留空, Enter 确认)', cx, 152, 13, '#8a9a7a', 'center');
    Y.R.text('*'.repeat(c.pwd.length)+'_', cx, 210, 28, '#fff', 'center');
  } else if(step===3){
    Y.R.text('分配先天属性', cx, 122, 20, '#cde', 'center');
    Y.R.text('每项 10-30，四项总和 ≤ 80', cx, 152, 13, '#8a9a7a', 'center');
    const attrs=[['膂力','str'],['敏捷','dex'],['悟性','int'],['根骨','con']];
    attrs.forEach((a,i)=>{
      const sel=g.cursor===i;
      Y.R.text((sel?'▶ ':'   ')+a[0]+'   '+c[a[1]]+'   ←→', cx, 185+i*34, 20, sel?'#ffea7a':'#9fb09a', 'center');
    });
    const sum=c.str+c.dex+c.int+c.con;
    Y.R.text('已分配 '+sum+' / 80', cx, 320, 16, sum>80?'#f88':(sum===80?'#8f8':'#cde'), 'center');
    Y.R.text('←→换项  ↑↓加减  Enter 确认', cx, 345, 12, '#8a9a7a', 'center');
  } else if(step===4){
    Y.R.text('确 认 创 建？', cx, 200, 24, '#ffea7a', 'center');
    Y.R.text('按 Enter 开始游戏', cx, 240, 16, '#9fb09a', 'center');
  }
}
window.__renderCreateCursor=function(g){return g.cursor;};



function createNav(dir){
  const g=Y.game,c=g.create;
  if(Y._createStep===0){ c.pic=(c.pic+ (dir===1?1:dir===3?0:0))%2; if(dir===1||dir===3) c.pic = dir===1?1:0; Y.needsRender=true; }
  else if(Y._createStep===3){
    const attrs=['str','dex','int','con'];
    g.cursor=(g.cursor+ (dir===1?1:dir===3?-1:0)+4)%4;
    c.attrSel=attrs[g.cursor];
    if(dir===0) c[c.attrSel]=Math.max(10,c[c.attrSel]+1) /*up*/, adjustSum(c);
    if(dir===2) c[c.attrSel]=Math.min(30,c[c.attrSel]-1), adjustSum(c);
    if(dir===1||dir===3){ /*只移光标*/ }
    Y.needsRender=true;
  }
}
function adjustSum(c){ const s=c.str+c.dex+c.int+c.con; if(s>80){ c[c.attrSec||'str']-=1; } }

function createConfirm(){
  const g=Y.game,c=g.create;
  if(Y._createStep===0){ Y._createStep=1; g.cursor=0; }
  else if(Y._createStep===1){ if(!c.name){c.name='无名';} Y._createStep=2; }
  else if(Y._createStep===2){ Y._createStep=3; g.cursor=0; c.attrSel='str'; }
  else if(Y._createStep===3){ const s=c.str+c.dex+c.int+c.con; if(s>80){Y._menuPopMsg&&0; alert('属性总和超过80!'); return;} Y._createStep=4; }
  else if(Y._createStep===4){
    const per=10+Math.floor(c.int/4), kar=10+Math.floor(c.con/4);
    const p=Y.newPlayer({name:c.name,pwd:c.pwd,picId:c.pic,gender:c.pic,str:c.str,dex:c.dex,int:c.int,con:c.con,per,kar});
    Y.startGame(p); Y.game.state='map'; Y.save(p);
  }
  Y.needsRender=true;
}

// 英文/中文键入支持
window.addEventListener('keydown', function(ev){
  if(Y.game && Y.game.state==='create'){
    if(Y._createStep===1 && ev.key.length===1 && /[\w一-龥]/.test(ev.key)){
      Y.game.create.name+=ev.key; Y.needsRender=true; ev.preventDefault();
    } else if(Y._createStep===2 && ev.key.length===1){
      Y.game.create.pwd+=ev.key; Y.needsRender=true; ev.preventDefault();
    }
  }
});
})();
