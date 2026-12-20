(function(){
"use strict";
var main=document.getElementById("main"),tabs=document.getElementById("tabs"),themeBtn=document.getElementById("theme");
var store={get:function(k,d){try{var v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}},set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
var answers=store.get("db1-answers",{});
var theme=store.get("db1-theme",matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
var COLORS=["#2563eb","#0d9488","#dc2626","#9333ea","#ea580c","#0891b2","#4f46e5","#16a34a","#db2777","#b45309","#7c3aed","#0369a1","#be123c","#15803d","#c2410c","#475569"];
var PAGES=[["main","Main"],["slides","Explanation only"],["questions","All questions"]];
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function pad(n){return String(n).padStart(3,"0")}
function curPage(){var h=location.hash.replace("#","");return PAGES.some(function(p){return p[0]===h})?h:"main"}

function applyTheme(){
 document.documentElement.setAttribute("data-theme",theme);
 themeBtn.innerHTML=theme==="dark"
  ?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
  :'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
}
themeBtn.onclick=function(){theme=theme==="dark"?"light":"dark";store.set("db1-theme",theme);applyTheme()};

document.getElementById("logo").onclick=function(e){if(curPage()==="main"&&(location.hash===""||location.hash==="#main")){e.preventDefault();window.scrollTo(0,0)}};
function buildTabs(page){
 tabs.textContent="";
 PAGES.forEach(function(p){var a=el("a",null,p[1]);a.href="#"+p[0];if(p[0]===page)a.setAttribute("aria-current","page");tabs.appendChild(a)});
}
function stats(ti){var qs=TOPICS[ti].questions,a=0,c=0;qs.forEach(function(q,i){var v=answers[ti+"-"+i];if(v!=null){a++;if(v===q.ans)c++}});return{t:qs.length,a:a,c:c}}
function jump(id){var t=document.getElementById(id);if(t)t.scrollIntoView()}
function range(a){var r=[],s=a[0],p=a[0];for(var i=1;i<=a.length;i++){if(a[i]!==p+1){r.push(s===p?""+s:s+"–"+p);s=a[i]}p=a[i]}return r.join(", ")}
function cover(l1,l2,sub){var c=el("header","cover"),h=el("h1");h.appendChild(document.createTextNode(l1));h.appendChild(el("br"));h.appendChild(document.createTextNode(l2));c.appendChild(h);c.appendChild(el("p",null,sub));return c}
function tocTable(cols,rows,total){
 var t=el("table","toc");t.id="toc";var th=el("thead"),tr=el("tr");cols.forEach(function(c){tr.appendChild(el("th",null,c))});th.appendChild(tr);t.appendChild(th);
 var tb=el("tbody"),refs=[];
 rows.forEach(function(r){
  var row=el("tr",r.sub?"sub":""),td=el("td"),a=el("a");a.href="#";a.style.setProperty("--tc",r.color);a.appendChild(el("span","dot"));a.appendChild(document.createTextNode(r.label));
  a.onclick=function(e){e.preventDefault();e.stopPropagation();jump(r.id)};td.appendChild(a);row.appendChild(td);
  row.onclick=function(){jump(r.id)};
  [r.c2,r.c3].forEach(function(v,i){var c=el("td",null,v);row.appendChild(c);if(i===1&&r.ti!=null&&r.live)refs.push({ti:r.ti,el:c})});
  tb.appendChild(row);
 });
 t.appendChild(tb);
 var tf=el("tfoot"),fr=el("tr");total.forEach(function(v){fr.appendChild(el("td",null,v))});tf.appendChild(fr);t.appendChild(tf);
 tocRefs=refs;return t;
}
function topLink(){var a=el("a","toplink","↑ index");a.href="#";a.onclick=function(e){e.preventDefault();jump("toc")};return a}
function slidesFig(n){
 var f=el("figure","slide"),i=el("img");i.loading="lazy";i.decoding="async";i.src="slides/s-"+pad(n)+".jpg";i.alt="Slide "+n;
 f.appendChild(i);f.appendChild(el("figcaption",null,"Slide "+n));return f;
}
function slidesBlock(p){var g=el("div","slides");p.slides.forEach(function(n){g.appendChild(slidesFig(n))});return g}

function dataTable(spec){
 var wrap=el("figure","qtable");
 if(spec.caption)wrap.appendChild(el("figcaption",null,spec.caption));
 var t=el("table"),th=el("thead"),tr=el("tr");
 spec.cols.forEach(function(c){tr.appendChild(el("th",null,c))});
 th.appendChild(tr);t.appendChild(th);
 var tb=el("tbody");
 spec.rows.forEach(function(row){
  var r=el("tr");
  row.forEach(function(cell){r.appendChild(el("td",null,cell==null?"":String(cell)))});
  tb.appendChild(r);
 });
 t.appendChild(tb);wrap.appendChild(t);return wrap;
}
function questionNode(ti,qi,onChange){
 var q=TOPICS[ti].questions[qi],key=ti+"-"+qi,card=el("article","q");
 var h=el("h3");h.appendChild(el("b",null,q.n+"."));h.appendChild(document.createTextNode(q.q));card.appendChild(h);
 if(q.tables&&q.tables.length){
  var tabs=el("div","qtables");
  q.tables.forEach(function(spec){tabs.appendChild(dataTable(spec))});
  card.appendChild(tabs);
 }
 var box=el("div","opts"),btns=[];card.appendChild(box);
 var hint=el("div","hint");card.appendChild(hint);
 function show(choice){
  btns.forEach(function(b,i){b.disabled=true;if(i===q.ans)b.classList.add("ok");else if(i===choice)b.classList.add("bad")});
  var ok=choice===q.ans;hint.textContent="";
  hint.appendChild(el("span","v "+(ok?"ok":"bad"),ok?"Correct!":"Not quite."));
  var m=q.hint.match(/^The answer is (.*)$/);
  hint.appendChild(el("b",null,"Hint: "));hint.appendChild(document.createTextNode(m?"The answer is "+m[1]:q.hint));
  hint.classList.add("show");
 }
 q.opts.forEach(function(o,i){
  var b=el("button","opt");b.type="button";b.appendChild(el("b",null,"["+String.fromCharCode(65+i)+"]"));b.appendChild(document.createTextNode(o));
  b.onclick=function(){if(answers[key]!=null)return;answers[key]=i;store.set("db1-answers",answers);show(i);onChange()};
  btns.push(b);box.appendChild(b);
 });
 if(answers[key]!=null)show(answers[key]);
 return card;
}
var live=[];
function topicBlock(ti,id){
 var sec=el("section","topic");sec.id=id;
 var ban=el("div","banner");ban.appendChild(el("h2",null,TOPICS[ti].title));ban.appendChild(el("span",null,TOPICS[ti].questions.length+" questions"));sec.appendChild(ban);
 var bar=el("div","tbar"),st=el("span"),rb=el("button",null,"Reset answers");rb.type="button";
 function upd(){var s=stats(ti);st.textContent=s.a+"/"+s.t+" answered · "+s.c+" correct";refreshToc()}
 rb.onclick=function(){TOPICS[ti].questions.forEach(function(_,i){delete answers[ti+"-"+i]});store.set("db1-answers",answers);render(true)};
 bar.appendChild(st);bar.appendChild(rb);sec.appendChild(bar);upd0();
 function upd0(){var s=stats(ti);st.textContent=s.a+"/"+s.t+" answered · "+s.c+" correct"}
 TOPICS[ti].questions.forEach(function(_,i){sec.appendChild(questionNode(ti,i,upd))});
 return sec;
}
var tocRefs=[];
var refreshToc;

function render(keep){
 var y=window.scrollY,page=curPage();buildTabs(page);main.textContent="";tocRefs=[];
 var col=function(ti){return ti==null?COLORS[15]:COLORS[ti]};
 if(page==="questions"){
  main.appendChild(cover("Database 1","Question Bank","All questions grouped by topic • click a topic to jump to it"));
  main.appendChild(tocTable(["Topic","Questions","Done"],TOPICS.map(function(t,ti){return{label:t.title,color:COLORS[ti],id:"topic-"+ti,c2:""+t.questions.length,c3:stats(ti).a+"/"+t.questions.length,ti:ti,live:true}}),["Total","465",""]));
  TOPICS.forEach(function(t,ti){var b=topicBlock(ti,"topic-"+ti);b.style.setProperty("--tc",COLORS[ti]);b.style.marginBottom="48px";if(ti===0)b.style.marginTop="0";main.appendChild(b)});
 }else if(page==="slides"){
  main.appendChild(cover("Database 1","Explanation","All slides grouped by part • click a part to jump to it"));
  main.appendChild(tocTable(["Part","Slides","Slide numbers"],PARTS.map(function(p,i){return{label:p.title,color:col(p.topic),id:"s-"+i,c2:""+p.slides.length,c3:range(p.slides)}}),["Total","233",""]));
  PARTS.forEach(function(p,i){
   var sec=el("section","part");sec.id="s-"+i;var h=el("h2",null,(i+1)+". "+p.title);h.appendChild(topLink());sec.appendChild(h);sec.appendChild(slidesBlock(p));main.appendChild(sec);
  });
 }else{
  main.appendChild(cover("Database 1","Study Guide","Each part is followed by its own questions • click a part to jump to it"));
  var rows=[];PARTS.forEach(function(p,i){rows.push({label:p.title,color:col(p.topic),id:"part-"+i,c2:range(p.slides),c3:""});if(p.topic!=null)rows.push({label:"Questions: "+TOPICS[p.topic].title,color:col(p.topic),id:"q-"+i,c2:"",c3:stats(p.topic).a+"/"+TOPICS[p.topic].questions.length,ti:p.topic,live:true,sub:true})});
  main.appendChild(tocTable(["Part","Slides","Questions done"],rows,["Total","233 slides","465 questions"]));
  PARTS.forEach(function(p,i){
   var sec=el("section","part");sec.id="part-"+i;var h=el("h2",null,(i+1)+". "+p.title);h.appendChild(topLink());sec.appendChild(h);sec.appendChild(slidesBlock(p));
   if(p.topic!=null){var tb=topicBlock(p.topic,"q-"+i);tb.style.setProperty("--tc",COLORS[p.topic]);sec.appendChild(tb)}
   main.appendChild(sec);
  });
 }
 window.scrollTo(0,keep?y:0);
 window.dispatchEvent(new Event("db1-render"));
}
refreshToc=function(){tocRefs.forEach(function(r){var s=stats(r.ti);r.el.textContent=s.a+"/"+s.t})};
window.addEventListener("hashchange",function(){render(false)});
applyTheme();render(false);
})();
