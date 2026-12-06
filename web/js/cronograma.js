/* Aurum · Cronograma: clientes, demandas, calendário e feriados */
/* ===== Cronograma ===== */
var clientes=[],demandas=[],notasSalvas="",orgSel="home",cliEd=null,demEd=null,calMes=initialMes();
var ST=[["a_fazer","A fazer"],["andamento","Em andamento"],["revisao","Em revisão"],["entregue","Entregue"]];
var DSEM=["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"];
function pad(n){return String(n).padStart(2,"0")}
function isoD(dt){return dt.getFullYear()+"-"+pad(dt.getMonth()+1)+"-"+pad(dt.getDate())}
function pIso(sv){var q=sv.split("-");return new Date(+q[0],+q[1]-1,+q[2])}
function brD(sv){return sv?sv.split("-").reverse().join("/"):"sem data"}
function easter(y){var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da)}
var FERC={};
function feriados(y){
  if(FERC[y])return FERC[y];var M={};
  function add(dt,n,t){M[isoD(dt)]={n:n,t:t}}
  function fx(m,d,n,t){add(new Date(y,m-1,d),n,t)}
  function off(dt,k){return new Date(dt.getFullYear(),dt.getMonth(),dt.getDate()+k)}
  var pa=easter(y);
  fx(1,1,"Confraternização Universal","nac");fx(4,21,"Tiradentes","nac");fx(5,1,"Dia do Trabalho","nac");fx(9,7,"Independência do Brasil","nac");
  fx(10,12,"Nossa Senhora Aparecida","nac");fx(11,2,"Finados","nac");fx(11,15,"Proclamação da República","nac");fx(12,25,"Natal","nac");
  if(y>=2024)fx(11,20,"Consciência Negra","nac");
  add(off(pa,-2),"Sexta-feira Santa","nac");
  add(off(pa,-48),"Segunda de Carnaval","fac");add(off(pa,-47),"Terça de Carnaval","fac");add(off(pa,60),"Corpus Christi","fac");
  fx(12,24,"Véspera de Natal","fac");fx(12,31,"Véspera de Ano-Novo","fac");
  var lc=localCidade();
  if(lc){
    var E=(typeof FERIADOS_UF!=="undefined"&&FERIADOS_UF[lc.uf])||{};
    Object.keys(E).forEach(function(k){if(k.slice(0,4)===String(y)&&!M[k])M[k]={n:E[k],t:"est"}});
    var mn=norm(lc.nome);
    if(lc.uf==="PE"&&mn==="caruaru"){fx(5,18,"Emancipação de Caruaru","mun");fx(6,29,"São Pedro","mun");fx(9,15,"N. Sra. das Dores","mun")}
    if(lc.uf==="PE"&&mn==="recife"){fx(7,16,"N. Sra. do Carmo","mun");fx(12,8,"N. Sra. da Conceição","mun")}
    if(lc.uf==="PE"&&!M[y+"-06-24"])fx(6,24,"São João","reg");
    ((perfil&&perfil.feriadosExtras)||[]).forEach(function(x){var p=String(x.d||"").split("-");if(p.length===2)fx(+p[0],+p[1],String(x.n||"Feriado"),"mun")});
  }
  FERC[y]=M;return M;
}
var TFER={nac:"nacional",fac:"ponto facultativo",est:"estadual",mun:"municipal",reg:"regional"};
function localCidade(){var p=perfil||{};if(p.uf&&p.cidadeNome)return {uf:p.uf,nome:p.cidadeNome};if(!p.uf&&(p.cidade==="caruaru"||p.cidade==="recife"))return {uf:"PE",nome:p.cidade==="caruaru"?"Caruaru":"Recife"};return null}
function cliNome(id){var c=cliList().filter(function(x){return x.id===id})[0];return c?c.nome:"Cliente removido"}
function ativa(d){return d.status!=="entregue"}
/* comigo: ainda depende de você (em revisão = já entregue, aguardando retorno do cliente) */
function comigo(d){return d.status!=="entregue"&&d.status!=="revisao"}
function stLabel(v){var r=ST.filter(function(x){return x[0]===v})[0];return r?r[1]:""}
/* agrupa demandas do mesmo cliente, mesmo prazo e mesma etapa (3 ou mais viram um lote) */
function listaAgrupada(box,L,mostraCli){
  var G={},ord=[];
  L.forEach(function(d){var k=(d.clienteId||d.src||"")+"|"+(d.prazo||"")+"|"+(d.status||"");if(!G[k]){G[k]=[];ord.push(k)}G[k].push(d)});
  ord.forEach(function(k){
    var g=G[k];if(g.length<3){g.forEach(function(d){box.appendChild(demLinha(d,mostraCli))});return}
    var d0=g[0],det=el("details","lote"),sm=el("summary");
    var t=el("span","t",(mostraCli?cliNome(d0.clienteId)+" · ":"")+plural(g.length,"demanda","demandas"));sm.appendChild(t);
    var m=el("span","m");m.appendChild(el("span",null,prazoDem(d0)));
    if(stLabel(d0.status))m.appendChild(el("span","chip cat",stLabel(d0.status)));m.appendChild(el("span","ver","ver todas"));sm.appendChild(m);
    det.appendChild(sm);var inn=el("div","li");g.forEach(function(d){inn.appendChild(demLinha(d,false))});det.appendChild(inn);box.appendChild(det);
  });
}
function nDias(sv){return sv?Math.round((pIso(sv)-today())/86400000):null}
/* prazo de uma demanda: em revisão não conta como atrasada */
function prazoDem(d){if(!d.prazo)return "sem prazo";var b=brD(d.prazo).slice(0,5);if(d.status==="revisao")return "prazo "+b+" · aguardando retorno";if(d.status==="entregue")return "prazo "+b+" · entregue";return b+" · "+quando(nDias(d.prazo))}
function quando(n){return n==null?"sem prazo":n<0?"atrasada há "+(-n)+(n===-1?" dia":" dias"):n===0?"entrega hoje":n===1?"entrega amanhã":"entrega em "+n+" dias"}
function porPrazo(a,b){var x=a.prazo||"9999",y=b.prazo||"9999";return x<y?-1:x>y?1:String(a.titulo).localeCompare(String(b.titulo),"pt-BR")}
function demLinha(d,mostraCli){
  var r=el("div","dem");var b=el("button","dt");b.type="button";b.setAttribute("aria-label","Editar demanda "+d.titulo);
  b.appendChild(el("span","t",d.titulo));var m=el("span","m");
  if(mostraCli)m.appendChild(el("span",null,cliNome(d.clienteId)));
  m.appendChild(el("span",null,prazoDem(d)));
  if(d.prioridade==="urgente")m.appendChild(el("span","chip urg","Urgente"));
  (d.tags||[]).forEach(function(t){if(t==="Urgente")return;m.appendChild(el("span","chip tg tg-"+corTag(d.clienteId,t),t))});
  if(d.cu)m.appendChild(el("span","chip cat",(d.src||"ClickUp")+(d.manual?" · movida aqui":d.cuStatus?" · "+d.cuStatus:"")));
  if(d.cu){b.setAttribute("aria-label","Abrir no "+(d.src||"ClickUp")+": "+d.titulo);b.addEventListener("click",function(){if(/^https:\/\//.test(d.url||""))window.open(d.url,"_blank","noopener")})}
  else b.addEventListener("click",function(){openDem(d)});
  b.appendChild(m);r.appendChild(b);return r;
}
function renderOrg(){
  if(!$("oTabs"))return;if(!$("v-inicio").hidden)renderIni();cuSel();trSel();renderAlert();
  var tb=$("oTabs");tb.textContent="";
  var h=el("button","stab",txt("v-organizacao|Apresentação","Apresentação"));h.type="button";h.setAttribute("aria-pressed",orgSel==="home");h.addEventListener("click",function(){orgSel="home";renderOrg()});tb.appendChild(h);
  cliList().forEach(function(c){
    var b=el("button","stab",c.nome);b.type="button";b.setAttribute("aria-pressed",orgSel===c.id);b.addEventListener("click",function(){orgSel=c.id;renderOrg()});tb.appendChild(b)});
  var cli=cliList().filter(function(c){return c.id===orgSel})[0];if(orgSel!=="home"&&orgSel!=="busca"&&!cli)orgSel="home";
  $("oHome").hidden=orgSel!=="home";$("oCli").hidden=orgSel==="home"||orgSel==="busca";$("oBusca").hidden=orgSel!=="busca";
  if(orgSel==="home")renderOrgHome();else if(orgSel==="busca")renderOBusca();else renderOrgCli(cli);
}
function renderOrgHome(){
  var t=today(),dow=(t.getDay()+6)%7,ini=new Date(t.getFullYear(),t.getMonth(),t.getDate()-dow),fim=new Date(ini.getFullYear(),ini.getMonth(),ini.getDate()+6);
  var iI=isoD(ini),iF=isoD(fim),tIso=isoD(t);
  var at=allDem().filter(ativa),meu=at.filter(comigo),rev=at.filter(function(d){return d.status==="revisao"}).sort(porPrazo);
  var sem=meu.filter(function(d){return d.prazo&&d.prazo>=iI&&d.prazo<=iF});
  var atr=meu.filter(function(d){return d.prazo&&d.prazo<tIso});
  var urg=meu.filter(function(d){return d.prioridade==="urgente"||(d.prazo&&nDias(d.prazo)<=2)}).sort(porPrazo);
  var and=at.filter(function(d){return d.status==="andamento"}).length;
  $("oK1").textContent=String(sem.length);$("oK1n").textContent=sem.length?"de "+brD(iI).slice(0,5)+" a "+brD(iF).slice(0,5):"Nada com prazo nesta semana";
  $("oK2").textContent=String(atr.length);$("oK2n").textContent=atr.length?(atr.length===1?"Passou do prazo e ainda está com você":"Passaram do prazo e ainda estão com você"):"Nenhuma atrasada";
  $("oK3").textContent=String(urg.length);$("oK3n").textContent="Marcadas como urgentes ou com prazo em até 2 dias";
  $("oK4").textContent=String(rev.length);$("oK4n").textContent="Em revisão com o cliente · "+plural(and,"em andamento","em andamento")+" · "+plural(at.length,"aberta","abertas")+" no total";
  // semana
  $("oSemT").textContent=brD(iI).slice(0,5)+" a "+brD(iF).slice(0,5);
  var m1=MESES[ini.getMonth()],m2=MESES[fim.getMonth()],y1=ini.getFullYear(),y2=fim.getFullYear();
  $("oPerM").textContent=m1===m2?m1+" de "+y2:(y1===y2?m1+" e "+m2+" de "+y2:m1+" de "+y1+" e "+m2+" de "+y2);
  renderFontes();
  $("oPerS").textContent="Semana de "+brD(iI)+" a "+brD(iF)+" · hoje é "+DSEM[dow].toLowerCase()+", "+brD(tIso);
  var sb=$("oSem");sb.textContent="";
  for(var i=0;i<7;i++){
    var dt=new Date(ini.getFullYear(),ini.getMonth(),ini.getDate()+i),iso=isoD(dt),fer=(feriados(dt.getFullYear()))[iso];
    var box=el("div","dia"),dh=el("div","dh"+(iso===tIso?" hj":""),DSEM[i]+" "+pad(dt.getDate())+"/"+pad(dt.getMonth()+1)+(iso===tIso?" (hoje)":""));
    if(fer)dh.appendChild(el("span","chip med",fer.n));box.appendChild(dh);
    var L=meu.filter(function(d){return d.prazo===iso}),R=rev.filter(function(d){return d.prazo===iso});
    if(L.length)listaAgrupada(box,L,true);else box.appendChild(el("div","note",R.length?"Nada com você":"Sem entregas"));
    if(R.length)box.appendChild(el("div","note",plural(R.length,"aguardando retorno do cliente","aguardando retorno do cliente")));
    sb.appendChild(box);
  }
  // urgentes e aguardando retorno
  var ub=$("oUrg");ub.textContent="";
  if(!urg.length)ub.appendChild(el("div","vazio","Nada urgente por aqui. Boa!"));else listaAgrupada(ub,urg,true);
  var rb=$("oRev");rb.textContent="";$("oRevN").textContent=rev.length?plural(rev.length,"demanda","demandas"):"";
  if(!rev.length)rb.appendChild(el("div","vazio","Nada esperando o cliente."));else listaAgrupada(rb,rev,true);
  // clientes
  var cb=$("oClis");cb.textContent="";
  if(!clientes.length)cb.appendChild(el("div","vazio","Ainda não tem cliente aqui. Toca em “+ Novo cliente” pra começar!"));
  clientes.slice().sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),"pt-BR")}).forEach(function(c){
    var r=el("div","cli"),n=allDem().filter(function(d){return d.clienteId===c.id&&ativa(d)}).length;
    var b=el("div");b.appendChild(el("b",null,c.nome));b.appendChild(el("div","note",n+(n===1?" demanda aberta":" demandas abertas")));
    var bt=el("div","nav"),o=el("button","btn ghost sm","Abrir");o.type="button";o.addEventListener("click",function(){orgSel=c.id;renderOrg()});
    var e=el("button","btn ghost sm","Editar");e.type="button";e.addEventListener("click",function(){openCli(c)});bt.appendChild(o);bt.appendChild(e);r.appendChild(b);r.appendChild(bt);cb.appendChild(r)});
  renderCal();
}
function renderCal(){
  var p=calMes.split("-").map(Number),y=p[0],m=p[1]-1;
  $("oCalT").textContent="Calendário · "+label(calMes);
  var g=$("oCal");g.textContent="";DSEM.forEach(function(x){g.appendChild(el("div","h",x))});
  var prim=new Date(y,m,1),off=(prim.getDay()+6)%7,tIso=isoD(today()),FM=feriados(y);
  var dias=new Date(y,m+1,0).getDate(),total=Math.ceil((off+dias)/7)*7;
  for(var i=0;i<total;i++){
    var dt=new Date(y,m,1-off+i),iso=isoD(dt),dentro=dt.getMonth()===m,fer=feriados(dt.getFullYear())[iso],we=(i%7)>=5;
    var b=el("button","cd"+(we?" we":"")+(fer&&(fer.t!=="fac"||true)?" fer":"")+(iso===tIso?" hoje":"")+(dentro?"":" fora"));
    if(!fer)b.className=b.className.replace(" fer","");
    b.type="button";b.appendChild(el("span","n",String(dt.getDate())));
    if(fer){b.appendChild(el("span","fn",fer.n));}
    var nd=allDem().filter(function(d){return d.prazo===iso&&comigo(d)}).length;
    if(nd)b.appendChild(el("span","dm",nd+"d"));
    b.setAttribute("aria-label",dt.getDate()+" de "+MESES[dt.getMonth()]+(fer?", "+fer.n:"")+(nd?", "+plural(nd,"demanda","demandas"):""));
    b.title=(fer?fer.n+" ("+TFER[fer.t]+")":"")+(nd?(fer?" · ":"")+plural(nd,"demanda com prazo","demandas com prazo"):"");
    (function(isoV){b.addEventListener("click",function(){openDem(null,null,isoV)})})(iso);
    g.appendChild(b);
  }
  var fb=$("oFer");fb.textContent="";var L=[];
  Object.keys(FM).sort().forEach(function(k){if(k.slice(0,7)===calMes)L.push([k,FM[k]])});
  fb.appendChild(el("div","lbl","Feriados de "+label(calMes)));
  if(!L.length)fb.appendChild(el("div","note","Nenhum feriado neste mês."));
  L.forEach(function(x){fb.appendChild(el("div","note",brD(x[0]).slice(0,5)+" · "+x[1].n+" ("+TFER[x[1].t]+")"))});
}
$("oCalP").addEventListener("click",function(){calMes=shift(calMes,-1);renderCal()});
$("oCalN").addEventListener("click",function(){calMes=shift(calMes,1);renderCal()});
$("oCalH").addEventListener("click",function(){calMes=initialMes();renderCal()});
function renderOrgCli(c){
  $("oCliNome").textContent=c.nome;var fy=fatCliente(c,String(today().getFullYear()));
  $("oCliObs").textContent=(c.obs?c.obs+" · ":"")+(fy.rec||fy.pend?"Em "+today().getFullYear()+": recebeu "+money(fy.rec)+(fy.pend?" e falta receber "+money(fy.pend):""):"Nenhum recebimento ligado a esse cliente em "+today().getFullYear());
  $("oEdCli").hidden=!!c.virtual;$("oNovaDem").hidden=!!c.virtual;
  renderQuadro(c);
}
function mover(d,st){moverDem(d,st)}
$("oVoltar").addEventListener("click",function(){orgSel="home";renderOrg()});
$("oEdCli").addEventListener("click",function(){var c=clientes.filter(function(x){return x.id===orgSel})[0];if(c)openCli(c)});
$("oNovaDem").addEventListener("click",function(){openDem(null,orgSel)});
$("oNovoCli2").addEventListener("click",function(){openCli(null)});
/* notas: salvam sozinhas enquanto você digita */
var notasTm=null;
function salvaNotas(){
  if(!db){$("oNotasN").textContent="Sem conexão com o banco: as notas ainda não foram salvas.";return}
  var v=$("oNotas").value;if(v===notasSalvas){$("oNotasN").textContent="Salvo";return}
  $("oNotasN").textContent="Salvando…";
  guard(db.doc("config/notas").set({texto:v})).then(function(){notasSalvas=v;if($("oNotas").value===v)$("oNotasN").textContent="Salvo"}).catch(function(){$("oNotasN").textContent="Não foi possível salvar. Vou tentar de novo quando você voltar a digitar."});
}
$("oNotas").addEventListener("input",function(){clearTimeout(notasTm);$("oNotasN").textContent="Digitando…";notasTm=setTimeout(salvaNotas,900)});
$("oNotas").addEventListener("blur",function(){clearTimeout(notasTm);salvaNotas()});
// diálogo de cliente
function openCli(c){cliEd=c||null;$("err5").textContent="";$("dt5").textContent=c?"Editar cliente":"Novo cliente";$("clNome").value=c?c.nome:"";$("clObs").value=c&&c.obs?c.obs:"";
  $("del5").hidden=!c;$("del5").textContent="Excluir cliente";$("del5").dataset.sure="";$("ov5").hidden=false;$("clNome").focus()}
function closeCli(){$("ov5").hidden=true;cliEd=null}
$("form5").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("err5").textContent="O banco de dados não está disponível agora.";return}
  var n=$("clNome").value.trim();if(!n){$("err5").textContent="Escreva o nome do cliente.";return}
  var dup=clientes.some(function(c){return c.nome.toLowerCase()===n.toLowerCase()&&(!cliEd||c.id!==cliEd.id)});if(dup){$("err5").textContent="Já existe um cliente com esse nome.";return}
  var o={nome:n,obs:$("clObs").value.trim()};$("salvar5").disabled=true;
  var p=cliEd?db.doc("clientes/"+cliEd.id).update(o):db.collection("clientes").add(o);
  guard(p).then(function(r){if(!cliEd&&r&&r.id)orgSel=r.id;closeCli();renderOrg()}).catch(function(){}).then(function(){$("salvar5").disabled=false});
});
$("del5").addEventListener("click",function(){
  if(!cliEd||!db)return;var b=$("del5"),ds=demandas.filter(function(d){return d.clienteId===cliEd.id});
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Confirmar: excluir cliente e "+ds.length+(ds.length===1?" demanda":" demandas");return}
  var c0=cliEd;excluir(ds.map(function(d){return {path:"demandas/"+d.id,data:sem(d)}}).concat([{path:"clientes/"+c0.id,data:sem(c0)}]),"Cliente “"+c0.nome+"” excluído",function(){orgSel="home";closeCli();renderOrg()}).catch(function(){});
});
$("canc5").addEventListener("click",closeCli);
$("ov5").addEventListener("click",function(e){if(e.target===$("ov5"))closeCli()});
// diálogo de demanda
function openDem(d,cid,prazo){
  if(!d&&!clientes.length){aviso("Cadastre um cliente antes de criar demandas.");openCli(null);return}
  demEd=d||null;$("err6").textContent="";$("dt6").textContent=d?"Editar demanda":"Nova demanda";
  var sel=$("dmCli");sel.textContent="";clientes.slice().sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),"pt-BR")}).forEach(function(c){var o=el("option",null,c.nome);o.value=c.id;sel.appendChild(o)});
  sel.value=d?d.clienteId:(cid&&cid!=="home"?cid:(orgSel!=="home"?orgSel:sel.options[0].value));
  $("dmTit").value=d?d.titulo:"";$("dmDesc").value=d&&d.detalhes?d.detalhes:"";$("dmPrazo").value=d?(d.prazo||""):(prazo||"");
  $("dmPri").value=d?(d.prioridade||"normal"):"normal";$("dmSt").value=d?(d.status||"a_fazer"):"a_fazer";
  $("del6").hidden=!d;$("del6").textContent="Excluir demanda";$("del6").dataset.sure="";$("ov6").hidden=false;$("dmTit").focus();
}
function closeDem(){$("ov6").hidden=true;demEd=null}
$("form6").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("err6").textContent="O banco de dados não está disponível agora.";return}
  var t=$("dmTit").value.trim();if(!t){$("err6").textContent="Escreva o nome da demanda.";return}
  var pz=$("dmPrazo").value;if(pz&&!/^\d{4}-\d{2}-\d{2}$/.test(pz)){$("err6").textContent="Data de entrega inválida.";return}
  var o={clienteId:$("dmCli").value,titulo:t,detalhes:$("dmDesc").value.trim(),prazo:pz||"",prioridade:$("dmPri").value,status:$("dmSt").value};
  var tg0=(demEd&&demEd.tags||[]).filter(function(t){return t!=="Urgente"});if(o.prioridade==="urgente")tg0.push("Urgente");o.tags=tg0;
  $("salvar6").disabled=true;
  var p=demEd?db.doc("demandas/"+demEd.id).update(o):db.collection("demandas").add(o);
  guard(p).then(function(){closeDem();renderOrg()}).catch(function(){}).then(function(){$("salvar6").disabled=false});
});
$("del6").addEventListener("click",function(){
  if(!demEd||!db)return;var b=$("del6");
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Confirmar exclusão";return}
  var e0=demEd;excluir([{path:"demandas/"+e0.id,data:sem(e0)}],"Demanda “"+e0.titulo+"” excluída",closeDem).catch(function(){});
});
$("canc6").addEventListener("click",closeDem);
$("ov6").addEventListener("click",function(e){if(e.target===$("ov6"))closeDem()});
document.addEventListener("keydown",function(e){if(e.key==="Escape"){if(!$("ov5").hidden)closeCli();if(!$("ov6").hidden)closeDem()}});

/* busca de demandas */
function renderOBusca(){
  var s=$("oBCli"),v=s.value;s.textContent="";var o=el("option",null,"Todos");o.value="";s.appendChild(o);
  cliList().forEach(function(c){var x=el("option",null,c.nome);x.value=c.id;s.appendChild(x)});s.value=[].some.call(s.options,function(x){return x.value===v})?v:"";
  var q=norm($("oBTxt").value),cl=s.value,et=$("oBEt").value,pr=$("oBPr").value,hj=isoD(today()),t=today();
  if(!(q||cl||et||pr)){$("oBCard").hidden=true;$("oBList").textContent="";$("oBRes").textContent="Digite algo ou escolha um filtro pra buscar.";return}
  $("oBCard").hidden=false;
  var ini=isoD(new Date(t.getFullYear(),t.getMonth(),t.getDate()-((t.getDay()+6)%7))),fim=isoD(new Date(t.getFullYear(),t.getMonth(),t.getDate()-((t.getDay()+6)%7)+6));
  var R=allDem().filter(function(d){
    if(cl&&d.clienteId!==cl)return false;if(et&&(d.status||"a_fazer")!==et)return false;
    if(pr==="atr"&&!(d.prazo&&d.prazo<hj&&comigo(d)))return false;if(pr==="hoje"&&d.prazo!==hj)return false;
    if(pr==="sem"&&!(d.prazo&&d.prazo>=ini&&d.prazo<=fim))return false;if(pr==="urg"&&d.prioridade!=="urgente")return false;if(pr==="sp"&&d.prazo)return false;
    if(q&&norm(d.titulo+" "+(d.detalhes||"")+" "+(d.tags||[]).join(" ")+" "+cliNome(d.clienteId)).indexOf(q)<0)return false;return true;
  }).sort(porPrazo);
  $("oBRes").textContent=R.length?R.length+(R.length===1?" demanda encontrada":" demandas encontradas"):"";
  var L=$("oBList");L.textContent="";if(!R.length)L.appendChild(el("div","vazio",q?"Nenhuma demanda encontrada para “"+$("oBTxt").value.trim()+"”"+(cl||et||pr?" com esses filtros":"")+".":"Nenhuma demanda encontrada com esses filtros."));
  R.slice(0,200).forEach(function(d){L.appendChild(demLinha(d,true))});
}
["oBTxt","oBCli","oBEt","oBPr"].forEach(function(id){$(id).addEventListener(id==="oBTxt"?"input":"change",renderOBusca)});
$("oBVolta").addEventListener("click",function(){orgSel="home";renderOrg()});
