// 英雄坛说 — 菜单系统 + 武功学习
'use strict';
(function(){
const D = window.YXTS_DATA;
const Y = window.YXTS;

// 菜单注册: {title, items:[{label,action}], side}
Y.openMenu = function(type, arg){
  const g=Y.game;
  g.menuCtx={type, arg};
  g.cursor=0;
  if(type==='main'){
    const p=g.player;
    g.menu={
      title:'主菜单',
      items:[
        {label:'状态', action:()=>showStatus(p)},
        {label:'描述', action:()=>showDesc(p)},
        {label:'属性', action:()=>showAttr(p)},
        {label:'物品', action:()=>openInvMenu(p)},
        {label:'技能', action:()=>openSkillMenu(p)},
        {label:'功能', action:()=>openFuncMenu(p)},
      ],
    };
    g.state='menu';
  } else if(type==='npc'){
    const npc=arg;
    g.menu={title:'面对 '+npc.name, items:npcActions(npc), arg:npc};
    g.state='menu';
  }
  Y.needsRender=true;
};

function npcActions(npc){
  const p=Y.game.player;
  const out=[{label:'交谈', action:()=>talkTo(npc)}];
  out.push({label:'查看', action:()=>viewNPC(npc)});
  if(npc.pai===255){ // 商人
    out.push({label:'交易', action:()=>openShop(npc)});
  }
  if(canBeMaster(npc)){ out.push({label:'拜师', action:()=>tryJoin(npc)}); }
  if(isMyMaster(npc)){ out.push({label:'请教', action:()=>askLearn(npc)}); }
  out.push({label:'战斗', action:()=>startBattle(npc)});
  return out;
}

function canBeMaster(npc){ return npc.pai>=1 && npc.pai<=7 && npc.daode>=1; }
function isMyMaster(npc){ return npc.pai===Y.game.player.pai && npc.pai>=1; }

Y.activateMenu = function(){
  const g=Y.game; if(!g.menu) return;
  const it=g.menu.items[g.cursor]; if(!it) return;
  Y.game.state='map'; Y.game.menu=null;
  it.action();
};
Y.closeMenu = function(){ Y.game.state='map'; Y.game.menu=null; Y.needsRender=true; };

// ===== 状态页 =====
function showStatus(p){
  const pct=Math.round(p.hp/p.effhp*100);
  Y.showMessage([
    `姓名:${p.name} 门派:${Y.paiName(p.pai)} 称号:${p.nickname}`,
    `年龄:${p.age} 性别:${Y.genderName(p.gender)} 道德:${p.daode}`,
    `经验:${p.exp} 潜能:${p.pot} 金钱:${p.money}`,
    `生命:${p.hp}/${p.maxhp}(${pct}%) 有效:${p.effhp}`,
    `内力:${Math.floor(p.force)}/${p.maxforce} 加力:${p.pflvl||0}`,
    `食物:${Math.floor(p.food)}/${p.maxfood} 饮水:${Math.floor(p.water)}/${p.maxwater}`,
    ``,
    `武功列表:`,
    ...p.skills.slice(0,4).map(s=>` ${Y.kfName(s.id)} ${s.lvl}级(${Y.rankOf(s.lvl)})`)
  ]);
}

function showDesc(p){
  Y.showMessage([
    `${p.name} ${Y.paiName(p.pai)}氏`,
    `年方${p.age}，${looksDesc(p)}`,
    `武艺评价:${avgKfRank(p)}`,
    `出手:${strikeDesc(p)}`,
  ]);
}
function looksDesc(p){
  if(p.age<16) return '少年/少女模样';
  const lk=p.per;
  if(lk>24) return '貌似潘安/倾国倾城';
  if(lk>20) return '眉清目秀';
  if(lk>15) return '相貌平平';
  return '其貌不扬';
}
function avgKfRank(p){
  const lvls=p.skills.filter(s=>!Y.isBasicKf(s.id)).map(s=>s.lvl);
  if(!lvls.length) return '初学乍练';
  const avg=Math.round(lvls.reduce((a,b)=>a+b,0)/lvls.length);
  return Y.rankOf(avg);
}
function strikeDesc(p){ const d=Y.derivedAttr(p); return `攻${Y.combatStats(p).attack} 力${d.str}`; }

function showAttr(p){
  const d=Y.derivedAttr(p); const cs=Y.combatStats(p);
  Y.showMessage([
    `膂力:${d.str}/${p.str_base} 敏捷:${d.dex}/${p.dex_base}`,
    `悟性:${d.int}/${p.int_base} 根骨:${d.con}/${p.con_base}`,
    `容貌:${d.per}/${p.per_base} 福缘:${d.kar}/${p.kar_base}`,
    `命中:${cs.hitDex} 闪避:${cs.dodge}`,
    `攻击:${cs.attack} 防御:${cs.defense}`,
  ]);
}

// ===== 物品菜单 =====
function openInvMenu(p){
  Y.game.menu={title:'物品', items:[
    ...p.inv.map(it=>({label:`${Y.goodsName(it.id)} x${it.count}`, action:()=>itemAction(p,it.id)})),
    {label:'返回', action:()=>{}}
  ]};
  Y.game.state='menu'; Y.needsRender=true;
}
function itemAction(p,id){
  const cls=Y.goodsClass(id);
  Y.game.menu={title:Y.goodsName(id), items:[
    {label:'使用', action:()=>{ const r=Y.G.use(p,id); popMsg(r); }},
    cls==='weapon'||cls==='armor'?{label:'装备', action:()=>{ Y.G.equip(p,id); popMsg('已装备'); }}:null,
    {label:'丢弃', action:()=>{ Y.G.remove(p,id); popMsg('已丢弃'); }},
    {label:'返回', action:()=>{}}
  ].filter(Boolean)};
  Y.game.state='menu'; Y.game.cursor=0; Y.needsRender=true;
}

// ===== 技能菜单 =====
function openSkillMenu(p){
  Y.game.menu={title:'武功', items:[
    ...p.skills.map(s=>{ const cls=Y.kfClass(s.id); const on=p.usekf.includes(s.id); return {label:`${Y.kfName(s.id)} ${s.lvl}/${s.pts||0} ${Y.kfClassCN(cls)}`, action:()=>skillDetail(p,s)}; }),
    {label:'返回', action:()=>{}}
  ]};
  Y.game.state='menu'; Y.needsRender=true;
}
function skillDetail(p,s){
  Y.game.menu={title:Y.kfName(s.id)+' '+Y.rankOf(s.lvl), items:[
    {label:`学习(潜能${(s.lvl+1)*5})`, action:()=>{ if(spendPot(p,(s.lvl+1)*5)){ s.lvl++; s.pts=(s.lvl+1)*0; Y.recompute(p);} popMsg('武功精进！'); }},
    Y.isBasicKf(s.id)?null:{label:'装备/卸下', action:()=>{ toggleUseKf(p,s.id); popMsg('已调整装备'); }},
    {label:'练功', action:()=>{ practice(p,s); }},
    {label:'返回', action:()=>{}}
  ].filter(Boolean)};
  Y.game.state='menu'; Y.game.cursor=0; Y.needsRender=true;
}
function spendPot(p, n){ if(p.pot<n) return false; p.pot-=n; return true; }
function toggleUseKf(p, id){
  const i=p.usekf.indexOf(id); if(i>=0){ p.usekf[i]=-1; } else { const e=p.usekf.indexOf(-1); if(e>=0) p.usekf[e]=id; else popMsg('装备槽已满'); }
}
function practice(p,s){
  if(Y.isBasicKf(s.id)){ popMsg('基本功夫只能向师傅请教学。'); return; }
  const cap=Math.floor((s.lvl + Y.combatStats(p).hitDex)/2)+10;
  if(s.lvl>=cap){ popMsg('练功已达极限，需提高修为。'); return; }
  // 练功有几率成功
  if(Math.random()<0.7-p.age/100){ s.lvl++; Y.recompute(p); popMsg('勤加练习，武功精进！'); }
  else popMsg('练功未有所悟。');
}

// ===== 功能菜单 =====
function openFuncMenu(p){
  Y.game.menu={title:'功能', items:[
    {label:'内力·打坐', action:()=>{ meditate(p,'force'); }},
    {label:'内力·吸气', action:()=>{ recover(p); }},
    {label:'内力·加力', action:()=>{ adjustPflvl(p); }},
    {label:'内力·疗伤', action:()=>{ heal(p); }},
    {label:'练功', action:()=>{ Y.game.state='map'; openSkillMenu(p); }},
    {label:'存档', action:()=>{ Y.save(p); popMsg('存档成功。'); }},
    {label:'结束游戏', action:()=>{ if(confirm('结束游戏?未存档将丢失进度'))location.reload(); }},
  ]};
  Y.game.state='menu'; Y.needsRender=true;
}
function meditate(p, which){
  if(which==='force'){
    if(p.food<5||p.water<5){ popMsg('太饿或太渴，无法打坐。'); return; }
    const gain=Math.max(1, Math.floor(p.con/3)+Math.floor(lvl(p,0)/2));
    p.maxforce = (p.maxforce||0) + gain;
    p.force = Math.min(p.maxforce, p.force + gain*2);
    Y.recompute(p);
    p.food-=5; p.water-=5;
    popMsg(`打坐吐纳，内力上限+${gain}(内力${Math.floor(p.force)})。`);
  }
  function lvl(pp,id){ const s=pp.skills.find(s=>s.id===id); return s?s.lvl:0; }
}
function recover(p){
  if(p.force<10){ popMsg('内力不足。'); return; }
  p.force-=10; const h=Math.floor(p.maxforce*0.3)+5; p.hp=Math.min(p.effhp,p.hp+h); popMsg(`运功吸气，生命+${h}。`);
}
function adjustPflvl(p){
  p.pflvl=((p.pflvl||0)+1)%4; popMsg(`加力等级设为${p.pflvl}(普攻附加内力${p.pflvl*10}成)。`);
}
function heal(p){
  if(lvl0(p)<30){ popMsg('内功修为不足30级，无法疗伤。'); return; }
  p.effhp = Math.min(p.maxhp, p.effhp+20); Y.recompute(p); popMsg('疗伤后生命有效上限恢复20。');
  function lvl0(pp){ const s=pp.skills.find(s=>s.id===0); return s?s.lvl:0; }
}

// ===== 交谈/查看 =====
function talkTo(npc){
  const r=Y.questExec_npc_talk(npc);
  if(r) popMsg(r); else popMsg(`${npc.name}：${npc.desc||'……'}`);
}
function viewNPC(npc){
  Y.showMessage([
    `${npc.name} ${Y.paiName(npc.pai)} ${Y.genderName(npc.gender)} ${npc.age}岁`,
    `道德:${npc.daode} 经验:${npc.exp} 金钱:${npc.money}`,
    `力${npc.str} 敏${npc.dex} 悟${npc.int} 根${npc.con}`,
    `生命:${npc.hp}/${npc.maxhp}`,
    npc.desc||''
  ]);
}

// ===== 拜师 =====
function tryJoin(npc){
  const p=Y.game.player;
  if(p.pai>=1){ popMsg('你已拜入'+Y.paiName(p.pai)+'，不可改投他派。'); return; }
  if(p.daode< Y.BADMAN){ popMsg(`${npc.name}道：「你这人品行不端，老夫不收。」`); return; }
  const f=Y.FACTIONS.find(f=>f.pai===D.PAI_IDS[npc.pai]);
  if(f&&f.need){
    if(f.need.gender!==undefined&&p.gender!==f.need.gender){ popMsg(`${npc.name}道：「本派只收${Y.genderName(f.need.gender)}子。」`); return; }
    if(f.need.str&&p.str_base<f.need.str){ popMsg(`膂力不足${f.need.str}，不宜入本派。`); return; }
    if(f.need.int&&p.int_base<f.need.int){ popMsg(`悟性不足${f.need.int}，不宜入本派。`); return; }
    if(f.need.intMax&&p.int_base>f.need.intMax){ popMsg(`悟性过高${f.need.intMax}，不宜入本派。`); return; }
    if(f.need.dex&&p.dex_base<f.need.dex){ popMsg(`敏捷不足${f.need.dex}，不宜入本派。`); return; }
  }
  p.pai=npc.pai; p.master=npc.label; p.nickname=D.PAI_IDS[npc.pai].toLowerCase().replace('_pai','')+'弟子';
  // 赠一门派基本功
  const teachable=Y.factionBaseKf(p.pai);
  if(teachable>=0) addSkill(p, teachable, 1);
  popMsg(`你拜入${Y.paiName(npc.pai)}，${npc.name}收你为徒，授你${teachable>=0?Y.kfName(teachable):'门派心法'}。`);
}

// ===== 请教 =====
function askLearn(npc){
  const p=Y.game.player;
  // 可学: 基本功夫 + 门派基础
  Y.game.menu={title:'向'+npc.name+'请教', items:[
    {label:'基本内功(潜能10)', action:()=>learn(p,0,10)},
    {label:'基本拳脚(潜能10)', action:()=>learn(p,1,10)},
    {label:'基本轻功(潜能10)', action:()=>learn(p,7,10)},
    {label:'基本招架(潜能10)', action:()=>learn(p,8,10)},
    {label:'读书识字(潜能15)', action:()=>learn(p,9,15)},
    ...factionSkills(p.pai).map(sid=>({label:`${Y.kfName(sid)}(潜能${cost(p,sid)})`, action:()=>learn(p,sid,cost(p,sid))})),
    {label:'返回', action:()=>{}}
  ]};
  Y.game.state='menu'; Y.game.cursor=0; Y.needsRender=true;
}
function cost(p,sid){ const s=p.skills.find(s=>s.id===sid); const cur=s?s.lvl:0; return (cur+1)*8+5; }
function learn(p, sid, c){
  if(p.pot<c){ popMsg('潜能不足。'); return; }
  p.pot-=c; addSkill(p, sid, 1); Y.recompute(p);
  popMsg(`你向师傅请教${Y.kfName(sid)}，武功精进！潜能-${c}。`);
}
function addSkill(p, sid, dlvl){
  const s=p.skills.find(s=>s.id===sid);
  if(s) s.lvl+=dlvl; else p.skills.push({id:sid,lvl:dlvl,pts:0,on:false});
}

// 门派基础武功
Y.factionBaseKf = function(paiId){
  const k=D.PAI_IDS[paiId];
  const map={BAGUA_PAI:12/*八卦掌*/,FLOWER_PAI:17/*柳叶刀法*/,HONGLIAN_PAI:24/*太祖长拳*/,TAIJI_PAI:31/*太极拳*/,XUESHAN_PAI:38/*雪山剑法*/};
  return map[k]===undefined?-1:map[k];
};
function factionSkills(paiId){
  const k=D.PAI_IDS[paiId];
  const map={BAGUA_PAI:[11,12,13,14,15],FLOWER_PAI:[16,17,18,19,20],HONGLIAN_PAI:[21,22,23,24,25],TAIJI_PAI:[30,31,32,33,34],XUESHAN_PAI:[35,36,37,38,39],NAJA_PAI:[40],MAOSHAN_PAI:[9],YINHE_PAI:[28,29]};
  return map[k]||[];
}

Y.studyFromBook = function(p, bookId){
  // 秘籍可学逍遥派武功
  const k=D.GOODS_IDS[bookId];
  if(k==='HAND_BOOK'){ popMsg('你研读手抄本，习得猛虎拳。'); addSkill(p,40,1); Y.G.remove(p,bookId); return; }
  if(k==='BLADE_BOOK'){ popMsg('你研读惊天刀谱，习得川枫一刀流。'); addSkill(p,29,1); Y.G.remove(p,bookId); return; }
  if(k==='FORCE_BOOK'){ popMsg('你研读内功秘籍，内力大增。'); const s=p.skills.find(s=>s.id===0); if(s)s.lvl+=5; Y.G.remove(p,bookId); Y.recompute(p); return; }
  if(k==='YELLOW_PAPER'){ popMsg('焦黄纸页记载着驻颜术。'); addSkill(p,10,1); Y.G.remove(p,bookId); return; }
  popMsg('此书暂无可学。');
};

function popMsg(text){ Y.game.msgClose=null; Y.game.state='message'; Y.game.msg=text?String(text).split('\n'):['']; Y.needsRender=true; }

// 暴露内部给 battle/quest
Y._menuPopMsg=popMsg; Y._menuAddSkill=addSkill;
})();
