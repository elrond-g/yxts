// 英雄坛说 — 地图世界系统
// 瓦片: 0 草地 1 路 2 水 3 树 4 墙 5 房屋地板 6 井 7 门(传送) 8 桌 9 床 10 旗杆
//        11 山石 12 桥 13 沙地 14 雪 15 花丛
'use strict';
(function(){
const D = window.YXTS_DATA;
const Y = window.YXTS;
Y.W = Y.W || {};

Y.MAPS = {};

// 工具：把字符串数组转成数字瓦片网格
function grid(rows, w){
  return rows.map(r=>{
    const a=[]; for(let i=0;i<w;i++) a.push(r.charCodeAt(i)-48);
    return a;
  });
}

// ---------- 平安镇中心 (20x14) ----------
// 玩家出生地图。含：家、井、杂货铺、药铺、武馆、茶馆、当铺、村长家、西郊歪脖树、通向各方道路
Y.MAPS.pingan_center = {
  name:'平安镇',
  w:20, h:14,
  tiles:grid([
"33333333333333333333",
"30000000000000000003",
"30004404000000000003",
"30004444000000000003",
"30004444000000440003",
"30000000000000444003",
"30000604000000444003",
"30000004000000000003",
"30000000000008000003",
"30000404000000000003",
"30000000000000000003",
"30000000000000000003",
"33333333333333333333",
"33333333333333333333",
  ],20),
  // 门: {x,y,to,tx,ty}
  doors:[
    {x:10,y:0, to:'road_north', tx:8, ty:8, label:'北→出镇'},      // 北
    {x:10,y:12,to:'road_south', tx:8, ty:1, label:'南→出镇'},      // 南
    {x:0, y:6, to:'road_west',  tx:18,ty:6, label:'西→出镇'},      // 西
    {x:19,y:6, to:'road_east',  tx:1, ty:6, label:'东→出镇'},      // 东
    {x:3, y:5, to:'home_player',tx:3, ty:7, label:'家', cmd:'enter'}, // 家(自家小屋)
    {x:5, y:2, to:'shop_misc',  tx:1, ty:4, label:'杂货铺'},
    {x:13,y:4, to:'shop_drug',  tx:1, ty:4, label:'药铺'},
    {x:7, y:9, to:'wuguan',     tx:1, ty:5, label:'武馆'},
    {x:14,y:8, to:'shop_pawn',  tx:1, ty:4, label:'当铺'},
    {x:8, y:9, to:'shop_tea',   tx:1, ty:4, label:'茶馆'},
    {x:2, y:3, to:'cunzhang_home',tx:1,ty:4,label:'村长家'},
  ],
  // NPC: {id, x, y, label}
  npcs:[
    {id:Y.indexOfNPC('cunzhang'), x:2, y:4},     // 村长
    {id:Y.indexOfNPC('oldlady'), x:6, y:7},     // 老婆婆(义工)
    {id:Y.indexOfNPC('furen'),    x:5, y:11},    // 中年妇人(寻物)
    {id:Y.indexOfNPC('bukuai'),   x:9, y:2},     // 捕快(除恶)
    {id:Y.indexOfNPC('pingyizhi'), x:13,y:2},     // 平一指(杀人)
    {id:Y.indexOfNPC('guanshi2'), x:15,y:11},    // 石料管事
    {id:Y.indexOfNPC('zahuofan'), x:5, y:3, area:'shop_misc'},   // 杂货贩(店内)
    {id:Y.indexOfNPC('seller'),  x:13,y:5, area:'shop_drug'},   // 药铺
    {id:Y.indexOfNPC('teacher'),      x:7, y:10, area:'wuguan'},      // 顾炎武(武馆大儒)
    {id:Y.indexOfNPC('seller'),   x:8, y:10, area:'shop_tea'},    // 茶馆小二
    {id:Y.indexOfNPC('tailor1'), x:14,y:9, area:'shop_pawn'},    // 当铺老板
  ],
  special:[ // 特殊交互: 井喝水
    {x:6,y:6,type:'well'},
  ],
};

// 通用门派建筑帮助：一个房间，门回原地图
function room(name, w, h, backMap, bx, by, opts){
  opts = opts||{};
  const t=[];
  for(let y=0;y<h;y++){ const r=[]; for(let x=0;x<w;x++){ let c; if(y===0||y===h-1||x===0||x===w-1) c=4; else c=5;
    if(opts.floor) c=opts.floor; r.push(c);} t.push(r); }
  // 门在 (w/2, h-1)
  t[h-1][Math.floor(w/2)]=7;
  return {name, w, h, tiles:t, doors:[{x:Math.floor(w/2),y:h-1,to:backMap,tx:bx,ty:by}], npcs:[], special:[]};
}

Y.MAPS.home_player   = room('家', 8, 7, 'pingan_center', 3, 5, {});
Y.MAPS.home_player.special=[{x:4,y:3,type:'bed'},{x:1,y:1,type:'mat'}];
Y.MAPS.shop_misc     = room('杂货铺', 9, 6, 'pingan_center', 5, 2, {});
Y.MAPS.shop_drug     = room('药铺', 9, 6, 'pingan_center', 13,4, {});
Y.MAPS.wuguan        = room('武馆', 11,8, 'pingan_center', 7, 9, {});
Y.MAPS.shop_pawn     = room('当铺', 9, 6, 'pingan_center', 14,8, {});
Y.MAPS.shop_tea      = room('茶馆', 9, 6, 'pingan_center', 8, 9, {});
Y.MAPS.cunzhang_home = room('村长家',9, 7, 'pingan_center', 2, 3, {});

// ---------- 野外道路 (连接各方门派) ----------
function road(name, w, h, exits, mid){
  const t=[]; for(let y=0;y<h;y++){ const r=[]; for(let x=0;x<w;x++){ let c; if(x===Math.floor(w/2)) c=1; else if(y===Math.floor(h/2)) c=1; else c=0; r.push(c);} t.push(r); }
  return {name, w, h, tiles:t, doors:exits, npcs:[], special:mid||[]};
}
Y.MAPS.road_north = {name:'北郊山道', w:16,h:10, tiles:grid([
"0001111100000000","0001111100000000","0001111100000000","0001111100000000",
"0001111100000000","0001111100000000","0001111100000000","0001111100000000",
"0001111100000000","0001111100000000"],16),
  doors:[{x:8,y:0,to:'bagua_gate',tx:8,ty:8,label:'北→八卦门'},{x:8,y:9,to:'pingan_center',tx:10,ty:1,label:'南→平安镇'},
         {x:0,y:5,to:'road_west',tx:15,ty:5,label:'西→西郊'},{x:15,y:5,to:'road_east',tx:0,ty:5,label:'东→东郊'}],
  special:[{x:4,y:5,type:'cave',label:'青龙坛山洞'}]}; // 暗黑坛据点

Y.MAPS.road_south = {name:'南郊花谷', w:16,h:10, tiles:grid([
"0001111100000000","0001111100000000","0001111100000000","1511111100000000",
"1511111111111115","1511111111111115","1511111100000000","0001111100000000",
"0001111100000000","0001111100000000"],16),
  doors:[{x:8,y:0,to:'pingan_center',tx:10,ty:12,label:'北→平安镇'},{x:8,y:9,to:'flower_gate',tx:8,ty:1,label:'南→花间派'},
         {x:15,y:5,to:'road_east',tx:0,ty:5,label:'东→东郊'}],
  special:[]};

Y.MAPS.road_west = {name:'西郊', w:18,h:10, tiles:grid([
"000000000000000000","301111100000000000","301111100000000000","301111100000000000",
"301111111111100030","301111111111100030","301111100000000000","301111100000000000",
"301111100000000000","000000000000000000"],18),
  doors:[{x:17,y:4,to:'pingan_center',tx:1,ty:6,label:'东→平安镇'},{x:1,y:1,to:'taiji_gate',tx:8,ty:8,label:'西→武当山/太极门'},{x:0,y:4,to:'road_north',tx:15,ty:5,label:'北→北郊'}],
  special:[{x:2,y:8,type:'suicide_tree',label:'歪脖树(自尽)'}]};

Y.MAPS.road_east = {name:'东郊码头', w:18,h:10, tiles:grid([
"000000000000000000","000000001111100030","000000001111100030","000000001111100030",
"000000001111100030","000000001111100030","000000001111100030","000000001111100030",
"000000001111100030","000000000000000000"],18),
  doors:[{x:1,y:4,to:'pingan_center',tx:18,ty:6,label:'西→平安镇'},{x:9,y:1,to:'yinghe_dock',tx:8,ty:8,label:'东→冰火岛/尹贺谷'},{x:17,y:4,to:'road_north',tx:0,ty:5,label:'北→北郊'}],
  special:[{x:14,y:5,type:'ferry',label:'渡船→冰火岛(兽王)'}]};

// ---------- 门派据点 ----------
function faction(map,npcIds,hall){
  if(!hall.special) hall.special=[];
  return hall;
}
Y.MAPS.bagua_gate = {name:'商家堡·八卦门', w:14,h:10, tiles:grid([
"44444444444444","44444444444444","45000000000054","45000000000054",
"45000000000054","45000000000054","45000000000054","45000000000054",
"45000000000054","44444774444444"],14),
  doors:[{x:6,y:9,to:'road_north',tx:8,ty:0,label:'南→平安镇'}],
  npcs:[{id:Y.indexOfNPC('weiyang'),x:7,y:3,label:'王维扬'},{id:Y.indexOfNPC('jianming'),x:5,y:4}],
  special:[]};

Y.MAPS.flower_gate = roomroom('百花谷·花间派', 12,10,'road_south',8,8,{});
Y.MAPS.flower_gate.npcs=[{id:Y.indexOfNPC('qingzhao'),x:6,y:3}];

function roomroom(name,w,h,back,bx,by){ return room(name,w,h,back,bx,by,{}); }

Y.MAPS.taiji_gate = roomroom('武当山·太极门',14,10,'road_west',1,4,{});
Y.MAPS.taiji_gate.npcs=[{id:Y.indexOfNPC('qingxu'),x:7,y:3},{id:Y.indexOfNPC('gusong'),x:9,y:4}];

Y.MAPS.yinghe_dock = roomroom('冰火岛·尹贺谷',14,10,'road_east',8,8,{});
Y.MAPS.yinghe_dock.npcs=[{id:Y.indexOfNPC('zhongyang'),x:7,y:3}];

// 茅山、红莲、雪山等稍后用同样模式。占位
Y.MAPS.maoshan_gate = roomroom('茅山·华岳',12,10,'road_south',15,5,{});
Y.MAPS.honglian_gate= roomroom('五指山·红莲教',12,10,'road_south',0,5,{});
Y.MAPS.xueshan_gate = roomroom('大雪山·凌霄城',12,10,'road_north',0,5,{});
Y.MAPS.shouwang_isle= roomroom('黑森林·兽王派',12,10,'road_east',9,1,{});

})();
