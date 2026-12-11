/* Aurum · Abas de Receitas e despesas e busca */
/* ===== Receitas: abas e busca ===== */
var recVis="mes";
function recAba(w){recVis=w;$("recMes").hidden=w!=="mes";$("recBusca").hidden=w!=="busca";$("recCli").hidden=w!=="cli";$("recNav").style.visibility=w==="mes"?"visible":"hidden";
  ["mes","busca","cli"].forEach(function(k){var b=$("rv-"+k);if(b)b.setAttribute("aria-pressed",k===w)});if(w==="cli")renderFat();if(w==="busca")renderBusca()}
$("rv-mes").addEventListener("click",function(){recAba("mes")});
$("rv-cli").addEventListener("click",function(){recAba("cli")});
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
