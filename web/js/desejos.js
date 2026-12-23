/* ===== Lista de desejos (Organização) =====
   desejos_listas/{id}: {nome, grupo, categoria, rotuloPct, ordem}
   desejos/{id}: {lista, nome, ambiente, valor, link, status:"pendente"|"comprado", ordem,
                  compra:{forma:"avista"|"cartao", parcelas, valor, data, lancId}}
   Compra à vista pode virar uma saída paga (lancamentos/des-<id>, com desejoId). Compra no cartão
   não vira saída: a fatura do cartão já entra inteira nas saídas. */
var desListas=[],desItens=[],desProntos=false;
var LISTA_PADRAO={id:"enxoval",nome:"Enxoval",grupo:"Ambiente",categoria:"Enxoval",rotuloPct:"Apartamento mobiliado",ordem:0};
var desSel=(function(){try{return localStorage.getItem("aurum-desejos-lista")||"enxoval"}catch(e){return "enxoval"}})();
var desFiltro={status:"",grupo:""},desPendente=false;

function listasDes(){
  var L=desListas.slice();if(!L.some(function(x){return x.id==="enxoval"}))L.unshift(LISTA_PADRAO);
  return L.sort(function(a,b){return (a.ordem||0)-(b.ordem||0)||String(a.nome).localeCompare(String(b.nome),"pt-BR")});
}
function listaAtual(){var L=listasDes();return L.filter(function(x){return x.id===desSel})[0]||L[0]}
function itensDe(id){return desItens.filter(function(x){return (x.lista||"enxoval")===id}).sort(function(a,b){return (a.ordem||0)-(b.ordem||0)})}
function lancDe(x){var id=x.compra&&x.compra.lancId;return id?docs.filter(function(d){return d.id===id})[0]:null}
function valorPago(x){var l=lancDe(x);if(l&&typeof l.valor==="number")return l.valor;if(x.compra&&typeof x.compra.valor==="number")return x.compra.valor;return num(x.valor)}
function comprado(x){return x.status==="comprado"}
function resumoDes(itens){
  var est=0,com=0,fal=0,estCom=0,nc=0;
  itens.forEach(function(x){est+=num(x.valor);if(comprado(x)){com+=valorPago(x);estCom+=num(x.valor)||valorPago(x);nc++}else fal+=num(x.valor)});
  var base=itens.reduce(function(t,x){return t+(num(x.valor)||(comprado(x)?valorPago(x):0))},0);
  return {total:com+fal,est:est,com:com,fal:fal,pct:base?estCom/base:0,n:itens.length,nc:nc};
}
function gruposDe(itens){var o=[],v={};itens.forEach(function(x){var g=x.ambiente||"Sem "+(listaAtual().grupo||"grupo").toLowerCase();if(!v[g]){v[g]=1;o.push(g)}});return o}

/* ---------- diagnóstico: dá para comprar agora? ----------
   Conta (primeiro os números, depois a conclusão):
   disponível = lucro do mês já separando as contas a pagar (o que já entrou − todos os gastos do mês − investido pago)
              − o que falta para investir 20% da renda (regra 50/30/20)
              − 10% da renda como folga para imprevistos */
function diagDesejos(listaId){
  var m=nowMes(),s=calc(m),renda=s.renda;
  if(!renda)return {sem:true};
  var faltaInv=Math.max(0,renda*0.2-s.invest),folga=renda*0.1;
  var disp=s.sobraComprometida-faltaInv-folga,dispPrev=s.sobraPrev-faltaInv-folga;
  var pend=(listaId?itensDe(listaId):desItens).filter(function(x){return !comprado(x)&&num(x.valor)>0}).sort(function(a,b){return num(a.valor)-num(b.valor)});
  var cabem=[],acc=0;pend.forEach(function(x){if(acc+num(x.valor)<=disp+0.004){cabem.push(x);acc+=num(x.valor)}});
  var med=0,nm=0;for(var i=1;i<=3;i++){var c=calc(shift(m,-i));if(c.n){med+=c.sobra;nm++}}med=nm?med/nm:0;
  var prox=pend.filter(function(x){return cabem.indexOf(x)<0})[0]||null;
  return {renda:renda,lucro:s.sobraComprometida,lucroPrev:s.sobraPrev,faltaInv:faltaInv,folga:folga,disp:disp,dispPrev:dispPrev,cabem:cabem,soma:acc,prox:prox,media:med,nMeses:nm,pend:pend.length};
}
function renderDiag(L){
  var b=$("dDiag");b.textContent="";var d=diagDesejos(L.id);
  if(d.sem){b.appendChild(el("p","vazio","Lance a renda deste mês em Receitas e despesas para ver se dá para comprar algo."));return}
  if(!d.pend){b.appendChild(el("p","vazio","Nada pendente com valor nesta lista."));return}
  var t=el("div","dconta");
  [["Lucro do mês, já separando as contas a pagar",d.lucro,""],["Reservar para investir 20% da renda",-d.faltaInv,d.faltaInv?"":"já investido"],["Folga para imprevistos (10% da renda)",-d.folga,""]].forEach(function(r){
    var l=el("div","dl");l.appendChild(el("span",null,r[0]+(r[2]?" ("+r[2]+")":"")));l.appendChild(el("b",null,money(r[1])));t.appendChild(l)});
  var tl=el("div","dl tot");tl.appendChild(el("span",null,"Disponível para compras à vista"));tl.appendChild(el("b",null,money(Math.max(0,d.disp))));t.appendChild(tl);
  b.appendChild(t);
  var v=el("div","dver "+(d.cabem.length?"ok":"esp"));
  if(d.cabem.length){
    v.appendChild(el("b",null,"Dá para comprar à vista sem apertar o mês"));
    var ul=el("ul");d.cabem.slice(0,6).forEach(function(x){ul.appendChild(el("li",null,x.nome+" · "+money(num(x.valor))))});v.appendChild(ul);
    if(d.cabem.length>6)v.appendChild(el("p","note","E mais "+plural(d.cabem.length-6,"item pequeno","itens pequenos")+"."));
    v.appendChild(el("p","note","Juntos somam "+money(d.soma)+". A lista começa pelos mais baratos: troque por um item maior se ele for mais urgente, desde que caiba no disponível."));
  }else{
    v.appendChild(el("b",null,"Melhor aguardar o próximo mês"));
    v.appendChild(el("p",null,d.disp<=0?"Depois de separar o investimento e a folga, o lucro deste mês não cobre nenhuma compra sem desequilibrar as contas.":"O disponível ("+money(d.disp)+") ainda não cobre o item mais barato da lista."));
    if(d.dispPrev>0&&d.dispPrev>d.disp+0.004)v.appendChild(el("p","note","Se entrar o que falta receber neste mês, o disponível sobe para "+money(d.dispPrev)+"."));
  }
  if(d.prox){
    var vp=num(d.prox.valor),livre=d.media-d.renda*0.3;
    var p=el("p","note");
    if(d.nMeses&&d.media>0){var mm=Math.max(1,Math.ceil(vp/Math.max(d.media*0.5,1)));p.textContent="Próximo da lista: "+d.prox.nome+" ("+money(vp)+"). Separando metade do lucro médio dos últimos meses ("+money(d.media)+"), junta em cerca de "+plural(mm,"mês","meses")+"."}
    else p.textContent="Próximo da lista: "+d.prox.nome+" ("+money(vp)+"). Com o lucro dos últimos meses ainda não dá para juntar esse valor: vale esperar uma entrada extra.";
    v.appendChild(p);
    if(vp>=1000){var n10=10;v.appendChild(el("p","note","Se pensar em parcelar no cartão: "+money(vp)+" em "+n10+"x são "+money(vp/n10)+" por mês nas próximas faturas, somando com o resto do cartão."))}
  }
  b.appendChild(v);
}

/* ---------- desenho ---------- */
function renderDesejos(){
  if(!$("v-desejos")||$("v-desejos").hidden)return;
  /* só espera quando há um campo sendo digitado; um botão com foco não segura a tela */
  var fo=document.activeElement;if(fo&&/^(INPUT|SELECT|TEXTAREA)$/.test(fo.tagName)&&$("dTab").contains(fo)){desPendente=true;return}
  desPendente=false;
  var L=listaAtual(),its=itensDe(L.id),r=resumoDes(its);
  /* abas das listas + botão de nova lista */
  var tb=$("dTabs");tb.textContent="";
  listasDes().forEach(function(x){var b=el("button","stab",x.nome);b.type="button";b.setAttribute("aria-pressed",String(x.id===L.id));b.addEventListener("click",function(){desSel=x.id;try{localStorage.setItem("aurum-desejos-lista",x.id)}catch(e){}desFiltro={status:"",grupo:""};renderDesejos()});defMenu(b,function(){return {titulo:x.nome,itens:[{t:"Abrir",fn:function(){b.click()}},{t:"Editar lista",fn:function(){openLista(x)}},{t:"+ Item em "+x.nome,fn:function(){if(x.id!==desSel)b.click();openItem(null)}}]}});tb.appendChild(b)});
  var mais=el("button","stab tabmais","+");mais.type="button";mais.title="Nova lista";mais.setAttribute("aria-label","Nova lista");mais.addEventListener("click",function(){openLista(null)});tb.appendChild(mais);
  /* cartões */
  $("dTot").textContent=money(r.total);$("dTotN").textContent=plural(r.n,"item","itens")+(Math.abs(r.total-r.est)>0.004?" · estimativa inicial "+money(r.est):"");
  $("dCom").textContent=money(r.com);$("dComN").textContent=plural(r.nc,"item comprado","itens comprados");
  $("dFal").textContent=money(r.fal);$("dFalN").textContent=plural(r.n-r.nc,"item","itens")+" para comprar";
  $("dPctL").textContent=L.rotuloPct||"Lista concluída";
  var a=$("dAnel"),pc=Math.round(r.pct*1000)/10;a.style.setProperty("--p",(r.pct*100)+"%");a.textContent="";a.appendChild(el("b",null,PCT.format(r.pct)));
  a.setAttribute("aria-label",(L.rotuloPct||"Concluído")+": "+PCT.format(r.pct));
  $("dPctN").textContent=r.n?"Pelo valor estimado dos itens comprados ("+r.nc+" de "+r.n+")":"Sem itens ainda";
  /* gráfico por grupo: barra dividida em comprado e falta */
  $("dGrT").textContent="Por "+(L.grupo||"grupo").toLowerCase();
  var g=$("dGr");g.textContent="";var gs=gruposDe(its);
  var tots=gs.map(function(k){var I=its.filter(function(x){return (x.ambiente||"Sem "+(L.grupo||"grupo").toLowerCase())===k}),rr=resumoDes(I);return {k:k,com:rr.com,fal:rr.fal,t:rr.com+rr.fal}});
  var mx=Math.max.apply(null,tots.map(function(x){return x.t}).concat([1]));
  if(!tots.length)g.appendChild(el("p","vazio","Sem itens nesta lista. Toque em + Item para começar."));
  tots.forEach(function(x){
    var row=el("div","dgrr");row.title=x.k+": "+money(x.com)+" comprado de "+money(x.t);
    row.appendChild(el("span","gn",x.k));
    var tr=el("div","gt2"),w=x.t/mx*100;
    var c1=el("i","c");c1.style.width=(x.t?x.com/x.t*w:0)+"%";var c2=el("i","f");c2.style.width=(x.t?x.fal/x.t*w:0)+"%";tr.appendChild(c1);tr.appendChild(c2);row.appendChild(tr);
    var v=el("span","gv");v.appendChild(el("b",null,money(x.t)));if(x.com)v.appendChild(document.createTextNode(" · "+PCT.format(x.com/x.t)+" comprado"));row.appendChild(v);g.appendChild(row);
  });
  renderDiag(L);
  /* filtros */
  $("dFAmbL").textContent=L.grupo||"Grupo";var fa=$("dFAmb");fa.textContent="";var o0=el("option",null,(L.grupo||"Grupo")+": tudo");o0.value="";fa.appendChild(o0);
  gs.forEach(function(k){var o=el("option",null,k);o.value=k;fa.appendChild(o)});fa.value=desFiltro.grupo;$("dFStatus").value=desFiltro.status;
  $("diAmbL").textContent=L.grupo||"Grupo";var dl=$("diAmbList");dl.textContent="";gs.forEach(function(k){var o=el("option");o.value=k;dl.appendChild(o)});
  renderTabela(L,its);
}
function renderTabela(L,its){
  var t=$("dTab");t.textContent="";
  var hd=el("div","dr dh");hd.setAttribute("role","row");["Produto",L.grupo||"Grupo","Valor aproximado","Status",""].forEach(function(h){var c=el("span",null,h);c.setAttribute("role","columnheader");hd.appendChild(c)});t.appendChild(hd);
  var vis=its.filter(function(x){return (!desFiltro.status||(desFiltro.status==="comprado")===comprado(x))&&(!desFiltro.grupo||(x.ambiente||"")===desFiltro.grupo||(!x.ambiente&&desFiltro.grupo.indexOf("Sem ")===0))});
  if(!vis.length){t.appendChild(el("p","vazio",its.length?"Nenhum item com esse filtro.":"Sem itens. Toque em + Item ou cole a lista pelo Claude (Configurações › Integrações)."));return}
  gruposDe(vis).forEach(function(gk){
    var I=vis.filter(function(x){return (x.ambiente||"Sem "+(L.grupo||"grupo").toLowerCase())===gk}),rr=resumoDes(I);
    var gh=el("div","dg");gh.appendChild(el("b",null,gk));gh.appendChild(el("span","note",plural(I.length,"item","itens")+" · "+money(rr.total)+(rr.com?" · "+money(rr.com)+" comprado":"")));t.appendChild(gh);
    defMenu(gh,function(){var sem=!I.some(function(x){return x.ambiente});return {titulo:gk,itens:[{t:"+ Item em "+gk,fn:function(){openItem(null,sem?"":gk)}},!sem&&{t:"Renomear "+gk,fn:function(){pedeTexto("Renomear "+gk,gk,function(n){guard(Promise.all(its.filter(function(x){return x.ambiente===gk}).map(function(x){return db.doc("desejos/"+x.id).update({ambiente:n})}))).then(function(){toast("Nome salvo")}).catch(function(){})})}}]}});
    I.forEach(function(x){t.appendChild(linhaItem(x,L))});
    /* + no fim de cada grupo: novo item já nesse ambiente, sem voltar ao topo */
    var semG=gk.indexOf("Sem ")===0&&!I.some(function(x){return x.ambiente}),ad=el("button","dadd","+ Adicionar em "+gk);ad.type="button";
    ad.setAttribute("aria-label","Adicionar item em "+gk);ad.addEventListener("click",function(){openItem(null,semG?"":gk)});t.appendChild(ad);
  });
}
function fmtVal(v){return v?v.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}):""}
function campo(x,k,tipo,rot){
  var i=el("input","dc");i.value=k==="valor"?fmtVal(num(x.valor)):(x[k]||"");i.setAttribute("aria-label",rot+" de "+(x.nome||"item"));
  if(tipo==="val")i.inputMode="decimal";if(k==="ambiente")i.setAttribute("list","diAmbList");
  i.addEventListener("change",function(){
    var v=i.value.trim(),up={};
    if(k==="valor"){var n=parseVal(v);if(v&&(n===null||isNaN(n))){toast("Use o formato 1.234,56","erro");i.value=fmtVal(num(x.valor));return}up.valor=n||0}
    else if(k==="nome"){if(!v){i.value=x.nome;return}up.nome=v}else up[k]=v;
    guard(db.doc("desejos/"+x.id).update(up)).then(function(){i.classList.add("salvo");setTimeout(function(){i.classList.remove("salvo")},900)}).catch(function(){});
  });
  i.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();i.blur()}});
  return i;
}
function linhaItem(x,L){
  var r=el("div","dr"+(comprado(x)?" ok":""));r.setAttribute("role","row");
  defMenu(r,function(){return {titulo:x.nome,itens:[{t:"Editar item",fn:function(){openItem(x)}},{t:comprado(x)?"Editar compra":"Marcar como comprado",fn:function(){openCompra(x)}},x.link&&/^https?:\/\//i.test(x.link)&&{t:"Abrir link",fn:function(){window.open(x.link,"_blank","noopener")}},{sep:true},{t:"Excluir item",perigo:true,fn:function(){excluir([{path:"desejos/"+x.id,data:semId(x)}],"Item “"+x.nome+"” excluído").catch(function(){})}}]}});
  var c1=el("span","dn");c1.setAttribute("role","cell");c1.appendChild(campo(x,"nome","txt","Produto"));
  if(x.link&&/^https?:\/\//i.test(x.link)){var a=el("a","dlink","↗");a.href=x.link;a.target="_blank";a.rel="noopener";a.title="Abrir opção";a.setAttribute("aria-label","Abrir link de "+x.nome);c1.appendChild(a)}
  r.appendChild(c1);
  var c2=el("span","da");c2.setAttribute("role","cell");c2.appendChild(campo(x,"ambiente","txt",L.grupo||"Grupo"));r.appendChild(c2);
  var c3=el("span","dv");c3.setAttribute("role","cell");c3.appendChild(campo(x,"valor","val","Valor aproximado"));r.appendChild(c3);
  var c4=el("span","ds");c4.setAttribute("role","cell");var sb=el("button","dst "+(comprado(x)?"ok":"pend"));sb.type="button";
  if(comprado(x)){var cp=x.compra||{};sb.textContent="Comprado ✓";sb.title=money(valorPago(x))+(cp.forma==="cartao"?" no cartão"+(cp.parcelas>1?" em "+cp.parcelas+"x":""):cp.forma==="avista"?" à vista":"")+(cp.data?" em "+cp.data.split("-").reverse().join("/"):"");
    c4.appendChild(sb);c4.appendChild(el("span","dsn",(cp.forma==="cartao"?"Cartão"+(cp.parcelas>1?" "+cp.parcelas+"x":""):"À vista")+" · "+money(valorPago(x))))}
  else{sb.textContent="Falta comprar";c4.appendChild(sb)}
  sb.setAttribute("aria-label",(comprado(x)?"Comprado. Editar compra de ":"Marcar como comprado: ")+x.nome);
  sb.addEventListener("click",function(){openCompra(x)});r.appendChild(c4);
  var c5=el("span","de");c5.setAttribute("role","cell");var eb=el("button","ic sm","⋯");eb.type="button";eb.title="Editar item";eb.setAttribute("aria-label","Editar "+x.nome);eb.addEventListener("click",function(){openItem(x)});c5.appendChild(eb);r.appendChild(c5);
  return r;
}
$("dTab").addEventListener("focusout",function(){setTimeout(function(){if(desPendente&&!$("dTab").contains(document.activeElement))renderDesejos()},0)});
$("dFStatus").addEventListener("change",function(){desFiltro.status=$("dFStatus").value;renderDesejos()});
$("dFAmb").addEventListener("change",function(){desFiltro.grupo=$("dFAmb").value;renderDesejos()});

/* ---------- item ---------- */
var desItemEd=null;
/* "Sem ambiente" no filtro é só o nome do grupo vazio, não um ambiente */
function grupoFiltrado(){var g=desFiltro.grupo||"";return g.indexOf("Sem ")===0&&!itensDe(listaAtual().id).some(function(x){return x.ambiente===g})?"":g}
function openItem(x,grupo){
  desItemEd=x||null;$("errD1").textContent="";$("dtD1").textContent=x?"Editar item":"Novo item";
  $("diNome").value=x?x.nome:"";$("diAmb").value=x?(x.ambiente||""):(grupo!=null?grupo:grupoFiltrado());$("diVal").value=x&&num(x.valor)?num(x.valor).toFixed(2).replace(".",","):"";$("diLink").value=x&&x.link||"";
  if(!x&&grupo)$("dtD1").textContent="Novo item em "+grupo;
  $("delD1").hidden=!x;$("delD1").textContent="Excluir";$("delD1").dataset.sure="";$("ovD1").hidden=false;$("diNome").focus();
}
function closeItem(){$("ovD1").hidden=true;desItemEd=null}
$("dNovoItem").addEventListener("click",function(){openItem(null)});
$("cancD1").addEventListener("click",closeItem);
$("formD1").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("errD1").textContent="O banco de dados não está disponível agora.";return}
  var n=$("diNome").value.trim(),v=parseVal($("diVal").value),lk=$("diLink").value.trim();
  if(!n){$("errD1").textContent="Escreva o nome do produto.";return}
  if(v!==null&&isNaN(v)){$("errD1").textContent="Use o formato 1.234,56 no valor.";return}
  if(lk&&!/^https?:\/\//i.test(lk)){$("errD1").textContent="O link precisa começar com https://";return}
  var L=listaAtual(),o={nome:n,ambiente:$("diAmb").value.trim(),valor:v||0,link:lk},ed=!!desItemEd;
  var p=ed?db.doc("desejos/"+desItemEd.id).update(o):db.collection("desejos").add(Object.assign({lista:L.id,status:"pendente",ordem:itensDe(L.id).reduce(function(m,x){return Math.max(m,x.ordem||0)},0)+1},o));
  $("salvarD1").disabled=true;
  guard(p).then(function(){closeItem();toast(ed?"Item atualizado":"Item adicionado")}).catch(function(){}).then(function(){$("salvarD1").disabled=false});
});
$("delD1").addEventListener("click",function(){
  if(!desItemEd||!db)return;var b=$("delD1");
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent=lancDe(desItemEd)?"Excluir (a saída lançada continua)":"Confirmar exclusão";return}
  var x=desItemEd;excluir([{path:"desejos/"+x.id,data:semId(x)}],"Item “"+x.nome+"” excluído",closeItem).catch(function(){});
});

/* ---------- compra ---------- */
var desCompraEd=null;
function formaSel(){var r=document.querySelector('input[name="dcForma"]:checked');return r?r.value:"avista"}
function categoriaCompra(L){return (L.categoria||"").trim()||"Lista de desejos"}
function notaCompra(){
  var f=formaSel(),v=parseVal($("dcVal").value),p=parseInt($("dcParc").value,10)||1,L=listaAtual();
  $("dcParcL").hidden=f!=="cartao";$("dcLancaL").hidden=f!=="avista";
  var n=$("dcNota"),d=$("dcData").value;
  if(f==="cartao")n.textContent="Não entra nas saídas do mês: a compra vai para a fatura do cartão, que você já lança inteira."+(v&&p>1?" Cada parcela: "+money(v/p)+" por "+plural(p,"mês","meses")+".":"");
  else if($("dcLanca").checked)n.textContent="Entra como saída paga de "+money(v||0)+(d?" em "+label(d.slice(0,7)):"")+", categoria "+categoriaCompra(L)+".";
  else n.textContent="Não entra nas saídas: deixe desmarcado só se você já lançou essa compra.";
}
function openCompra(x){
  desCompraEd=x;var cp=x.compra||{},ja=comprado(x);$("errD2").textContent="";
  $("dtD2").textContent=ja?"Compra de "+x.nome:"Marcar como comprado";
  $("dcItem").textContent=x.nome+(num(x.valor)?" · estimado em "+money(num(x.valor)):"");
  $("dcVal").value=(ja?valorPago(x):num(x.valor))?(ja?valorPago(x):num(x.valor)).toFixed(2).replace(".",","):"";
  $("dcData").value=cp.data||isoHoje();
  var s=$("dcParc");if(!s.options.length)for(var i=1;i<=24;i++){var o=el("option",null,i===1?"1x (sem parcelar)":i+"x");o.value=String(i);s.appendChild(o)}
  s.value=String(cp.parcelas||1);
  document.querySelectorAll('input[name="dcForma"]').forEach(function(r){r.checked=r.value===(cp.forma||"avista")});
  $("dcLanca").checked=ja?!!cp.lancId:true;
  $("desfazD2").hidden=!ja;$("desfazD2").dataset.sure="";$("desfazD2").textContent="Voltar para “falta comprar”";
  $("salvarD2").textContent=ja?"Salvar":"Confirmar compra";
  notaCompra();$("ovD2").hidden=false;$("dcVal").focus();
}
function closeCompra(){$("ovD2").hidden=true;desCompraEd=null}
["dcVal","dcData","dcParc","dcLanca"].forEach(function(id){$(id).addEventListener("input",notaCompra);$(id).addEventListener("change",notaCompra)});
document.querySelectorAll('input[name="dcForma"]').forEach(function(r){r.addEventListener("change",notaCompra)});
$("cancD2").addEventListener("click",closeCompra);
function garanteCategoria(c){
  if(CATS_SAI.indexOf(c)>-1)return Promise.resolve();
  var ns=CATS_SAI.slice();ns.splice(Math.max(0,ns.length-1),0,c);CATS_SAI=ns;
  return db.doc("config/categorias").set({saida:ns,entrada:CATS_ENT});
}
$("formD2").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db||!desCompraEd)return;
  var x=desCompraEd,L=listaAtual(),v=parseVal($("dcVal").value),d=$("dcData").value,f=formaSel(),p=f==="cartao"?(parseInt($("dcParc").value,10)||1):1;
  if(v===null||isNaN(v)||v<=0){$("errD2").textContent="Informe quanto custou, no formato 1.234,56.";return}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)){$("errD2").textContent="Escolha a data da compra.";return}
  var lanca=f==="avista"&&$("dcLanca").checked,antes=x.compra&&x.compra.lancId,lid=antes||("des-"+x.id),cat=categoriaCompra(L);
  var compra={forma:f,parcelas:p,valor:v,data:d,lancId:lanca?lid:""};
  var jobs=[];
  if(lanca)jobs.push(garanteCategoria(cat).then(function(){return db.doc("lancamentos/"+lid).set({tipo:"saida",descricao:x.nome,valor:v,categoria:cat,mes:d.slice(0,7),dia:+d.slice(8,10),status:"pago",pagoEm:d,fixo:false,desejoId:x.id,lista:L.id})}));
  else if(antes&&docs.some(function(q){return q.id===antes}))jobs.push(db.doc("lancamentos/"+antes).delete());
  jobs.push(db.doc("desejos/"+x.id).update({status:"comprado",compra:compra}));
  $("salvarD2").disabled=true;
  guard(Promise.all(jobs)).then(function(){closeCompra();som("concluir");toast(lanca?"Comprado · saída lançada em "+label(d.slice(0,7)):f==="cartao"?"Comprado no cartão"+(p>1?" em "+p+"x":""):"Marcado como comprado")}).catch(function(){}).then(function(){$("salvarD2").disabled=false});
});
$("desfazD2").addEventListener("click",function(){
  if(!desCompraEd||!db)return;var b=$("desfazD2");
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent=lancDe(desCompraEd)?"Confirmar (apaga a saída lançada)":"Confirmar";return}
  var x=desCompraEd,l=lancDe(x),jobs=[db.doc("desejos/"+x.id).update({status:"pendente",compra:null})];
  if(l)jobs.push(db.doc("lancamentos/"+l.id).delete());
  guard(Promise.all(jobs)).then(function(){closeCompra();toast("Voltou para “falta comprar”")}).catch(function(){});
});

/* ---------- listas ---------- */
var desListaEd=null;
function openLista(x){
  desListaEd=x||null;$("errD3").textContent="";$("dtD3").textContent=x?"Editar lista":"Nova lista";
  $("dlNome").value=x?x.nome:"";$("dlGrupo").value=x?(x.grupo||""):"Categoria";$("dlCat").value=x?(x.categoria||""):"";$("dlPct").value=x?(x.rotuloPct||""):"Lista concluída";
  var dl=$("dlCatList");dl.textContent="";CATS_SAI.forEach(function(c){var o=el("option");o.value=c;dl.appendChild(o)});
  $("delD3").hidden=!x||x.id==="enxoval";$("delD3").textContent="Excluir lista";$("delD3").dataset.sure="";$("ovD3").hidden=false;$("dlNome").focus();
}
function closeLista(){$("ovD3").hidden=true;desListaEd=null}
$("dEdLista").addEventListener("click",function(){openLista(listaAtual())});
$("cancD3").addEventListener("click",closeLista);
$("formD3").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db)return;var n=$("dlNome").value.trim();if(!n){$("errD3").textContent="Dê um nome para a lista.";return}
  if(listasDes().some(function(x){return norm(x.nome)===norm(n)&&(!desListaEd||x.id!==desListaEd.id)})){$("errD3").textContent="Já existe uma lista com esse nome.";return}
  var o={nome:n,grupo:$("dlGrupo").value.trim()||"Categoria",categoria:$("dlCat").value.trim()||n,rotuloPct:$("dlPct").value.trim()||"Lista concluída"},ed=!!desListaEd;
  var id=ed?desListaEd.id:("l"+Date.now().toString(36));
  if(!ed)o.ordem=listasDes().reduce(function(m,x){return Math.max(m,x.ordem||0)},0)+1;else o.ordem=desListaEd.ordem||0;
  $("salvarD3").disabled=true;
  guard(db.doc("desejos_listas/"+id).set(o)).then(function(){desSel=id;try{localStorage.setItem("aurum-desejos-lista",id)}catch(e){}closeLista();renderDesejos();toast(ed?"Lista atualizada":"Lista criada")}).catch(function(){}).then(function(){$("salvarD3").disabled=false});
});
$("delD3").addEventListener("click",function(){
  if(!desListaEd||!db||desListaEd.id==="enxoval")return;var b=$("delD3"),x=desListaEd,I=itensDe(x.id);
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent=I.length?"Excluir a lista e "+plural(I.length,"item","itens")+"?":"Confirmar exclusão";return}
  var it=[{path:"desejos_listas/"+x.id,data:semId(x)}].concat(I.map(function(y){return {path:"desejos/"+y.id,data:semId(y)}}));
  excluir(it,"Lista “"+x.nome+"” excluída",function(){desSel="enxoval";closeLista();renderDesejos()}).catch(function(){});
});


/* ===== voltar ao topo (todas as telas, menos a de boas-vindas) ===== */
(function(){
  var b=$("topoBtn");if(!b)return;var vis=false;
  function atualiza(){
    var quer=window.scrollY>480&&document.body.dataset.view!=="inicio";
    if(quer===vis)return;vis=quer;
    if(quer){b.hidden=false;void b.offsetWidth;b.classList.add("on")}else{b.classList.remove("on");setTimeout(function(){if(!vis)b.hidden=true},220)}
  }
  window.addEventListener("scroll",atualiza,{passive:true});window.addEventListener("hashchange",function(){setTimeout(atualiza,0)});
  b.addEventListener("click",function(){
    var suave=!document.body.classList.contains("semAnim");window.scrollTo({top:0,behavior:suave?"smooth":"auto"});
    var alvo=document.querySelector(".view:not([hidden]) h2, .view:not([hidden]) .stab");setTimeout(function(){var t=document.querySelector(".wrap > .top .tab[aria-current=page]")||alvo;if(t&&t.focus)t.focus({preventScroll:true})},suave?450:0);
  });
  window.AurumTopo=atualiza;
})();
