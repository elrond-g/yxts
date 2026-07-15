// 英雄坛说 — 键盘输入
'use strict';
(function(){
const Y = window.YXTS;
Y.KEY = {};
const handlers = {};
Y.KEY.on = function(name, fn){ handlers[name] = handlers[name]||[]; handlers[name].push(fn); };
Y.KEY.off = function(name, fn){ if(handlers[name]) handlers[name]=handlers[name].filter(f=>f!==fn); };

function fire(name, e){ (handlers[name]||[]).forEach(fn=>fn(e)); }

const MAP = {
  ArrowUp:'up', ArrowDown:'down', ArrowLeft:'left', ArrowRight:'right',
  w:'up', s:'down', a:'left', d:'right',
  Enter:'confirm', ' ':'confirm',
  Escape:'cancel', x:'cancel', X:'cancel',
  F1:'f1', F2:'f2', F5:'f5', F6:'f6',
  i:'inventory', I:'inventory',
  m:'menu', M:'menu',
};

Y.KEY.install = function(target){
  target.addEventListener('keydown', function(ev){
    let name = MAP[ev.key];
    if(!name && ev.key.length===1) name = MAP[ev.key];
    if(!name){ // 数字键
      if(/^[0-9]$/.test(ev.key)) { fire('num', ev.key); return; }
      return;
    }
    ev.preventDefault();
    Y.KEY.last = name;
    fire(name, ev);
    fire('any', name);
  }, {passive:false});
  // 点击屏幕方向(移动端)
  target.addEventListener('click', function(ev){
    // 简单：鼠标点击中央偏移作方向
  });
};
})();
