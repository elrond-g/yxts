// 英雄坛说 — 存档 (localStorage)
'use strict';
(function(){
const Y = window.YXTS;
Y.save = function(p){ try{ localStorage.setItem('yxts_save', JSON.stringify(p)); return true;}catch(e){return false;} };
Y.load = function(){ try{ const s=localStorage.getItem('yxts_save'); return s?JSON.parse(s):null;}catch(e){return null;} };
Y.clearSave = function(){ try{localStorage.removeItem('yxts_save');}catch(e){} };
Y.hasSave = function(){ return !!localStorage.getItem('yxts_save'); };
})();
