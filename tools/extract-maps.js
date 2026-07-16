// 解析原版 map_data → public/js/maps.js
// 每个街景屏: {name, screen(物件序列: {gap, id, cls, sprite, kind, label})}
// gap = 与前一物件间隔格数(spaceID); 物件ID按 class 映射到精灵名
'use strict';
const fs=require('fs');
const src=fs.readFileSync(__dirname+'/in/map_data.utf8','utf8');
const lines=src.replace(/\r/g,'').split('\n');

// 读 img_addr.s 的各类tbl得 ID→sprite
const addr=fs.readFileSync('/Users/elrond/Reproduction/yxts/refer_to/PC版英雄坛说复刻版重制/英雄坛说资料/gmud/img_addr.s','utf8');
function tbl(name){const i=addr.indexOf(name+":");if(i<0)return[];const seg=addr.slice(i,addr.indexOf("\n\n",i));return [...seg.matchAll(/dw\s+(img_[a-z0-9_]+|0)/g)].map(m=>m[1]==="0"?null:m[1]);}
const TBL={item:tbl("img_item_tbl"),static:tbl("img_static_tbl"),rooma:tbl("img_rooma_tbl"),roomb:tbl("img_roomb_tbl"),roomc:tbl("img_roomc_tbl"),road:tbl("img_road_tbl"),sign:tbl("img_sign_tbl"),animal:tbl("img_animal_tbl")};

// item类ID顺序: BED(0)BOOK(1)BOTTLE(2)BRICK(3)BROOM(4)COMPUTER(5)FISH(6)HILL1(7)HILL2(8)HILL3(9)HILL4(10)MAT(11)PAIL(12)STAGE(13)SWORD1(14)WELL(15)WOOD(16)SUICIDE?(17?)...
// 实际 _ID 常量顺序需对照 id.h 的 item 段. 从 id.h:
const idH=fs.readFileSync(__dirname+'/in/h_id.h.utf8','utf8');
function grabIds(header){const idx=idH.indexOf(header);if(idx<0)return[];const r=idH.slice(idx);const m=r.match(/__base\s+equ\s+0([\s\S]*?)(?:\n;|\n[A-Z][A-Z_0-9]*\s+equ)/);const b=m?m[1]:"";const a=[];const re=/define\s+1,([A-Za-z0-9_]+)/g;let mm;while((mm=re.exec(b))!==null)a.push(mm[1]);return a;}
const ITEM_IDS=grabIds(";item");       // BED_ID.. (? index)
const STATIC_IDS=["BARS",...grabIds(";static")];  // static常量段(可能有BARS等)
const SIGN_IDS=grabIds(";pmclass")||[]; // 不确定
// 直接从 id.h ;item 段顺序即可
const ITEM_KEYS=grabIds(";item");
// 物件map: ITEM class的 WELL_ID → item.tbl[15]=img_well
// spaceID 表里写的是常量名(WELL_ID/HOUSE1_ROOM/PILLAR1_ID 等), 需映射到 sprite

// class对照: ROAD_CLASS→road, ROOMA_CLASS→rooma, ROOMB_CLASS→roomb, STATIC_CLASS→static, ITEM_CLASS→item, NPC_CLASS→npc, SIGN_CLASS→sign, EXIT_CLASS→exit, HEAD/TAIL→sign(箭头)
function idToSprite(objId, cls){
  const key=objId.replace(/_ID$|_ROOM$/,"");
  if(cls==="ROOMA_CLASS"||cls==="ROOMB_CLASS"||cls==="ROOMC_CLASS"){
    const t = cls==="ROOMB_CLASS"?TBL.roomb:TBL.rooma;
    // HOUSE1_ROOM→rooma索引: 常量名 HOUSE1_ROOM 的索引? 需 map_data常量定义. rooma_tbl里img_house1在索引12. 
    // 从 id.h 找 ROOMA顺序? 没有独立段. 用 img_rooma_tbl 的位置: img_build1(0).. 房间常量名映射靠street_map的注释.
    return roomSprite(objId, t);
  }
  if(cls==="ROAD_CLASS"){ const idx={ROAD1_ID:5,ROAD2_ID:1,ROAD3_ID:2,ROAD4_ID:4,ROAD5_ID:3,ROAD6_ID:6,ROAD7_ID:0}[objId]; return TBL.road[idx]||TBL.road[5]; }
  if(cls==="STATIC_CLASS"){ return staticSprite(objId); }
  if(cls==="ITEM_CLASS"){ return itemSprite(objId); }
  if(cls==="SIGN_CLASS"){ return TBL.sign[0]||"img_sign"; }
  return null;
}
// rooma_tbl 索引→房图:metal 0=img_build1...12=img_house1,15/16/17=img_house2,18=img_house3…
// 常量名 HOUSE1_ROOM/house2_room: 从street_map注释里对应. 我已知:HOUSE1_ROOM=house1, HOUSE2_ROOM=house2, HOUSE2A_ROOM=house2, WUGUAN_ROOM=img_wuguan(roomb6)
const ROOM_MAP={"HOUSE1_ROOM":"img_house1","HOUSE1A_ROOM":"img_house1","HOUSE1B_ROOM":"img_house1","HOUSE2_ROOM":"img_house2","HOUSE2A_ROOM":"img_house2","HOUSE3_ROOM":"img_house3","HOUSE4_ROOM":"img_house3","HOUSE5_ROOM":"img_house3","HOUSE6_ROOM":"img_house3","SHOP1_ROOM":"img_shop1","SHOP2_ROOM":"img_shop2","SHOP3_ROOM":"img_shop3","SHOP4_ROOM":"img_shop4","SHOP5_ROOM":"img_shop5","BUILD1_ROOM":"img_build1","BUILD2_ROOM":"img_build2","BUILD3_ROOM":"img_build3","CASTLE2_ROOM":"img_castle2","CASTLE3_ROOM":"img_castle3","CASTLE4_ROOM":"img_castle4"};
const ROOMB_MAP={"WUGUAN_ROOM":"img_wuguan","YAMEN_ROOM":"img_yamen","CASTLE1_ROOM":"img_castle1","HOLE1_ROOM":"img_hole","HOLE2_ROOM":"img_hole","HOLE3_ROOM":"img_hole","HOLE4_ROOM":"img_hole","HOLE5_ROOM":"img_hole"};
function roomSprite(id,tbl){ if(id.indexOf("WUGUAN")>=0)return"img_wuguan"; if(id.indexOf("YAMEN")>=0)return"img_yamen"; return ROOM_MAP[id]||ROOMB_MAP[id]||"img_house1"; }
const STATIC_MAP={"DWELL1_ID":"img_dwell1","DWELL2_ID":"img_dwell2","PILLAR1_ID":"img_pillar1","PILLAR2_ID":"img_pillar2","GATE_ID":"img_gate","HILL1_ID":"img_hill1","HREE_ID":"img_hill1","PLANT1_ID":"img_plant1"};
function staticSprite(id){return STATIC_MAP[id]||"img_bench1";}
const ITEM_MAP={"WELL_ID":"img_well","BOARD_ID":"img_bars","SWORD1_ID":"img_sword1","BRICK_ID":"img_brick","WOOD_ID":"img_wood","MAT_ID":"img_mat","BED_ID":"img_bed","BROOM_ID":"img_broom","COMPUTER_ID":"img_computer","MAGIC_ID":"img_magic"};
function itemSprite(id){return ITEM_MAP[id]||"img_bottle";}

// 是否NPC
const NPC_PREFIX=["NPC_CLASS"];

function parseMap(name){
  const i=src.indexOf(name+":");
  if(i<0)return null;
  let seg=src.slice(i, src.indexOf("END_MAP",i));
  // 移除 if 0..endif 死代码块(如ANIMAL)
  seg=seg.replace(/\n\s*if\s+0[\s\S]*?endif/g,"");
  const objs=[];
  for(const ln of seg.split("\n")){
    const m=ln.match(/^\s*db\s+(\d+),(\w+),(\w+)/);
    if(!m)continue;
    const gap=+m[1], objId=m[2], cls=m[3];
    let kind="obj";
    if(cls==="EXIT_CLASS")kind="exit";
    else if(cls==="NPC_CLASS")kind="npc";
    else if(objId.endsWith("_SIGN"))kind="sign";
    const sprite=idToSprite(objId,cls);
    objs.push({gap, id:objId, cls, sprite, kind, label:NPC_LABEL[objId]||objId});
  }
  return {name, objs};
}
const NPC_LABEL={"CUNZHANG_NPC":"村长","OLDLADY_NPC":"老婆婆","FUREN_NPC":"中年妇人","BUKUAI_NPC":"捕快","PINGYIZHI_NPC":"平一指","GUANSHI1_NPC":"石料管事","GUANSHI2_NPC":"工地管事","ZAHUOFAN_NPC":"杂货贩","SELLER_NPC":"小商贩","TEACHER_NPC":"顾炎武","TAILOR1_NPC":"小裁缝","WAITER_NPC":"店小二","TUANDING_NPC":"民团","BOY_NPC":"小顽童","FLOWER_NPC":"卖花妞","GONGZI_NPC":"西门广","GUEST_NPC":"神秘人","CAIHUAD_NPC":"采花大盗"};
// NPC id → npc label(用于查形象)
const NPC_ID_TO_LABEL={"CUNZHANG_NPC":"cunzhang","OLDLADY_NPC":"oldlady","FUREN_NPC":"furen","BUKUAI_NPC":"bukuai","PINGYIZHI_NPC":"pingyizhi","GUANSHI1_NPC":"guanshi1","GUANSHI2_NPC":"guanshi2","ZAHUOFAN_NPC":"zahuofan","SELLER_NPC":"seller","TEACHER_NPC":"teacher","TAILOR1_NPC":"tailor1","WAITER_NPC":"waiter","TUANDING_NPC":"tuanding","BOY_NPC":"boy","FLOWER_NPC":"flower","GONGZI_NPC":"gongzi","GUEST_NPC":"guest","CAIHUAD_NPC":"caihuad"};

const maps={};
["street_map","road1_map","road2_map","bagua_map","flower_map","honglian_map","naja_map","taiji_map","xueshan_map"].forEach(n=>{const r=parseMap(n); if(r)maps[n]=r;});

// 出口(门)连接关系 — 从原版road_map_tbl注释/手册推断 street→road1(市场)→road2(官府)...
// 简化: street_map的EXIT进road1, road1的EXIT进road2, road2回road1; 家用HOME
const doorMap={
  "street_map":[{"exit":"road1_map","back":"street_map","enter_home":true,"to_outside":"road_west"}],
  "road1_map":[{"exit":"road2_map","back":"street_map"}],
  "road2_map":[{"exit":"road1_map","back":"road1_map"}],
};
maps.__doors=doorMap;
maps.__npcLabels=NPC_ID_TO_LABEL;

// 原版拓扑边(双向) — 来自 map_data 的 PATH#_HEAD/TAIL 配对解析
maps.__topo = [
  ["street_map","path1_map"],
  ["path1_map","path3_map"],
  ["path1_map","path5_map"],
  ["path3_map","taiji_map"],
  ["path3_map","honglian_map"],
  ["path5_map","path7_map"],
  ["path5_map","path9_map"],
  ["path7_map","flower_map"],
  ["path9_map","xueshan_map"],
  ["street_map","path2_map"],
  ["path2_map","path6_map"],
  ["path2_map","path4_map"],
  ["path6_map","bagua_map"],
  ["path4_map","naja_map"],
];

const allScreens=["street_map","road1_map","road2_map","bagua_map","flower_map","honglian_map","naja_map","taiji_map","xueshan_map",
  "path1_map","path2_map","path3_map","path4_map","path5_map","path6_map","path7_map","path9_map"];
allScreens.forEach(n=>{ if(!maps[n]){ const r=parseMap(n); if(r) maps[n]=r; } });

const out='// AUTO-GENERATED by tools/extract-maps.js — 原版街景屏数据(spaceID间隔排版+拓扑)\nwindow.YXTS_MAPS_SRC='+JSON.stringify(maps,null,1)+';\n';
fs.writeFileSync(__dirname+'/../public/js/maps.js',out);
console.log('解析地图数:',Object.keys(maps).length-3);
console.log('拓扑边:',maps.__topo.length);
console.log('path屏数:',allScreens.filter(n=>/^path/.test(n)&&maps[n]).map(n=>n+":"+maps[n].objs.length).join(", "));
