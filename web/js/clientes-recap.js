/* Aurum · Faturamento por cliente, recap do mês e tema */
/* ===== tema ===== */
function aplicaTema(t){
  var r=document.documentElement;if(t==="light"||t==="dark")r.dataset.theme=t;else delete r.dataset.theme;
  try{if(t==="light"||t==="dark")localStorage.setItem("aurum-tema",t);else localStorage.removeItem("aurum-tema")}catch(e){}
}
$("cfTema").addEventListener("change",function(){aplicaTema($("cfTema").value)});

/* ===== faturamento por cliente ===== */
var fatAno=new Date().getFullYear();
var FORA_FAT=["Investimentos","Outros"];
function ehReceita(d){return d.tipo==="entrada"&&FORA_FAT.indexOf(d.categoria)<0&&typeof d.valor==="number"}
var _cand=null,_candD=null,_candC=null;
function candidatos(){
  /* as duas listas são trocadas a cada dado novo: comparar as próprias listas percebe até um nome editado */
  if(_cand&&_candD===docs&&_candC===clientes)return _cand;
  var mapa={};
  clientes.forEach(function(c){var n=norm(c.nome);if(n)mapa[n]={nome:c.nome,cli:true}});
  docs.forEach(function(d){if(ehReceita(d)){var n=norm(d.descricao);if(n.length>=4&&!mapa[n])mapa[n]={nome:String(d.descricao).trim(),cli:false}}});
  _cand=Object.keys(mapa).map(function(k){return {n:k,nome:mapa[k].nome,cli:mapa[k].cli}});_candD=docs;_candC=clientes;return _cand;
}
function clienteDe(d){
  if(d.clienteId){var c=clientes.filter(function(x){return x.id===d.clienteId})[0];if(c)return c.nome}
  var nd=norm(d.descricao),C=candidatos().filter(function(x){return (" "+nd+" ").indexOf(" "+x.n)>-1||nd.indexOf(x.n)>-1});
  var cli=C.filter(function(x){return x.cli}).sort(function(a,b){return b.n.length-a.n.length})[0];if(cli)return cli.nome;
  var curto=C.sort(function(a,b){return a.n.length-b.n.length})[0];
  return curto?curto.nome:String(d.descricao||"Sem nome").trim();
}
function fatCliente(c,ano){
  var r={rec:0,pend:0};
  docs.forEach(function(d){if(!ehReceita(d)||d.mes.slice(0,4)!==ano)return;if(norm(clienteDe(d))!==norm(c.nome))return;if(isPago(d))r.rec+=d.valor;else r.pend+=d.valor});
  return r;
}
function fatDados(ano){
  var por={};
  docs.forEach(function(d){
    if(!ehReceita(d)||d.mes.slice(0,4)!==ano)return;
    var k=clienteDe(d),o=por[k]||(por[k]={nome:k,rec:0,pend:0,mes:[0,0,0,0,0,0,0,0,0,0,0,0],pm:[0,0,0,0,0,0,0,0,0,0,0,0]});
    var i=+d.mes.slice(5)-1;if(isPago(d)){o.rec+=d.valor;o.mes[i]+=d.valor}else{o.pend+=d.valor;o.pm[i]+=d.valor}
  });
  return Object.keys(por).map(function(k){return por[k]}).sort(function(a,b){return (b.rec+b.pend)-(a.rec+a.pend)});
}
function renderFat(){
  if(!$("fatTab"))return;var ano=String(fatAno);$("fatAno").textContent=ano;
  var L=fatDados(ano),totR=L.reduce(function(t,x){return t+x.rec},0),totP=L.reduce(function(t,x){return t+x.pend},0);
  var kv=$("fatKv");kv.textContent="";
  kvRow(kv,"Recebido de clientes em "+ano,money(totR),false);kvRow(kv,"Ainda a receber em "+ano,money(totP),false);
  if(L.length){var t=L[0];kvRow(kv,"Quem mais rendeu",t.nome+" ("+(totR+totP?Math.round((t.rec+t.pend)/(totR+totP)*100):0)+"%)",false)}
  var mesesC=0;for(var i=0;i<12;i++){if(L.some(function(x){return x.mes[i]>0}))mesesC++}
  if(mesesC)kvRow(kv,"Média recebida por mês (meses com recebimento)",money(totR/mesesC),false);
  var bx=$("fatBars");bx.textContent="";var mx=L.reduce(function(m,x){return Math.max(m,x.rec+x.pend)},0)||1;
  if(!L.length)bx.appendChild(el("div","vazio","Nenhum recebimento de cliente em "+ano+" ainda."));
  L.forEach(function(x){
    var r=el("div","fbar");r.appendChild(el("span","nm",x.nome));r.lastChild.title=x.nome;
    var tr=el("div","tr");var a=el("i");a.style.width=(x.rec/mx*100)+"%";a.style.background="var(--area)";tr.appendChild(a);
    if(x.pend){var b=el("i");b.style.width=(x.pend/mx*100)+"%";b.style.background="var(--area-pop)";tr.appendChild(b)}
    tr.title=x.nome+": recebido "+money(x.rec)+(x.pend?", a receber "+money(x.pend):"");r.appendChild(tr);
    var v=el("span","v",money(x.rec));if(x.pend)v.appendChild(el("small",null,"+ "+money(x.pend)+" a receber"));r.appendChild(v);bx.appendChild(r);
  });
  var tb=$("fatTab");tb.textContent="";
  var th=el("thead"),hr=el("tr");hr.appendChild(el("th",null,"Cliente"));MES3.forEach(function(m){hr.appendChild(el("th",null,m))});hr.appendChild(el("th",null,"Total"));th.appendChild(hr);tb.appendChild(th);
  var bd=el("tbody");
  L.forEach(function(x){var r=el("tr");r.appendChild(el("td",null,x.nome));
    for(var i=0;i<12;i++){var v=x.mes[i]+x.pm[i],td=el("td",v?(x.pm[i]&&!x.mes[i]?"p":null):"z",v?num2(v):"–");if(x.pm[i])td.title="Inclui "+money(x.pm[i])+" a receber";r.appendChild(td)}
    r.appendChild(el("td",null,money(x.rec+x.pend)));bd.appendChild(r)});
  tb.appendChild(bd);
  if(L.length){var tf=el("tfoot"),fr=el("tr");fr.appendChild(el("td",null,"Total"));
    for(var j=0;j<12;j++){var s=L.reduce(function(t,x){return t+x.mes[j]+x.pm[j]},0);fr.appendChild(el("td",s?null:"z",s?num2(s):"–"))}
    fr.appendChild(el("td",null,money(totR+totP)));tf.appendChild(fr);tb.appendChild(tf)}
  $("fatN2").textContent="Entram as entradas de todas as categorias, menos Investimentos e Outros. O cliente vem do campo “Cliente” da entrada; sem ele, o app procura o nome do cliente na descrição. Valores em ocre ainda não foram recebidos.";
}
$("fatP").addEventListener("click",function(){fatAno--;renderFat()});
$("fatN").addEventListener("click",function(){fatAno++;renderFat()});

/* ===== recap do mês ===== */
function ultimoDiaDoMes(){var t=today();return new Date(t.getFullYear(),t.getMonth()+1,0).getDate()===t.getDate()}
function recapLiberado(m){return m<initialMes()||(m===initialMes()&&ultimoDiaDoMes())}
var rcMes=ultimoDiaDoMes()?initialMes():shift(initialMes(),-1);
function varia(a,b,nomeAnt){var d=Math.round((a-b)*100)/100;if(!d)return "= igual a "+nomeAnt;return (d>0?"▲ ":"▼ ")+money(Math.abs(d))+(d>0?" a mais que ":" a menos que ")+nomeAnt}
function renderRecap(){
  if(!$("rcG"))return;
  if(typeof rcModo!=="undefined"&&rcModo==="ano"){renderRecapAno();return}
  var m=rcMes,ant=shift(m,-1),c=calc(m),ca=calc(ant),nomeM=MESES[+m.slice(5)-1];
  $("rcT").textContent="Retrospectiva de "+nomeM.toLowerCase()+" "+m.slice(0,4);
  $("rcN").disabled=m>=initialMes();
  var lib=recapLiberado(m);$("rcG").hidden=!lib;$("rcDet").hidden=!lib;$("rcN2").hidden=!lib;
  if(!lib){var t=today(),ult=new Date(t.getFullYear(),t.getMonth()+1,0);
    $("rcFala").textContent="⭐ "+nomeM+" ainda não terminou! A retrospectiva sai no último dia do mês, "+pad(ult.getDate())+"/"+pad(ult.getMonth()+1)+". Volta aqui pra ver como foi.";return}
  var g=$("rcG");g.textContent="";
  [["r1","Entrou",c.recebido,ca.recebido],["r2","Saiu (gastos pagos)",c.gastosPagos,ca.gastosPagos],["r3",c.invest<0?"Investimentos (resgatou mais do que aplicou)":"Investiu (aplicações − resgates)",c.invest,ca.invest],["r4","Lucro",c.sobra,ca.sobra]].forEach(function(x){
    var t=el("div","rct "+x[0]);t.appendChild(el("div","l",x[1]));t.appendChild(el("div","n",money(x[2])));t.appendChild(el("div","d",ca.n?varia(x[2],x[3],MESES[+ant.slice(5)-1].toLowerCase()):""));g.appendChild(t)});
  // categorias
  var por={};c.gas.forEach(function(d){if(typeof d.valor==="number")por[d.categoria]=(por[d.categoria]||0)+d.valor});
  var top=Object.keys(por).map(function(k){return [k,por[k]]}).sort(function(a,b){return b[1]-a[1]}).slice(0,3),mx=top.length?top[0][1]:1;
  var cb=$("rcCat");cb.textContent="";if(!top.length)cb.appendChild(el("div","vazio","Sem gastos lançados nesse mês."));
  top.forEach(function(x){var r=el("div","fbar");r.appendChild(el("span","nm",x[0]));var tr=el("div","tr"),i=el("i");i.style.width=(x[1]/mx*100)+"%";i.style.background="var(--rec)";tr.appendChild(i);r.appendChild(tr);r.appendChild(el("span","v",money(x[1])));cb.appendChild(r)});
  // clientes e entregas
  var kv=$("rcKv");kv.textContent="";
  var porC={};docs.forEach(function(d){if(d.mes===m&&ehReceita(d)){var k=clienteDe(d);porC[k]=(porC[k]||0)+d.valor}});
  var cs=Object.keys(porC).sort(function(a,b){return porC[b]-porC[a]});
  kvRow(kv,"Quem mais pagou",cs.length?cs[0]+" ("+money(porC[cs[0]])+")":"Ninguém ainda",!cs.length);
  kvRow(kv,"Clientes que pagaram",String(cs.length),false);
  var dm=allDem().filter(function(d){return d.prazo&&d.prazo.slice(0,7)===m}),ok=dm.filter(function(d){return d.status==="entregue"||d.status==="revisao"}).length;
  kvRow(kv,"Entregas com prazo no mês",dm.length?ok+" entregues de "+dm.length:"Nenhuma",false);
  // fala
  var abertos=c.ent.concat(c.sai).filter(function(d){return !isPago(d)}).length;
  var f=!c.n?"Não tem nada lançado em "+nomeM.toLowerCase()+". Bora preencher?":c.sobra>=0?nomeM+" fechou no positivo: lucro de "+money(c.sobra)+"!"+(top.length?" O que mais pesou foi "+top[0][0]+".":""):nomeM+" fechou no negativo ("+money(c.sobra)+")."+(top.length?" O vilão foi "+top[0][0]+".":"");
  $("rcFala").textContent="⭐ "+f;
  $("rcN2").textContent=abertos?"Inclui "+abertos+(abertos===1?" lançamento ainda em aberto.":" lançamentos ainda em aberto."):"";
}
$("rcP").addEventListener("click",function(){if(typeof rcModo!=="undefined"&&rcModo==="ano"){rcAno--;renderRecap();return}rcMes=shift(rcMes,-1);renderRecap()});
$("rcN").addEventListener("click",function(){if(typeof rcModo!=="undefined"&&rcModo==="ano"){if(rcAno<today().getFullYear()){rcAno++;renderRecap()}return}if(rcMes<initialMes()){rcMes=shift(rcMes,1);renderRecap()}});
/* se o app ficar aberto na virada para o último dia, o recap do mês se libera sozinho */
setInterval(function(){if(rcMes===initialMes()&&recapLiberado(rcMes))renderRecap()},60000);
