// 英雄坛说 — 主线: 暗黑坛据点/六大掌门/最终BOSS/称号/通关
'use strict';
(function(){
const D = window.YXTS_DATA;
const Y = window.YXTS;
Y.P = {};

// 暗黑坛八据点位置(对应地图special)
Y.P.ALTARS = [
  {name:'青龙坛',map:'road_north',x:4,y:5,needExp:80000},
  {name:'地罡坛',map:'road_south',x:0,y:5,needExp:120000},
  {name:'朱雀坛',map:'flower_gate',x:2,y:3,needExp:160000},
  {name:'山岚坛',map:'yinghe_dock',x:9,y:1,needExp:200000},
  {name:'玄武坛',map:'road_east',x:0,y:5,needExp:250000},
  {name:'紫煞坛',map:'taiji_gate',x:1,y:4,needExp:300000},
  {name:'天徽坛',map:'road_north',x:13,y:3,needExp:350000},
  {name:'白虎坛(总坛)',map:'yinghe_dock',x:3,y:5,needExp:400000},
];

// 六大掌门 (击败获三角石板)
Y.P.BOSSES6 = ['weiyang','qingzhao','yuhongru','qingxu','bairuide','zhongyang'];

// 处理特殊物(据点/钥匙)
Y.handleAltar = function(altar){
  const p=Y.game.player;
  if(p.exp < altar.needExp){ Y.game.state='message'; Y.game.msg=[`${altar.name}：你的修为尚浅(需经验${altar.needExp})，无法挑战。`]; Y.needsRender=true; return; }
  // 进入BOSS战(克隆一个强敌)
  const bossNpc = makeAltarBoss(altar);
  Y.MAPS[p.map]._npcs.push(bossNpc);
  const inst = bossNpc;
  Y.startBattle(inst);
};
function makeAltarBoss(altar){
  const exp=altar.needExp; const hp=200+Math.floor(exp/200);
  return {npcId:-1,label:'altar_'+altar.name,name:altar.name+'坛主',pai:8,gender:0,age:40,daode:-10,
    attack:30,defense:20,damage:30,armor:20,exp:exp,force:200,str:25,dex:25,int:20,con:25,per:15,kar:15,
    hp:hp,maxhp:hp,effect:hp,fp:0,maxfp:0,
    skills:[{id:1,lvl:120},{id:8,lvl:100},{id:7,lvl:100}],weapon:null,armorEq:[],money:0,inv:[],
    alive:true,x:altar.x+1,y:altar.y,label2:altar.name};
}

// 击败坛主后给标记
Y.P.onAltarWin = function(altarName){ Y.game.player.flags['altar_'+altarName]=true; Y._battleLog&&0; };

// 战胜六大掌门夺石板
Y.P.tryDefeatBoss = function(npc){
  const idx = Y.P.BOSSES6.indexOf(npc.label);
  if(idx<0) return false;
  return true;
};

// 检查通关条件
Y.P.checkEnding = function(){
  const p=Y.game.player;
  let altarsDone=0; Y.P.ALTARS.forEach(a=>{ if(p.flags['altar_'+a.name]) altarsDone++; });
  // 称号判定(11个)
  let title='江湖小虾';
  if(p.exp>=2000000) title='武林至尊';
  else if(p.swkills&&p.skills.length>=12 && altarsDone>=8) title='一代宗师';
  else if(altarsDone===8) title='除魔大侠';
  else if(p.exp>=1000000) title='江湖名人';
  else if(p.exp>=500000) title='武学大家';
  else if(p.exp>=200000) title='少侠';
  else if(p.exp>=50000) title='侠客';
  else if(p.pai>=1) title=Y.paiName(p.pai)+'弟子';
  else if(p.daode>=160) title='正义之士';
  else if(p.daode<=100) title='恶名昭著';
  else title='江湖小虾';
  return title;
};

})();
