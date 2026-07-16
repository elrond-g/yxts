// 英雄坛说 — 地图世界系统
// 瓦片: 0 草地 1 路 2 水 3 树 4 墙 5 房屋地板 6 井 7 门(传送) 8 桌 9 床 10 旗杆
//        11 山石 12 桥 13 沙地 14 雪 15 花丛
'use strict';
(function(){
const D = window.YXTS_DATA;
const Y = window.YXTS;
Y.W = Y.W || {};

Y.MAPS = {};

// 房间地图: 瓦片房间, 底部门回街(进屋点对面)
function room(name, w, h, backMap, bx, by, opts){
  const t=[];
  for(let y=0;y<h;y++){ const r=[]; for(let x=0;x<w;x++){ let c=(y===0||y===h-1||x===0||x===w-1)?4:5; r.push(c); } t.push(r); }
  const dx=Math.floor(w/2);
  t[h-1][dx]=7; // 门
  return {name, w, h, tiles:t, type:'grid',
    doors:[{x:dx, y:h-1, to:backMap, tx:bx, ty:by, label:'出门'}],
    npcs:[], special:[], groundY:by};
}

// 工具：把字符串数组转成数字瓦片网格
function grid(rows, w){
  return rows.map(r=>{
    const a=[]; for(let i=0;i<w;i++) a.push(r.charCodeAt(i)-48);
    return a;
  });
}

// ---------- 平安镇中心 (20x14) ----------
// 玩家出生地图。含：家、井、杂货铺、药铺、武馆、茶馆、当铺、村长家、西郊歪脖树、通向各方道路
// ---------- 平安镇: 街景式(忠于原版 street_map + road1_map) ----------
// 坐标系: 逻辑 160×80, x 0-15(格)*10=160; 地面 groundY=56(人物脚底);
Y.MAPS.pingan_center = {
  type:'scene', screen:'street_map', name:'平安镇',
  groundY:58, w:32, h:18, exits:[],
};

// ---------- 按原版拓扑(__topo)自动连通所有原版街景屏 ----------
const SCENE_NAME = {
  street_map:'平安镇', road1_map:'市场', road2_map:'官府',
  bagua_map:'商家堡·八卦门', taiji_map:'武当山·太极门', xueshan_map:'大雪山·凌霄城',
  honglian_map:'五指山·红莲教', flower_map:'百花谷·花间派', naja_map:'黑森林·兽王派',
  path1_map:'北郊小径', path2_map:'西郊小径', path3_map:'西郊岔路', path4_map:'东郊小径',
  path5_map:'南郊小径', path6_map:'西域小径', path7_map:'南郊花径', path9_map:'雪域小径',
};
const MAPKEY = {}; // 原版screen名 → Y.MAPS键
for(const sn in SCENE_NAME){ MAPKEY[sn] = sn.replace('_map','')+'_scene'; }
// 注册所有原版街景屏为 scene(空exits)
for(const sn in SCENE_NAME){ if(sn==='street_map') continue; Y.MAPS[MAPKEY[sn]] = {type:'scene',screen:sn,name:SCENE_NAME[sn],groundY:58,exits:[]}; }
// 为每个相邻屏幕分配出口: 遍历拓扑边,确保双向. 第3+邻居放入 midExits(街道中段门)
const SRC0 = (window.YXTS_MAPS_SRC||{});
const topo = SRC0.__topo || [];
PIXPEREXIT: {
  const keyOf = sn => (sn==='street_map')?'pingan_center':MAPKEY[sn];
  const usedSlots = {}; for(const sn in SCENE_NAME) usedSlots[keyOf(sn)]=0;
  // 街道宽(逻辑)用于中段落点
  for(const e of topo){
    const a=keyOf(e[0]), b=keyOf(e[1]);
    const ma=Y.MAPS[a], mb=Y.MAPS[b];
    if(!ma||!mb) continue;
    // a→b: 前2个走左右端, 第3+走中段 midExits
    if(usedSlots[a]<2){ const slot=usedSlots[a]++; ma.exits=ma.exits||[]; ma.exits.push({x:(slot===0?0:31),y:0,dir:(slot===0?3:1),to:b, tx:(slot===0?5:140), ty:4, label:(slot===0?'←':'')+SCENE_NAME[e[1]]+(slot===1?'→':'')}); }
    else { ma.midExits=ma.midExits||[]; const mid=ma.midExits.length; ma.midExits.push({x:Math.floor((ma._layW||200)*(0.45+mid*0.08)),to:b,label:'[路标]'+SCENE_NAME[e[1]],tx:Math.floor((mb._layW||160)*0.5),ty:4}); usedSlots[a]++; }
    if(usedSlots[b]<2){ const slot=usedSlots[b]++; mb.exits=mb.exits||[]; mb.exits.push({x:(slot===0?0:31),y:0,dir:(slot===0?3:1),to:a, tx:(slot===0?5:140), ty:4, label:(slot===0?'←':'')+SCENE_NAME[e[0]]+(slot===1?'→':'')}); }
    else { mb.midExits=mb.midExits||[]; const mid=mb.midExits.length; mb.midExits.push({x:Math.floor((mb._layW||200)*(0.45+mid*0.08)),to:a,label:'[路标]'+SCENE_NAME[e[0]],tx:30,ty:4}); usedSlots[b]++; }
  }
}

Y.MAPS.home_player   = room('家', 8, 7, 'pingan_center', 3, 5, {});
Y.MAPS.home_player.special=[{x:4,y:3,type:'bed'},{x:1,y:1,type:'mat'}];
Y.MAPS.shop_misc     = room('杂货铺', 9, 6, 'pingan_center', 5, 2, {});
Y.MAPS.shop_drug     = room('药铺', 9, 6, 'pingan_center', 13,4, {});
Y.MAPS.wuguan        = room('武馆', 11,8, 'pingan_center', 7, 9, {});
Y.MAPS.shop_pawn     = room('当铺', 9, 6, 'pingan_center', 14,8, {});
Y.MAPS.shop_tea      = room('茶馆', 9, 6, 'pingan_center', 8, 9, {});
Y.MAPS.cunzhang_home = room('村长家',9, 7, 'pingan_center', 2, 3, {});

})();
