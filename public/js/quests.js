// 英雄坛说 — 任务系统 (6种)
'use strict';
(function(){
const Y = window.YXTS;
Y.Q = {};

// NPC 交谈时的任务入口
Y.questExec_npc_talk = function(npc){
  const p=Y.game.player; const lbl=npc.label;
  // 村长: 拜访任务 + 主线地图(经验80000)
  if(lbl==='cunzhang'){
    if(p.exp>=80000 && !p.flags.qinglong_map){ p.flags.qinglong_map=true; return '村长：「侠士实力已成！这是青龙坛地图，按图索骥剿灭暗黑坛！」(获得青龙坛地图)'; }
    if(!p.flags.visit_task){ p.flags.visit_task={target:'oldlady',done:false}; return '村长：「烦请侠士代我去告知老婆婆一声，近来暗黑坛蠢蠢欲动。」(拜访任务开始)'; }
    if(p.flags.visit_task && p.flags.visit_task.done){ const r=3000; p.exp+=r;p.pot+=500;p.money+=1000; delete p.flags.visit_task; return `村长：「辛苦了！」(经验+${r} 潜能+500 金钱+1000)`; }
    return '村长：「平安镇就拜托你了。」';
  }
  if(lbl==='oldlady'){
    // 义工任务
    if(p.flags.visit_task && p.flags.visit_task.target==='oldlady' && !p.flags.visit_task.done){ p.flags.visit_task.done=true; return '老婆婆：「啊，村长让侠士来告知我？多谢多谢！」(拜访进度更新)'; }
    if(!p.flags.gongyi){ p.flags.gongyi={step:0,doing:true}; return '老婆婆：「年轻人，能否帮我做些家务？(义工任务开始)」'; }
    if(p.flags.gongyi.doing){
      if(p.flags.gongyi.step<3){ p.flags.gongyi.step++; p.pot+=200; p.exp+=800; return `老婆婆：「替我${['挑水','扫地','劈柴'][p.flags.gongyi.step-1]}，辛苦了。」(经验+800 潜能+200 进度${p.flags.gongyi.step}/3)`; }
      else { const m=500; p.money+=m;p.pot+=500;p.exp+=2000; delete p.flags.gongyi; return `老婆婆：「家务都做完了，这点心意你收下。」(金钱+${m} 潜能+500 经验+2000)`; }
    }
    return '老婆婆微笑着点点头。';
  }
  if(lbl==='furen'){
    if(!p.flags.find_lost){ p.flags.find_lost={ask:'玉簪',done:false}; return '中年妇人：「哎呀，我又弄丢了我的玉簪！侠士帮我找找可好？」(寻物任务开始)'; }
    if(Y.G.has(p,Y.I.goods.YULOU)){ Y.G.remove(p,Y.I.goods.YULOU); const m=1000;p.money+=m;p.exp+=3000;p.pot+=800; delete p.flags.find_lost; return `中年妇人：「我的玉簪找到了！真舍不得，这钱给你。」(金钱+${m})`; }
    return '中年妇人：「我的玉簪还没找到呢。」';
  }
  if(lbl==='pingyizhi'){
    if(p.daode<Y.BADMAN) return '平一指：「找我看病？先去给我杀个人再说。」(道德过低，杀人任务)';
    if(!p.flags.kill_task){ p.flags.kill_task={target:'caihuad',done:false}; return '平一指：「替我杀了采花大盗，我便为你治病。」(杀人任务开始)'; }
    if(p.npcKills[Y.indexOfNPC('caihuad')]){ const r=5000;p.exp+=r;p.pot+=1000;p.money+=2000; delete p.flags.kill_task; return `平一指：「好！杀人医人，赔本买卖。这是赏你的。」(经验+${r})`; }
    return '平一指：「采花大盗还没死呢。」';
  }
  if(lbl==='bukuai'){
    if(p.daode<Y.BADMAN) return '捕快：「你这等恶徒，休想让我差遣你。」(道德过低)';
    if(!p.flags.evil_task){ p.flags.evil_task={done:false}; return '捕快：「近来恶人横行，烦请侠士去剿灭他们(去野外击败恶徒)。」(除恶任务开始)'; }
    // 检测是否在野外击败恶徒NPC
    const killCount=p.npcKills[Y.indexOfNPC('caihuad')]+p.npcKills[Y.indexOfNPC('heiyid')]+p.npcKills[Y.indexOfNPC('dujiaod')]+p.npcKills[Y.indexOfNPC('liumangtou')];
    if(killCount>=1){ const r=6000;p.exp+=r;p.pot+=1200;p.money+=1500; delete p.flags.evil_task; return `捕快：「好！除恶有功！」(经验+${r})`; }
    return '捕快：「去野外击败那些恶徒再来复命。」';
  }
  if(lbl==='guanshi1' || lbl==='guanshi2'){
    if(!p.flags.stone_task){ p.flags.stone_task={step:0}; return '石料管事：「帮我把石料运到工地吧。运送3次。」(石料任务开始)'; }
    if(p.flags.stone_task.step<3){ p.flags.stone_task.step++; p.money+=300;p.exp+=500; return `管事：「辛苦了，这是运费。」(金钱+300 进度${p.flags.stone_task.step}/3)`; }
    else { const m=1500;p.money+=m;p.pot+=600;p.exp+=2000; delete p.flags.stone_task; return `管事：「全运完了，重谢！」(金钱+${m})`; }
  }
  return null; // 默认交由 menus.talkTo 处理
};

})();
