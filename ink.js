(function(){
"use strict";
var main=document.getElementById("main"),nav=document.getElementById("nav"),toolsBox=document.getElementById("tools"),panel=document.getElementById("inkpanel");
var store={get:function(k,d){try{var v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}},set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
var cv=document.createElement("canvas");cv.id="ink";document.body.appendChild(cv);var ctx=cv.getContext("2d");
var data=store.get("db1-ink",{}),hist={},redoS={},panelOpen=false,B={};
var S=store.get("db1-ink-set",null)||{pen:{c:"#2563eb",w:3,a:1},hl:{c:"#facc15",w:18,a:.4},er:{w:26}};
var tool=null,cur=null,pre=null,changed=false,ptr=null,els={};
var NAMES={pen:"Pen",hl:"Highlighter",er:"Eraser"};
var RANGE={pen:[1,20],hl:[6,50],er:[6,80]};
var COLORS=["#111827","#e11d48","#2563eb","#16a34a","#f59e0b","#9333ea","#facc15","#ffffff"];
var IC={
 pen:'<path d="M4 20l1-4L16 5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14 7l3 3"/>',
 hl:'<path d="M9 14l6-6 3 3-6 6H9z"/><path d="M15 8l2-2 3 3-2 2"/><path d="M4 20h7"/>',
 er:'<path d="M8 20h11"/><path d="M5 15l8-9 6 6-6 6H8z"/><path d="M9 11l6 6"/>',
 undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
 redo:'<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
 gear:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
 trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'
};
function svg(k){return'<svg viewBox="0 0 24 24" aria-hidden="true">'+IC[k]+'</svg>'}
function page(){var h=location.hash.replace("#","");return h==="slides"||h==="questions"?h:"main"}
function list(){return data[page()]||(data[page()]=[])}
function save(){store.set("db1-ink",data)}
function saveSet(){store.set("db1-ink-set",S)}
function mk(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}

/* anchors: every slide/question/heading gets a stable id, strokes attach to the nearest one */
function assign(){
 els={};var cnt={};
 main.querySelectorAll(".slide,.q,.banner,.part>h2,.cover,.toc").forEach(function(e){
  var k=e.classList.contains("slide")?"slide":e.classList.contains("q")?"q":e.classList.contains("banner")?"banner":e.classList.contains("cover")?"cover":e.classList.contains("toc")?"toc":"h";
  cnt[k]=(cnt[k]||0)+1;var id=k+"#"+cnt[k];e.dataset.aid=id;els[id]=e;
 });
 draw();
}
function pickAnchor(y){
 var best=null,bd=1e9;
 for(var id in els){var r=els[id].getBoundingClientRect();var d=y<r.top?r.top-y:y>r.bottom?y-r.bottom:0;if(d<bd){bd=d;best=id;if(d===0)break}}
 return best;
}
function U(){return main.getBoundingClientRect().width||1}
function toV(s,p,r,u,ml){return[ml+p[0]*u,r.top+p[1]*u]}

function size(){var d=window.devicePixelRatio||1;cv.width=innerWidth*d;cv.height=innerHeight*d;ctx.setTransform(d,0,0,d,0,0);draw()}
var pending=false;function draw(){if(pending)return;pending=true;requestAnimationFrame(function(){pending=false;paint()})}
function strokePath(pts){
 ctx.beginPath();
 if(pts.length===1){ctx.arc(pts[0][0],pts[0][1],.01,0,6.3);return}
 ctx.moveTo(pts[0][0],pts[0][1]);
 for(var i=1;i<pts.length-1;i++){var mx=(pts[i][0]+pts[i+1][0])/2,my=(pts[i][1]+pts[i+1][1])/2;ctx.quadraticCurveTo(pts[i][0],pts[i][1],mx,my)}
 var l=pts[pts.length-1];ctx.lineTo(l[0],l[1]);
}
function vis(s,u,ml){
 var e=els[s.k];if(!e)return null;var r=e.getBoundingClientRect();
 var top=r.top+s.b[0]*u-s.w,bot=r.top+s.b[1]*u+s.w;if(bot<-20||top>innerHeight+20)return null;
 return s.p.map(function(p){return toV(s,p,r,u,ml)});
}
function paint(){
 ctx.clearRect(0,0,innerWidth,innerHeight);
 var u=U(),ml=main.getBoundingClientRect().left;
 list().concat(cur?[cur]:[]).forEach(function(s){
  var pts=vis(s,u,ml);if(!pts)return;
  ctx.globalAlpha=s.a;ctx.strokeStyle=s.c;ctx.lineWidth=s.w;ctx.lineCap="round";ctx.lineJoin="round";strokePath(pts);ctx.stroke();
 });
 ctx.globalAlpha=1;btns();
 if(tool==="er"&&ptr){ctx.beginPath();ctx.arc(ptr[0],ptr[1],S.er.w/2,0,6.3);ctx.strokeStyle="#888";ctx.lineWidth=1.5;ctx.stroke()}
}
function bounds(s){var a=1e9,b=-1e9;s.p.forEach(function(p){if(p[1]<a)a=p[1];if(p[1]>b)b=p[1]});s.b=[a,b]}

/* events */
function pos(e){return[e.clientX,e.clientY]}
function snap(){return JSON.stringify(list())}
function pushHist(s){var h=hist[page()]||(hist[page()]=[]);h.push(s);if(h.length>40)h.shift();redoS[page()]=[];btns()}
function btns(){var h=hist[page()],r=redoS[page()];if(B.undo){B.undo.disabled=!(h&&h.length);B.redo.disabled=!(r&&r.length);B.trash.disabled=list().length===0}}
function doUndo(){var h=hist[page()];if(!h||!h.length)return;(redoS[page()]||(redoS[page()]=[])).push(snap());data[page()]=JSON.parse(h.pop());save();draw()}
function doRedo(){var r=redoS[page()];if(!r||!r.length)return;(hist[page()]||(hist[page()]=[])).push(snap());data[page()]=JSON.parse(r.pop());save();draw()}
function doClear(){if(list().length&&confirm("Delete all drawings on this page?")){pushHist(snap());data[page()]=[];save();draw()}}
cv.addEventListener("pointerdown",function(e){
 if(!tool||(e.pointerType==="mouse"&&e.button!==0))return;e.preventDefault();cv.setPointerCapture(e.pointerId);
 if(panelOpen){panelOpen=false;panel.hidden=true}
 var p=pos(e);ptr=p;pre=snap();changed=false;
 if(tool==="er"){erase(p);return}
 var k=pickAnchor(p[1]);if(!k)return;var r=els[k].getBoundingClientRect(),u=U(),ml=main.getBoundingClientRect().left,st=S[tool];
 cur={k:k,t:tool,c:st.c,w:st.w,a:st.a,p:[[(p[0]-ml)/u,(p[1]-r.top)/u]]};bounds(cur);draw();
});
cv.addEventListener("pointermove",function(e){
 var p=pos(e);ptr=p;
 if(tool==="er"){if(e.buttons)erase(p);draw();return}
 if(!cur)return;var r=els[cur.k].getBoundingClientRect(),u=U(),ml=main.getBoundingClientRect().left;
 cur.p.push([(p[0]-ml)/u,(p[1]-r.top)/u]);bounds(cur);draw();
});
function end(){
 if(cur){list().push(cur);cur=null;changed=true}
 if(changed){pushHist(pre);save()}
 pre=null;changed=false;draw();
}
cv.addEventListener("pointerup",end);cv.addEventListener("pointercancel",end);
cv.addEventListener("pointerleave",function(){ptr=null;draw()});
function erase(p){
 var u=U(),ml=main.getBoundingClientRect().left,rad=S.er.w/2,L=list(),keep=[];
 L.forEach(function(s){
  var pts=vis(s,u,ml),hit=false;
  if(pts){
   var lim=rad+s.w/2;
   for(var i=0;i<pts.length&&!hit;i++){
    var a=pts[i],b=pts[i+1]||a,dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy,t=l2?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l2)):0;
    var qx=a[0]+t*dx-p[0],qy=a[1]+t*dy-p[1];if(qx*qx+qy*qy<=lim*lim)hit=true;
   }
  }
  if(hit)changed=true;else keep.push(s);
 });
 if(changed)data[page()]=keep;draw();
}

/* cursors shaped like the active tool */
function setCursor(){
 if(!tool){cv.style.cursor="";return}
 var col=tool==="er"?"#f4a6b8":S[tool].c,sv,hx,hy;
 if(tool==="pen"){sv='<path d="M3 29l2-7L22 5a3 3 0 0 1 5 5L10 27z" fill="'+col+'" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/><path d="M3 29l2-7 5 5z" fill="#f5d9a8" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/>';hx=3;hy=29}
 else if(tool==="hl"){sv='<path d="M10 20l11-11 7 7-11 11z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/><path d="M4 28l6-8 7 7-9 3z" fill="'+col+'" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/>';hx=5;hy=28}
 else{sv='<path d="M6 22L18 9l9 8-11 13H9z" fill="'+col+'" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 15l9 8" stroke="#111" stroke-width="1.5"/>';hx=8;hy=27}
 var z=tool==="er"?32:22,f=z/32;
 var s32='<svg xmlns="http://www.w3.org/2000/svg" width="'+z+'" height="'+z+'" viewBox="0 0 32 32">'+sv+'</svg>';
 cv.style.cursor='url("data:image/svg+xml,'+encodeURIComponent(s32)+'") '+Math.round(hx*f)+' '+Math.round(hy*f)+', crosshair';
}
/* toolbar */
function buildTools(){
 ["pen","hl","er"].forEach(function(k){
  var b=mk("button");b.type="button";b.innerHTML=svg(k);b.title=NAMES[k]+" (click again to turn off)";b.setAttribute("aria-label",NAMES[k]);b.setAttribute("aria-pressed","false");b.dataset.tool=k;
  b.onclick=function(){setTool(tool===k?null:k)};toolsBox.appendChild(b);
 });
 function ab(key,icon,title,fn,parent){var b=mk("button");b.type="button";b.innerHTML=svg(icon);b.title=title;b.setAttribute("aria-label",title);b.onclick=fn;(parent||toolsBox).appendChild(b);B[key]=b;return b}
 ab("gear","gear","Tool settings (color, thickness, opacity)",function(){panelOpen=!panelOpen;buildPanel()}).hidden=true;
 var hb=document.getElementById("hist");
 ab("undo","undo","Undo",doUndo,hb);ab("redo","redo","Redo",doRedo,hb);ab("trash","trash","Clear all drawings on this page",doClear);
 btns();
}
function setTool(k){
 tool=k;cur=null;panelOpen=false;cv.classList.toggle("on",!!k);B.gear.hidden=!k;
 toolsBox.querySelectorAll("button[data-tool]").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.tool===k?"true":"false")});
 setCursor();buildPanel();draw();
}
function row(label,min,max,val,step,fmt,cb){
 var g=mk("div","grp"),l=mk("label",null,label),r=mk("input");r.type="range";r.min=min;r.max=max;r.step=step;r.value=val;l.appendChild(document.createTextNode(""));
 var o=mk("output",null,fmt(val));r.setAttribute("aria-label",label);r.oninput=function(){o.textContent=fmt(+r.value);cb(+r.value)};
 g.appendChild(l);g.appendChild(r);g.appendChild(o);return g;
}
function buildPanel(){
 panel.textContent="";if(!tool||!panelOpen){panel.hidden=true;return}
 panel.hidden=false;panel.style.top=(nav.offsetHeight+8)+"px";
 panel.appendChild(mk("span","name",NAMES[tool]));
 var st=S[tool];
 if(tool!=="er"){
  var g=mk("div","grp");
  COLORS.forEach(function(c){var b=mk("button","sw");b.type="button";b.style.background=c;b.title=c;b.setAttribute("aria-label","Color "+c);b.setAttribute("aria-pressed",String(st.c.toLowerCase()===c));
   b.onclick=function(){st.c=c;saveSet();setCursor();buildPanel()};g.appendChild(b)});
  var ci=mk("input");ci.type="color";ci.value=st.c.length===7?st.c:"#000000";ci.setAttribute("aria-label","Custom color");ci.oninput=function(){st.c=ci.value;saveSet();setCursor()};ci.onchange=buildPanel;g.appendChild(ci);
  panel.appendChild(g);
 }
 panel.appendChild(row(tool==="er"?"Size":"Thickness",RANGE[tool][0],RANGE[tool][1],st.w,1,function(v){return v+"px"},function(v){st.w=v;saveSet();draw()}));
 if(tool!=="er")panel.appendChild(row("Opacity",5,100,Math.round(st.a*100),5,function(v){return v+"%"},function(v){st.a=v/100;saveSet()}));
 var xb=mk("button","act","Done");xb.type="button";xb.style.width="auto";xb.style.borderRadius="999px";xb.style.padding="0 14px";xb.style.fontFamily="inherit";xb.style.fontSize="1rem";xb.onclick=function(){panelOpen=false;buildPanel()};panel.appendChild(xb);
}
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&tool){if(panelOpen){panelOpen=false;buildPanel()}else setTool(null)}});
window.addEventListener("scroll",draw,{passive:true});
window.addEventListener("resize",function(){size();if(tool)panel.style.top=(nav.offsetHeight+8)+"px"});
window.addEventListener("db1-render",assign);
window.addEventListener("hashchange",draw);
main.addEventListener("load",draw,true);
if(window.ResizeObserver)new ResizeObserver(draw).observe(main);
buildTools();size();assign();
})();
