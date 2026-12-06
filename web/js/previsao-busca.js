/* Aurum · Saldo em conta, saldo previsto e busca */
/* ===== Receitas: abas, saldo previsto, busca ===== */
var recVis="mes";
function recAba(w){recVis=w;$("recMes").hidden=w!=="mes";$("recPrev").hidden=w!=="prev";$("recBusca").hidden=w!=="busca";$("recCli").hidden=w!=="cli";$("recNav").style.visibility=w==="mes"?"visible":"hidden";
  ["mes","prev","busca","cli"].forEach(function(k){var b=$("rv-"+k);if(b)b.setAttribute("aria-pressed",k===w)});if(w==="cli")renderFat();if(w==="prev")renderPrev();if(w==="busca")renderBusca()}
$("rv-mes").addEventListener("click",function(){recAba("mes")});
$("rv-prev").addEventListener("click",function(){recAba("prev")});
$("rv-cli").addEventListener("click",function(){recAba("cli")});
function previsao(){
  var ini=initialMes(),temS=typeof conta.saldo==="number",dRef=conta.data||"",saldo=temS?conta.saldo:0,meses=[],semValor=0;
  for(var i=0;i<12;i++){
    var m=shift(ini,i),ent=0,sai=0;
    docs.forEach(function(d){
      if(d.mes!==m)return;
      var conta2=!isPago(d)||(temS&&d.pagoEm&&d.pagoEm>dRef);
      if(!conta2)return;
      if(typeof d.valor!=="number"){semValor++;return}
      if(d.tipo==="entrada")ent+=d.valor;else sai+=d.valor;
    });
    saldo+=ent-sai;meses.push({m:m,ent:ent,sai:sai,saldo:saldo});
  }
  return {meses:meses,temS:temS,semValor:semValor};
}
function renderPrev(){
  if(!$("pvG"))return;
  $("ctN").textContent=typeof conta.saldo==="number"?"Último saldo: "+money(conta.saldo)+(conta.data?" em "+brD(conta.data):""):"Sem saldo informado: a previsão começa do zero.";
  if(document.activeElement!==$("ctSaldo"))$("ctSaldo").value=typeof conta.saldo==="number"?BRL.format(conta.saldo).replace(/R\$\s?/,"").trim():"";
  if(document.activeElement!==$("ctData"))$("ctData").value=conta.data||isoD(today());
  var P=previsao(),g=$("pvG");g.textContent="";
  var mx=0,mn=0;P.meses.forEach(function(x){mx=Math.max(mx,x.saldo);mn=Math.min(mn,x.saldo)});
  /* área do gráfico em px: reserva espaço em cima e embaixo para os valores não encostarem nos meses */
  var H=166,PT=18,PB=18,U=H-PT-PB,amp=(mx-mn)||1;function yv(v){return PT+(mx-v)/amp*U}
  var y0=yv(0),z=el("div","zero");z.style.top=y0+"px";
  /* rótulos seletivos: primeiro mês, o mais alto e o mais apertado (o resto aparece ao tocar na barra) */
  var iMax=0,iMin=0;P.meses.forEach(function(x,k){if(x.saldo>P.meses[iMax].saldo)iMax=k;if(x.saldo<P.meses[iMin].saldo)iMin=k});
  var mostra={0:1};mostra[iMax]=1;mostra[iMin]=1;
  P.meses.forEach(function(x,k){
    var c=el("div","pc"),neg=x.saldo<0,yt=Math.min(yv(x.saldo),y0),yb=Math.max(yv(x.saldo),y0),b=el("div","b"+(neg?" neg":""));
    b.style.top=yt+"px";b.style.height=Math.max(yb-yt,1.5)+"px";
    c.title=label(x.m)+": saldo previsto "+money(x.saldo)+" (entram "+money(x.ent)+", saem "+money(x.sai)+")";
    c.tabIndex=0;c.setAttribute("aria-label",c.title);
    c.appendChild(b);
    var tv=discreto()?"•••":(Math.abs(x.saldo)>=1000?(x.saldo<0?"-":"")+(Math.round(Math.abs(x.saldo)/100)/10)+"k":String(Math.round(x.saldo))).replace(".",",");
    var v=el("span","v"+(neg?" neg":"")+(mostra[k]?"":" opc"),tv);
    v.style.top=neg?(yb+2)+"px":(yt-14)+"px";c.appendChild(v);
    var lt=el("span","m",MES3[+x.m.slice(5)-1]);if(k===0||x.m.slice(5)==="01")lt.appendChild(el("small",null,x.m.slice(0,4)));c.appendChild(lt);g.appendChild(c);
  });
  g.appendChild(z);
  $("pvT").textContent=label(P.meses[0].m)+" a "+label(P.meses[11].m);
  var al=$("pvAl");al.textContent="";var negs=P.meses.filter(function(x){return x.saldo<0});
  if(negs.length){var pior=negs.slice().sort(function(a,b){return a.saldo-b.saldo})[0];
    al.appendChild(el("div","alo",negs.length+(negs.length===1?" mês previsto para fechar negativo: ":" meses previstos para fechar negativos: ")+negs.map(function(x){return label(x.m)}).join(", ")+". O mais apertado é "+label(pior.m)+" ("+money(pior.saldo)+")."))}
  else al.appendChild(el("div","note","Nenhum mês previsto para fechar negativo com o que está lançado hoje."));
  $("pvN").textContent="Cálculo: "+(P.temS?"saldo em conta":"zero")+" + entradas − saídas ainda não pagas de cada mês, acumulando mês a mês. Usa só o que está lançado (séries, parcelas da entrada e do financiamento). Freelas futuros ainda não lançados não entram."+(P.semValor?" "+(P.semValor===1?"1 lançamento sem valor informado ficou de fora.":P.semValor+" lançamentos sem valor informado ficaram de fora."):"");
}
$("ctSalvar").addEventListener("click",function(){
  if(!db){aviso("O banco de dados não está disponível agora.");return}
  var v=parseVal($("ctSaldo").value);if(v===null||isNaN(v)){$("ctN").textContent="Informe o saldo, ex.: 1.250,00.";return}
  var dt=$("ctData").value||isoD(today());
  guard(db.doc("config/conta").set({saldo:v,data:dt})).then(function(){$("ctN").textContent="Saldo salvo."}).catch(function(){});
});
function buscaCats(){
  var s=$("bCat"),v=s.value;s.textContent="";var o=el("option",null,"Todas");o.value="";s.appendChild(o);
  var vis={};CATS_SAI.concat(CATS_ENT).concat(docs.map(function(d){return d.categoria})).forEach(function(c){if(c&&!vis[c]){vis[c]=1;var x=el("option",null,c);x.value=c;s.appendChild(x)}});
  s.value=vis[v]?v:"";
}
function renderBusca(){
  if(!$("bList"))return;buscaCats();
  var t=norm($("bTxt").value),tp=$("bTipo").value,ct=$("bCat").value,st=$("bSt").value,de=$("bDe").value,ate=$("bAte").value;
  if(!(t||tp||ct||st||de||ate)){$("bCard").hidden=true;$("bList").textContent="";$("bTot").textContent="";$("bResumo").textContent="Digite algo ou escolha um filtro pra buscar.";return}
  $("bCard").hidden=false;
  var R=docs.filter(function(d){
    if(tp&&d.tipo!==tp)return false;if(ct&&d.categoria!==ct)return false;
    if(st==="pago"&&!isPago(d))return false;if(st==="pendente"&&isPago(d))return false;if(st==="semvalor"&&typeof d.valor==="number")return false;
    if(de&&d.mes<de)return false;if(ate&&d.mes>ate)return false;
    if(t&&norm(d.descricao+" "+d.categoria).indexOf(t)<0)return false;return true;
  }).sort(function(a,b){return a.mes<b.mes?1:a.mes>b.mes?-1:byDia(a,b)});
  var e=sum(R.filter(function(d){return d.tipo==="entrada"})),s2=sum(R.filter(function(d){return d.tipo==="saida"}));
  var kv=$("bTot");kv.textContent="";
  if(!R.length){$("bResumo").textContent="";$("bList").textContent="";$("bList").appendChild(el("div","vazio",t?"Nenhum lançamento encontrado para “"+$("bTxt").value.trim()+"”"+(tp||ct||st||de||ate?" com esses filtros":"")+".":"Nenhum lançamento encontrado com esses filtros."));return}
  kvRow(kv,"Entradas encontradas",money(e),false);kvRow(kv,"Saídas encontradas",money(s2),false);kvRow(kv,"Diferença",money(e-s2),e-s2<0);
  $("bResumo").textContent=R.length+(R.length===1?" lançamento encontrado":" lançamentos encontrados")+(R.length>200?" (mostrando os 200 mais recentes)":"");
  var L=$("bList");L.textContent="";
  R.slice(0,200).forEach(function(d){L.appendChild(row(d,true))});
}
["bTxt","bTipo","bCat","bSt","bDe","bAte"].forEach(function(id){$(id).addEventListener(id==="bTxt"?"input":"change",renderBusca)});
$("bLimpa").addEventListener("click",function(){["bTxt","bDe","bAte"].forEach(function(id){$(id).value=""});["bTipo","bCat","bSt"].forEach(function(id){$(id).value=""});renderBusca()});
