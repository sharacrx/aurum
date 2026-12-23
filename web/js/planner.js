/* Aurum · Planner (v1.4): Abertura do ano, Meu Ano em Pixels, Leitura e Planejamento.
   Dados: coleção "eventos" (aparecem em todos os calendários do app, inclusive o Cronograma),
   coleção "planner" (documentos "ano-AAAA", "mes-AAAA-MM", "dia-AAAA-MM-DD" e "leitura-<id>")
   e config/planner (ordem das páginas e legenda do Ano em Pixels). */
var eventos=[],plDocs={},plCfg={},plLido=false;
var plAno=Math.max(2026,new Date().getFullYear()),plPag="abertura",plMes=new Date().getMonth(),plSub="abertura",plHumorSel=null;
var PL_PAGS={abertura:"Abertura",pixels:"Meu Ano em Pixels",leitura:"Leitura",meses:"Planejamento"};
var PL_HUMORES=[{id:"feliz",cor:"#f6c945",nome:"Feliz"},{id:"calma",cor:"#8fc9a8",nome:"Calma"},{id:"prod",cor:"#7fb0dc",nome:"Produtiva"},{id:"cans",cor:"#b9a6d9",nome:"Cansada"},{id:"ans",cor:"#f2a66b",nome:"Ansiosa"},{id:"triste",cor:"#8c8fa3",nome:"Triste"}];
var PL_CORES=["#f6c945","#8fc9a8","#7fb0dc","#b9a6d9","#f2a66b","#8c8fa3","#e7a3c4","#c9b28f"];
/* uma frase por ano (muda a cada ano) e uma por mês */
var FRASES_ANO=["Que este seja o ano de cuidar do que importa, um dia de cada vez.","Um ano novo é uma página em branco: escreva com calma e coragem.","Tudo o que você plantou até aqui tem espaço para florescer.","Menos pressa, mais presença. O caminho também é a conquista.","Você não precisa ter tudo pronto para começar.","Que sobre tempo para o que te faz bem.","Cada pequena escolha deste ano conta uma história bonita."];
var FRASES_MES=["Um passo de cada vez também é caminhar.","Você já fez coisas difíceis antes. Este mês também vai.","Pequenos avanços ainda são avanços.","Descansar também faz parte do plano.","Comece por onde dá. O resto vem.","Seja gentil com o seu próprio ritmo.","O que é feito com carinho dura mais.","Celebre o que já deu certo.","Hoje é um bom dia para recomeçar.","Foco no que está ao seu alcance.","A constância vence a pressa.","Você merece o descanso que dá aos outros.","Uma coisa de cada vez, bem feita.","Abra espaço para o que te faz sorrir."];
var PL_SEMN=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"],PL_SEM1=["D","S","T","Q","Q","S","S"],PL_LETRA=["J","F","M","A","M","J","J","A","S","O","N","D"];
var PL_REP={nao:"Não repete",semana:"Toda semana",mes:"Todo mês",ano:"Todo ano"};

function plP2(n){return String(n).padStart(2,"0")}
function plIso(y,m,d){return y+"-"+plP2(m+1)+"-"+plP2(d)}
function plDim(y,m){return new Date(y,m+1,0).getDate()}
/* legenda num documento só dela (planner/legenda): mudar a ordem das páginas em outro aparelho não traz os nomes antigos de volta */
function plHumores(){var L=(plDocs.legenda||{}).humores||plCfg.humores;return Array.isArray(L)&&L.length?L:PL_HUMORES}
/* muda um sentimento sempre a partir da versão mais nova da legenda */
function plHumorMuda(id,patch,msg){
  var L=plHumores().map(function(x){return x.id===id?Object.assign({},x,patch):x});
  plGrava("legenda",{humores:L},msg);
}
function plPags(){var P=Object.assign({},PL_PAGS);plSubs().forEach(function(s){if(plSubNoAno(s,plAno))P[s.k]=s.nome});return P}
function plOrdem(){var P=plPags(),o=(Array.isArray(plCfg.ordem)?plCfg.ordem:[]).filter(function(k){return P[k]});Object.keys(P).forEach(function(k){if(o.indexOf(k)<0)o.push(k)});return o}
function plDoc(id){return plDocs[id]||{}}
/* grava só os campos que mudaram, cada um por inteiro: apagar um pixel vale na nuvem e o resto do documento não volta para uma cópia antiga */
function plGrava(id,patch,msg){
  var novo=Object.assign({},plDocs[id]||{},patch);plDocs[id]=novo;renderPlanner();
  if(!db)return;db.doc("planner/"+id).set(patch,{mergeFields:Object.keys(patch)}).then(function(){if(msg)toast(msg)},function(){toast("Não foi possível salvar","erro")});
}
function plCfgGrava(patch,msg){plCfg=Object.assign({},plCfg,patch);renderPlanner();if(!db)return;db.doc("config/planner").set(patch,{mergeFields:Object.keys(patch)}).then(function(){if(msg)toast(msg)},function(){toast("Não foi possível salvar","erro")})}
function plNovoId(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}

/* ---------- eventos: datas que se repetem ---------- */
/* devolve as datas (AAAA-MM-DD) em que o evento acontece entre o início de y0 e o fim de y1 */
function evDatas(ev,y0,y1){
  var out=[];if(!ev||!/^\d{4}-\d{2}-\d{2}$/.test(ev.data||""))return out;
  var d=pIso(ev.data),ini=new Date(y0,0,1),lim=new Date(y1,11,31),rep=ev.rep||"nao";
  var fim=ev.ate&&/^\d{4}-\d{2}-\d{2}$/.test(ev.ate)?pIso(ev.ate):lim;if(fim>lim)fim=lim;
  if(rep==="nao"){if(d>=ini&&d<=lim)out.push(ev.data);return out}
  for(var i=0;i<1200;i++){
    var x=rep==="semana"?new Date(d.getFullYear(),d.getMonth(),d.getDate()+7*i):rep==="mes"?new Date(d.getFullYear(),d.getMonth()+i,d.getDate()):new Date(d.getFullYear()+i,d.getMonth(),d.getDate());
    if(x>fim)break;
    if(rep!=="semana"&&x.getDate()!==d.getDate())continue; /* dia 31 em mês de 30 dias, 29/02 em ano comum: pula */
    if(x>=ini)out.push(isoD(x));
  }
  return out;
}
var evCache=null,evIni=0,evFim=0;
/* ano: o que a tela está mostrando (o Cronograma pode ir além do ano aberto no Planner) */
function evPorDia(ano){
  var y=today().getFullYear();ano=ano||y;if(evCache&&ano>=evIni&&ano<=evFim)return evCache;
  var y0=Math.min(plAno,y,ano)-1,y1=Math.max(plAno,y,ano)+1,M={};evIni=y0;evFim=y1;
  eventos.forEach(function(ev){evDatas(ev,y0,y1).forEach(function(k){(M[k]=M[k]||[]).push(ev)})});
  Object.keys(M).forEach(function(k){M[k].sort(function(a,b){return (b.imp?1:0)-(a.imp?1:0)||String(a.t).localeCompare(String(b.t),"pt-BR")})});
  return evCache=M;
}
function evDoDia(iso){return evPorDia(+iso.slice(0,4))[iso]||[]}
/* os 3 próximos eventos importantes, a partir de hoje */
function evContagem(){
  var t=today(),y=t.getFullYear(),L=[];
  eventos.filter(function(e){return e.imp}).forEach(function(ev){var ds=evDatas(ev,y,y+2).filter(function(k){return pIso(k)>=t});if(ds.length)L.push({ev:ev,data:ds[0]})});
  L.sort(function(a,b){return a.data<b.data?-1:a.data>b.data?1:0});
  return L.slice(0,3).map(function(x){return {ev:x.ev,data:x.data,n:Math.round((pIso(x.data)-t)/86400000)}});
}

/* contas e marcos do apartamento: saídas com dia de vencimento */
function lembretesDoDia(iso){
  return docs.filter(function(d){if(d.tipo!=="saida"||d.dia==null||!d.mes)return false;var dt=dueDate(d);return dt&&isoD(dt)===iso})
    .map(function(d){return {apto:!!d.grupo||d.categoria==="Apartamento",t:d.grupo?curto(d):(d.descricao||"Conta"),pago:isPago(d),d:d}});
}

/* ---------- janela de evento ---------- */
var evEd=null;
function abreEvento(ev,dataPadrao){
  evEd=ev||null;$("evErr").textContent="";$("evTit").textContent=ev?"Editar evento":"Novo evento";
  $("evData").value=ev?ev.data:(dataPadrao||isoD(today()));$("evNome").value=ev?ev.t:"";
  evImp(!!(ev&&ev.imp));$("evRep").value=ev&&ev.rep&&PL_REP[ev.rep]?ev.rep:"nao";$("evAte").value=ev&&ev.ate||"";evAteUi();
  $("evDel").hidden=!ev;$("evDel").dataset.sure="";$("evDel").textContent="Excluir evento";
  $("ovEv").hidden=false;$("evNome").focus();
}
function fechaEvento(){$("ovEv").hidden=true;evEd=null}
function evImp(v){var b=$("evImp");b.setAttribute("aria-pressed",String(!!v))}
function evAteUi(){$("evAteL").hidden=$("evRep").value==="nao"}
$("evImp").addEventListener("click",function(){evImp($("evImp").getAttribute("aria-pressed")!=="true")});
$("evRep").addEventListener("change",evAteUi);
$("evCanc").addEventListener("click",fechaEvento);
$("ovEv").addEventListener("click",function(e){if(e.target===$("ovEv"))fechaEvento()});
$("evForm").addEventListener("submit",function(e){
  e.preventDefault();var t=$("evNome").value.trim(),dt=$("evData").value,rep=$("evRep").value,ate=rep==="nao"?"":$("evAte").value;
  if(!t){$("evErr").textContent="Dê um nome ao evento.";return}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dt)){$("evErr").textContent="Escolha a data.";return}
  if(ate&&ate<dt){$("evErr").textContent="A data final precisa vir depois da data do evento.";return}
  var o={t:t,data:dt,imp:$("evImp").getAttribute("aria-pressed")==="true",rep:rep,ate:ate},id=evEd?evEd.id:plNovoId("ev");
  var i=eventos.findIndex(function(x){return x.id===id});if(i>=0)eventos[i]=Object.assign({id:id},o);else eventos.push(Object.assign({id:id},o));
  evCache=null;fechaEvento();renderPlanner();if(typeof renderCal==="function")renderCal();
  if(db)db.doc("eventos/"+id).set(o).then(function(){toast(evEd===null&&i<0?"Evento criado":"Evento salvo")},function(){toast("Não foi possível salvar","erro")});
});
function excluiEvento(ev){
  eventos=eventos.filter(function(x){return x.id!==ev.id});evCache=null;renderPlanner();if(typeof renderCal==="function")renderCal();
  if(db)db.doc("eventos/"+ev.id).delete().then(function(){toast("Evento excluído")},function(){toast("Não foi possível excluir","erro")});
}
$("evDel").addEventListener("click",function(){var b=$("evDel");if(!evEd)return;if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tem certeza?";return}var ev=evEd;fechaEvento();excluiEvento(ev)});

/* abre o Planejamento na semana que contém o dia */
function abreSemana(iso){
  var d=pIso(iso);plAno=Math.max(2026,d.getFullYear());plMes=d.getMonth();plPag="meses";
  var off=new Date(d.getFullYear(),d.getMonth(),1).getDay();plSub="s"+(Math.floor((d.getDate()-1+off)/7)+1);
  if(location.hash!=="#planner"){location.hash="planner";route()}else renderPlanner();
  window.scrollTo(0,0);
}
/* menus de clique direito (ou segurar no celular), usados em todos os calendários */
function menuDiaCal(iso){var d=pIso(iso);return {titulo:d.getDate()+" de "+MESES[d.getMonth()],itens:[{t:"+ Novo evento",forte:true,fn:function(){abreEvento(null,iso)}},{t:"Abrir a semana",fn:function(){abreSemana(iso)}}]}}
function menuEvento(ev){return {titulo:ev.t,itens:[{t:"Editar",fn:function(){abreEvento(ev)}},{t:ev.imp?"Tirar de importantes":"Marcar como importante",fn:function(){if(db)guard(db.doc("eventos/"+ev.id).set({imp:!ev.imp},{mergeFields:["imp"]})).then(function(){toast("Evento salvo")}).catch(function(){})}},{sep:true},{t:"Excluir",perigo:true,fn:function(){excluiEvento(ev)}}]}}
/* etiqueta de evento (estrela quando é importante, ↻ quando repete) */
function chipEvento(ev,cls){
  var b=el("button","plev"+(cls?" "+cls:""));b.type="button";
  if(ev.imp)b.appendChild(plEstrela("plev-e"));b.appendChild(el("span","plev-t",ev.t));
  if(ev.rep&&ev.rep!=="nao"){var r=el("span","plev-r","↻");r.setAttribute("aria-hidden","true");b.appendChild(r)}
  b.setAttribute("aria-label",ev.t+(ev.imp?", importante":"")+(ev.rep&&ev.rep!=="nao"?", "+PL_REP[ev.rep].toLowerCase():"")+". Editar");
  b.addEventListener("click",function(e){e.stopPropagation();abreEvento(ev)});
  ligaMenuCtx(b,function(){return menuEvento(ev)});
  b.addEventListener("contextmenu",function(e){e.stopPropagation()});
  b.addEventListener("pointerdown",function(e){e.stopPropagation()});
  return b;
}
function chipLembrete(l){
  var s=el("span","pllem"+(l.pago?" pago":""));s.appendChild(el("span","pllem-i",l.apto?"⌂":"R$"));s.appendChild(el("span",null,l.t));
  s.title=(l.apto?"Apartamento: ":"Conta: ")+l.t+(l.pago?" (paga)":" (a pagar)");return s;
}
function plEstrela(cls){var s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 40 40");s.setAttribute("aria-hidden","true");s.setAttribute("class",cls||"plest");
  var p=document.createElementNS("http://www.w3.org/2000/svg","polygon");p.setAttribute("points","20.0,6.0 25.6,13.3 34.3,16.4 29.0,23.9 28.8,33.1 20.0,30.5 11.2,33.1 11.0,23.9 5.7,16.4 14.4,13.3");
  p.setAttribute("fill","currentColor");p.setAttribute("stroke","currentColor");p.setAttribute("stroke-width","4.5");p.setAttribute("stroke-linejoin","round");s.appendChild(p);return s}
function plBtn(cls,txt,fn,rot){var b=el("button",cls,txt);b.type="button";if(rot)b.setAttribute("aria-label",rot);if(fn)b.addEventListener("click",fn);return b}
function plCard(titulo,acao){var c=el("section","card plcard"),h=el("div","head");h.appendChild(el("h2",null,titulo));if(acao)h.appendChild(acao);c.appendChild(h);return c}

/* ---------- não redesenhar no meio de uma digitação ---------- */
var plPend=false;
function plEditando(){var a=document.activeElement;return !!(a&&a.closest&&a.closest("#v-planner")&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.type!=="checkbox"&&a.type!=="range"&&a.type!=="button")}
document.addEventListener("focusout",function(e){if(plPend&&e.target.closest&&e.target.closest("#v-planner"))setTimeout(function(){if(plPend&&!plTroca&&!plEditando()){plPend=false;renderPlanner()}},0)});

/* ao sair de um campo clicando em outro, o salvamento acontece no meio do clique: se a tela fosse redesenhada nessa hora, o campo
   novo perderia o cursor (e o botão, o toque). Por isso o desenho espera o clique terminar. */
var plTroca=false,plDedo=false;
function plSolta(){if(plDedo){setTimeout(plSolta,30);return}plTroca=false;if(plPend&&!plEditando())renderPlanner()}
document.addEventListener("pointerdown",function(){plDedo=true},true);
["pointerup","pointercancel"].forEach(function(n){document.addEventListener(n,function(){setTimeout(function(){plDedo=false},0)},true)});
document.addEventListener("change",function(e){var t=e.target;if(t.closest&&t.closest("#v-planner")&&t.matches(".plleg input,.pltit,.plhab-i,.pldtx,.plleg-v,.plv textarea,.plres textarea,.plres input")&&!plTroca){plTroca=true;setTimeout(plSolta,0)}},true);

/* ---------- desenho ---------- */
function renderPlanner(){
  evCache=null;
  var v=$("v-planner");if(!v||v.hidden)return;
  if(plTroca||plEditando()){plPend=true;return}
  plPend=false;
  if(!plPags()[plPag])plPag="abertura";
  var box=$("plBox"),y=window.scrollY,ab=box.querySelector(".plabas"),ax=ab?ab.scrollLeft:0;box.textContent="";
  box.appendChild(plTopo());
  var pg=el("div","plpag");pg.dataset.pag=plPag;box.appendChild(pg);
  var sub=plSubDe(plPag);
  if(sub)plSubPagina(pg,sub);else if(plPag==="abertura")plAbertura(pg);else if(plPag==="pixels")plPixels(pg);else if(plPag==="leitura")plLeitura(pg);else plPlanejamento(pg);
  var nv=box.querySelector(".plabas"),at=nv.querySelector('[aria-pressed="true"]');nv.scrollLeft=ax;
  if(at&&(at.offsetLeft<nv.scrollLeft||at.offsetLeft+at.offsetWidth>nv.scrollLeft+nv.clientWidth))nv.scrollLeft=at.offsetLeft-20;
  window.scrollTo(0,y);
}

/* abas das páginas (segure ~0,5 s para mover) + seletor de ano */
var plArr=null;
function plTopo(){
  var t=el("div","pltopo"),abas=el("div","plabas");abas.setAttribute("role","group");abas.setAttribute("aria-label","Páginas do Planner");
  plOrdem().forEach(function(k){
    var sb=plSubDe(k),b=plBtn("stab plaba",sb?sb.nome:PL_PAGS[k]);b.dataset.k=k;b.setAttribute("aria-pressed",String(k===plPag));
    b.addEventListener("click",function(e){if(b.dataset.moveu){delete b.dataset.moveu;return}
      /* celular: tocar de novo na subárea aberta mostra as opções (no computador, botão direito) */
      if(sb&&plPag===k&&plCelular()){var r=b.getBoundingClientRect(),m=menuAba(k);abreMenuCtx(r.left,r.bottom+4,m.itens,m.titulo);return}
      plPag=k;renderPlanner()});
    {b.addEventListener("contextmenu",function(e){e.preventDefault();if(b.dataset.moveu)return;var m=menuAba(k);abreMenuCtx(e.clientX,e.clientY,m.itens,m.titulo)});
      b.addEventListener("keydown",function(e){if(e.key==="ContextMenu"||(e.shiftKey&&e.key==="F10")){e.preventDefault();var r=b.getBoundingClientRect(),m=menuAba(k);abreMenuCtx(r.left+12,r.bottom-4,m.itens,m.titulo)}})}
    plSegura(b,function(){return {lista:abas,sel:".plaba",fim:plGravaOrdem /* subáreas de outros anos não estão na tela: continuam na ordem guardada */}});
    abas.appendChild(b);
  });
  abas.appendChild(plBtn("stab plaba-n","+ Subárea",function(){abreSub(null)}));var aw=el("div","plabas-w");aw.appendChild(abas);aw.appendChild(plBarraRol(abas,"Mover as abas para o lado"));t.appendChild(aw);
  var sa=plSubDe(plPag);if(sa&&!sa.anual)return t; /* sem "Levar para o próximo ano", a subárea só existe no ano dela */
  var an=el("div","planosel");
  var pv=plBtn("ic sm","‹",function(){if(plAno>2026){plAno--;renderPlanner()}},"Ano anterior");pv.disabled=plAno<=2026;
  var nx=plBtn("ic sm","›",function(){plAno++;renderPlanner()},"Próximo ano");
  var lb=el("b",null,String(plAno));lb.setAttribute("aria-live","polite");
  an.appendChild(pv);an.appendChild(lb);an.appendChild(nx);t.appendChild(an);
  return t;
}
/* opções de uma aba: as da subárea (ou "+ Subárea" nas páginas fixas) e mover */
function plGravaOrdem(ks){var fora=(plCfg.ordem||[]).filter(function(x){return ks.indexOf(x)<0});plCfgGrava({ordem:ks.concat(fora)},"Ordem das páginas salva")}
function menuAba(k){
  var s=plSubDe(k),mv=mtMover(plOrdem(),k,plGravaOrdem),m=s?menuSub(s):{titulo:PL_PAGS[k],itens:[{t:"+ Subárea",fn:function(){abreSub(null)}}]};
  var i=m.itens.length;while(i>0&&!m.itens[i-1].sep)i--;if(!s)i=m.itens.length;else i--;
  m.itens=m.itens.slice(0,i).concat(mv.filter(Boolean),m.itens.slice(i));return m;
}
/* segurar ~0,5 s e arrastar para mudar a ordem (abas e listas de leitura) */
function plSegura(alvo,conf){
  alvo._proprio=true;
  var tm=null,x0=0,y0=0,ativo=false,cf=null;
  function move(e){
    if(!ativo)return;e.preventDefault();
    var mv=cf.item||alvo,irmaos=[].slice.call(cf.lista.querySelectorAll(cf.sel));
    irmaos.forEach(function(o){if(o===mv)return;var r=o.getBoundingClientRect();
      if(e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top-6&&e.clientY<r.bottom+6){var antes=e.clientX<r.left+r.width/2;if(antes?o.previousElementSibling!==mv:o.nextElementSibling!==mv)cf.lista.insertBefore(mv,antes?o:o.nextSibling)}});
  }
  function solta(){clearTimeout(tm);tm=null;document.removeEventListener("pointermove",move,true);document.removeEventListener("pointerup",solta,true);document.removeEventListener("pointercancel",solta,true);
    if(!ativo)return;ativo=false;(cf.item||alvo).classList.remove("plmov");
    var ks=[].map.call(cf.lista.querySelectorAll(cf.sel),function(o){return o.dataset.k});cf.fim(ks);
    setTimeout(function(){delete alvo.dataset.moveu},50)}
  alvo.addEventListener("pointerdown",function(e){if(e.button>0)return;x0=e.clientX;y0=e.clientY;clearTimeout(tm);
    document.addEventListener("pointerup",solta,true);document.addEventListener("pointercancel",solta,true);
    tm=setTimeout(function(){tm=null;ativo=true;cf=conf();(cf.item||alvo).classList.add("plmov");alvo.dataset.moveu="1";document.addEventListener("pointermove",move,true);if(navigator.vibrate)try{navigator.vibrate(15)}catch(er){}},500)});
  alvo.addEventListener("pointermove",function(e){if(tm&&Math.abs(e.clientX-x0)+Math.abs(e.clientY-y0)>8){clearTimeout(tm);tm=null}});
  /* no celular, depois de segurar, o dedo move a página em vez de rolar a tela */
  alvo.addEventListener("touchmove",function(e){if(ativo&&e.cancelable)e.preventDefault()},{passive:false});
  alvo.addEventListener("contextmenu",function(e){if(ativo||alvo.dataset.moveu)e.preventDefault()});
}

/* ---------- Abertura do ano ---------- */
function plAbertura(pg){
  var h=el("section","plhero");var tt=el("div","plano");tt.appendChild(plEstrela("plest"));tt.appendChild(el("span",null,String(plAno)));tt.appendChild(plEstrela("plest"));h.appendChild(tt);
  h.appendChild(el("p","plfrase",FRASES_ANO[plAno%FRASES_ANO.length]));
  var C=evContagem();
  if(C.length){var cc=el("div","plconta");cc.setAttribute("aria-label","Contagem regressiva");
    C.forEach(function(x){var b=plBtn("plct",null,function(){abreEvento(x.ev)});var n=el("span","plct-n");n.appendChild(el("b",null,String(x.n)));n.appendChild(el("small",null,x.n===1?"dia":"dias"));b.appendChild(n);
      var tx=el("span","plct-t");tx.appendChild(el("b",null,x.ev.t));tx.appendChild(el("small",null,x.n===0?"é hoje!":brD(x.data)));b.appendChild(tx);
      b.setAttribute("aria-label",x.ev.t+": "+(x.n===0?"é hoje":"faltam "+plural(x.n,"dia","dias")));cc.appendChild(b)});
    h.appendChild(cc)}
  pg.appendChild(h);
  var cal=plCard("Calendário",plBtn("btn sm","+ Evento",function(){abreEvento(null,plAno===today().getFullYear()?isoD(today()):plIso(plAno,0,1))}));
  var g=el("div","plmeses");
  for(var m=0;m<12;m++)g.appendChild(plMini(m));
  cal.appendChild(g);
  /* legenda das marcas do calendário (v1.5.3) */
  var lg=el("div","plcleg");lg.setAttribute("aria-hidden","true");
  [["passou","já passou"],["ev","evento"],["fer","feriado"],["hoje","hoje"]].forEach(function(x){var i=el("span");i.appendChild(el("i","plcleg-"+x[0]));i.appendChild(document.createTextNode(x[1]));lg.appendChild(i)});
  cal.appendChild(lg);pg.appendChild(cal);
  var mt=plCard("Metas"),gm=el("div","plmetas"),A=plDoc("ano-"+plAno);
  [["longo","Longo prazo"],["curto","Curto prazo"]].forEach(function(x){gm.appendChild(plLista("ano-"+plAno,"metas_"+x[0],x[1],(A["metas_"+x[0]]||[]),"Nova meta","Meta salva"))});
  mt.appendChild(gm);pg.appendChild(mt);
}
/* celular (v1.5.0): os dias do calendário do ano ficavam pequenos demais para o dedo.
   No celular cada mês vira um bloco grande que abre o mês no Planejamento. */
function plCelular(){return window.matchMedia("(max-width:700px)").matches}
try{window.matchMedia("(max-width:700px)").addEventListener("change",function(){renderPlanner()})}catch(e){}
function plMesBloco(m){
  var t=today(),ini=plIso(plAno,m,1),fim=plIso(plAno,m,plDim(plAno,m)),n=0,imp=false;
  for(var d=1;d<=plDim(plAno,m);d++){var evs=evDoDia(plIso(plAno,m,d));n+=evs.length;if(evs.some(function(e){return e.imp}))imp=true}
  var atual=t.getFullYear()===plAno&&t.getMonth()===m,passou=fim<isoD(t),nf=Object.keys(plFeriados(plAno)).filter(function(k){return k>=ini&&k<=fim}).length;
  var b=plBtn("plmesb"+(atual?" hoje":"")+(n?" ev":"")+(passou?" passou":""),null,function(){plMes=m;plPag="meses";plSub="abertura";renderPlanner();window.scrollTo(0,0)},"Abrir "+MESES[m]+(n?": "+plural(n,"evento","eventos"):""));
  b.appendChild(el("b",null,MESES[m]));
  var sub=el("small",null,(n?plural(n,"evento","eventos"):"sem eventos")+(nf?" · "+plural(nf,"feriado","feriados"):""));if(imp){var e=el("span","plmesb-imp","★");e.setAttribute("aria-hidden","true");sub.appendChild(e)}
  b.appendChild(sub);b.dataset.ini=ini;b.dataset.fim=fim;
  return b;
}
function plMini(m){
  if(plCelular())return plMesBloco(m);
  var c=el("div","plmini"),tIso=isoD(today()),FER=plFeriados(plAno);
  var tb=plBtn("plmini-t",MESES[m],function(){plMes=m;plPag="meses";plSub="abertura";renderPlanner();window.scrollTo(0,0)},"Abrir "+MESES[m]);c.appendChild(tb);
  var g=el("div","plmini-g");PL_SEM1.forEach(function(l){g.appendChild(el("span","plmini-h",l))});
  var off=new Date(plAno,m,1).getDay();for(var i=0;i<off;i++)g.appendChild(el("span"));
  for(var d=1;d<=plDim(plAno,m);d++){
    (function(iso,d){var evs=evDoDia(iso),fer=FER[iso],b=plBtn("plmini-d"+(evs.length?" ev":"")+(evs.some(function(e){return e.imp})?" imp":"")+(fer?" fer":"")+(iso<tIso?" passou":"")+(iso===tIso?" hoje":""),String(d),function(){abreEvento(null,iso)});
      var nomes=(fer?[fer.n]:[]).concat(evs.map(function(e){return e.t}));
      b.setAttribute("aria-label",d+" de "+MESES[m]+(nomes.length?": "+nomes.join(", "):"")+(iso<tIso?" (já passou)":"")+". Novo evento");if(nomes.length)b.title=nomes.join(" · ");
      ligaMenuCtx(b,function(){return menuDiaCal(iso)});g.appendChild(b)})(plIso(plAno,m,d),d);
  }
  c.appendChild(g);return c;
}
/* feriados (os mesmos do Cronograma: nacionais, do estado, da cidade e os extras) */
function plFeriados(y){try{return typeof feriados==="function"?feriados(y):{}}catch(e){return {}}}
/* lista de itens com caixinha (metas do ano) */
function plLista(docId,campo,titulo,itens,ph,msg){
  var w=el("div","plchk");w.appendChild(el("h3",null,titulo));var ul=el("ul");
  itens.forEach(function(it,i){var li=el("li"+"");var lb=el("label");var cb=el("input");cb.type="checkbox";cb.checked=!!it.ok;
    cb.addEventListener("change",function(){var L=itens.slice();L[i]=Object.assign({},it,{ok:cb.checked});var p={};p[campo]=L;if(cb.checked)som("concluir");plGrava(docId,p,cb.checked?"Meta concluída":"Meta reaberta")});
    lb.appendChild(cb);lb.appendChild(el("span",it.ok?"ok":null,it.t));li.appendChild(lb);
    li.appendChild(plBtn("plx","×",function(){var L=itens.slice();L.splice(i,1);var p={};p[campo]=L;plGrava(docId,p,"Removida")},"Remover "+it.t));ul.appendChild(li)});
  w.appendChild(ul);
  var f=el("form","pladd");var inp=el("input");inp.placeholder=ph;inp.maxLength=120;inp.setAttribute("aria-label",ph+" ("+titulo.toLowerCase()+")");f.appendChild(inp);f.appendChild(plBtn("btn sm","+",null,"Adicionar"));f.lastChild.type="submit";
  f.addEventListener("submit",function(e){e.preventDefault();var t=inp.value.trim();if(!t)return;inp.value="";inp.blur();var p={};p[campo]=itens.concat([{t:t,ok:false}]);plGrava(docId,p,msg)});
  w.appendChild(f);return w;
}

/* ---------- Meu Ano em Pixels ---------- */
function plPixels(pg){
  var H=plHumores();if(!plHumorSel||!H.some(function(h){return h.id===plHumorSel}))plHumorSel=H[0].id;
  var A=plDoc("ano-"+plAno),P=A.pix||{},cor={};H.forEach(function(h){cor[h.id]=h.cor});
  var c=plCard("Meu Ano em Pixels"),w=el("div","plpix");
  var g=el("div","plpix-g");g.setAttribute("role","grid");g.setAttribute("aria-label","Ano em pixels: dias nas linhas, meses nas colunas");
  g.appendChild(el("span","plpix-h"));PL_LETRA.forEach(function(l,i){var s=el("span","plpix-h",l);s.title=MESES[i];g.appendChild(s)});
  var tIso=isoD(today());
  for(var d=1;d<=31;d++){g.appendChild(el("span","plpix-n",String(d)));
    for(var m=0;m<12;m++){
      if(d>plDim(plAno,m)){g.appendChild(el("span","plpix-c nao"));continue}
      (function(k,iso,d,m){var hid=P[k],b=plBtn("plpix-c"+(iso===tIso?" hoje":""),null,function(){
          var N=Object.assign({},P);if(N[k]===plHumorSel)delete N[k];else N[k]=plHumorSel;plGrava("ano-"+plAno,{pix:N},N[k]?"Dia pintado":"Dia limpo")});
        if(hid&&cor[hid])b.style.background=cor[hid];
        var hn=H.filter(function(h){return h.id===hid})[0];b.setAttribute("aria-label",d+" de "+MESES[m]+(hn?": "+hn.nome:": sem cor"));g.appendChild(b)})((m+1)+"-"+d,plIso(plAno,m,d),d,m);
    }}
  /* celular: a grade fica com quadradinhos maiores e desliza para o lado; abre no mês atual */
  var rol=el("div","plpix-rol");rol.appendChild(g);w.appendChild(rol);
  if(plCelular()&&plAno===today().getFullYear())setTimeout(function(){var mc=today().getMonth();if(mc>5)rol.scrollLeft=rol.scrollWidth},0);
  var lg=el("div","plleg");lg.appendChild(el("h3",null,"Legenda"));
  H.forEach(function(h,i){var r=el("div","plleg-i"+(h.id===plHumorSel?" sel":""));
    var sw=plBtn("plleg-c",null,function(){plHumorSel=h.id;renderPlanner()},"Pintar com "+h.nome);sw.style.background=h.cor;sw.setAttribute("aria-pressed",String(h.id===plHumorSel));r.appendChild(sw);
    var mudaCor=function(){abreCor("Cor de “"+h.nome+"”",h.cor,function(c){plHumorMuda(h.id,{cor:c},"Cor salva")})};
    var gH=function(L,m){plGrava("legenda",{humores:L},m)},porId=function(ids){return ids.map(function(x){return plHumores().filter(function(y){return y.id===x})[0]})};
    var mnH=function(){return {titulo:h.nome,itens:[{t:"Renomear",fn:function(){pedeTexto("Renomear sentimento",h.nome,function(t){plHumorMuda(h.id,{nome:t.slice(0,30)},"Legenda salva")})}},{t:"Mudar cor",fn:mudaCor}].concat(mtMover(H.map(function(x){return x.id}),h.id,function(ids){gH(porId(ids),"Ordem salva")},true),H.length>1?[{sep:true},{t:"Remover",perigo:true,fn:function(){gH(plHumores().filter(function(x){return x.id!==h.id}),"Sentimento removido")}}]:[]).filter(Boolean)}};defMenu(r,mnH);
    ligaMenuCtx(sw,function(){return mnH()});
    var nm=el("input");nm.value=h.nome;nm.maxLength=30;nm.setAttribute("aria-label","Nome do sentimento");
    var atual=function(){return (plHumores().filter(function(x){return x.id===h.id})[0]||h).nome};
    nm.addEventListener("change",function(){var t=nm.value.trim();if(!t){nm.value=atual();return}if(t!==atual())plHumorMuda(h.id,{nome:t},"Legenda salva")});
    nm.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();nm.blur()}else if(e.key==="Escape"){e.stopPropagation();nm.value=atual();nm.blur()}});
    r.appendChild(nm);var bc=plBtn("plx plleg-e",null,mudaCor,"Mudar a cor de "+h.nome);bc.title="Mudar a cor";bc.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/></svg>';r.appendChild(bc);
    if(H.length>1)r.appendChild(plBtn("plx","×",function(){var L=plHumores().filter(function(x){return x.id!==h.id});plGrava("legenda",{humores:L},"Sentimento removido")},"Remover "+h.nome));
    lg.appendChild(r)});
  lg.appendChild(plBtn("btn ghost sm","+ Sentimento",function(){var usadas=H.map(function(x){return x.cor}),c=PL_CORES.filter(function(x){return usadas.indexOf(x)<0})[0]||PL_CORES[0],id=plNovoId("h");plHumorSel=id;plGrava("legenda",{humores:plHumores().concat([{id:id,cor:c,nome:"Novo sentimento"}])},"Sentimento criado")}));
  w.appendChild(lg);c.appendChild(w);pg.appendChild(c);
}

/* ---------- Leitura ---------- */
/* cada ano tem as suas listas: "leitura-AAAA-<id>". As criadas antes da v1.8 ("leitura-<id>") são de 2026 */
function plLeituraDoc(id,ano){return ano===2026?"leitura-"+id:"leitura-"+ano+"-"+id}
function plListasLeitura(ano){
  ano=ano||plAno;var L=[];
  Object.keys(plDocs).forEach(function(k){if(k.indexOf("leitura-")!==0)return;var r=k.slice(8),m=/^(\d{4})-(.+)$/.exec(r);if((m?+m[1]:2026)===ano)L.push(Object.assign({id:m?m[2]:r},plDocs[k]))});
  if(!L.some(function(x){return x.id==="lidos"}))L.push({id:"lidos",nome:"Leituras realizadas",ordem:0,itens:[]});
  if(!L.some(function(x){return x.id==="quero"})&&!plQueroFora(ano))L.push({id:"quero",nome:"Quero ler",ordem:1,itens:[]});
  return L.sort(function(a,b){return (a.ordem||0)-(b.ordem||0)});
}
function plQueroFora(ano){return ano===2026?!!plCfg.queroExcluida:!!(plCfg.queroFora||{})[ano]}
function plGravaLista(L,patch,msg,ano){var o=Object.assign({nome:L.nome,ordem:L.ordem||0,itens:L.itens||[]},patch);plGrava(plLeituraDoc(L.id,ano||plAno),o,msg)}
/* leva uma cópia da lista para o ano seguinte, só quando a pessoa pede (livros repetidos não entram de novo) */
function plCopiaLista(L){
  var a=plAno+1,d=plListasLeitura(a).filter(function(x){return x.id===L.id})[0]||{id:L.id,nome:L.nome,ordem:plListasLeitura(a).length,itens:[]},tem={};
  (d.itens||[]).forEach(function(b){tem[b.t]=1});plGravaLista(d,{nome:L.nome,itens:(d.itens||[]).concat((L.itens||[]).filter(function(b){return !tem[b.t]}))},"Lista copiada para "+a,a);
}
function plReordenaListas(ids){var LL=plListasLeitura();ids.forEach(function(id,i){var L=LL.filter(function(x){return x.id===id})[0];if(L&&L.ordem!==i)plGravaLista(L,{ordem:i})});toast("Ordem das listas salva")}
function plLeitura(pg){
  var LL=plListasLeitura(),w=el("div","plleit");
  LL.forEach(function(L,li){
    var c=el("section","card plcard pllista");c.dataset.k=L.id;var h=el("div","head");
    var tt=el("h2",null,L.nome);tt.tabIndex=0;tt.className="pllista-t";tt.setAttribute("role","button");tt.setAttribute("aria-label",L.nome+": opções da lista");
    if(plRenomeia===L.id){var rn=el("input","plren");rn.value=L.nome;rn.maxLength=60;rn.setAttribute("aria-label","Nome da lista");var feito=false;
      var fim=function(salvar){if(feito)return;feito=true;plRenomeia=null;var t=rn.value.trim();if(salvar&&t&&t!==L.nome)plGravaLista(L,{nome:t},"Lista salva");else setTimeout(renderPlanner,0)};
      rn.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();rn.blur()}else if(e.key==="Escape"){e.preventDefault();e.stopPropagation();feito=true;plRenomeia=null;rn.blur();setTimeout(renderPlanner,0)}});
      rn.addEventListener("blur",function(){fim(true)});h.appendChild(rn)}
    else h.appendChild(tt);c.appendChild(h);
    var mn=function(){var it=[{t:"Renomear",fn:function(){plRenomeia=L.id;renderPlanner();var r=document.querySelector(".plren");if(r){r.focus();r.select()}}}];
      if(li>0)it.push({t:"Mover para a esquerda",fn:function(){var ids=LL.map(function(x){return x.id});ids.splice(li,1);ids.splice(li-1,0,L.id);plReordenaListas(ids)}});
      if(li<LL.length-1)it.push({t:"Mover para a direita",fn:function(){var ids=LL.map(function(x){return x.id});ids.splice(li,1);ids.splice(li+1,0,L.id);plReordenaListas(ids)}});
      if(L.id!=="lidos")it.push({t:"Copiar para "+(plAno+1),fn:function(){plCopiaLista(L)}});
      if(L.id!=="lidos")it.push({sep:true},{t:"Excluir lista",perigo:true,fn:function(){plExcluiLista(L)}});
      return {titulo:L.nome,itens:it}};
    tt.addEventListener("contextmenu",function(e){e.preventDefault();if(tt.dataset.moveu)return;var m=mn();abreMenuCtx(e.clientX,e.clientY,m.itens,m.titulo)});
    tt.addEventListener("keydown",function(e){if(e.key==="ContextMenu"||(e.shiftKey&&e.key==="F10")||e.key==="Enter"){e.preventDefault();var r=tt.getBoundingClientRect(),m=mn();abreMenuCtx(r.left+12,r.bottom-4,m.itens,m.titulo)}});
    plSegura(tt,function(){return {lista:w,item:c,sel:".pllista",fim:function(ids){if(ids.join()!==LL.map(function(x){return x.id}).join())plReordenaListas(ids)}}});
    /* no celular: tocar no título abre as opções */
    tt.addEventListener("click",function(){if(tt.dataset.moveu)return;var r=tt.getBoundingClientRect(),m=mn();abreMenuCtx(r.left+12,r.bottom-4,m.itens,m.titulo)});
    /* ao mover segurando, o elemento que anda é o cartão inteiro */
    var ul=el("ul","pllivros"),itens=L.itens||[];
    if(!itens.length)ul.appendChild(el("li","note",L.id==="lidos"?"Os livros que você terminar aparecem aqui.":"Nenhum livro ainda."));
    itens.forEach(function(b,j){var it=el("li","pllivro"),tx=el("div","pllivro-t");
      defMenu(it,function(){var g=function(I,m){plGravaLista(L,{itens:I},m)},ix=itens.map(function(_,n){return n});return {titulo:b.t,itens:[L.id!=="lidos"&&{t:"Marcar como lido",fn:function(){it.querySelector(".pllivro-a .btn").click()}},{t:"Renomear",fn:function(){pedeTexto("Renomear livro",b.t,function(t){var I=itens.slice();I[j]=Object.assign({},b,{t:t});g(I,"Livro salvo")})}},{t:"Mudar autor(a)",fn:function(){pedeTexto("Autor(a) de "+b.t,b.a||"",function(t){var I=itens.slice();I[j]=Object.assign({},b,{a:t});g(I,"Livro salvo")})}}]
        .concat(mtMover(ix,j,function(o){g(o.map(function(n){return itens[n]}),"Ordem salva")},true),[{sep:true},{t:"Remover",perigo:true,fn:function(){g(itens.filter(function(_,n){return n!==j}),"Livro removido")}}])}});tx.appendChild(el("b",null,b.t));if(b.a)tx.appendChild(el("small",null,b.a));it.appendChild(tx);
      var ac=el("div","pllivro-a");
      if(L.id==="lidos"){
        var es=el("div","plestrelas");es.setAttribute("role","radiogroup");es.setAttribute("aria-label","Nota de "+b.t);
        [1,2,3,4,5].forEach(function(n){var sb=plBtn("plnota"+(n<=(b.nota||0)?" on":""),null,function(){var I=itens.slice();I[j]=Object.assign({},b,{nota:n});plGravaLista(L,{itens:I},"Nota salva")},n+(n===1?" estrela":" estrelas"));
          sb.setAttribute("role","radio");sb.setAttribute("aria-checked",String(n===(b.nota||0)));sb.appendChild(plEstrela("plest"));es.appendChild(sb)});
        ac.appendChild(es);
        var ql=el("label","plquando");ql.appendChild(el("span",null,"Lido em"));var qi=el("input");qi.type="date";qi.value=b.quando||"";
        qi.addEventListener("change",function(){var I=itens.slice();I[j]=Object.assign({},b,{quando:qi.value});plGravaLista(L,{itens:I},"Data salva")});ql.appendChild(qi);ac.appendChild(ql);
      }else ac.appendChild(plBtn("btn ghost sm","✓ Li",function(){var I=itens.slice();I.splice(j,1);var lid=plListasLeitura().filter(function(x){return x.id==="lidos"})[0];
          plGravaLista(L,{itens:I});plGravaLista(lid,{itens:(lid.itens||[]).concat([Object.assign({},b,{nota:0,quando:isoD(today())})])},"Movido para Leituras realizadas")},"Marcar "+b.t+" como lido"));
      ac.appendChild(plBtn("plx","×",function(){var I=itens.slice();I.splice(j,1);plGravaLista(L,{itens:I},"Livro removido")},"Remover "+b.t));
      it.appendChild(ac);ul.appendChild(it)});
    c.appendChild(ul);
    var f=el("form","pladd pladd2"),ti=el("input"),au=el("input");ti.placeholder="Livro";ti.maxLength=120;ti.setAttribute("aria-label","Livro ("+L.nome+")");au.placeholder="Autor(a)";au.maxLength=80;au.setAttribute("aria-label","Autor ("+L.nome+")");
    f.appendChild(ti);f.appendChild(au);var sb=plBtn("btn sm","+",null,"Adicionar livro");sb.type="submit";f.appendChild(sb);
    f.addEventListener("submit",function(e){e.preventDefault();var t=ti.value.trim();if(!t)return;var o={t:t,a:au.value.trim()};if(L.id==="lidos"){o.nota=0;o.quando=isoD(today())}ti.value="";au.value="";document.activeElement.blur();plGravaLista(L,{itens:itens.concat([o])},"Livro salvo")});
    c.appendChild(f);w.appendChild(c);
  });
  pg.appendChild(w);
  pg.appendChild(plBtn("btn ghost plnova","+ Nova lista",function(){var id=plNovoId("l");plGrava(plLeituraDoc(id,plAno),{nome:"Nova lista",ordem:LL.length,itens:[]},"Lista criada")}));
}
var plRenomeia=null;
function plExcluiLista(L){
  if(L.id==="lidos")return;var doc=plLeituraDoc(L.id,plAno),f={};delete plDocs[doc];
  if(L.id==="quero"){f[plAno]=true;plCfgGrava(plAno===2026?{queroExcluida:true}:{queroFora:Object.assign({},plCfg.queroFora||{},f)})}
  renderPlanner();if(db)db.doc("planner/"+doc).delete().then(function(){toast("Lista excluída")},function(){toast("Não foi possível excluir","erro")});
}

/* ---------- Planejamento (meses) ---------- */
function plSemanas(y,m){var off=new Date(y,m,1).getDay(),n=plDim(y,m),S=[];for(var d=1;d<=n;d++){var w=Math.floor((d-1+off)/7);(S[w]=S[w]||[]).push(d)}return S}
function plPlanejamento(pg){
  var y=plAno,m=plMes,S=plSemanas(y,m);if(/^s\d+$/.test(plSub)&&+plSub.slice(1)>S.length)plSub="s"+S.length;
  var w=el("div","plplan"),main=el("div","plplan-m");w.appendChild(main);
  var hd=el("div","plmes-h");var h2=el("h2",null,MESES[m]);h2.appendChild(el("small",null," "+y));hd.appendChild(h2);main.appendChild(hd);
  var st=el("div","subtabs plsubs");st.setAttribute("role","group");st.setAttribute("aria-label","Partes do mês");
  [["abertura","Abertura do mês"]].concat(S.map(function(_,i){return ["s"+(i+1),"Semana "+(i+1)]})).concat([["resumo","Resumo do mês"]]).forEach(function(x){
    var b=plBtn("stab",x[1],function(){plSub=x[0];renderPlanner()});b.setAttribute("aria-pressed",String(plSub===x[0]));st.appendChild(b)});
  main.appendChild(st);
  var corpo=el("div","plplan-c");main.appendChild(corpo);
  if(plSub==="resumo")plResumo(corpo,y,m);else if(/^s\d+$/.test(plSub))plSemana(corpo,y,m,S[+plSub.slice(1)-1]);else plAberturaMes(corpo,y,m);
  var dv=el("nav","pldiv");dv.setAttribute("aria-label","Meses");
  /* divisórias em degradê: janeiro no tom mais claro da paleta e dezembro no mais escuro (v1.5.3, pedido da Shara) */
  MES3.forEach(function(a,i){var b=plBtn("pldiv-i"+(i>=6?" esc":""),a,function(){plMes=i;renderPlanner()},MESES[i]);b.setAttribute("aria-current",i===m?"page":"false");
    b.style.setProperty("--pldiv",Math.round(i/11*100)+"%");dv.appendChild(b)});
  w.appendChild(dv);pg.appendChild(w);
}
function plAberturaMes(c,y,m){
  var fr=el("div","plfrasem");fr.appendChild(plEstrela("plest"));fr.appendChild(el("span",null,FRASES_MES[(y*12+m)%FRASES_MES.length]));c.appendChild(fr);
  var lin=el("div","plmes-lin"),cal=el("div","plcal");lin.appendChild(cal);
  PL_SEMN.forEach(function(x){cal.appendChild(el("div","plcal-h",x))});
  var off=new Date(y,m,1).getDay(),n=plDim(y,m),total=Math.ceil((off+n)/7)*7,tIso=isoD(today());
  for(var i=0;i<total;i++){
    var dt=new Date(y,m,1-off+i),iso=isoD(dt),dentro=dt.getMonth()===m;
    (function(iso,dt,dentro){
      var fer=dentro?plFeriados(dt.getFullYear())[iso]:null;
      var cd=el("div","plcal-d"+(dentro?"":" fora")+(iso===tIso?" hoje":"")+(iso<tIso?" passou":"")+(fer?" fer":""));
      var nb=plBtn("plcal-n",String(dt.getDate()),function(){abreEvento(null,iso)},dt.getDate()+" de "+MESES[dt.getMonth()]+". Novo evento");cd.appendChild(nb);
      if(fer){var fc=el("span","plfer",fer.n);fc.title="Feriado: "+fer.n;cd.appendChild(fc)}
      evDoDia(iso).forEach(function(ev){cd.appendChild(chipEvento(ev))});
      if(dentro)lembretesDoDia(iso).forEach(function(l){cd.appendChild(chipLembrete(l))});
      ligaMenuCtx(cd,function(){return menuDiaCal(iso)});cal.appendChild(cd);
    })(iso,dt,dentro);
  }
  var ls=plCard("Eventos",plBtn("btn sm","+ Evento",function(){abreEvento(null,y===today().getFullYear()&&m===today().getMonth()?isoD(today()):plIso(y,m,1))}));ls.classList.add("plevl");
  var ul=el("ul"),tem=false;
  for(var d=1;d<=n;d++){var iso2=plIso(y,m,d);evDoDia(iso2).forEach(function(ev){tem=true;var li=el("li"),dd=el("span","plevl-d");dd.appendChild(el("b",null,plP2(+iso2.slice(8))));dd.appendChild(el("small",null,PL_SEMN[pIso(iso2).getDay()]));li.appendChild(dd);
    var nb=plBtn("plevl-t",null,function(){abreEvento(ev)});nb.appendChild(el("span",null,ev.t));if(ev.imp)nb.appendChild(plEstrela("plev-e"));if(ev.rep&&ev.rep!=="nao")nb.appendChild(el("span","plev-r","↻"));li.appendChild(nb);
    ligaMenuCtx(nb,function(){return menuEvento(ev)});
    li.appendChild(plBtn("plx","×",function(){excluiEvento(ev)},"Excluir "+ev.t));ul.appendChild(li)})}
  if(!tem)ul.appendChild(el("li","note","Nenhum evento neste mês."));
  ls.appendChild(ul);lin.appendChild(ls);c.appendChild(lin);
  /* v1.5.3: mural de notas do mês (post-its, como o do Cronograma, mas só com as notas deste mês do Planner) */
  var mu=plCard("Mural de notas",plBtn("btn sm","+ Nota",function(){novaNota(MURAL_PL)},"Nova nota no mural de "+MESES[m].toLowerCase()));mu.classList.add("mural","plmural");
  var q=el("div","mquadro");q.id="plMuralQ";q.setAttribute("role","list");q.setAttribute("aria-label","Notas de "+MESES[m].toLowerCase());mu.appendChild(q);c.appendChild(mu);
  if(typeof desenhaMural==="function")desenhaMural(q,MURAL_PL,plIso(y,m,1).slice(0,7));
}
function plSemana(c,y,m,dias){
  var a=dias[0],b=dias[dias.length-1];
  c.appendChild(el("div","plsem-t",plP2(a)+"/"+plP2(m+1)+" a "+plP2(b)+"/"+plP2(m+1)));
  var g=el("div","plsem"),tIso=isoD(today());
  dias.forEach(function(d){var iso=plIso(y,m,d),dt=pIso(iso),D=plDoc("dia-"+iso),B=D.blocos||[];
    var cd=el("section","pldia"+(iso===tIso?" hoje":""));cd.setAttribute("aria-label",PL_SEMN[dt.getDay()]+" "+d);cd.tabIndex=0;
    cd.appendChild(el("div","pldia-h",PL_SEMN[dt.getDay()]+" "+d));
    var cp=el("div","pldia-c");
    evDoDia(iso).forEach(function(ev){cp.appendChild(chipEvento(ev,"cheio"))});
    lembretesDoDia(iso).forEach(function(l){cp.appendChild(chipLembrete(l))});
    B.forEach(function(bl,i){cp.appendChild(plBloco(iso,B,bl,i))});
    cd.appendChild(cp);
    ligaMenuCtx(cd,function(){return {titulo:PL_SEMN[dt.getDay()]+" "+d,itens:[{t:"+ Novo evento",fn:function(){abreEvento(null,iso)}},{t:"+ Checklist",fn:function(){plEdChk[iso+"#"+B.length]=1;plGravaBlocos(iso,B.concat([{tipo:"check",itens:[]}]),"Checklist criado",true)}},{t:"+ Anotação",fn:function(){plNovaNota=iso+"#"+B.length;plEdNota[plNovaNota]=1;var k=plNovaNota;plGrava("dia-"+iso,{blocos:B.concat([{tipo:"texto",texto:""}])});plNovaNota=k;plFocaNovo()}}]}});
    g.appendChild(cd)});
  c.appendChild(g);
}
var plNovaNota=null;
function plGravaBlocos(iso,B,msg,focaUltimo){if(focaUltimo)plNovaNota=iso+"#"+(B.length-1)+"c";plGrava("dia-"+iso,{blocos:B},msg);plFocaNovo()}
function plFocaNovo(){if(!plNovaNota)return;var e=document.querySelector('[data-foco="'+plNovaNota+'"]');plNovaNota=null;if(e)e.focus()}
function plBloco(iso,B,bl,i){
  var w=el("div","plbl plbl-"+(bl.tipo==="check"?"chk":"txt"));
  var rm=plBtn("plx plbl-x","×",function(){var N=B.slice();N.splice(i,1);Object.keys(plEdChk).forEach(function(k){if(k.indexOf(iso+"#")===0)delete plEdChk[k]});plGravaBlocos(iso,N,"Removido")},bl.tipo==="check"?"Remover checklist":"Remover anotação");
  if(bl.tipo==="check")plChecklist(w,iso,B,bl,i);
  else{
    var chave=iso+"#"+i;
    if(!bl.texto||plEdNota[chave]){var ta=el("textarea");ta.value=bl.texto||"";ta.maxLength=1000;ta.rows=2;ta.setAttribute("aria-label","Anotação");ta.dataset.foco=chave;
      var ok=plBtn("plok","✓",null,"Salvar anotação");
      var salva=function(){var t=ta.value.trim(),N=B.slice();delete plEdNota[chave];if(!t)N.splice(i,1);else N[i]=Object.assign({},bl,{texto:t});ta.blur();plGravaBlocos(iso,N,t?"Anotação salva":null)};
      ok.addEventListener("pointerdown",function(e){e.preventDefault()});ok.addEventListener("click",salva);
      ta.addEventListener("keydown",function(e){if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();salva()}});
      var lin=el("div","plnota-ed");lin.appendChild(ta);lin.appendChild(ok);w.appendChild(lin);
    }else w.appendChild(plBtn("plnota-t",bl.texto,function(){plEdNota[chave]=1;plNovaNota=chave;renderPlanner();plFocaNovo()},"Editar anotação"));
  }
  w.appendChild(rm);return w;
}
var plEdNota={};
/* checklist do dia (v1.5.3): fica aberto para edição só enquanto você escreve.
   Enter salva o item e continua no próximo; Esc ou Tab salva o que foi digitado e fecha a edição.
   Depois, o lápis (ou dois cliques num item) reabre a edição para mudar, adicionar ou tirar itens. */
var plEdChk={};
function plChecklist(w,iso,B,bl,i){
  var chave=iso+"#"+i,I=bl.itens||[],ed=!!plEdChk[chave],ul=el("ul");
  if(ed)w.classList.add("editando");
  var fecha=function(foca){
    if(!plEdChk[chave])return;delete plEdChk[chave];
    var N=B.slice(),L=[];
    [].forEach.call(w.querySelectorAll("input.plchk-ed"),function(x,j){var t=x.value.trim();if(t)L.push(Object.assign({},I[j]||{ok:false},{t:t}))});
    var nv=w.querySelector("input.plchk-novo"),tn=nv?nv.value.trim():"";if(tn)L.push({t:tn,ok:false});
    N[i]=Object.assign({},bl,{itens:L});
    var mudou=JSON.stringify(L)!==JSON.stringify(I);
    if(document.activeElement&&w.contains(document.activeElement))document.activeElement.blur();
    if(foca)plNovaNota=chave+"e";
    if(mudou)plGravaBlocos(iso,N,"Checklist salvo");else{renderPlanner();plFocaNovo()}
  };
  var teclas=function(e){if(e.key==="Escape"||e.key==="Tab"){e.preventDefault();e.stopPropagation();fecha(true)}};
  I.forEach(function(it,j){var li=el("li");
    if(ed){var ie=el("input","plchk-ed");ie.value=it.t;ie.maxLength=120;ie.setAttribute("aria-label","Item do checklist");ie.dataset.foco=chave+"i"+j;
      ie.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();var px=w.querySelectorAll("input.plchk-ed")[j+1]||w.querySelector("input.plchk-novo");if(px)px.focus()}else teclas(e)});
      li.appendChild(ie)}
    else{var lb=el("label"),cb=el("input");cb.type="checkbox";cb.checked=!!it.ok;
      cb.addEventListener("change",function(){var N=B.slice(),L=I.slice();L[j]=Object.assign({},it,{ok:cb.checked});N[i]=Object.assign({},bl,{itens:L});if(cb.checked)som("concluir");plGravaBlocos(iso,N)});
      var tx=el("span",it.ok?"ok":null,it.t);tx.addEventListener("dblclick",function(e){e.preventDefault();plEdChk[chave]=1;plNovaNota=chave+"i"+j;renderPlanner();plFocaNovo()});
      lb.appendChild(cb);lb.appendChild(tx);li.appendChild(lb)}
    li.appendChild(plBtn("plx","×",function(){var N=B.slice(),L=I.slice();L.splice(j,1);N[i]=Object.assign({},bl,{itens:L});if(ed)plNovaNota=chave+"c";plGravaBlocos(iso,N)},"Remover "+it.t));ul.appendChild(li)});
  w.appendChild(ul);
  if(ed){
    var f=el("form","pladd"),inp=el("input","plchk-novo");inp.placeholder="Novo item";inp.maxLength=120;inp.setAttribute("aria-label","Novo item do checklist");inp.dataset.foco=chave+"c";f.appendChild(inp);
    var sb=plBtn("btn sm","+",null,"Adicionar item");sb.type="submit";f.appendChild(sb);
    inp.addEventListener("keydown",teclas);
    f.addEventListener("submit",function(e){e.preventDefault();var t=inp.value.trim();if(!t)return;
      var L=[];[].forEach.call(w.querySelectorAll("input.plchk-ed"),function(x,j){var tt=x.value.trim();if(tt)L.push(Object.assign({},I[j],{t:tt}))});
      var N=B.slice();N[i]=Object.assign({},bl,{itens:L.concat([{t:t,ok:false}])});plNovaNota=chave+"c";inp.value="";w.dataset.fica="1";inp.blur();delete w.dataset.fica;plGrava("dia-"+iso,{blocos:N},"Item salvo");plFocaNovo()});
    w.appendChild(f);
    /* clicar fora do checklist também encerra a edição (salvando) */
    w.addEventListener("focusout",function(e){if(w.dataset.fica||!plEdChk[chave])return;if(e.relatedTarget&&w.contains(e.relatedTarget))return;setTimeout(function(){if(w.isConnected&&plEdChk[chave]&&!(document.activeElement&&w.contains(document.activeElement)))fecha(false)},0)});
  }else{
    var eb=plBtn("plx plbl-ed","✎",function(){plEdChk[chave]=1;plNovaNota=chave+"c";renderPlanner();plFocaNovo()},"Editar checklist");eb.dataset.foco=chave+"e";w.appendChild(eb);
    if(!I.length)w.appendChild(plBtn("plchk-vz","Checklist vazio · toque para adicionar itens",function(){plEdChk[chave]=1;plNovaNota=chave+"c";renderPlanner();plFocaNovo()}));
  }
}

/* Resumo do mês: estrelas, sentimento, Lucro do mês e entregas (automáticos), metas alcançadas e favoritos */
function plResumo(c,y,m){
  var id="mes-"+y+"-"+plP2(m+1),R=plDoc(id),k=y+"-"+plP2(m+1),fut=k>initialMes();
  var cm=plCard("Como foi o mês"),es=el("div","plestrelas grande");es.setAttribute("role","radiogroup");es.setAttribute("aria-label","Nota do mês");
  [1,2,3,4,5].forEach(function(n){var b=plBtn("plnota"+(n<=(R.estrelas||0)?" on":""),null,function(){plGrava(id,{estrelas:R.estrelas===n?0:n},"Nota salva")},n+(n===1?" estrela":" estrelas"));b.setAttribute("role","radio");b.setAttribute("aria-checked",String(n===(R.estrelas||0)));b.appendChild(plEstrela("plest"));es.appendChild(b)});
  cm.appendChild(es);
  /* sentimento que mais apareceu no Ano em Pixels */
  var P=plDoc("ano-"+y).pix||{},cnt={};Object.keys(P).forEach(function(kk){if(kk.split("-")[0]===String(m+1))cnt[P[kk]]=(cnt[P[kk]]||0)+1});
  var top=Object.keys(cnt).sort(function(a,b){return cnt[b]-cnt[a]})[0],H=plHumores().filter(function(h){return h.id===top})[0];
  if(H){var sn=el("p","plsent");var bo=el("span","plsent-c");bo.style.background=H.cor;sn.appendChild(bo);sn.appendChild(document.createTextNode("Sentimento do mês: "+H.nome+" ("+plural(cnt[top],"dia","dias")+")"));cm.appendChild(sn)}
  var nums=el("div","plnums");
  var ent=allDem().filter(function(d){return d.prazo&&d.prazo.slice(0,7)===k&&(d.status==="entregue"||d.status==="revisao")}).length;
  [["Lucro do mês",fut?"—":money(calc(k).sobra)],["Entregas",fut?"—":plural(ent,"entrega","entregas")]].forEach(function(x){var b=el("div","plnum");b.appendChild(el("span","lbl",x[0]));b.appendChild(el("b",null,x[1]));nums.appendChild(b)});
  cm.appendChild(nums);
  var nev=0;for(var d=1;d<=plDim(y,m);d++)nev+=evDoDia(plIso(y,m,d)).length;cm.appendChild(el("p","note",plural(nev,"evento","eventos")+" no mês"));
  var g=el("div","plres");g.appendChild(cm);
  var ma=plCard("Metas alcançadas"),ta=el("textarea");ta.value=R.metas||"";ta.rows=5;ta.maxLength=2000;ta.placeholder="O que você conquistou este mês?";ta.setAttribute("aria-label","Metas alcançadas");
  ta.addEventListener("change",function(){plGrava(id,{metas:ta.value},"Metas salvas")});ma.appendChild(ta);g.appendChild(ma);
  var fv=plCard("Favs do mês"),fg=el("div","plfavs");
  [["filme","Filme/Série"],["musica","Música"],["livro","Livro"]].forEach(function(x){var lb=el("label","f");lb.appendChild(document.createTextNode(x[1]));var i=el("input");i.value=(R.favs||{})[x[0]]||"";i.maxLength=120;
    i.addEventListener("change",function(){var F=Object.assign({},plDoc(id).favs||{});F[x[0]]=i.value.trim();plGrava(id,{favs:F},"Favorito salvo")});lb.appendChild(i);fg.appendChild(lb)});
  fv.appendChild(fg);g.appendChild(fv);c.appendChild(g);
}

/* ---------- ligação com o resto do app ---------- */
function plAssina(){
  if(!db)return;
  db.collection("eventos").onSnapshot(function(sn){eventos=sn.docs.map(function(x){return Object.assign({id:x.id},x.data()||{})});evCache=null;renderPlanner();if(typeof renderCal==="function")renderCal()},function(){});
  db.collection("planner").onSnapshot(function(sn){var o={};sn.docs.forEach(function(x){o[x.id]=x.data()||{}});plDocs=o;plLido=true;renderPlanner();cqPlannerMudou()},function(){});
  db.doc("config/planner").onSnapshot(function(sn){plCfg=sn.exists?(sn.data()||{}):{};renderPlanner()},function(){});
}
