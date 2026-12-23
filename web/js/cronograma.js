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
  b.appendChild(m);r.appendChild(b);
  if(typeof ligaMenuCtx==="function")ligaMenuCtx(r,function(){return menuDem(d)});
  return r;
}
/* cor de cada cliente: aba, quadro e calendário */
var CORES_CLI=[["#c0563f","Terracota"],["#c98a14","Mostarda"],["#4f8a3c","Verde"],["#2a8c86","Petróleo"],["#3f6fb5","Azul"],["#7a58b8","Roxo"],["#c04f86","Rosa"],["#7d6b5d","Café"]];
function corCli(c){
  if(!c)return "#8a8a8a";if(c.cor&&/^#[0-9a-f]{6}$/i.test(c.cor))return c.cor;
  var ix=clientes.slice().sort(function(a,b){return String(a.id).localeCompare(String(b.id))}).map(function(x){return x.id}).indexOf(c.id);
  if(ix<0){var h=0,s=String(c.id||c.nome);for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;ix=h}
  return CORES_CLI[ix%CORES_CLI.length][0];
}
function temQuadros(){return !!(trCfg&&Array.isArray(trCfg.quadros))}
function listaQuadros(){return temQuadros()?trCfg.quadros:[]}
function cliPorId(id){return cliList().filter(function(c){return c.id===id})[0]}
function origemCli(c){
  if(!c)return {o:"aurum"};
  if(cuCfg&&cuCfg.clienteId===c.id)return {o:"clickup"};
  if(temQuadros()){var q=listaQuadros().filter(function(x){return x.clienteId===c.id})[0];if(q)return {o:"trello",q:q.id}}
  else if(trCfg&&trCfg.clienteId===c.id)return {o:"trello",q:"__unico"};
  return {o:c.origem||"aurum"};
}
/* opções de um cliente: na aba e na lista de clientes */
function menuCli(c){
  var meu=clientes.some(function(x){return x.id===c.id}),ids=cliList().map(function(x){return x.id});
  return {titulo:c.nome,itens:[{t:"Abrir",fn:function(){orgSel=c.id;renderOrg()}},{t:"+ Demanda para "+c.nome,fn:function(){openDem(null,c.id)}}].concat(meu?[{t:"Editar cliente",fn:function(){openCli(c)}},{t:"Mudar cor",cores:CORES_CLI,atual:corCli(c),fn:function(k){guard(db.doc("clientes/"+c.id).update({cor:k})).then(function(){toast("Cor salva")}).catch(function(){})}}]:[],mtMover(ids,c.id,salvaOrdemCli))};
}
function renderOrg(){
  if(!$("oTabs"))return;if(!$("v-inicio").hidden)renderIni();cuSel();trSel();renderAlert();if(typeof renderPlanner==="function")renderPlanner();
  var tb=$("oTabs");tb.textContent="";
  var h=el("button","stab",txt("v-organizacao|Apresentação","Apresentação"));h.type="button";h.setAttribute("aria-pressed",orgSel==="home");h.addEventListener("click",function(){orgSel="home";renderOrg()});tb.appendChild(h);
  cliList().filter(function(c){return c.ativo!==false||c.id===orgSel}).forEach(function(c){
    var b=el("button","stab tabcli");b.type="button";b.dataset.id=c.id;b.title="Arraste para mudar a ordem";var pt=el("span","pcor");pt.style.background=corCli(c);pt.setAttribute("aria-hidden","true");b.appendChild(pt);b.appendChild(document.createTextNode(c.nome));b.setAttribute("aria-pressed",orgSel===c.id);b.addEventListener("click",function(){orgSel=c.id;renderOrg()});defMenu(b,function(){return menuCli(c)});b._proprio=true;tb.appendChild(b)});
  ligaArrastoAbas(tb);
  var mais=el("button","stab tabmais","+");mais.type="button";mais.title="Adicionar cliente";mais.setAttribute("aria-label","Adicionar cliente");mais.addEventListener("click",function(){openCli(null)});tb.appendChild(mais);
  var cli=cliList().filter(function(c){return c.id===orgSel})[0];if(orgSel!=="home"&&orgSel!=="busca"&&!cli)orgSel="home";
  $("oHome").hidden=orgSel!=="home";$("oCli").hidden=orgSel==="home"||orgSel==="busca";$("oBusca").hidden=orgSel!=="busca";
  if(orgSel==="home")renderOrgHome();else if(orgSel==="busca")renderOBusca();else renderOrgCli(cli);
}
/* período do Cronograma (v1.3): semana, mês ou ano, andando para o passado e para o futuro */
var perTipo="semana",perRef=null;
function periodoOrg(){
  var t=today(),r=perRef||t,ini,fim;
  if(perTipo==="ano"){ini=new Date(r.getFullYear(),0,1);fim=new Date(r.getFullYear(),11,31)}
  else if(perTipo==="mes"){ini=new Date(r.getFullYear(),r.getMonth(),1);fim=new Date(r.getFullYear(),r.getMonth()+1,0)}
  else{var dw=(r.getDay()+6)%7;ini=new Date(r.getFullYear(),r.getMonth(),r.getDate()-dw);fim=new Date(ini.getFullYear(),ini.getMonth(),ini.getDate()+6)}
  return {ini:ini,fim:fim,iI:isoD(ini),iF:isoD(fim)};
}
function andaPeriodo(k){
  var r=perRef||today();
  perRef=perTipo==="ano"?new Date(r.getFullYear()+k,r.getMonth(),1):perTipo==="mes"?new Date(r.getFullYear(),r.getMonth()+k,1):new Date(r.getFullYear(),r.getMonth(),r.getDate()+7*k);
  renderOrg();
}
function nomePeriodo(P){
  var m1=MESES[P.ini.getMonth()],m2=MESES[P.fim.getMonth()],y1=P.ini.getFullYear(),y2=P.fim.getFullYear();
  if(perTipo==="ano")return String(y1);if(perTipo==="mes")return m1+" de "+y1;
  return m1===m2?m1+" de "+y2:(y1===y2?m1+" e "+m2+" de "+y2:m1+" de "+y1+" e "+m2+" de "+y2);
}
function renderOrgHome(){
  var t=today(),dow=(t.getDay()+6)%7,P=periodoOrg(),ini=P.ini,iI=P.iI,iF=P.iF,tIso=isoD(t);
  var atual=tIso>=iI&&tIso<=iF,passado=iF<tIso;
  var at=allDem().filter(ativa),meu=at.filter(comigo),rev=at.filter(function(d){return d.status==="revisao"}).sort(porPrazo);
  var todas=allDem(),noPer=todas.filter(function(d){return d.prazo&&d.prazo>=iI&&d.prazo<=iF});
  var sem=meu.filter(function(d){return d.prazo&&d.prazo>=iI&&d.prazo<=iF});
  var atr=meu.filter(function(d){return d.prazo&&d.prazo<tIso});
  var urg=meu.filter(function(d){return d.prioridade==="urgente"||(d.prazo&&nDias(d.prazo)<=2)}).sort(porPrazo);
  var and=at.filter(function(d){return d.status==="andamento"}).length;
  var nomeP=perTipo==="ano"?"ano":perTipo==="mes"?"mês":"semana",deste=perTipo==="semana"?"nesta":"neste";
  ["oPerSem","oPerMes","oPerAno"].forEach(function(id,i){$(id).setAttribute("aria-pressed",String(["semana","mes","ano"][i]===perTipo))});
  $("oPerH").hidden=atual;
  if(passado){
    var feitas=noPer.filter(function(d){return d.status==="entregue"||d.status==="revisao"}).length;
    $("oK1L").textContent="Prazos "+(perTipo==="semana"?"da semana":perTipo==="mes"?"do mês":"do ano");
    $("oK1").textContent=String(noPer.length);
    $("oK1n").textContent=noPer.length?plural(feitas,"entregue","entregues")+" · "+plural(noPer.length-feitas,"ficou pendente","ficaram pendentes"):"Nenhuma demanda com prazo nesse período";
  }else{
    $("oK1L").textContent="Para entregar "+(atual?deste+" "+nomeP:perTipo==="ano"?"em "+P.ini.getFullYear():perTipo==="mes"?"em "+nomePeriodo(P).toLowerCase():"de "+brD(iI).slice(0,5)+" a "+brD(iF).slice(0,5));
    $("oK1").textContent=String(sem.length);
    $("oK1n").textContent=sem.length?"de "+brD(iI).slice(0,5)+" a "+brD(iF).slice(0,5):"Nada com prazo "+(atual?deste+" "+nomeP:"nesse período");
  }
  $("oK2").textContent=String(atr.length);$("oK2n").textContent=atr.length?(atr.length===1?"Passou do prazo e ainda está com você":"Passaram do prazo e ainda estão com você"):"Nenhuma atrasada";
  $("oK3").textContent=String(urg.length);$("oK3n").textContent="Marcadas como urgentes ou com prazo em até 2 dias";
  $("oK4").textContent=String(rev.length);$("oK4n").textContent="Em revisão com o cliente · "+plural(and,"em andamento","em andamento")+" · "+plural(at.length,"aberta","abertas")+" no total";
  $("oSemH").textContent="Resumo "+(perTipo==="semana"?"da semana":perTipo==="mes"?"do mês":"do ano");
  $("oSemT").textContent=perTipo==="ano"?"":brD(iI).slice(0,5)+" a "+brD(iF).slice(0,5);
  $("oPerM").textContent=nomePeriodo(P);
  renderFontes();
  $("oPerS").textContent=(perTipo==="semana"?"Semana de "+brD(iI)+" a "+brD(iF):plural(noPer.length,"demanda com prazo","demandas com prazo")+" no período")+(atual?" · hoje é "+DSEM[dow].toLowerCase()+", "+brD(tIso):passado?" · período que já passou":" · período que ainda vem");
  var sb=$("oSem");sb.textContent="";
  if(perTipo==="ano"){
    for(var mi=0;mi<12;mi++){
      var mk=ini.getFullYear()+"-"+pad(mi+1),Lm=noPer.filter(function(d){return d.prazo.slice(0,7)===mk}),ok=Lm.filter(function(d){return d.status==="entregue"||d.status==="revisao"}).length;
      var bx=el("div","dia"),dhm=el("div","dh"+(tIso.slice(0,7)===mk?" hj":""),MESES[mi]);bx.appendChild(dhm);
      if(!Lm.length)bx.appendChild(el("div","note","Sem entregas"));
      else{var ln=el("div","perlin");ln.appendChild(el("span",null,plural(Lm.length,"demanda","demandas")+" · "+plural(ok,"entregue","entregues")));
        var vm=el("button","btn ghost sm","Ver mês");vm.type="button";(function(m){vm.addEventListener("click",function(){perTipo="mes";perRef=new Date(ini.getFullYear(),m,1);renderOrg()})})(mi);ln.appendChild(vm);bx.appendChild(ln)}
      sb.appendChild(bx);
    }
  }else if(perTipo==="mes"){
    var Lmes=(passado?noPer:sem.concat(noPer.filter(function(d){return d.status==="revisao"}))).sort(porPrazo);
    if(!Lmes.length)sb.appendChild(el("div","vazio","Nenhuma entrega com prazo neste mês."));else listaAgrupada(sb,Lmes,true);
  }else{
    for(var i=0;i<7;i++){
      var dt=new Date(ini.getFullYear(),ini.getMonth(),ini.getDate()+i),iso=isoD(dt),fer=(feriados(dt.getFullYear()))[iso];
      var box=el("div","dia"),dh=el("div","dh"+(iso===tIso?" hj":""),DSEM[i]+" "+pad(dt.getDate())+"/"+pad(dt.getMonth()+1)+(iso===tIso?" (hoje)":""));
      if(fer)dh.appendChild(el("span","chip med",fer.n));box.appendChild(dh);
      if(typeof evDoDia==="function"){var evs=evDoDia(iso);if(evs.length){var evw=el("div","croev");evs.forEach(function(ev){evw.appendChild(chipEvento(ev,"cro"))});box.appendChild(evw)}(function(isoV){ligaMenuCtx(dh,function(){return menuDiaCal(isoV)})})(iso)}
      var L=(passado?noPer:meu).filter(function(d){return d.prazo===iso}),R=passado?[]:rev.filter(function(d){return d.prazo===iso});
      if(L.length)listaAgrupada(box,L,true);else box.appendChild(el("div","note",R.length?"Nada com você":"Sem entregas"));
      if(R.length)box.appendChild(el("div","note",plural(R.length,"aguardando retorno do cliente","aguardando retorno do cliente")));
      sb.appendChild(box);
    }
  }
  // urgentes e aguardando retorno
  var ub=$("oUrg");ub.textContent="";
  if(!urg.length)ub.appendChild(el("div","vazio","Nada urgente por aqui. Boa!"));else listaAgrupada(ub,urg,true);
  var rb=$("oRev");rb.textContent="";$("oRevN").textContent=rev.length?plural(rev.length,"demanda","demandas"):"";
  if(!rev.length)rb.appendChild(el("div","vazio","Nada esperando o cliente."));else listaAgrupada(rb,rev,true);
  $("oUrgN").textContent=urg.length?plural(urg.length,"demanda","demandas"):"";
  oCarMostra(oCarPg);
  // clientes
  var cb=$("oClis");cb.textContent="";
  if(!clientes.length)cb.appendChild(el("div","vazio","Ainda não tem cliente aqui. Toca em “+ Novo cliente” pra começar!"));
  clientes.slice().sort(porOrdemCli).forEach(function(c){
    var r=defMenu(el("div","cli"),function(){return menuCli(c)}),n=allDem().filter(function(d){return d.clienteId===c.id&&ativa(d)}).length;
    var b=el("div"),nb=el("b",null,"");var pc=el("span","pcor");pc.style.background=corCli(c);pc.setAttribute("aria-hidden","true");nb.appendChild(pc);nb.appendChild(document.createTextNode(c.nome));if(c.ativo===false)nb.appendChild(el("span","chip","Inativo"));b.appendChild(nb);
    b.appendChild(el("div","note",[c.servico,n+(n===1?" demanda aberta":" demandas abertas")].filter(Boolean).join(" · ")));
    var bt=el("div","nav"),o=el("button","btn ghost sm","Abrir");o.type="button";o.addEventListener("click",function(){orgSel=c.id;renderOrg()});
    var e=el("button","btn ghost sm","Editar");e.type="button";e.addEventListener("click",function(){openCli(c)});bt.appendChild(o);bt.appendChild(e);r.appendChild(b);r.appendChild(bt);cb.appendChild(r)});
  renderCal();
}
/* v1.5.1: Resumo, Demandas urgentes e Aguardando retorno dividem um quadro só; as setas do cabeçalho trocam o assunto.
   O quadro aberto fica guardado no aparelho. */
var oCarPg=+(localStorage.getItem("aurum-cro-quadro")||0)||0;
function oCarMostra(i){
  oCarPg=(i+3)%3;try{localStorage.setItem("aurum-cro-quadro",String(oCarPg))}catch(e){}
  var tt=$("oCarT").children,lb=$("oCar").querySelector(".ocar-lbl").children,pts=$("oCar").querySelectorAll(".ocar-pts i");
  for(var k=0;k<3;k++){tt[k].hidden=k!==oCarPg;lb[k].hidden=k!==oCarPg;pts[k].classList.toggle("on",k===oCarPg)}
  [].forEach.call($("oCar").querySelectorAll(".ocar-pg"),function(pg){pg.hidden=+pg.dataset.pg!==oCarPg});
}
$("oCarP").addEventListener("click",function(){oCarMostra(oCarPg-1)});
$("oCarN").addEventListener("click",function(){oCarMostra(oCarPg+1)});
/* no celular também dá para deslizar o dedo para o lado */
(function(){var x0=null,y0=0,q=$("oCar");
  q.addEventListener("touchstart",function(e){if(e.touches.length!==1||e.target.closest(".ocar-h"))return;x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
  q.addEventListener("touchend",function(e){if(x0===null)return;var t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.5)oCarMostra(oCarPg+(dx<0?1:-1))},{passive:true});
})();
function renderCal(){
  var p=calMes.split("-").map(Number),y=p[0],m=p[1]-1;
  $("oCalT").textContent="Calendário · "+label(calMes);
  var g=$("oCal");g.textContent="";DSEM.forEach(function(x){g.appendChild(el("div","h",x))});
  var prim=new Date(y,m,1),off=(prim.getDay()+6)%7,tIso=isoD(today()),FM=feriados(y);
  var dias=new Date(y,m+1,0).getDate(),total=Math.ceil((off+dias)/7)*7;
  for(var i=0;i<total;i++){
    var dt=new Date(y,m,1-off+i),iso=isoD(dt),dentro=dt.getMonth()===m,fer=feriados(dt.getFullYear())[iso],we=(i%7)>=5;
    var b=el("div","cd"+(we?" we":"")+(fer?" fer":"")+(iso===tIso?" hoje":"")+(dentro?"":" fora"));
    var ds=allDem().filter(function(d){return d.prazo===iso&&comigo(d)}),nd=ds.length;
    var nb=el("button","n",String(dt.getDate()));nb.type="button";
    nb.setAttribute("aria-label","Nova demanda para "+dt.getDate()+" de "+MESES[dt.getMonth()]+(fer?" ("+fer.n+")":"")+(nd?" · já tem "+plural(nd,"demanda","demandas"):""));
    nb.title=(fer?fer.n+" ("+TFER[fer.t]+") · ":"")+"Toque para criar uma demanda neste dia";
    (function(isoV){nb.addEventListener("click",function(){openDem(null,null,isoV)})})(iso);
    b.appendChild(nb);
    if(fer)b.appendChild(el("span","fn",fer.n));
    /* eventos do Planner (v1.4): aparecem em todos os calendários; clique direito no dia cria um evento */
    if(typeof evDoDia==="function"){evDoDia(iso).forEach(function(ev){b.appendChild(chipEvento(ev,"cro"))});(function(isoV){ligaMenuCtx(b,function(){return menuDiaCal(isoV)})})(iso)}
    var porCli={};ds.forEach(function(d){(porCli[d.clienteId]=porCli[d.clienteId]||[]).push(d)});
    Object.keys(porCli).forEach(function(cid){
      var c=cliPorId(cid),L=porCli[cid],mk=el("button","mk");mk.type="button";
      var cor=corCli(c);mk.style.setProperty("--mk",cor);
      mk.appendChild(el("span","mkn",(c?c.nome:"Demanda")));if(L.length>1)mk.appendChild(el("span","mkq",String(L.length)));
      mk.title=(c?c.nome+": ":"")+L.map(function(d){return d.titulo}).join(" · ");
      mk.setAttribute("aria-label",(c?c.nome:"Cliente")+", "+plural(L.length,"demanda","demandas")+" com prazo em "+dt.getDate()+" de "+MESES[dt.getMonth()]+". Abrir cliente");
      mk.addEventListener("click",function(){if(c){orgSel=c.id;renderOrg();var v=$("oCli");if(v&&v.scrollIntoView)v.scrollIntoView({block:"start"})}});
      b.appendChild(mk);
    });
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
  $("oCliNome").textContent=c.nome;$("oCli").style.setProperty("--cli",corCli(c));
  var dot=el("span","pcor grande");dot.style.background=corCli(c);dot.setAttribute("aria-hidden","true");$("oCliNome").insertBefore(dot,$("oCliNome").firstChild);
  var fy=fatCliente(c,String(today().getFullYear()));
  $("oCliObs").textContent=(c.servico?c.servico+" · ":"")+(c.obs?c.obs+" · ":"")+(fy.rec||fy.pend?"Em "+today().getFullYear()+": recebeu "+money(fy.rec)+(fy.pend?" e falta receber "+money(fy.pend):""):"Nenhum recebimento ligado a esse cliente em "+today().getFullYear());
  $("oEdCli").hidden=!!c.virtual;$("oNovaDem").hidden=!!c.virtual;
  renderQuadro(c);
}
function mover(d,st){moverDem(d,st)}
$("oVoltar").addEventListener("click",function(){orgSel="home";renderOrg()});
$("oEdCli").addEventListener("click",function(){var c=clientes.filter(function(x){return x.id===orgSel})[0];if(c)openCli(c)});
$("oNovaDem").addEventListener("click",function(){openDem(null,orgSel)});
$("oNovoCli2").addEventListener("click",function(){openCli(null)});
/* as notas soltas viraram o Mural de notas (v1.3): veja mural.js */
// diálogo de cliente
var cliCor="";
function pintaCores(){
  var b=$("clCores");b.textContent="";
  CORES_CLI.forEach(function(x){
    var r=el("button","corb");r.type="button";r.setAttribute("role","radio");r.setAttribute("aria-checked",String(cliCor===x[0]));r.setAttribute("aria-label",x[1]);r.title=x[1];r.style.background=x[0];
    r.addEventListener("click",function(){cliCor=x[0];pintaCores()});b.appendChild(r);
  });
}
function quadrosTrello(){
  if(temQuadros())return listaQuadros().map(function(q){return {id:q.id,nome:q.nome+(q.conta?" · "+q.conta:""),cli:q.clienteId}});
  return trCfg&&trCfg.boardId?[{id:"__unico",nome:quadroNome(),cli:trCfg.clienteId}]:[];
}
function origemUI(){
  var o=$("clOrig").value,n=$("clOrigN"),qs=quadrosTrello(),cid=cliEd&&cliEd.id;
  $("lQuadro").hidden=o!=="trello";n.textContent="";
  if(o==="trello"){
    var s=$("clQuadro"),v=s.value;s.textContent="";
    qs.forEach(function(q){var op=el("option",null,q.nome);op.value=q.id;s.appendChild(op)});
    if(!qs.length){$("lQuadro").hidden=true;n.textContent="Nenhum quadro do Trello conectado ainda. Conecte em Configurações › Integrações e depois volte aqui para escolher o quadro.";return}
    var meu=qs.filter(function(q){return cid&&q.cli===cid})[0];s.value=v&&qs.some(function(q){return q.id===v})?v:(meu?meu.id:qs[0].id);
    var q=qs.filter(function(x){return x.id===s.value})[0];
    if(q&&q.cli&&q.cli!==cid){var outro=clientes.filter(function(c){return c.id===q.cli})[0];if(outro)n.textContent="Esse quadro está ligado a “"+outro.nome+"”. Ao salvar, ele passa para este cliente."}
    else n.textContent="Os cartões desse quadro aparecem no quadro deste cliente.";
  }else if(o==="clickup"){
    var dono=cuCfg&&cuCfg.clienteId&&cuCfg.clienteId!==cid?clientes.filter(function(c){return c.id===cuCfg.clienteId})[0]:null;
    n.textContent=dono?"As demandas do ClickUp estão ligadas a “"+dono.nome+"”. Ao salvar, passam para este cliente.":"As tarefas do ClickUp atribuídas a você aparecem no quadro deste cliente.";
  }else n.textContent="Você cria e acompanha as demandas aqui mesmo.";
}
$("clOrig").addEventListener("change",origemUI);$("clQuadro").addEventListener("change",origemUI);
function openCli(c){cliEd=c||null;$("err5").textContent="";$("dt5").textContent=c?"Editar cliente":"Novo cliente";
  $("clNome").value=c?c.nome:"";$("clObs").value=c&&c.obs?c.obs:"";$("clServ").value=c&&c.servico?c.servico:"";
  $("clCont").value=c&&c.contato?c.contato:"";$("clCob").value=c&&c.cobranca?c.cobranca:"";$("clValor").value=c&&c.valor?String(c.valor).replace(".",","):"";
  $("clDia").value=c&&c.diaPag?c.diaPag:"";$("clAtivo").checked=!c||c.ativo!==false;
  var og=origemCli(c);$("clOrig").value=og.o;$("clQuadro").textContent="";if(og.q){var op=el("option");op.value=og.q;$("clQuadro").appendChild(op);$("clQuadro").value=og.q}
  origemUI();
  cliCor=c?corCli(c):(CORES_CLI.map(function(x){return x[0]}).filter(function(h){return !clientes.some(function(k){return corCli(k)===h})})[0]||CORES_CLI[clientes.length%CORES_CLI.length][0]);pintaCores();
  $("form5").querySelector("details.mais").open=!!(c&&(c.contato||c.cobranca||c.valor||c.diaPag||c.obs||c.ativo===false));
  $("del5").hidden=!c;$("del5").textContent="Excluir cliente";$("del5").dataset.sure="";$("ov5").hidden=false;$("clNome").focus()}
function closeCli(){$("ov5").hidden=true;cliEd=null}
function ligaOrigem(id,orig,quadro,antes){
  var P=[];
  if(orig==="clickup"&&(!cuCfg||cuCfg.clienteId!==id))P.push(db.doc("config/clickup").set(Object.assign({},cuCfg,{clienteId:id})));
  if(orig!=="clickup"&&cuCfg&&cuCfg.clienteId===id)P.push(db.doc("config/clickup").set(Object.assign({},cuCfg,{clienteId:""})));
  if(temQuadros()){
    var L=listaQuadros(),mud=false,N=L.map(function(q){
      if(orig==="trello"&&q.id===quadro&&q.clienteId!==id){mud=true;return Object.assign({},q,{clienteId:id})}
      if(q.clienteId===id&&!(orig==="trello"&&q.id===quadro)){mud=true;return Object.assign({},q,{clienteId:""})}
      return q});
    if(mud)P.push(db.doc("config/trello").set(Object.assign({},trCfg,{quadros:N})));
  }else{
    if(orig==="trello"&&quadro==="__unico"&&trCfg.clienteId!==id)P.push(db.doc("config/trello").set(Object.assign({},trCfg,{clienteId:id})));
    if(orig!=="trello"&&trCfg&&trCfg.clienteId===id)P.push(db.doc("config/trello").set(Object.assign({},trCfg,{clienteId:""})));
  }
  return Promise.all(P);
}
$("form5").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("err5").textContent="O banco de dados não está disponível agora.";return}
  var n=$("clNome").value.trim();if(!n){$("err5").textContent="Escreva o nome do cliente.";return}
  var dup=clientes.some(function(c){return c.nome.toLowerCase()===n.toLowerCase()&&(!cliEd||c.id!==cliEd.id)});if(dup){$("err5").textContent="Já existe um cliente com esse nome.";return}
  var vr=$("clValor").value.trim(),val=vr?parseVal(vr):0;if(vr&&!(val>0)){$("err5").textContent="O valor de referência precisa ser um número, como 450 ou 450,00.";return}
  var dia=$("clDia").value?parseInt($("clDia").value,10):0;if(dia&&(dia<1||dia>31)){$("err5").textContent="O dia de pagamento vai de 1 a 31.";return}
  var orig=$("clOrig").value,quadro=orig==="trello"?$("clQuadro").value:"";
  if(orig==="trello"&&!quadro){$("err5").textContent="Conecte um quadro do Trello antes, ou escolha outra origem.";return}
  var o={nome:n,servico:$("clServ").value.trim(),origem:orig,cor:cliCor,contato:$("clCont").value.trim(),cobranca:$("clCob").value,valor:val||0,diaPag:dia||0,ativo:$("clAtivo").checked,obs:$("clObs").value.trim()};
  $("salvar5").disabled=true;var ed=!!cliEd,antes=cliEd;
  var p=cliEd?db.doc("clientes/"+cliEd.id).update(o).then(function(){return {id:antes.id}}):db.collection("clientes").add(o);
  guard(p.then(function(r){return ligaOrigem(r.id,orig,quadro,antes).then(function(){return r})})).then(function(r){if(!ed&&r&&r.id)orgSel=r.id;closeCli();renderOrg();toast(ed?"Cliente atualizado":"Cliente adicionado")}).catch(function(){}).then(function(){$("salvar5").disabled=false});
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
  /* aba que não é de um cliente cadastrado (Busca, ClickUp, Trello) ou cliente que já foi excluído */
  if(sel.selectedIndex<0){if(d){var os=el("option",null,"Sem cliente");os.value=d.clienteId||"";sel.insertBefore(os,sel.firstChild)}sel.selectedIndex=0}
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
  guard(p).then(function(){toast(demEd?"Demanda atualizada":"Demanda adicionada");closeDem();renderOrg()}).catch(function(){}).then(function(){$("salvar6").disabled=false});
});
$("del6").addEventListener("click",function(){
  if(!demEd||!db)return;var b=$("del6");
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Confirmar exclusão";return}
  var e0=demEd;excluir([{path:"demandas/"+e0.id,data:sem(e0)}],"Demanda “"+e0.titulo+"” excluída",closeDem).catch(function(){});
});
$("canc6").addEventListener("click",closeDem);
$("ov6").addEventListener("click",function(e){if(e.target===$("ov6"))closeDem()});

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

/* ===== v1.3: arrastar as abas de clientes (mouse e toque) =====
   Mouse: clique e arraste. Toque: segure a aba um instante e arraste. Teclado: Alt + seta para os lados.
   "Apresentação" fica sempre fixa no começo. */
var arrasto=null,arrastoFim=0;
function salvaOrdemCli(ids){
  ordemCli=ids.slice();renderOrg();
  if(!db)return;guard(db.doc("config/ordemClientes").set({ids:ids})).then(function(){toast("Ordem das abas salva")}).catch(function(){});
}
function idsAbas(tb){return [].map.call(tb.querySelectorAll(".tabcli"),function(b){return b.dataset.id})}
function ligaArrastoAbas(tb){
  [].forEach.call(tb.querySelectorAll(".tabcli"),function(b){
    b.addEventListener("click",function(e){if(Date.now()-arrastoFim<350){e.preventDefault();e.stopImmediatePropagation()}},true);
    b.addEventListener("keydown",function(e){
      if(!e.altKey||(e.key!=="ArrowLeft"&&e.key!=="ArrowRight"))return;e.preventDefault();
      var ids=idsAbas(tb),i=ids.indexOf(b.dataset.id),j=i+(e.key==="ArrowLeft"?-1:1);if(j<0||j>=ids.length)return;
      ids.splice(j,0,ids.splice(i,1)[0]);salvaOrdemCli(ids);
      setTimeout(function(){var nb=$("oTabs").querySelector('.tabcli[data-id="'+b.dataset.id+'"]');if(nb)nb.focus()},0);
    });
    b.addEventListener("pointerdown",function(e){
      if(e.button!==0)return;
      var toque=e.pointerType!=="mouse";
      arrasto={b:b,tb:tb,x0:e.clientX,y0:e.clientY,ativo:false,toque:toque,id:e.pointerId,tm:null};
      if(toque)arrasto.tm=setTimeout(function(){if(arrasto&&arrasto.b===b)comecaArrasto(e.clientX)},380);
    });
  });
}
function comecaArrasto(x){
  var a=arrasto;if(!a||a.ativo)return;a.ativo=true;
  var r=a.b.getBoundingClientRect();a.dx=x-r.left;
  var ph=el("span","tabph");ph.style.width=r.width+"px";ph.style.height=r.height+"px";a.ph=ph;a.b.parentNode.insertBefore(ph,a.b);
  a.b.classList.add("arrastando");a.b.style.width=r.width+"px";a.b.style.left=r.left+"px";a.b.style.top=r.top+"px";
  try{a.b.setPointerCapture(a.id)}catch(e){}
  if(navigator.vibrate&&a.toque)try{navigator.vibrate(15)}catch(e){}
}
document.addEventListener("pointermove",function(e){
  var a=arrasto;if(!a||e.pointerId!==a.id)return;
  if(!a.ativo){var d=Math.abs(e.clientX-a.x0)+Math.abs(e.clientY-a.y0);if(a.toque){if(d>10){clearTimeout(a.tm);arrasto=null}return}if(d<6)return;comecaArrasto(e.clientX)}
  e.preventDefault();a.b.style.left=(e.clientX-a.dx)+"px";
  /* o espaço vazio vai para antes da primeira aba cujo meio está à direita do ponteiro */
  var abas=[].filter.call(a.tb.querySelectorAll(".tabcli"),function(x){return x!==a.b}),antes=null;
  for(var i=0;i<abas.length;i++){var r=abas[i].getBoundingClientRect();if(e.clientX<r.left+r.width/2&&e.clientY<r.bottom+8&&e.clientY>r.top-8){antes=abas[i];break}
    if(e.clientY<r.top-8){antes=abas[i];break}}
  if(antes)a.tb.insertBefore(a.ph,antes);else{var mais=a.tb.querySelector(".tabmais");a.tb.insertBefore(a.ph,mais)}
},{passive:false});
function soltaArrasto(e){
  var a=arrasto;if(!a||(e&&e.pointerId!==a.id))return;clearTimeout(a.tm);arrasto=null;if(!a.ativo)return;
  arrastoFim=Date.now();a.tb.insertBefore(a.b,a.ph);a.ph.remove();a.b.classList.remove("arrastando");a.b.style.width=a.b.style.left=a.b.style.top="";
  var ids=idsAbas(a.tb);if(ids.join("|")!==cliList().filter(function(c){return c.ativo!==false||c.id===orgSel}).map(function(c){return c.id}).join("|")){
    /* clientes inativos (sem aba) mantêm a posição relativa no fim */
    var resto=cliList().map(function(c){return c.id}).filter(function(id){return ids.indexOf(id)<0});salvaOrdemCli(ids.concat(resto))}
}
document.addEventListener("pointerup",soltaArrasto);
document.addEventListener("pointercancel",soltaArrasto);
/* no celular, segurar a aba não abre o menu do navegador */
document.addEventListener("contextmenu",function(e){if(e.target.closest&&e.target.closest("#oTabs .tabcli"))e.preventDefault()});

/* troca do período do Cronograma */
[["oPerSem","semana"],["oPerMes","mes"],["oPerAno","ano"]].forEach(function(x){$(x[0]).addEventListener("click",function(){perTipo=x[1];renderOrg()})});
$("oPerP").addEventListener("click",function(){andaPeriodo(-1)});
$("oPerN").addEventListener("click",function(){andaPeriodo(1)});
$("oPerH").addEventListener("click",function(){perRef=null;renderOrg()});
