/* Aurum · Gamificação: estrelas e nível, hábitos do mês, desafio do mês, conquistas e retrospectiva do ano.
   Tudo é calculado a partir dos dados (lançamentos, demandas, metas, carteira), então o celular e o computador
   mostram o mesmo. Em config/gamificacao ficam só: o desafio escolhido de cada mês e a data em que cada conquista
   foi liberada (para comemorar uma vez só). */
var gam={desafios:{},conq:{}},gamLido=false,cnqPag={ini:0,inv:0};
var NIVEIS=["Iniciante","Atenta","Constante","Organizada","Estrategista","Mestra das finanças","Lenda do Aurum"];
var EST_NIVEL=50;
function gamOn(k){return !perfil||perfil[k]!==false}
function fimMesIso(m){var q=m.split("-");return m+"-"+pad(new Date(+q[0],+q[1],0).getDate())}
function vencIso(d){if(d.dia==null)return null;var q=d.mes.split("-"),u=new Date(+q[0],+q[1],0).getDate();return d.mes+"-"+pad(Math.min(d.dia,u))}

/* ===== hábitos do mês (cada um vale 5 estrelas) ===== */
function habitos(m){
  var hoje=isoHoje(),atual=m===nowMes(),H=[];
  var sai=docs.filter(function(d){return d.mes===m&&d.tipo==="saida"&&d.dia!=null&&typeof d.valor==="number"});
  var late=sai.filter(function(d){var v=vencIso(d);return isPago(d)?(d.pagoEm||"")>v:v<hoje});
  H.push({k:"contas",nome:"Contas em dia",ok:sai.length>0&&!late.length,tx:!sai.length?"sem contas com vencimento":late.length?plural(late.length,"conta com atraso","contas com atraso"):"nenhuma paga com atraso"});
  var dem=(typeof allDem==="function"?allDem():[]).filter(function(d){return d.prazo&&d.prazo.slice(0,7)===m&&d.prazo<=hoje}),okD=dem.filter(function(d){return !comigo(d)}).length;
  H.push({k:"entregas",nome:"Entregas no prazo",ok:dem.length>0&&okD===dem.length,tx:dem.length?okD+" de "+dem.length+(atual?" até agora":""):"sem entregas com prazo"});
  var c=calc(m),D=divisao(),pct=c.recebido>0?c.invest/c.recebido:0;
  H.push({k:"investiu",nome:"Investiu "+D.fut+"%+",ok:c.recebido>0&&pct>=D.fut/100-1e-9,tx:c.recebido>0?PCT.format(Math.max(0,pct))+" da renda":"nada recebido ainda"});
  var ab=docs.filter(function(d){return d.mes===m&&typeof d.valor==="number"&&!isPago(d)}).length,cedo=atual&&today().getDate()<28;
  H.push({k:"fechou",nome:"Fechar o mês",ok:!cedo&&c.n>0&&!ab,tx:cedo?"disponível a partir do dia 28":!c.n?"nada lançado":ab?plural(ab,"lançamento em aberto","lançamentos em aberto"):"tudo marcado",espera:cedo});
  return H;
}
function mesesGam(){
  var cur=nowMes(),M={};docs.forEach(function(d){if(d.mes&&d.mes<=cur)M[d.mes]=1});
  return Object.keys(M).sort().slice(-36);
}

/* ===== desafio do mês ===== */
function desafiosDe(m){
  var ant=shift(m,-1),L=[],D=divisao(),nomeAnt=MESES[+ant.slice(5)-1].toLowerCase();
  var por={};docs.forEach(function(d){if(d.mes===ant&&d.tipo==="saida"&&typeof d.valor==="number"&&grupoGasto(d.categoria)==="est")por[d.categoria]=(por[d.categoria]||0)+d.valor});
  var top=Object.keys(por).sort(function(a,b){return por[b]-por[a]})[0];
  if(top&&por[top]>0){var lim=Math.round(por[top]*0.9*100)/100;
    L.push({id:"menos:"+top,tx:"Gastar 10% menos em "+top+" do que em "+nomeAnt,
      prog:function(){var u=docs.filter(function(d){return d.mes===m&&d.tipo==="saida"&&d.categoria===top&&typeof d.valor==="number"}).reduce(function(t,d){return t+d.valor},0);return {v:u,alvo:lim,pct:lim?u/lim:0,ok:u<=lim,tx:"Usado "+money(u)+" de "+money(lim),menor:true}}})}
  L.push({id:"invest",tx:"Investir pelo menos "+D.fut+"% do que entrar",
    prog:function(){var c=calc(m),alvo=Math.max(c.recebido,c.renda)*D.fut/100;return {v:c.invest,alvo:alvo,pct:alvo>0?c.invest/alvo:0,ok:alvo>0&&c.invest>=alvo-0.005,tx:"Investido "+money(Math.max(0,c.invest))+" de "+money(alvo)}}});
  L.push({id:"emdia",tx:"Pagar todas as contas do mês sem atraso",
    prog:function(){var h=habitos(m)[0],sai=docs.filter(function(d){return d.mes===m&&d.tipo==="saida"&&d.dia!=null&&typeof d.valor==="number"}),pg=sai.filter(isPago).length;return {pct:sai.length?pg/sai.length:0,ok:h.ok&&pg===sai.length,tx:pg+" de "+sai.length+" pagas · "+h.tx}}});
  L.push({id:"fechar",tx:"Marcar tudo e fechar o mês",
    prog:function(){var T=docs.filter(function(d){return d.mes===m&&typeof d.valor==="number"}),pg=T.filter(isPago).length;return {pct:T.length?pg/T.length:0,ok:T.length>0&&pg===T.length,tx:pg+" de "+T.length+" marcados"}}});
  return L;
}
function desafioDe(m){var L=desafiosDe(m),i=+((gam.desafios||{})[m]||0);return L[((i%L.length)+L.length)%L.length]}
function desafioCumprido(m){return m<nowMes()&&desafioDe(m).prog().ok}

/* ===== conquistas (cada uma vale 10 estrelas) ===== */
function totalCarteira(){return typeof carteira!=="undefined"?carteira.reduce(function(t,x){return t+saldoHoje(x)},0):0}
function seguidos(fn,n){var M=mesesGam().filter(function(m){return m<nowMes()}),s=0,best=0;M.forEach(function(m,i){if(i&&M[i-1]!==shift(m,-1))s=0;s=fn(m)?s+1:0;best=Math.max(best,s)});return best>=n}
var CONQUISTAS=[
  {id:"lanc",nome:"Primeira moedinha",desc:"Marcar o primeiro lançamento como pago.",area:"fin",t:function(){return docs.some(isPago)}},
  {id:"semAtraso",nome:"Boleto não me pega",desc:"Passar um mês inteiro sem pagar nenhuma conta com atraso.",area:"fin",t:function(){return mesesGam().some(function(m){return m<nowMes()&&habitos(m)[0].ok})}},
  {id:"fechou",nome:"Caixa fechado, café passado",desc:"Fechar o primeiro mês com todos os lançamentos marcados.",area:"fin",t:function(){return mesesGam().some(function(m){return m<nowMes()&&habitos(m)[3].ok})}},
  {id:"lucro3",nome:"No azul e com estilo",desc:"Terminar 3 meses seguidos com lucro positivo.",area:"fin",t:function(){return seguidos(function(m){var c=calc(m);return c.n&&c.sobra>0},3)}},
  {id:"inv3",nome:"Plantando dinheiro",desc:"Investir a meta do mês por 3 meses seguidos.",area:"inv",t:function(){return seguidos(function(m){return habitos(m)[2].ok},3)}},
  {id:"meta1",nome:"Sonho com endereço",desc:"Criar a primeira meta.",area:"inv",t:function(){return metas.length>0}},
  {id:"meta50",nome:"Meio caminho, fôlego inteiro",desc:"Chegar à metade do valor de uma meta.",area:"inv",t:function(){return metas.some(function(g){return (g.marcos||[]).indexOf(50)>-1})}},
  {id:"metaOk",nome:"Prometi, cumpri",desc:"Concluir a primeira meta.",area:"inv",t:function(){return metas.some(function(g){return (g.marcos||[]).indexOf(100)>-1})}},
  {id:"reserva",nome:"Colchão à prova de sustos",desc:"Completar a reserva de emergência.",area:"inv",t:function(){return metas.some(function(g){return /reserva/i.test(g.nome||"")&&(g.marcos||[]).indexOf(100)>-1})}},
  {id:"prov",nome:"Meu dinheiro fez hora extra",desc:"Receber o primeiro provento de um investimento.",area:"inv",t:function(){return docs.some(function(d){return ehProvento(d)&&isPago(d)})}},
  {id:"inv10k",nome:"Cofrinho turbinado",desc:"Chegar aos primeiros R$ 10 mil investidos.",area:"inv",t:function(){return totalCarteira()>=10000}},
  {id:"inv50k",nome:"Porquinho de elite",desc:"Chegar a R$ 50 mil investidos.",area:"inv",t:function(){return totalCarteira()>=50000}},
  {id:"ent10",nome:"Aquecendo os motores",desc:"Fazer 10 entregas.",area:"org",t:function(){return (typeof allDem==="function"?allDem():[]).filter(function(d){return !comigo(d)}).length>=10}},
  {id:"ent50",nome:"Fábrica de entregas",desc:"Fazer 50 entregas.",area:"org",t:function(){return (typeof allDem==="function"?allDem():[]).filter(function(d){return !comigo(d)}).length>=50}},
  {id:"mural",nome:"Império dos post-its",desc:"Ter 5 notas no mural.",area:"org",t:function(){return typeof muralNotas!=="undefined"&&muralNotas.length>=5}},
  {id:"apto",nome:"Lar, doce lar completo",desc:"Comprar tudo da lista Enxoval e deixar o apartamento 100% mobiliado.",area:"org",t:function(){if(typeof itensDe!=="function")return false;var L=itensDe("enxoval");return L.length>0&&L.every(comprado)}},
  {id:"backup",nome:"Seguro morreu de velho",desc:"Fazer o primeiro backup dos seus dados.",area:"geral",t:function(){return !!(perfil&&perfil.ultimoBackup)}},
  {id:"desafio",nome:"Desafio aceito",desc:"Cumprir o primeiro desafio do mês.",area:"geral",t:function(){return mesesGam().some(desafioCumprido)}}
];
function conqData(c){return c.minha?c.feita:(gam.conq||{})[c.id]}
function conqLiberada(c){return !!conqData(c)}

/* estrelas: 5 por hábito cumprido (em cada mês com lançamentos), 10 por conquista, 15 por desafio cumprido */
function estrelas(){
  var e=0;mesesGam().forEach(function(m){e+=habitos(m).filter(function(h){return h.ok}).length*5;if(gamOn("gamDesafio")&&desafioCumprido(m))e+=15});
  e+=cqTodas().filter(conqLiberada).length*10;
  var n=Math.floor(e/EST_NIVEL)+1;return {e:e,nivel:n,nome:NIVEIS[Math.min(n,NIVEIS.length)-1],falta:n*EST_NIVEL-e};
}
/* confere conquistas novas: grava a data e comemora (na primeira leitura, só registra sem festa) */
var gamConfTm=null,GAM_T0=Date.now();
function confereConquistas(){
  if(!db||!gamLido||!ready)return;cqConfere(gam.iniciado&&Date.now()-GAM_T0>8000);
  var novas=CONQUISTAS.filter(function(c){return !conqLiberada(c)&&c.t()});if(!novas.length&&gam.iniciado)return;
  var C=Object.assign({},gam.conq||{}),h=isoHoje();novas.forEach(function(c){C[c.id]=h});
  /* nos primeiros segundos os dados ainda estão chegando: só registra, sem festa */
  var festa=gam.iniciado&&novas.length&&Date.now()-GAM_T0>8000;gam.conq=C;gam.iniciado=true;
  db.doc("config/gamificacao").set({conq:C,iniciado:true},{mergeFields:["conq","iniciado"]}).catch(function(){});
  if(festa&&gamOn("gamEstrelas"))celebra("Conquista: "+novas[novas.length-1].nome+"! +"+(novas.length*10)+" estrelas",novas[novas.length-1].id);
  renderGam();
}

/* ===== telas ===== */
function renderGam(){
  if(!$("gMes"))return;var onE=gamOn("gamEstrelas"),onD=gamOn("gamDesafio");
  // estrelas
  var S=estrelas(),ch=$("gEst");ch.hidden=!onE;ch.textContent="";
  if(onE){ch.appendChild(el("span","st","★"));ch.appendChild(document.createTextNode(" "+S.e+" estrelas · nível "+S.nivel+", "+S.nome))}
  // hábitos
  var m=nowMes(),H=habitos(m),nok=H.filter(function(h){return h.ok}).length;$("gMes").hidden=!onE;
  $("gMesT").textContent="Seu mês: "+nok+" de 4 hábitos cumpridos";$("gMesB").style.width=(nok/4*100)+"%";
  var hb=$("gHab");hb.textContent="";H.forEach(function(h){var d=el("div","gh"+(h.ok?" ok":"")+(h.espera?" espera":""));d.appendChild(el("b",null,(h.ok?"✓ ":"")+h.nome));d.appendChild(el("span",null,h.tx));
    if(h.k==="fechou"&&!h.ok&&!h.espera){var b=el("button","btn ghost sm","Fechar o mês");b.type="button";b.addEventListener("click",function(){mes=nowMes();irPara("receitas");render();abreFecharMes()});d.appendChild(b)}
    hb.appendChild(d)});
  // desafio
  $("gDes").hidden=!onD;$("ini2").classList.toggle("sodes",!onD);
  if(onD){var ds=desafioDe(m),p=ds.prog();$("gDesT").textContent="Desafio de "+MESES[+m.slice(5)-1].toLowerCase();$("gDesTx").textContent=ds.tx;
    $("gDesB").style.width=Math.min(100,Math.max(0,p.pct*100))+"%";$("gDesB").parentNode.classList.toggle("menor",!!p.menor);$("gDesB").parentNode.classList.toggle("passou",!!p.menor&&!p.ok);
    $("gDesN").textContent=p.tx+" · vale 15 estrelas"}
  // conquistas
  cnqRender("ini",cqTodas(),$("gCnq"),$("gCnqL"),$("gCnqN"),$("gCnqP"),$("gCnqX"));
  cnqRender("inv",cqTodas().filter(function(c){return c.area==="inv"}),$("iCnq"),$("iCnqL"),$("iCnqN"),$("iCnqP"),$("iCnqX"));
}
function porPagina(){return window.innerWidth<=700?3:6}
function cnqRender(k,L,card,box,nota,bp,bx){
  if(!card)return;card.hidden=!gamOn("gamEstrelas");if(card.hidden)return;
  /* liberadas primeiro (mais recentes antes), depois as que faltam */
  var lib=L.filter(conqLiberada).sort(function(a,b){return String(conqData(b)).localeCompare(String(conqData(a)))}),fal=L.filter(function(c){return !conqLiberada(c)}),T=lib.concat(fal);
  var pp=porPagina(),pags=Math.max(1,Math.ceil(T.length/pp));cnqPag[k]=Math.min(cnqPag[k],pags-1);var i0=cnqPag[k]*pp;
  nota.textContent=lib.length+" de "+L.length+" · mostrando "+(i0+1)+" a "+Math.min(T.length,i0+pp);
  box.textContent="";T.slice(i0,i0+pp).forEach(function(c){var ok=conqLiberada(c),d=el("button","cnq"+(ok?" ok":""));d.type="button";d.dataset.cnq=c.id;
    var ic=el("span","cnqi");if(ok)ic.appendChild(estrelaSvg());else ic.textContent="?";d.appendChild(ic);d.appendChild(el("span","cnqn",c.nome));
    d.setAttribute("aria-label",c.nome+". "+escudoTx(c)+" "+escudoPe(c));box.appendChild(d)});
  bp.disabled=cnqPag[k]<=0;bx.disabled=cnqPag[k]>=pags-1;
}
/* estrela rechonchuda, a mesma do ícone do app */
function estrelaSvg(){var s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 40 40");s.setAttribute("aria-hidden","true");
  var p=document.createElementNS("http://www.w3.org/2000/svg","polygon");p.setAttribute("points","20,6 25.6,13.3 34.3,16.4 29,23.9 28.8,33.1 20,30.5 11.2,33.1 11,23.9 5.7,16.4 14.4,13.3");
  p.setAttribute("fill","#f6c945");p.setAttribute("stroke","#f6c945");p.setAttribute("stroke-width","4.5");p.setAttribute("stroke-linejoin","round");s.appendChild(p);return s}
[["gCnqP","ini",-1],["gCnqX","ini",1],["iCnqP","inv",-1],["iCnqX","inv",1]].forEach(function(x){$(x[0]).addEventListener("click",function(){cnqPag[x[1]]=Math.max(0,cnqPag[x[1]]+x[2]);renderGam()})});
$("gDesTroca").addEventListener("click",function(){
  if(!db)return;var m=nowMes(),D=Object.assign({},gam.desafios||{});D[m]=(+D[m]||0)+1;gam.desafios=D;renderGam();
  db.doc("config/gamificacao").set({desafios:D},{mergeFields:["desafios"]}).then(function(){toast("Desafio trocado")}).catch(function(){});
});
/* o balão da estrela também fala de estrelas */
function falaEstrelas(){if(!gamOn("gamEstrelas")||!docs.length)return null;var S=estrelas(),H=habitos(nowMes()),f=H[3];
  return {tag:"Estrelas",tx:"Faltam "+S.falta+" estrelas para o nível "+(S.nivel+1)+"!"+(!f.ok&&!f.espera?" Fechar o mês já te dá mais 5.":""),h:"feliz"}}

/* ===== Configurações › Conquistas e desafios ===== */
var CF_EXTRA={cnq:"cfCnq"};
function gamForm(){$("gmEst").checked=gamOn("gamEstrelas");$("gmDes").checked=gamOn("gamDesafio");$("gmBri").checked=gamOn("gamBrilho")}
$("cf-cnq").addEventListener("click",function(){cfAba("cnq");gamForm()});
$("canc8h").addEventListener("click",function(){closeCfgTxt()});
[["gmEst","gamEstrelas"],["gmDes","gamDesafio"],["gmBri","gamBrilho"]].forEach(function(x){$(x[0]).addEventListener("change",function(){var p={};p[x[1]]=$(x[0]).checked;perfil=Object.assign({},perfil,p);renderIni();renderGam();salvaPerfil(p).then(function(){toast("Preferência salva")}).catch(function(){})})});

/* ===== retrospectiva: mês ou ano ===== */
var rcModo="mes",rcAno=new Date().getFullYear()-(new Date().getMonth()===0?1:0);
function modoRecap(md){rcModo=md;$("rcModoM").setAttribute("aria-pressed",md==="mes");$("rcModoA").setAttribute("aria-pressed",md==="ano");renderRecap()}
$("rcModoM").addEventListener("click",function(){modoRecap("mes")});
$("rcModoA").addEventListener("click",function(){modoRecap("ano")});
function somaAno(a){var t={recebido:0,gastosPagos:0,invest:0,sobra:0,n:0,gas:[]};for(var i=1;i<=12;i++){var m=a+"-"+pad(i);if(m>nowMes())break;var c=calc(m);t.recebido+=c.recebido;t.gastosPagos+=c.gastosPagos;t.invest+=c.invest;t.sobra+=c.sobra;t.n+=c.n;t.gas=t.gas.concat(c.gas)}return t}
function renderRecapAno(){
  var a=String(rcAno),c=somaAno(a),ca=somaAno(String(rcAno-1)),atual=rcAno===today().getFullYear();
  $("rcT").textContent="Retrospectiva de "+a;$("rcN").disabled=rcAno>=today().getFullYear();
  $("rcG").hidden=false;$("rcDet").hidden=false;$("rcN2").hidden=false;
  var g=$("rcG");g.textContent="";
  [["r1","Entrou",c.recebido,ca.recebido],["r2","Saiu (gastos pagos)",c.gastosPagos,ca.gastosPagos],["r3",c.invest<0?"Investimentos (resgatou mais do que aplicou)":"Investiu (aplicações − resgates)",c.invest,ca.invest],["r4","Lucro",c.sobra,ca.sobra]].forEach(function(x){
    var t=el("div","rct "+x[0]);t.appendChild(el("div","l",x[1]));t.appendChild(el("div","n",money(x[2])));t.appendChild(el("div","d",ca.n?varia(x[2],x[3],String(rcAno-1)):""));g.appendChild(t)});
  var por={};c.gas.forEach(function(d){if(typeof d.valor==="number")por[d.categoria]=(por[d.categoria]||0)+d.valor});
  var top=Object.keys(por).map(function(k){return [k,por[k]]}).sort(function(x,y){return y[1]-x[1]}).slice(0,3),mx=top.length?top[0][1]:1;
  var cb=$("rcCat");cb.textContent="";if(!top.length)cb.appendChild(el("div","vazio","Sem gastos lançados nesse ano."));
  top.forEach(function(x){var r=el("div","fbar");r.appendChild(el("span","nm",x[0]));var tr=el("div","tr"),i=el("i");i.style.width=(x[1]/mx*100)+"%";i.style.background="var(--rec)";tr.appendChild(i);r.appendChild(tr);r.appendChild(el("span","v",money(x[1])));cb.appendChild(r)});
  var kv=$("rcKv");kv.textContent="";
  var porC={};docs.forEach(function(d){if(d.mes.slice(0,4)===a&&ehReceita(d)){var k=clienteDe(d);porC[k]=(porC[k]||0)+d.valor}});
  var cs=Object.keys(porC).sort(function(x,y){return porC[y]-porC[x]});
  kvRow(kv,"Quem mais pagou",cs.length?cs[0]+" ("+money(porC[cs[0]])+")":"Ninguém ainda",!cs.length);
  kvRow(kv,"Clientes que pagaram",String(cs.length),false);
  var dm=allDem().filter(function(d){return d.prazo&&d.prazo.slice(0,4)===a}),ok=dm.filter(function(d){return d.status==="entregue"||d.status==="revisao"}).length;
  kvRow(kv,"Entregas com prazo no ano",dm.length?ok+" entregues de "+dm.length:"Nenhuma",false);
  var f=!c.n?"Não tem nada lançado em "+a+".":(atual?a+" até agora: ":a+" fechou ")+(c.sobra>=0?(atual?"lucro de ":"no positivo, com lucro de ")+money(c.sobra)+"!":(atual?"lucro negativo de ":"no negativo: ")+money(c.sobra)+".")+(top.length?" O que mais pesou foi "+top[0][0]+".":"");
  $("rcFala").textContent="⭐ "+f;
  $("rcN2").textContent=atual?"O ano ainda não terminou: os números contam até o mês atual.":"";
}
