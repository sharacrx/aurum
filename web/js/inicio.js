/* Aurum · Tela de boas-vindas e mascote */
function irPara(h){location.hash=h;route();window.scrollTo(0,0)}
$("logoBtn").addEventListener("click",function(){irPara("inicio")});
$("iniBtn").addEventListener("click",function(){irPara("inicio")});
/* os cartões abrem direto no mês atual (Finanças) e no Cronograma de hoje (Organização) */
$("pFin").addEventListener("click",function(){mes=initialMes();if(typeof recVis!=="undefined"&&recVis!=="mes"&&$("rv-mes"))$("rv-mes").click();irPara("receitas");render()});
$("pOrg").addEventListener("click",function(){if(typeof perRef!=="undefined"){perTipo="semana";perRef=null}if(typeof orgSel!=="undefined")orgSel="home";irPara("organizacao");renderOrg()});
$("mtIni").addEventListener("click",function(){irPara("inicio")});
$("mtFin").addEventListener("click",function(){irPara(ultimaFin||"receitas")});
$("mtOrg").addEventListener("click",function(){irPara(ultimaOrg||"organizacao")});
function resumoDia(){
  var hoje=isoD(today()),mesA=initialMes();
  var boletos=docs.filter(function(d){return d.tipo==="saida"&&!isPago(d)&&d.dia!=null});
  var venc=boletos.filter(function(d){return daysTo(dueDate(d))<0}),prox=boletos.filter(function(d){var n=daysTo(dueDate(d));return n>=0&&n<=3});
  var c=calc(mesA);
  var at=allDem().filter(comigo),hojeL=at.filter(function(d){return d.prazo===hoje}),atr=at.filter(function(d){return d.prazo&&d.prazo<hoje});
  return {venc:venc,prox:prox,c:c,hojeL:hojeL,atr:atr,at:at};
}
var falaI=0,falaTm=null,falaPausa=false,falas=[];
function montaFalas(S){
  var t=today(),F=[];
  var dm=S.hojeL.length?(S.hojeL.length===1?"Tem 1 entrega pra hoje!":"Tem "+S.hojeL.length+" entregas pra hoje!")+(S.atr.length?" E "+S.atr.length+(S.atr.length===1?" ficou pra trás, viu?":" ficaram pra trás, viu?"):" Bora que dá!")
    :S.atr.length?"Hoje tá livre, mas "+(S.atr.length===1?"1 demanda ficou pra trás.":S.atr.length+" demandas ficaram pra trás.")+" Que tal dar uma olhada?":"Nada pra entregar hoje. Dá pra adiantar alguma coisa da semana!";
  if(perfil&&perfil.nascimento&&perfil.nascimento.slice(5)===isoD(t).slice(5))F.push({tag:"Hoje é seu dia",tx:"Parabéns! Que o seu novo ciclo venha cheio de coisas boas. Hoje vale pegar leve, viu?",h:"feliz"});
  F.push({tag:"Demandas",tx:dm,h:S.atr.length?"preoc":S.hojeL.length?"neutro":"feliz"});
  var bl=S.venc.length?(S.venc.length===1?"Opa, 1 boleto já venceu.":"Opa, "+S.venc.length+" boletos já venceram.")+" Paga logo pra não virar bola de neve!":S.prox.length?(S.prox.length===1?"1 boleto vence":S.prox.length+" boletos vencem")+" nos próximos 3 dias. Fica de olho!":"Nenhum boleto apertando por agora. Tranquilo!";
  F.push({tag:"Boletos",tx:bl,h:S.venc.length?"preoc":S.prox.length?"neutro":"feliz"});
  var sb=S.c.n?(S.c.sobra<0?"Em "+MESES[t.getMonth()].toLowerCase()+" o lucro tá negativo: "+money(S.c.sobra)+". Bora segurar os gastos?":"Em "+MESES[t.getMonth()].toLowerCase()+" o lucro está em "+money(S.c.sobra)+". Mandou bem!"):"Ainda não tem nada lançado neste mês. Bora começar?";
  F.push({tag:"Lucro do mês",tx:sb,h:S.c.n&&S.c.sobra<0?"preoc":"feliz"});
  var fe=typeof falaEstrelas==="function"?falaEstrelas():null;if(fe)F.push(fe);
  return F;
}
function mascoteEl(){return document.querySelector("#estrelaW .estrela")}
function mostraFala(i,anima){
  if(!falas.length)return;falaI=(i+falas.length)%falas.length;var f=falas[falaI];
  var tg=$("wTag");tg.textContent=f.tag;tg.className="tg "+f.h;
  var tx=$("wTx");tx.textContent=f.tx;if(anima){tx.classList.remove("fade");void tx.offsetWidth;tx.classList.add("fade")}
  var m=mascoteEl();if(m)m.setAttribute("data-h",f.h);
  var d=$("wDots");[].forEach.call(d.querySelectorAll("button[data-i]"),function(b){b.setAttribute("aria-current",String(+b.dataset.i===falaI))});
}
function dotsFalas(){
  var d=$("wDots");d.textContent="";
  falas.forEach(function(f,i){var b=el("button");b.type="button";b.dataset.i=i;b.setAttribute("aria-label","Recado "+(i+1)+": "+f.tag);b.appendChild(el("i"));b.addEventListener("click",function(){mostraFala(i,true);reinicia()});d.appendChild(b)});

}
function reinicia(){clearInterval(falaTm);if(falaPausa||$("v-inicio").hidden)return;falaTm=setInterval(function(){if(!$("v-inicio").hidden&&!falaPausa)mostraFala(falaI+1,true)},5500)}
$("gatoBtn").addEventListener("click",function(){mostraFala(falaI+1,true);reinicia()});
$("wAnt").addEventListener("click",function(){mostraFala(falaI-1,true);reinicia()});
$("wProx").addEventListener("click",function(){mostraFala(falaI+1,true);reinicia()});
$("wBolha").addEventListener("mouseenter",function(){clearInterval(falaTm)});
$("wBolha").addEventListener("mouseleave",reinicia);
function renderIni(){
  if(!$("wOla"))return;
  var t=today(),hr=new Date().getHours(),nm=(perfil&&perfil.nome)?", "+perfil.nome:"";
  var niver=perfil&&perfil.nascimento&&perfil.nascimento.slice(5)===isoD(t).slice(5);
  $("wOla").textContent=niver?"Feliz aniversário"+nm+"! 🎂":(hr<5?"Ainda acordada":hr<12?"Bom dia":hr<18?"Boa tarde":"Boa noite")+nm+"!";
  $("wData").textContent=["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"][t.getDay()]+", "+t.getDate()+" de "+MESES[t.getMonth()].toLowerCase()+" de "+t.getFullYear();
  var S=resumoDia(),nov=montaFalas(S),mudou=JSON.stringify(nov)!==JSON.stringify(falas);
  if(mudou){falas=nov;dotsFalas();mostraFala(falaI,false)}else mostraFala(falaI,false);
  if(!falaTm&&!falaPausa)reinicia();
  /* cada cartão mostra o mais urgente: o boleto mais apertado e as entregas de hoje */
  var urg=S.venc.concat(S.prox).sort(function(a,b){return dueDate(a)-dueDate(b)})[0],fs=$("pFinS");
  fs.textContent=urg?curto(urg)+" "+quandoVence(daysTo(dueDate(urg)))+(typeof urg.valor==="number"?" · "+money(urg.valor):""):(S.c.n?"Lucro do mês "+money(S.c.sobra):"Sem lançamentos no mês");
  fs.className="ls"+((S.c.n&&S.c.sobra<0)||S.venc.length||urg?" alerta-t":"");
  $("pFinA").textContent="Abre em Receitas e despesas › "+MESES[t.getMonth()].toLowerCase();
  var os=$("pOrgS");os.textContent=S.hojeL.length+(S.hojeL.length===1?" entrega hoje":" entregas hoje")+(S.atr.length?" · "+S.atr.length+(S.atr.length===1?" atrasada":" atrasadas"):"");
  os.className="ls"+(S.atr.length||S.hojeL.length?" alerta-t":"");
}

/* barra de navegação de baixo (celular): reaproveita os ícones que já existem na tela */
(function(){
  function ic(sel){var e=document.querySelector(sel);return e?e.cloneNode(true):null}
  [["bnIni","#iniBtn svg"],["bnFin","#pFin .ico svg"],["bnOrg","#pOrg .ico svg"],["bnBus","#buscaBtn svg"]].forEach(function(x){var s=ic(x[1]),b=$(x[0]);if(s&&b){s.removeAttribute("width");s.removeAttribute("height");s.setAttribute("aria-hidden","true");b.querySelector(".bi").appendChild(s)}});
  $("bnIni").addEventListener("click",function(){irPara("inicio")});
  $("bnFin").addEventListener("click",function(){irPara(ultimaFin||"receitas")});
  $("bnOrg").addEventListener("click",function(){irPara(ultimaOrg||"organizacao")});
  $("bnBus").addEventListener("click",function(){$("buscaBtn").click()});
  marcaBnav();
})();
/* cor da barra do sistema acompanha o tema (claro/escuro) */
function corBarra(){var m=$("themeColor");if(!m)return;var c=getComputedStyle(document.body).backgroundColor||getComputedStyle(document.documentElement).getPropertyValue("--bg");m.setAttribute("content",c.trim()||"#fbf1e8")}
new MutationObserver(corBarra).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
try{matchMedia("(prefers-color-scheme: dark)").addEventListener("change",corBarra)}catch(e){}
corBarra();

/* erro numa janela: o aviso dá uma tremidinha */
document.querySelectorAll(".err").forEach(function(e){new MutationObserver(function(){if(!e.textContent.trim())return;e.classList.remove("tremer");void e.offsetWidth;e.classList.add("tremer")}).observe(e,{childList:true,characterData:true,subtree:true})});
