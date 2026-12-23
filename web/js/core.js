/* Aurum · Utilitários, cálculos do mês, lista de lançamentos e rotas */
var CATS_FIX={saida:["Investimento","Apartamento","Outros"],entrada:["Investimentos","Outros"]};
var CATS_SAI=["Gasto Fixo","Estudos","Lazer","Alimentação","Celular","Cartão","Apartamento","Investimento","Outros"];
var CATS_ENT=["Cliente Fixo","PE no Campus","Freela","Investimentos","Outros"];
var MESES=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
var BRL=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
var PCT=new Intl.NumberFormat("pt-BR",{style:"percent",maximumFractionDigits:1});
var $=function(id){return document.getElementById(id)};
/* docsTodos = tudo o que está guardado; docs = o que o app usa (sem as cobranças encerradas de um imóvel quitado) */
var docsTodos=[];
var db=null, docs=[], mes="", editing=null, tipo="saida", ready=false;

function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function discreto(){return typeof perfil!=="undefined"&&perfil&&!!perfil.discreto}
/* centavos arredondados e sem "zero negativo": restos de conta como -0,0000001 não viram "−R$ 0,00" */
function cent(v){return Math.round(v*100)/100||0}
function money(v){v=cent(v);return discreto()?"R$ •••":BRL.format(v).replace(/^-/,"\u2212")}  /* sinal de menos tipográfico: não quebra a linha entre "−" e "R$" */
function num2(v){v=cent(v);return discreto()?"•••":BRL.format(v).replace(/R\$\s?/,"")}
function initialMes(){var n=new Date();var k=n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0");return k}
function shift(k,d){var p=k.split("-").map(Number);var dt=new Date(p[0],p[1]-1+d,1);return dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0")}
function label(k){var p=k.split("-").map(Number);return MESES[p[1]-1]+" "+p[0]}
function parseVal(s){s=String(s||"").replace(/R\$|\s/g,"");if(!s)return null;if(s.indexOf(",")>-1)s=s.replace(/\./g,"").replace(",",".");else if(/^[1-9]\d{0,2}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");var n=Number(s);return isFinite(n)&&n>=0?Math.round(n*100)/100:NaN}
function sum(a){return a.reduce(function(t,x){return t+(typeof x.valor==="number"?x.valor:0)},0)}
function of(m){return docs.filter(function(d){return d.mes===m})}
/* entrada na categoria Investimentos: provento (rendimento, dividendo, JCP) ou resgate.
   Desde a v1.3 a escolha fica gravada no lançamento (natureza); os antigos são lidos pela descrição. */
var RE_PROVENTO=/provento|rendiment|jcp|dividend|juros sobre/i;
function ehProvento(d){if(!d||d.tipo!=="entrada"||d.categoria!=="Investimentos")return false;if(d.natureza==="provento")return true;if(d.natureza==="resgate")return false;return RE_PROVENTO.test(d.descricao||"")}
function calc(m){
  var l=of(m),ent=l.filter(function(d){return d.tipo==="entrada"}),sai=l.filter(function(d){return d.tipo==="saida"});
  var inv=sai.filter(function(d){return d.categoria==="Investimento"}),gas=sai.filter(function(d){return d.categoria!=="Investimento"});
  /* proventos (rendimentos, dividendos, JCP) caem na conta: contam como entrada e somam no Lucro.
     Só os resgates descontam do investimento do mês. */
  var rec=ent.filter(function(d){return d.categoria!=="Investimentos"||ehProvento(d)}),ret=ent.filter(function(d){return d.categoria==="Investimentos"&&!ehProvento(d)});
  var pg=function(d){return d.status==="pago"};
  /* investimento líquido só conta o que já foi pago (aplicado) e recebido (resgatado/provento) */
  var renda=sum(rec),gastos=sum(gas),investPrev=sum(inv)-sum(ret),invest=sum(inv.filter(pg))-sum(ret.filter(pg)),recebido=sum(rec.filter(pg)),gastosPagos=sum(gas.filter(pg));
  /* sobra (Lucro do mês) = só o que já foi marcado como Recebido, menos só o que já foi marcado como Pago.
     Cada clique em "Receber" ou "Pagar" muda o valor na hora.
     sobraComprometida = o que já entrou menos tudo que sai no mês (pago ou ainda a pagar): conta mais cautelosa,
     usada para dizer se dá para comprar algo da lista de desejos.
     sobraPrev = como o mês fecha se tudo que está previsto entrar e sair acontecer. */
  var prov=sum(ent.filter(function(d){return pg(d)&&d.categoria==="Investimentos"&&ehProvento(d)}));
  return {prov:prov,ent:ent,sai:sai,gas:gas,renda:renda,gastos:gastos,gastosPagos:gastosPagos,invest:invest,sobra:cent(recebido-gastosPagos-invest),sobraComprometida:recebido-gastos-invest,sobraPrev:renda-gastos-investPrev,investPrev:investPrev,n:l.length,
    recebido:recebido,pago:sum(sai.filter(function(d){return d.status==="pago"})),
    abertos:sai.concat(ent).filter(function(d){return d.valor==null}).length};
}
function byDia(a,b){var x=a.dia==null?99:a.dia,y=b.dia==null?99:b.dia;return x-y||String(a.descricao).localeCompare(String(b.descricao),"pt-BR")}

function row(d,full){
  var r=el("div","row"+(d.status==="pago"?" done":""));
  var c=el("button","chk",d.tipo==="entrada"?(d.status==="pago"?"Recebido ✓":"Receber"):(d.status==="pago"?"Pago ✓":"Pagar"));c.type="button";c.setAttribute("aria-pressed",d.status==="pago");
  c.setAttribute("aria-label",(d.tipo==="entrada"?"Marcar como recebido: ":"Marcar como pago: ")+d.descricao);
  c.addEventListener("click",function(){toggle(d)});
  var b=el("button","desc");b.type="button";b.setAttribute("aria-label","Editar "+d.descricao);
  b.appendChild(el("span","t",d.descricao));
  var m=el("span","m");
  if(d.dia!=null)m.appendChild(el("span",null,full?fdate(d):"dia "+d.dia));
  m.appendChild(el("span","chip cat",d.categoria));
  if(d.serie&&d.total)m.appendChild(el("span","chip cat","série "+d.numero+"/"+d.total));
  if(d.grupo==="amortizacao"&&typeof cfg.parcelaEstimada==="number"&&cfg.parcelaEstimada>0)m.appendChild(el("span","chip good","≈ "+String(Math.round(num(d.valor)/cfg.parcelaEstimada*10)/10).replace(".",",")+" parcelas quitadas"));
  if(d.parc)m.appendChild(el("span","chip cat","parcela "+d.parc+(typeof cfg.prazo==="number"?"/"+cfg.prazo:"")));
  if(d.pagoEm&&d.status==="pago")m.appendChild(el("span","chip cat","pago em "+d.pagoEm.split("-").reverse().join("/")));
  if(d.ativo)m.appendChild(el("span","chip cat",d.ativo));
  if(d.desejoId&&typeof desListas!=="undefined"){var dl=listasDes().filter(function(x){return x.id===(d.lista||"enxoval")})[0];m.appendChild(el("span","chip inv","Lista: "+(dl?dl.nome:"desejos")))}
  if(d.ativoId&&typeof carteira!=="undefined"){var av=carteira.filter(function(x){return x.id===d.ativoId})[0];if(av)m.appendChild(el("span","chip inv","→ "+av.nome))}
  b.appendChild(m);b.addEventListener("click",function(){openDlg(d)});
  var a;
  if(d.valor==null){a=el("button","open","Informar valor");a.type="button";a.addEventListener("click",function(){openDlg(d,true)})}
  else{a=el("button","amt",money(d.valor));a.type="button";a.setAttribute("aria-label","Editar valor de "+d.descricao);a.addEventListener("click",function(){openDlg(d,true)})}
  r.appendChild(c);r.appendChild(b);r.appendChild(a);
  if(typeof ligaMenuCtx==="function"&&d.id)ligaMenuCtx(r,function(){return menuLanc(d)});
  return r;
}
function fill(box,list,vazio){
  box.textContent="";
  if(!list.length){box.appendChild(el("div","vazio",vazio));return}
  list.slice().sort(byDia).forEach(function(d){box.appendChild(row(d))});
}
function tot(box,a,b,la,lb){box.textContent="";var x=el("span");x.appendChild(document.createTextNode(la+" "));x.appendChild(el("b",null,money(a)));var y=el("span");y.appendChild(document.createTextNode(lb+" "));y.appendChild(el("b",null,money(b)));box.appendChild(x);box.appendChild(y)}

function renderRec(){
  var s=calc(mes);
  $("mes").textContent=label(mes);
  $("sobra").textContent=money(s.sobra);
  $("sobra").style.color=s.n&&s.sobra<0?"var(--bad)":"var(--ink)";
  var sn=$("sobraNote");sn.textContent="";
  if(s.n){
    var zero=Math.abs(s.sobra)<0.005,ch=el("span","chip "+(zero?"cat":s.sobra<0?"bad":"good"),zero?"Nada recebido ou pago ainda":s.sobra<0?"Lucro negativo":"Lucro positivo");sn.appendChild(ch);
    if(Math.abs(s.sobraPrev-s.sobra)>0.004){sn.appendChild(document.createTextNode("  "));sn.appendChild(el("span","areceber","Fechando tudo o que falta: "+money(s.sobraPrev)))}
    else if(s.recebido)sn.appendChild(document.createTextNode("  "+PCT.format(s.sobra/s.recebido)+" do que entrou"));
    sn.appendChild(el("span","lucroComo","Conta só o que já está marcado como Recebido e Pago."));
  } else sn.textContent="Sem lançamentos neste mês.";
  // em destaque o que já entrou; o que falta receber fica em segundo plano
  $("renda").textContent=money(s.recebido);
  var falta=Math.max(0,s.renda-s.recebido),rn=$("rendaNote");rn.textContent="";
  if(falta>0){rn.appendChild(el("span","areceber","+ "+money(falta)+" a receber"));rn.appendChild(document.createTextNode(" · previsto "+money(s.renda)))}
  else rn.textContent=s.renda?"Tudo recebido":"Nada previsto para entrar";
  // em destaque o que já foi pago; o que falta pagar fica em segundo plano (mesma lógica do Recebido)
  $("gastos").textContent=money(s.gastosPagos);
  var faltaPg=Math.max(0,s.gastos-s.gastosPagos),gn=$("gastosNote");gn.textContent="";
  if(faltaPg>0.004){gn.appendChild(el("span","areceber","+ "+money(faltaPg)+" a pagar"));gn.appendChild(document.createTextNode(" · previsto "+money(s.gastos)))}
  else gn.textContent=s.gastos?"Tudo pago":"Nenhum gasto no mês";
  if(s.renda)gn.appendChild(document.createTextNode(" · "+PCT.format(s.gastos/s.renda)+" da renda"));
  $("invest").textContent=money(s.invest);
  var invAberto=s.investPrev-s.invest;
  if(s.prov>0.004)rn.appendChild(document.createTextNode(" · inclui "+money(s.prov)+" de proventos"));
  $("investNote").textContent="Só o que já foi aplicado (pago), menos resgates"+(s.renda?" · "+PCT.format(s.invest/s.renda)+" da renda":"")+(Math.abs(invAberto)>0.004?" · "+money(Math.abs(invAberto))+(invAberto>0?" ainda a aplicar":" ainda a receber"):"");
  renderGastosRenda(s);
  fill($("listEnt"),s.ent,"Nenhuma entrada neste mês.");
  fill($("listSai"),s.sai,"Nenhuma saída neste mês.");
  tot($("totEnt"),s.recebido,s.renda-s.recebido,"Recebido","A receber");
  tot($("totSai"),s.pago,sum(s.sai)-s.pago,"Pago","A pagar");
  $("saiNote").textContent=s.abertos?(s.abertos===1?"1 valor em aberto":s.abertos+" valores em aberto"):"";
  $("entNote").textContent="";
  // categorias
  var cats=$("cats");cats.textContent="";
  var tc={};s.sai.forEach(function(d){if(typeof d.valor==="number")tc[d.categoria]=(tc[d.categoria]||0)+d.valor});
  var ks=Object.keys(tc).sort(function(a,b){return tc[b]-tc[a]});
  if(!ks.length)cats.appendChild(el("div","vazio","Sem gastos com valor neste mês."));
  var mx=ks.length?tc[ks[0]]:1;
  ks.forEach(function(k){
    var b=el("div","bar");b.appendChild(el("span",null,k));
    var tr=el("div","tr"),fl=el("div","fl");fl.style.width=Math.max(2,tc[k]/mx*100)+"%";tr.appendChild(fl);b.appendChild(tr);
    b.appendChild(el("span","n",money(tc[k])));cats.appendChild(b);
  });
  if(s.abertos){var n=el("div","note","Itens sem valor (obra, fatura do cartão) não entram nos totais até você informar o valor.");n.style.marginTop="12px";cats.appendChild(n)}
  year();
}
function year(){
  var y=mes.slice(0,4);$("ano").textContent=y;
  var box=$("year");box.textContent="";
  var vals=[];for(var i=1;i<=12;i++){var k=y+"-"+String(i).padStart(2,"0");var c=calc(k);vals.push({k:k,v:c.n?(k>nowMes()?c.sobraPrev:c.sobra):null,prev:k>nowMes()})}
  var pos=0,neg=0;vals.forEach(function(x){if(x.v!=null){pos=Math.max(pos,x.v);neg=Math.max(neg,-x.v)}});
  var tot=(pos+neg)||1,zero=pos/tot*100;
  var z=el("div","zero");z.style.top=zero+"%";box.appendChild(z);
  vals.forEach(function(x,i){
    var c=el("div","col"+(x.k===mes?" sel":""));
    if(x.v!=null){var b=el("div","b"+(x.v<0?" neg":""));var h=Math.abs(x.v)/tot*100;b.style.height=Math.max(h,1)+"%";
      if(x.v<0)b.style.top=zero+"%";else b.style.bottom=(100-zero)+"%";c.appendChild(b)}
    c.appendChild(el("span","m",MESES[i].slice(0,3)));
    var bt=el("button");bt.type="button";bt.setAttribute("aria-label",MESES[i]+": "+(x.v==null?"sem lançamentos":money(x.v)+(x.prev?" (previsão)":"")));if(x.v!=null&&x.prev)c.classList.add("prev");
    bt.addEventListener("click",function(){mes=x.k;render()});c.appendChild(bt);box.appendChild(c);
  });
  var neg2=vals.filter(function(x){return x.v!=null&&x.v<0}).map(function(x){return MESES[+x.k.slice(5)-1]});
  $("ynote").textContent=neg2.length?"Meses no negativo: "+neg2.join(", ")+".":"Toque em uma coluna para abrir o mês.";
  if(vals.some(function(x){return x.prev&&x.v!=null}))$("ynote").textContent+=" Meses que ainda não chegaram mostram a previsão (barras mais claras).";
}

/* ---------- áreas, avisos e financiamento ---------- */
var conta={},cfg={},finVis="ano",cxView="obra",finAno=new Date().getFullYear();
var VIEWS=["inicio","receitas","investimentos","financiamento","organizacao","planner","desejos"];
var ultimaOrg="organizacao";
var MES3=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
var ultimaFin="receitas";
function marcaBnav(){var a=document.body.dataset.area;["bnIni","bnFin","bnOrg"].forEach(function(id){var b=$(id);if(b){var on=b.dataset.a===a;b.setAttribute("aria-current",on?"page":"false")}});
  /* abas principais da barra de cima (v1.3) */
  [["mtIni","ini"],["mtFin","fin"],["mtOrg","org"]].forEach(function(x){var b=$(x[0]);if(b)b.setAttribute("aria-current",x[1]===a?"page":"false")})}
function route(){
  var h=(location.hash||"").replace("#","");if(VIEWS.indexOf(h)<0)h="inicio";
  VIEWS.forEach(function(v){$("v-"+v).hidden=(v!==h);var t=$("tab-"+v);if(t)t.setAttribute("aria-current",v===h?"page":"false")});
  document.body.dataset.view=h;document.body.dataset.area=h==="inicio"?"ini":(h==="organizacao"||h==="planner"||h==="desejos")?"org":"fin";if(document.body.dataset.area==="fin")ultimaFin=h;if(document.body.dataset.area==="org")ultimaOrg=h;if(h==="desejos"&&typeof renderDesejos==="function")renderDesejos();if(h==="planner"&&typeof renderPlanner==="function")renderPlanner();marcaBnav();if(h==="inicio"){renderIni();if(typeof reinicia==="function")reinicia()}if(typeof renderAlert==="function")renderAlert();
}
VIEWS.forEach(function(v){if($("tab-"+v))$("tab-"+v).addEventListener("click",function(){location.hash=v;route()})});
window.addEventListener("hashchange",route);

function dueDate(d){if(d.dia==null)return null;var p=d.mes.split("-");return new Date(+p[0],+p[1]-1,d.dia)}
function today(){var n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate())}
function daysTo(dt){return Math.round((dt-today())/86400000)}
function fdate(d){var dt=dueDate(d);return dt?String(dt.getDate()).padStart(2,"0")+"/"+String(dt.getMonth()+1).padStart(2,"0")+"/"+dt.getFullYear():"sem data"}
function quandoVence(n){return n<0?"venceu há "+(-n)+(n===-1?" dia":" dias"):n===0?"vence hoje":n===1?"vence amanhã":"vence em "+n+" dias"}
function byMes(a,b){return a.mes<b.mes?-1:a.mes>b.mes?1:byDia(a,b)}
function num(x){return typeof x==="number"?x:0}
function isPago(d){return d.status==="pago"}
function curto(d){return d.grupo==="amortizacao"?"Amortização":d.grupo==="financiamento"?"Financiamento Caixa"+(d.parc?" "+d.parc+(typeof cfg.prazo==="number"?"/"+cfg.prazo:""):""):d.grupo==="obra"?"Evolução de obra":d.grupo==="entrada_anual"?"Parcela anual "+d.numero+"/"+d.total:d.grupo==="entrada_mensal"?"Parcela "+d.numero+"/"+d.total:d.descricao}

/* vínculo: saída do apartamento lançada à mão ("evolução de obra", "financiamento Caixa") entra no Financiamento */
function vinculaGrupo(d){
  if(d.grupo||d.tipo!=="saida")return d;var x=norm(d.descricao||"");
  if(/evolu.*obra|juros.*obra/.test(x))d.grupo="obra";
  else if(norm(d.categoria||"")==="apartamento"&&/financiamento|caixa/.test(x)&&!/entrada|construtora|sinal/.test(x))d.grupo="financiamento";
  return d;
}

/* singular/plural automático: plural(1,"meta","metas") → "1 meta" */
function plural(n,um,varios){return n+" "+(n===1?um:varios)}

/* app instalado (Windows/Android) ou versão no navegador */
var APP_NATIVO=!!(window.AURUM_NATIVO);
function horaAviso(){var h=perfil&&perfil.horaAviso;return typeof h==="string"&&/^\d{2}:\d{2}$/.test(h)?h:"08:00"}
function notifLigada(){return !(perfil&&perfil.notifAparelho===false)}



/* ===== Gastos x renda do mês: quanto cada categoria levou da renda e uma leitura com a regra 50/30/20 =====
   Regra 50/30/20 (Elizabeth Warren, "All Your Worth", 2005): até 50% da renda no essencial, até 30% no estilo de vida
   e pelo menos 20% para o futuro (investir, reserva, quitar dívidas). */
var GRP_ESSENCIAL=/enxoval|gasto fixo|alimenta|mercado|celular|internet|apartamento|moradia|aluguel|estud|educa|transporte|saude|saúde|farm|mei|conta/i;
/* divisão do orçamento (Configurações › Orçamento): padrão 50/30/20; vale só se somar 100 */
function divisao(){var d=(typeof perfil!=="undefined"&&perfil&&perfil.divisao)||{},e=+d.ess,s=+d.est,f=+d.fut;
  if(!(e>=0&&s>=0&&f>=0)||Math.round(e+s+f)!==100)return {ess:50,est:30,fut:20,padrao:true};return {ess:e,est:s,fut:f,padrao:e===50&&s===30&&f===20}}
function grupoGasto(cat){if(cat==="Investimento")return "fut";var g=typeof perfil!=="undefined"&&perfil&&perfil.divisao&&perfil.divisao.grupos;if(g&&/^(ess|est|fut)$/.test(g[cat]))return g[cat];return GRP_ESSENCIAL.test(cat||"")?"ess":"est"}
function renderGastosRenda(s){
  var box=$("gRenda"),lt=$("gLeitura");if(!box)return;box.textContent="";lt.textContent="";
  var renda=s.renda,por={};
  s.gas.forEach(function(d){if(typeof d.valor==="number")por[d.categoria||"Outros"]=(por[d.categoria||"Outros"]||0)+d.valor});
  var invPago=s.sai.filter(function(d){return d.categoria==="Investimento"&&d.status==="pago"}).reduce(function(t,d){return t+(typeof d.valor==="number"?d.valor:0)},0);
  if(invPago>0)por["Investimento"]=invPago;
  var L=Object.keys(por).map(function(k){return [k,por[k]]}).filter(function(x){return x[1]>0}).sort(function(a,b){return b[1]-a[1]});
  $("gRendaN").textContent=renda?"Renda prevista no mês: "+money(renda)+". Investimento entra só quando está pago.":"";
  if(!renda){box.appendChild(el("div","vazio","Sem renda lançada neste mês: lance as entradas para ver quanto cada gasto pesa."));return}
  if(!L.length){box.appendChild(el("div","vazio","Sem gastos lançados neste mês."));return}
  var mx=Math.max(1,L[0][1]/renda);
  L.forEach(function(x){
    var p=x[1]/renda,r=el("div","gr"+(grupoGasto(x[0])==="fut"?" fut":""));r.title=x[0]+": "+money(x[1])+" · "+PCT.format(p)+" da renda";
    r.appendChild(el("span","gn",x[0]));var t=el("div","gt"),f=el("i");f.style.width=Math.max(1.5,p/mx*100)+"%";t.appendChild(f);r.appendChild(t);
    var v=el("span","gv");v.appendChild(el("b",null,PCT.format(p)));v.appendChild(document.createTextNode(" "+money(x[1])));r.appendChild(v);box.appendChild(r);
  });
  /* leitura: primeiro os números, depois a sugestão */
  var G={ess:0,est:0,fut:0};L.forEach(function(x){G[grupoGasto(x[0])]+=x[1]});
  var D=divisao(),dE=D.ess/100,dS=D.est/100,dF=D.fut/100,nome=D.ess+"/"+D.est+"/"+D.fut;
  var pe=G.ess/renda,ps=G.est/renda,pf=G.fut/renda,top=L.filter(function(x){return x[0]!=="Investimento"})[0];
  var dv=el("div","leit");
  var tb=el("div","g3");
  [["Essencial",pe,G.ess,"até "+D.ess+"%",dE,true],["Estilo de vida",ps,G.est,"até "+D.est+"%",dS,true],["Futuro (investido)",pf,G.fut,"pelo menos "+D.fut+"%",dF,false]].forEach(function(g){
    var ok=g[5]?g[1]<=g[4]+0.0001:g[1]>=g[4]-0.0001,c=el("div","g3c "+(ok?"ok":"fora"));
    c.appendChild(el("div","lbl",g[0]));c.appendChild(el("b",null,PCT.format(g[1])));
    c.appendChild(el("div","note",money(g[2])+" · ideal "+g[3]+" ("+money(renda*g[4])+")"));
    c.appendChild(el("span","chip "+(ok?"good":"bad"),ok?"✓ dentro":"! fora"));tb.appendChild(c)});
  dv.appendChild(tb);
  var fr=[];
  if(top)fr.push("O que mais pesou foi "+top[0]+": "+money(top[1])+", "+PCT.format(top[1]/renda)+" da renda.");
  if(pe>dE+0.0001)fr.push("O essencial passou "+money(G.ess-renda*dE)+" do limite de "+D.ess+"%. Vale rever contratos fixos (planos, assinaturas, transporte) antes de cortar o resto.");
  if(ps>dS+0.0001){var topE=L.filter(function(x){return grupoGasto(x[0])==="est"})[0];fr.push("O estilo de vida passou "+money(G.est-renda*dS)+" do limite de "+D.est+"%"+(topE?"; o maior peso foi "+topE[0]+" ("+money(topE[1])+")":"")+". Reduzir essa diferença já devolve o valor para investir.")}
  if(pf<dF-0.0001)fr.push("Para chegar a "+D.fut+"% investido faltaram "+money(renda*dF-G.fut)+". Uma saída: separar esse valor como investimento logo que a renda entra, antes dos outros gastos.");
  if(pe<=dE+0.0001&&ps<=dS+0.0001&&pf>=dF-0.0001)fr.push("O mês está dentro da divisão "+nome+". Se sobrar, mantenha o excedente investido ou na reserva.");
  var amb=["Cartão","Transferências"].filter(function(k){return por[k]});
  if(amb.length)fr.push((amb.length>1?"A fatura do cartão e as transferências contam":amb[0]==="Cartão"?"A fatura do cartão conta":"As transferências contam")+" como estilo de vida aqui. Se tiverem gastos essenciais (mercado, farmácia, contas da casa), o essencial real é maior e o estilo de vida, menor.");
  fr.push("Sugestão para os próximos meses com essa renda: até "+money(renda*dE)+" no essencial, até "+money(renda*dS)+" no estilo de vida e pelo menos "+money(renda*dF)+" investido.");
  fr.forEach(function(t){dv.appendChild(el("p",null,t))});
  if(mes===nowMes()){if(typeof diagDesejos==="function"&&desItens.some(function(x){return x.status!=="comprado"})){
    var dd=diagDesejos(null),pl=el("p","dlinha");
    pl.appendChild(document.createTextNode(dd.sem?"":dd.cabem.length?"Lista de desejos: com o lucro de agora dá para comprar à vista "+plural(dd.cabem.length,"item","itens")+" (até "+money(Math.max(0,dd.disp))+"). ":"Lista de desejos: este mês o melhor é aguardar para comprar. "));
    var lk=el("button","btn ghost sm","Ver lista");lk.type="button";lk.addEventListener("click",function(){irPara("desejos")});pl.appendChild(lk);if(!dd.sem)dv.appendChild(pl)}}
  dv.appendChild(el("p","note",(D.padrao?"":"Sua divisão: "+nome+" (mude em Configurações › Orçamento). ")+"Base: regra 50/30/20 (Elizabeth Warren, All Your Worth, 2005). É um ponto de partida, não uma regra fixa: com renda variável de freela, vale montar primeiro a reserva de emergência."));
  lt.appendChild(dv);
}
