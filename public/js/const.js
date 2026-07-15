// 英雄坛说 — 常量、ID 枚举、门派、武艺等级、辅助函数
// 依赖: data.js (window.YXTS_DATA)
'use strict';
(function(){
const D = window.YXTS_DATA;
const Y = window.YXTS = window.YXTS || {};

// ---- 屏幕常量 (原始文曲星) ----
Y.SCREEN_W = 160;
Y.SCREEN_H = 80;
Y.TILE = 16;           // 显示用瓦片 16px (原 32 缩放)
Y.BLAK = 1024;
Y.DOOR = 2048;
Y.NPC_OFF = 3072;

// ---- 道德阈值 ----
Y.GOODMAN = 160;
Y.BADMAN = 100;

// ---- 时间常量 ----
Y.AGE_TIME = 3600*12;   // 12 小时游戏=1 年（每秒现实≈1秒游戏）
Y.TICK_TIME = 15;
Y.SAVE_INTERVAL = 60*5;
Y.START_AGE = 14;

// ---- 上限 ----
Y.MAX_GOODS = 20;
Y.MAX_KF = 20;
Y.MAX_USEKF = 5;
Y.MAX_EQUIP = 11;       // 装备槽（含武器）
Y.MAX_NAME = 8;

// ---- ID 索引（来自 data.js）----
Y.I = {
  goods: Object.fromEntries(D.GOODS_IDS.map((n,i)=>[n,i])),
  kf:    Object.fromEntries(D.KF_IDS.map((n,i)=>[n,i])),
  pf:    Object.fromEntries(D.PF_IDS.map((n,i)=>[n,i])),
  pai:   Object.fromEntries(D.PAI_IDS.map((n,i)=>[n,i])),
};
// goods 别名
Y.goodsAlias = (n)=> {
  const a={LONGSWORD:'LONG_SWORD',CHA_FLOWER:'TEA_FLOWER',TIEGUAI:'TIE_GUAI',GANGZHANG:'STAFF',LUOYI:'FANCY_SKIRT',TIEJIAN:'TIE_SWORD',XIANGPAO:'BAIPAO',XUESHAN_PAO:'SNOW_BAIPAO',XIJIAN:'XI_JIAN'};
  return Y.I.goods[a[n]||n];
};

// ---- 门派信息 (中文 + 入门要求 + 关联武功) ----
// 需求来自手册第6节攻略 + id.h
Y.FACTIONS = [
  {pai:'BAGUA_PAI',   name:'八卦门',   dir:'北', need:{note:'男性；其余随意'}},
  {pai:'FLOWER_PAI',  name:'花间派',   dir:'南', need:{gender:1, note:'女性；膂力不宜过高'}},
  {pai:'HONGLIAN_PAI',name:'红莲教',   dir:'西南', need:{str:18, note:'拜掌门需膂力≥18'}},
  {pai:'NAJA_PAI',    name:'兽王派',   dir:'东北', need:{intMax:18, note:'悟性≤18'}},
  {pai:'TAIJI_PAI',   name:'太极门',   dir:'西', need:{note:'后期靠绝招'}},
  {pai:'XUESHAN_PAI', name:'雪山派',   dir:'西北', need:{dex:22, con:20, note:'先天敏捷≥22；拜嫡传根骨≥20'}},
  {pai:'MAOSHAN_PAI', name:'茅山派',   dir:'东南', need:{int:28, note:'先天悟性≥28（法术派）'}},
  {pai:'YINHE_PAI',   name:'尹贺谷',   dir:'东北', need:{str:20, note:'拜掌门需膂力≥20'}},
];
// 注：id.h 里只有 8 个可入派（NONE/BAGUA/FLOWER/HONGLIAN/NAJA/TAIJI/XUESHAN/BOSS）+ 逍遥自建。
// 茅山、尹贺在原作中以 NAJA/其它区域存在；这里用扩展 key 标记，便于剧情。
Y.paiName = (id)=>{
  const k=D.PAI_IDS[id]; if(D.PAI_NAMES[k]) return D.PAI_NAMES[k];
  const f=Y.FACTIONS.find(f=>f.pai===k); return f?f.name:k;
};

// ---- 武功分类：基本(不可装备) / 读书 / 驻颜 / 门派(可装备) ----
Y.KF_TYPE = { // type 字段含义: 0兵器 1空手 2轻功...? 实际 attr 值在源里: 我们用 key 推断
};
// 武功中文名查找
Y.kfName = (id)=>{ const k=D.kfs[id]; return k?k.name:D.KF_IDS[id]; };
Y.goodsName = (id)=>{ const g=D.goods.find(g=>g.id===id); return g?g.name:D.GOODS_IDS[id]; };
Y.goodsO = (id)=> D.goods.find(g=>g.id===id);

// 基本武功 id（来自 KF_IDS 0-8）
Y.BASIC_KF = [0,1,2,3,4,5,6,7,8];
Y.isBasicKf = (id)=> id<=8;
Y.KF_LITERATE = 9;   // 读书识字
Y.KF_LOOKS = 10;     // 驻颜术
Y.KF_DODGE = 7;      // 基本轻功
Y.KF_PARRY = 8;      // 基本招架
Y.KF_FORCE = 0;      // 基本内功

// 武功类型: 空手/兵器/轻功/招架/内功/读书/法术
// 由 key 名推断
Y.kfClass = (id)=>{
  const k=D.KF_IDS[id];
  if(id===Y.KF_LITERATE) return 'literate';
  if(id===Y.KF_LOOKS) return 'looks';
  // 轻功: *_dodge, taxue, youlong, huafei, wuying, hexiang, pifeng, wanliu
  if(/DODGE_KF$|TAXUE_KF|YOULONG_KF|HUAFEI_KF|WUYING_KF|HEXIANG_KF|PIFENG_KF|WANLIU_KF/.test(k)) return 'dodge';
  if(/PARRY_KF$/.test(k)) return 'parry';
  if(/FORCE_KF$|HUNYUAN_KF|SANHUA_KF|TAIJIG_KF|XUESHANG_KF|TONGJI_KF|RENSHU_KF/.test(k)) return 'force';
  if(/SWORD_KF$|BLADE_KF$|CLUB_KF$|STAFF_KF$|WHIP_KF$|BAGUAD_KF|XUANXU_KF|LIU_KF|HUATUAN_KF|JIAOYI_KF|YIDAO_KF|XUESHANJ_KF|XUEYING_KF|MEIHUA_KF|MENGHU_KF/.test(k)) return 'weapon';
  if(/BARE_KF$|BAGUAZ_KF|BAZHEN_KF|TAIJIQ_KF|TAIZU_KF|WUFA_KF/.test(k)) return 'hand';
  return 'hand';
};
Y.kfClassCN = (c)=> ({hand:'空手',weapon:'兵器',dodge:'轻功',parry:'招架',force:'内功',literate:'读书',looks:'驻颜',spell:'法术'}[c]||c);

// ---- 武艺等级表 → 成语描述 ----
Y.rankOf = (lvl)=>{
  const r=D.rankList;
  let out=r[0].name;
  for(const e of r){ if(lvl>=e.lvl) out=e.name; else break; }
  return out;
};

// ---- 道具分类 ----
Y.goodsClass = (id)=>{
  const k=D.GOODS_IDS[id];
  // 食物
  if(['CHICKEN','BAOZI','BUTTER_TEA','GREEN_DOUFU','MEAT','TANG_HULU','WHITE_DOUFU'].includes(k)) return 'food';
  // 药
  if(['YAO','SHENGJI','DAN'].includes(k)) return 'drug';
  // 攻击类武器 (有 _QI 对应)
  if(['BLADE','KITCHEN_KNIFE','DAGGER','FAN','HOCK','KNIFE','LONG_SWORD','NEEDLE','ROPE','SCISSORS','STAFF','WHIP','GUI_BLADE','GOLD_BLADE','FLOWER_WHIP','FUCHEN','LBLADE','RED_FUCHEN','XIAO','FLOWER_FAN','HETUN_BLADE','GANG_ZHANG','QINGFENG_SWORD','TIE_GUAI','TIE_SWORD','CHUFEI_SWORD','NINGBI_SWORD','XI_JIAN','TULONG'].includes(k)) return 'weapon';
  // 防具
  if(['BLACK_CLOTH','GLASSES','GREEN_FLOWER','CLOTH','FINE_CLOTH','BEIXIN','PINK_CLOTH','RED_FLOWER','SHOES','WHITE_ROSE','TEA_FLOWER','FCLOTH','FSHOES','SILK_CLOTH','NIGHT_CLOTH','FANCY_SKIRT','SKIRT','EYE_PATCH','PIFENG','MARTIAL_CLOTH','TAOIST_CLOTH','BAIPAO','CHOUPAO','GOLD_ARMOR','XIANGMO_PAO','NIHONG_YUYI','SNOW_BAIPAO','SILVER_ARMOR','BAOPI'].includes(k)) return 'armor';
  // 书/秘籍
  if(['HAND_BOOK','YELLOW_PAPER','BLADE_BOOK','FORCE_BOOK'].includes(k)) return 'book';
  // 其它 (钓竿/鱼/皮带/玉镂/三角石板/美酒/绣花针/菜花宝典/毛笔)
  return 'other';
};
Y.goodsClassCN = (c)=> ({food:'食物',drug:'药物',weapon:'武器',armor:'护具',book:'秘籍',other:'其他'}[c]||c);

// ---- 物品属性 (伤害/护甲/价格/重量/武器类型) ----
// 真实数值在二进制表里读不到，按描述+手册赋合理值。
const G_ATTR = {
  CHICKEN:[0,0,15,1],BAOZI:[0,0,10,1],BUTTER_TEA:[0,0,25,1],GREEN_DOUFU:[0,0,8,1],MEAT:[0,0,12,2],TANG_HULU:[0,0,10,1],WHITE_DOUFU:[0,0,8,1],
  YAO:[0,0,50,1,30],SHENGJI:[0,0,120,1,80],DAN:[0,0,500,1,300], // 药(治疗量,价格)
  BLADE:[12,0,80,8,1],KITCHEN_KNIFE:[10,0,60,6,1],DAGGER:[8,0,40,3,1],FAN:[6,0,50,4,7],HOCK:[7,0,35,2,9],KNIFE:[9,0,45,4,1],LONG_SWORD:[14,0,150,7,6],
  NEEDLE:[6,0,60,1,9],ROPE:[7,0,30,2,7],SCISSORS:[8,0,45,4,1],STAFF:[13,0,90,9,7],WHIP:[11,0,70,5,9],GUI_BLADE:[20,0,800,14,1],GOLD_BLADE:[22,0,1200,16,1],
  FLOWER_WHIP:[13,0,200,6,9],FUCHEN:[9,0,80,5,7],LBLADE:[18,0,400,12,1],RED_FUCHEN:[14,0,250,7,7],XIAO:[7,0,70,3,7],FLOWER_FAN:[10,0,150,4,7],
  HETUN_BLADE:[19,0,700,15,1],GANG_ZHANG:[16,0,300,12,7],QINGFENG_SWORD:[21,0,1500,9,6],TIE_GUAI:[11,0,100,7,3],TIE_SWORD:[10,0,90,6,6],CHUFEI_SWORD:[12,0,120,7,6],
  NINGBI_SWORD:[13,0,160,6,6],XI_JIAN:[9,0,140,2,6],TULONG:[28,0,5000,20,1],
  // [攻击,防御,价格,重量,武器类型QI(兵种0-9)]
  // 防具
  BLACK_CLOTH:[0,4,40,3],GLASSES:[0,1,20,1],GREEN_FLOWER:[0,1,15,1],CLOTH:[0,3,20,2],FINE_CLOTH:[0,5,60,2],BEIXIN:[0,4,35,2],PINK_CLOTH:[0,3,30,2],RED_FLOWER:[0,1,15,1],
  SHOES:[0,2,25,1],WHITE_ROSE:[0,2,30,1],TEA_FLOWER:[0,1,20,1],FCLOTH:[0,4,50,2],FSHOES:[0,3,40,1],SILK_CLOTH:[0,7,150,2],NIGHT_CLOTH:[0,5,80,2],FANCY_SKIRT:[0,4,70,2],
  SKIRT:[0,2,20,2],EYE_PATCH:[0,2,25,1],PIFENG:[0,6,100,3],MARTIAL_CLOTH:[0,5,70,3],TAOIST_CLOTH:[0,5,80,3],BAIPAO:[0,7,180,3],CHOUPAO:[0,9,300,3],
  GOLD_ARMOR:[0,22,2000,12],XIANGMO_PAO:[0,15,800,5],NIHONG_YUYI:[0,14,600,3],SNOW_BAIPAO:[0,12,400,3],SILVER_ARMOR:[0,18,1200,10],BAOPI:[0,10,200,4],
  // 其它
  HAND_BOOK:[0,0,3000,1],YELLOW_PAPER:[0,0,3000,1],BLADE_BOOK:[0,0,3000,1],FORCE_BOOK:[0,0,3000,1],
  BRUSH:[0,0,20,1],DIAOGAN:[0,0,30,2],FISH:[0,0,15,1],SKIN_BELT:[0,2,40,1],YULOU:[0,0,500,1],SANJIAO:[0,0,0,0],
  MEIJIU:[0,0,200,2],XIUHUA:[5,0,30,1,9],BAODIAN:[0,0,3000,1],
};
Y.goodsAttr = (id)=>{
  const k=D.GOODS_IDS[id];
  const a=G_ATTR[k]||[0,0,0,1];
  return {attack:a[0]||0, armor:a[1]||0, price:a[2]||0, weight:a[3]||1, wtype:a[4]===undefined?null:a[4]};
};

// ---- 性别 ----
Y.genderName = (g)=> ['男','女','其它'][g]||'男';
Y.GENDER_M=0, Y.GENDER_F=1, Y.GENDER_X=2;

Y.indexOfNPC=(label)=>D.npcs.findIndex(n=>n.label===label);
Y.indexOfNPCByName=(name)=>D.npcs.findIndex(n=>n.name===name);
})();
