// 英雄坛说 — 背包/装备/商店
'use strict';
(function(){
const D = window.YXTS_DATA;
const Y = window.YXTS;
Y.G = {};

// 加道具
Y.G.add = function(p, goodsId, count){
  count=count||1;
  const e=p.inv.find(i=>i.id===goodsId);
  if(e){ e.count+=count; } else { if(p.inv.length>=Y.MAX_GOODS) return false; p.inv.push({id:goodsId,count}); }
  return true;
};
Y.G.remove = function(p, goodsId, count){
  count=count||1;
  const i=p.inv.findIndex(it=>it.id===goodsId);
  if(i<0) return false;
  p.inv[i].count-=count;
  if(p.inv[i].count<=0) p.inv.splice(i,1);
  return true;
};
Y.G.has = function(p, goodsId, count){ const e=p.inv.find(i=>i.id===goodsId); return e && e.count>=(count||1); };

// 使用物品
Y.G.use = function(p, goodsId){
  const cls=Y.goodsClass(goodsId);
  if(cls==='food'){
    const a = Y.goodsAttr(goodsId);
    p.food = Math.min(p.maxfood, p.food + 30 + (a.price>30?20:0));
    Y.G.remove(p,goodsId);
    return `你吃了${Y.goodsName(goodsId)}，填饱了肚子(食${p.food})。`;
  }
  if(cls==='drug'){
    const heal = goodsId===Y.I.goods.DAN?300 : goodsId===Y.I.goods.SHENGJI?120 : 50;
    p.hp = Math.min(p.effhp, p.hp+heal);
    p.bleed = Math.max(0, p.bleed-2);
    Y.G.remove(p,goodsId);
    return `你服下${Y.goodsName(goodsId)}，生命恢复${heal}(气${p.hp})。`;
  }
  if(cls==='book'){ return Y.studyFromBook(p, goodsId); }
  if(cls==='weapon'||cls==='armor'){ Y.G.equip(p,goodsId); return '已装备'+Y.goodsName(goodsId)+'。'; }
  return '这个物品不能使用。';
};

// 装备
Y.G.equip = function(p, goodsId){
  const cls=Y.goodsClass(goodsId);
  if(cls==='weapon'){
    // 卸下旧武器
    if(p.weapon!=null) Y.G.add(p, p.weapon);
    p.weapon = goodsId; Y.G.remove(p, goodsId);
  } else if(cls==='armor'){
    const slot = ['cloth','armor','boots','surcoat','head','hands'][ Y.G._armorSlot(goodsId) ];
    if(p.equip[slot]!=null) Y.G.add(p, p.equip[slot]);
    p.equip[slot]=goodsId; Y.G.remove(p,goodsId);
  }
  Y.recompute(p);
};
Y.G.unequip = function(p, slot){
  if(slot==='weapon'){ if(p.weapon!=null){ Y.G.add(p,p.weapon); p.weapon=null; } }
  else { if(p.equip[slot]!=null){ Y.G.add(p,p.equip[slot]); p.equip[slot]=null; } }
  Y.recompute(p);
};
Y.G._armorSlot = function(id){
  const k=D.GOODS_IDS[id];
  if(/SHOES|BOOTS|FSHOES/.test(k)) return 2;
  if(/GLASSES|EYE_PATCH/.test(k)) return 4;
  if(/BELT|SKIN/.test(k)) return 5;
  if(/GOLD_ARMOR|SILVER_ARMOR/.test(k)) return 1;
  return 0; // cloth 默认
};

// 出售(当铺原价50%)
Y.G.sell = function(p, goodsId){ const a=Y.goodsAttr(goodsId); const v=Math.floor(a.price*0.5); Y.G.remove(p,goodsId); p.money+=v; return v; };

})();
