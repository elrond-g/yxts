// 英雄坛说数据提取脚本 — 从源码解析真实数据，输出 public/js/data.js
// 运行: node tools/extract.js
'use strict';
const fs = require('fs');
const path = require('path');
const IN = path.join(__dirname, 'in');
const OUT = path.join(__dirname, '..', 'public', 'js', 'data.js');
const read = (n) => fs.readFileSync(path.join(IN, n), 'utf8');

// ---------- 1. id.h 枚举 ----------
const idH = read('h_id.h.utf8');
function grabBlock(header) {
  const idx = idH.indexOf(header);
  if (idx < 0) return [];
  // 从 header 之后第一个 '__base equ 0' 开始，直到下一个第0列以 ';' 开头的章节标题为止
  const after = idH.slice(idx);
  const startM = after.match(/__base\s+equ\s+0/);
  if(!startM) return [];
  const start = startM.index;
  let seg = after.slice(start + startM[0].length);
  // 切到下一个顶格 ';' 标题（换行后紧跟 ';'，前面无制表符/空格）
  const stop = seg.search(/\n;/);
  if(stop>=0) seg = seg.slice(0, stop);
  const names = []; const re = /define\s+1,([A-Za-z0-9_]+)/g; let mm;
  while ((mm = re.exec(seg)) !== null) names.push(mm[1]);
  return names;
}
const NPC_IDS   = grabBlock(';npc');
const GOODS_IDS = grabBlock(';goods_id');
const KF_IDS    = grabBlock(';kf_id');
const PF_IDS    = grabBlock(';pf_id');
const PAI_IDS   = grabBlock(';pai:');
const WTYPE_IDS = grabBlock(';weapon_type');
const ATYPE_IDS = grabBlock(';armor_type');
const GOODS_ALIAS = { LONGSWORD:'LONG_SWORD', CHA_FLOWER:'TEA_FLOWER', TIEGUAI:'TIE_GUAI',
  GANGZHANG:'STAFF', LUOYI:'FANCY_SKIRT', TIEJIAN:'TIE_SWORD', XIANGPAO:'BAIPAO',
  XUESHAN_PAO:'SNOW_BAIPAO', XIJIAN:'XI_JIAN' };
const PAI_NAMES = { NONE_PAI:'无门派', BAGUA_PAI:'八卦门', FLOWER_PAI:'花间派',
  HONGLIAN_PAI:'红莲教', NAJA_PAI:'兽王派', TAIJI_PAI:'太极门', XUESHAN_PAI:'雪山派',
  XIAOYAO_PAI:'逍遥派', BOSS_PAI:'暗黑坛', TRADE_PAI:'(商人)' };
const T_GOODS=10000, T_KF=20000;
function tokVal(tok){
  const base = (tok||'').split('|')[0].split(',')[0].trim();
  if (/^-?\d+$/.test(base)) return parseInt(base,10);
  if (/^[0-9a-fA-F]+h$/.test(base)) return parseInt(base.slice(0,-1),16);
  if (base==='TRADE_PAI') return 255;
  if (PAI_IDS.includes(base)) return PAI_IDS.indexOf(base);
  if (base in GOODS_ALIAS) return T_GOODS + GOODS_IDS.indexOf(GOODS_ALIAS[base]);
  if (GOODS_IDS.includes(base)) return T_GOODS + GOODS_IDS.indexOf(base);
  if (KF_IDS.includes(base)) return T_KF + KF_IDS.indexOf(base);
  return 0;
}
const isEquipped = (tok) => /(\|80h|\|080h)$/.test((tok||'').trim());
function unescapeStr(s){ return s.replace(/\\(.)/g,'$1'); }

// ---------- 2. npc_data ----------
const npcSrc = read('data_npc_data.gb.utf8');
const lines = npcSrc.replace(/\r/g,'').split('\n');
const isLab = (l)=>/^[a-z][a-z0-9_]*:\s*$/.test(l);
const labelPos=[];
for(let k=0;k<lines.length;k++) if(isLab(lines[k])) labelPos.push(k);
const npcs=[];
for(let p=0;p<labelPos.length;p++){
  const label=lines[labelPos[p]].replace(/:.*/,'').trim();
  let q=labelPos[p]+1; const end=(p+1<labelPos.length)?labelPos[p+1]:lines.length;
  while(q<end && (lines[q].trim()===''||lines[q].trim().startsWith(';'))) q++;
  const fm=lines[q].trim().match(/^db\s+'(.*)'((?:,\s*0)*)\s*$/);
  if(!fm) continue;
  const name=unescapeStr(fm[1]);
  const seq=[]; let desc='';
  for(let r=q+1;r<end;r++){
    const tl=lines[r].trim(); if(tl===''||tl.startsWith(';'))continue;
    const sm=tl.match(/^db\s+'(.*)'((?:,\s*0)*)\s*$/);
    if(sm){desc=unescapeStr(sm[1]);continue;}
    const m=tl.match(/^(db|dw|dd)\s+(.+)$/); if(!m)continue;
    seq.push({op:m[1], toks:m[2].split(',').map(x=>x.trim()).filter(x=>x!=='')});
  }
  let s=0;
  const dbRaw=(n)=>{ const out=[]; while(s<seq.length&&out.length<n){ if(seq[s].op==='db'){ for(const tk of seq[s].toks){ if(out.length<n) out.push(tk); } } s++; } return out; };
  const dw=(n)=>{ while(s<seq.length&&seq[s].op!=='dw')s++; if(s>=seq.length)return[]; const t=seq[s].toks; s++; return t.slice(0,n).map(tokVal); };
  const dd=(n)=>{ while(s<seq.length&&seq[s].op!=='dd')s++; if(s>=seq.length)return[]; const t=seq[s].toks; s++; return t.slice(0,n).map(tokVal); };
  const db=(n)=>dbRaw(n).map(tokVal);
  const a5=db(5), a4=db(4), e=dd(1), f=dw(1), at=db(6), hp5=dw(5);
  // 5 个装备槽: weapon + 4 armor slots（NPC_GOODS=5）。需原始 tok 看 |80h
  const gearRaw=dbRaw(5);
  const gear=gearRaw.map(t=>({id:(tokVal(t)>=T_GOODS)?tokVal(t)-T_GOODS:tokVal(t), on:isEquipped(t)}));
  const moneyRow=dw(1); const money=moneyRow[0]||0;
  const usekf=db(5);
  const knRow=db(1); const kfnum=knRow[0]||0;
  const skills=[]; const skillRaw=dbRaw(kfnum*2);
  for(let k=0;k+1<skillRaw.length&&skills.length<kfnum;k+=2){ const a=tokVal(skillRaw[k]),b=tokVal(skillRaw[k+1]); if(a>=T_KF) skills.push({id:a-T_KF,lvl:b}); }
  const gc=db(1); const goodsCount=gc[0]||0;
  const invRaw=dbRaw(goodsCount); const inv=[]; let g=0;
  for(const t of invRaw){ const v=tokVal(t); if(v>=T_GOODS)inv.push(v-T_GOODS); }
  npcs.push({label,name,desc,
    busy:a5[0]||0, pai:a5[1]||0, gender:a5[2]||0, age:a5[3]||0, daode:a5[4]||0,
    attack:a4[0]||0, defense:a4[1]||0, damage:a4[2]||0, armor:a4[3]||0,
    exp:e[0]||0, force:f[0]||0,
    str:at[0]||0,dex:at[1]||0,int:at[2]||0,con:at[3]||0,per:at[4]||0,kar:at[5]||0,
    hp:hp5[0]||0,maxhp:hp5[1]||0,fp:hp5[2]||0,maxfp:hp5[3]||0,effhp:hp5[4]||0,
    gear, money, skills, inv, goodsCount});
}
console.log('NPC:', npcs.length, '| first:', JSON.stringify(npcs[0]));

// ---------- 3. goods 描述 + 中文名 ----------
const gSrc = read('data_goods_data.utf8');
const gLines=gSrc.replace(/\r/g,'').split('\n');
const descMap={};
for(let r=0;r<gLines.length;r++){
  const lm=gLines[r].match(/^([a-z0-9_]+_desc):\s*$/);
  if(lm&&r+1<gLines.length){ const sm=gLines[r+1].match(/db\s+'(.*)'(?:,\s*0)?\s*$/); if(sm) descMap[lm[1]]=unescapeStr(sm[1]); }
}
const GOODS_CN={CHICKEN:'烤鸡腿',BAOZI:'大包子',BUTTER_TEA:'酥油茶',GREEN_DOUFU:'青豆腐',MEAT:'猪肉',TANG_HULU:'糖葫芦',WHITE_DOUFU:'白豆腐',YAO:'跌打药',SHENGJI:'生肌膏',DAN:'丹药',BLADE:'砍刀',KITCHEN_KNIFE:'菜刀',DAGGER:'匕首',FAN:'折扇',HOCK:'钓钩',KNIFE:'短刀',LONG_SWORD:'长剑',NEEDLE:'飞针',ROPE:'绳索',SCISSORS:'剪刀',STAFF:'长杖',WHIP:'皮鞭',GUI_BLADE:'鬼头刀',GOLD_BLADE:'金刀',FLOWER_WHIP:'花鞭',FUCHEN:'拂尘',LBLADE:'大刀',RED_FUCHEN:'红拂尘',XIAO:'洞箫',FLOWER_FAN:'花扇',HETUN_BLADE:'鳄灵刀',GANG_ZHANG:'钢杖',QINGFENG_SWORD:'青锋剑',TIE_GUAI:'铁拐',TIE_SWORD:'铁剑',CHUFEI_SWORD:'厨飞剑',NINGBI_SWORD:'凝碧剑',XI_JIAN:'细剑',BLACK_CLOTH:'黑衣',GLASSES:'眼镜',GREEN_FLOWER:'绿花',CLOTH:'粗布衣',FINE_CLOTH:'细布衣',BEIXIN:'背心',PINK_CLOTH:'粉衣',RED_FLOWER:'红花',SHOES:'布鞋',WHITE_ROSE:'白玫瑰',TEA_FLOWER:'茶花',FCLOTH:'花布衣',FSHOES:'花鞋',SILK_CLOTH:'丝绸衣',NIGHT_CLOTH:'夜行衣',FANCY_SKIRT:'罗裙',SKIRT:'布裙',EYE_PATCH:'眼罩',PIFENG:'披风',MARTIAL_CLOTH:'劲装',TAOIST_CLOTH:'道袍',BAIPAO:'白袍',CHOUPAO:'绸袍',GOLD_ARMOR:'金甲',XIANGMO_PAO:'降魔袍',NIHONG_YUYI:'霓虹羽衣',SNOW_BAIPAO:'雪白袍',SILVER_ARMOR:'银甲',BAOPI:'豹皮',HAND_BOOK:'手抄本',YELLOW_PAPER:'焦黄纸页',BLADE_BOOK:'惊天刀谱',FORCE_BOOK:'内功秘籍',BRUSH:'毛笔',DIAOGAN:'钓竿',FISH:'鱼',SKIN_BELT:'皮带',YULOU:'玉镂',SANJIAO:'三角石板',MEIJIU:'美酒',TULONG:'屠龙刀',XIUHUA:'绣花针',BAODIAN:'菜花宝典'};
const goods=GOODS_IDS.filter(n=>n!=='NONE_GOODS').map((n,i)=>({id:i+1,key:n,name:GOODS_CN[n]||n,desc:descMap[n.toLowerCase()+'_desc']||''}));

// ---------- 4. kf_data 武功 ----------
const kSrc=read('data_kf_data.gb.utf8');
const kLines=kSrc.replace(/\r/g,'').split('\n');
const kfDesc={};
for(let r=0;r<kLines.length;r++){ const lm=kLines[r].match(/^([a-z0-9_]+_desc):\s*$/); if(lm){ for(let r2=r+1;r2<kLines.length;r2++){ const sm=kLines[r2].match(/db\s+'(.*)'(?:,\s*0)?\s*$/); if(sm){kfDesc[lm[1]]=unescapeStr(sm[1]);break;} if(/^[a-z]/.test(kLines[r2].trim()))break; } } }
// 每个武功的招式段
const kfSegs={};
for(let r=0;r<kLines.length;r++){
  const lm=kLines[r].match(/^([a-z0-9_]+_addr):\s*$/);
  if(lm){ const label=lm[1]; const seg=[]; for(let r2=r+1;r2<kLines.length;r2++){ const tl=kLines[r2].trim(); if(tl===''||tl.startsWith(';'))continue; if(/^db\s+'/.test(tl))continue; if(/^[a-z][a-z0-9_]*:\s*$/.test(tl))break; seg.push(tl);} kfSegs[label]=seg; }
}
const KF_CN={basic_force:'基本内功',basic_bare:'基本拳脚',basic_sword:'基本剑法',basic_blade:'基本刀法',basic_club:'基本棍法',basic_staff:'基本杖法',basic_whip:'基本鞭法',basic_dodge:'基本轻功',basic_parry:'基本招架',literate:'读书识字',looks:'驻颜术',baguad:'八卦刀',baguaz:'八卦掌',bazhen:'八阵八卦掌',hunyuan:'混元一气功',youlong:'游龙身法',huafei:'花飞舞蝶',huatuan:'花团鞭法',liu:'柳叶刀法',meihua:'一剪梅花手',sanhua:'三花聚顶',hexiang:'鹤翔身法',jiaoyi:'乱披风杖法',pifeng:'鹤翔身法',taizu:'太祖长拳',tongji:'普天同济心法',renshu:'灵通心决',wufa:'无法拳',wuying:'无影遁形',yidao:'川枫一刀流',taijij:'太极剑',taijiq:'太极拳',taijig:'太极神功',wanliu:'万流归一',xuanxu:'玄虚刀法',taxue:'踏雪无痕',xueshang:'雪山内功',xueshan0:'入门十三式',xueshanj:'雪山剑法',xueying:'雪影擒拿手',menghu:'猛虎拳',xi:'吸血大法'};
// 中央武功"茅山法术"系列在 kf_data 中可能以别的 label 存在；先按 KF_IDS 枚举
const KF_ADDR={BASIC_FORCE_KF:null,BASIC_BARE_KF:null,BASIC_SWORD_KF:null,BASIC_BLADE_KF:null,BASIC_CLUB_KF:null,BASIC_STAFF_KF:null,BASIC_WHIP_KF:null,BASIC_DODGE_KF:null,BASIC_PARRY_KF:null,LITERATE_KF:null,LOOKS_KF:null,BAGUAD_KF:'baguad',BAGUAZ_KF:'baguaz',BAZHEN_KF:'bazhen',HUNYUAN_KF:'hunyuan',YOULONG_KF:'youlong',HUAFEI_KF:'huafei',HUATUAN_KF:'huatuan',LIU_KF:'liu',MEIHUA_KF:'meihua',SANHUA_KF:'sanhua',HEXIANG_KF:'hexiang',JIAOYI_KF:'jiaoyi',PIFENG_KF:'pifeng',TAIZU_KF:'taizu',TONGJI_KF:'tongji',RENSHU_KF:'renshu',WUFA_KF:'wufa',WUYING_KF:'wuying',YIDAO_KF:'yidao',TAIJIJ_KF:'ptaijij',TAIJIQ_KF:'ptaijiq',TAIJIG_KF:'taijig',WANLIU_KF:'wanliu',XUANXU_KF:'xuanxu',TAXUE_KF:'taxue',XUESHANG_KF:'xueshang',XUESHAN0_KF:'xueshan0',XUESHANJ_KF:'xueshanj',XUEYING_KF:'xueying',MENGHU_KF:'menghu_quan',XI_KF:null};
const kfs=KF_IDS.map((n,i)=>{
  const lname=n.toLowerCase().replace('_kf','');
  const seg = KF_ADDR[n] ? kfSegs[KF_ADDR[n]+'_addr'] : null;
  const obj={id:i,key:n,name:KF_CN[lname]||n,levels:[]};
  if(seg){
    const toks=[]; for(const ln of seg){ const m=ln.match(/^(db|dw|dd)\s+(.+)$/); if(!m)continue; for(const a of m[2].split(',')) toks.push({v:a.trim()}); }
    const vals=(t)=>{const b=(t||'').split('|')[0]; if(/^-?\d+$/.test(b))return parseInt(b,10); if(/^[0-9a-fA-F]+h$/.test(b))return parseInt(b.slice(0,-1),16); return 0;};
    const num=toks[0]?vals(toks[0].v):0, attr=toks[1]?vals(toks[1].v):0;
    obj.num=num; obj.type=attr;
    let k=2;
    for(let mv=0; mv<num && k+8<toks.length+3; mv++){
      const lvl=vals(toks[k]?.v||'0'), tp=vals(toks[k+1]?.v||'0'), rsv=vals(toks[k+2]?.v||'0'); k+=3;
      const ap=vals(toks[k]?.v||'0'),dp=vals(toks[k+1]?.v||'0'),pp=vals(toks[k+2]?.v||'0'); k+=3;
      const dmg=vals(toks[k]?.v||'0'),force=vals(toks[k+1]?.v||'0');
      obj.levels.push({lvl,ap,dp,pp,dmg,force});
      k+=3; // 跳过 dw damage,force(2) + dw desc_ptr(1)
    }
  }
  return obj;
});
console.log('KFS:', kfs.length, '| sample 八卦刀:', JSON.stringify(kfs.find(k=>k.key==='BAGUAD_KF')||{}).slice(0,300));

// ---------- 5. 武艺等级表 ----------
const RANKS="不堪一击 0 毫不足虑 5 不足挂齿 10 初学乍练 15 勉勉强强 20 初窥门径 25 初出茅庐 30 略知一二 35 普普通通 40 平平常常 45 平淡无奇 50 粗懂皮毛 55 半生不熟 60 登堂入室 65 略有小成 70 已有小成 75 鹤立鸡群 80 驾轻就熟 85 青出於蓝 90 融会贯通 95 心领神会 100 炉火纯青 105 了然於胸 110 略有大成 115 已有大成 120 豁然贯通 125 非比寻常 130 出类拔萃 135 罕有敌手 140 技冠群雄 145 神乎其技 150 出神入化 155 傲视群雄 160 登峰造极 165 无与伦比 170 所向披靡 175 一代宗师 180 精深奥妙 185 神功盖世 190 举世无双 195 惊世骇俗 200 撼天动地 205 震古铄今 210 超凡入圣 215 威镇寰宇 220 空前绝后 225 天人合一 230 深藏不露 235 深不可测 240 返璞归真 245";
const rankList=[]; { const parts=RANKS.split(/\s+/); for(let i=0;i<parts.length;i+=2) rankList.push({name:parts[i],lvl:parseInt(parts[i+1])}); }

// ---------- 输出 ----------
const out={NPC_IDS,GOODS_IDS,KF_IDS,PF_IDS,PAI_IDS,WTYPE_IDS,ATYPE_IDS,PAI_NAMES,GOODS_CN,KF_CN,
  npcs, goods, kfs, kfDesc, rankList};
const header='// AUTO-GENERATED by tools/extract.js — 英雄坛说真实游戏数据\n// 来源: refer_to/.../gmud 源码 (NC2000c)\n// 请勿手改；改源数据后重新运行 node tools/extract.js\n\n';
const body='window.YXTS_DATA = '+JSON.stringify(out,null,1)+';\n';
fs.writeFileSync(OUT, header+body);
console.log('WROTE',OUT,'('+(body.length/1024).toFixed(1)+'KB)');
