/* Aurum · Investimentos, financiamento, alerta de boletos e diálogos de lançamento */
/* ===== Investimentos ===== */
var carteira=[],metas=[],hist={},cinv={},invAno=new Date().getFullYear(),ativoEd=null,metaEd=null;
var TIPOS=["Renda fixa","Renda variável e FIIs","Cripto","Outros"];
/* tipos de cada investimento cadastrado (os grupos acima continuam valendo para o gráfico de aportes) */
var TIPOS_ATIVO=["Caixinha Nubank","CDB prefixado","CDB pós-fixado","LCI","LCA","Tesouro Direto","Ações (Bolsa de Valores)","FIIs","ETFs","Criptomoedas","Outro"];
function tipoDe(t){
  if(/cdb|caixinha|tesouro|renda fixa/i.test(t))return "Renda fixa";
  if(/fii|renda vari|a[cç][aã]o|a[cç][õo]es/i.test(t))return "Renda variável e FIIs";
  if(/cripto|bitcoin|ethereum|solana/i.test(t))return "Cripto";
  return "Sem tipo";
}
function nowMes(){var n=new Date();return n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0")}
function invCalc(){
  var pag=docs.filter(isPago);
  var ap=pag.filter(function(d){return d.tipo==="saida"&&d.categoria==="Investimento"});
  var rt=pag.filter(function(d){return d.tipo==="entrada"&&d.categoria==="Investimentos"});
  var isRes=function(d){return !ehProvento(d)};
  var res=rt.filter(isRes),prov=rt.filter(function(d){return !isRes(d)});
  return {ap:ap,res:res,prov:prov,A:sum(ap),R:sum(res),P:sum(prov)};
}
/* ===== integração lançamentos ↔ carteira =====
   Cada aporte (saída "Investimento") ou resgate (entrada "Investimentos") pode apontar para um investimento
   da carteira (ativoId). O saldo mostrado é sempre calculado: saldo informado na data + movimentos pagos
   depois dessa data. Assim editar o valor, desmarcar o pago ou excluir o lançamento corrige o saldo sozinho. */
var RE_PROV=/provento|rendiment|jcp|dividend|juros sobre/i;
function ehAporte(d){return d.tipo==="saida"&&d.categoria==="Investimento"}
function ehRetornoInv(d){return d.tipo==="entrada"&&d.categoria==="Investimentos"}
function dataMov(d){if(d.pagoEm&&/^\d{4}-\d{2}-\d{2}$/.test(d.pagoEm))return d.pagoEm;return d.mes+"-"+String(d.dia||1).padStart(2,"0")}
function sinalMov(d){if(ehAporte(d))return 1;if(ehRetornoInv(d)&&!ehProvento(d))return -1;return 0}
function movsDe(x){return docs.filter(function(d){return d.ativoId===x.id&&isPago(d)&&sinalMov(d)!==0&&typeof d.valor==="number"&&(!x.data||dataMov(d)>x.data)})}
function saldoAtivo(x){return Math.max(0,num(x.saldo)+movsDe(x).reduce(function(t,d){return t+sinalMov(d)*d.valor},0))}
function ativoPorNome(txt){var n=norm(txt);if(!n)return null;return carteira.filter(function(x){var k=norm(x.nome);return k&&(n.indexOf(k)>-1||k.indexOf(n)>-1)})[0]||null}
function tipoPorNome(txt){var t=norm(txt);
  if(/caixinha/.test(t))return "Caixinha Nubank";if(/tesouro|selic|educa|ipca/.test(t))return "Tesouro Direto";if(/\blci\b/.test(t))return "LCI";if(/\blca\b/.test(t))return "LCA";
  if(/cdb/.test(t))return /pre/.test(t)?"CDB prefixado":"CDB pós-fixado";if(/fii|11\b|imobili/.test(t))return "FIIs";if(/etf/.test(t))return "ETFs";
  if(/cripto|bitcoin|btc|ethereum|eth\b|solana|usdc/.test(t))return "Criptomoedas";if(/acao|acoes|bolsa|renda variavel|itub|petr|vale3/.test(t))return "Ações (Bolsa de Valores)";return "Outro"}
function svgEl(t,a){var e=document.createElementNS("http://www.w3.org/2000/svg",t);for(var k in a)e.setAttribute(k,a[k]);return e}
function renderInv(){
  if(!$("iSaldo"))return;
  renderIdxStatus();
  var c=invCalc(),S=carteira.reduce(function(t,x){return t+saldoHoje(x)},0),S0=num(cinv.saldoInicial),base=S0+c.A-c.R,temS=carteira.length>0;
  $("iSaldo").textContent=temS?money(S):"—";
  $("iSaldoN").textContent=temS?carteira.length+(carteira.length===1?" investimento informado":" investimentos informados"):"Toque em + Investimento para informar os saldos";
  $("iBase").textContent=money(base);
  $("iBaseN").textContent="Aportes "+money(c.A)+" − resgates "+money(c.R)+(S0?" + saldo inicial":"");
  var rend=S+c.R+c.P-c.A-S0;
  $("iRend").textContent=temS?money(rend):"—";
  $("iRend").style.color=temS&&rend<0?"var(--bad)":"var(--ink)";
  var rn=$("iRendN");rn.textContent="";
  if(temS){var den=S0+c.A;if(den>0){rn.appendChild(el("span","chip "+(rend<0?"bad":"good"),PCT.format(rend/den)));rn.appendChild(document.createTextNode("  sobre o aportado"))}}
  else rn.textContent="Aparece quando você informar os saldos";
  if(temS&&!S0)rn.appendChild(document.createTextNode(" · sem saldo inicial, só conta o que foi lançado"));
  $("iProv").textContent=money(c.P);
  $("iProvN").textContent=plural(c.prov.length,"recebimento","recebimentos")+" (rendimentos, JCP, FIIs)";
  // barras por mês
  $("iAno").textContent=invAno;
  var A=[],Rr=[],i;for(i=0;i<12;i++){A.push(0);Rr.push(0)}
  c.ap.forEach(function(d){if(+d.mes.slice(0,4)===invAno)A[+d.mes.slice(5)-1]+=num(d.valor)});
  c.res.forEach(function(d){if(+d.mes.slice(0,4)===invAno)Rr[+d.mes.slice(5)-1]+=num(d.valor)});
  var mx=Math.max.apply(null,A.concat(Rr)),bx=$("iBars");bx.textContent="";
  if(!mx)bx.appendChild(el("div","vazio","Sem aportes pagos em "+invAno+"."));
  else for(i=0;i<12;i++){
    var col=el("div","c");col.title=MESES[i]+": aportes "+money(A[i])+" · resgates "+money(Rr[i]);
    var a=el("b","a"),r=el("b","r");a.style.height=(A[i]/mx*100)+"%";r.style.height=(Rr[i]/mx*100)+"%";
    col.appendChild(a);col.appendChild(r);col.appendChild(el("span","l",MES3[i]));bx.appendChild(col);
  }
  // linha: aportado líquido x saldo informado
  var net={};c.ap.forEach(function(d){net[d.mes]=(net[d.mes]||0)+num(d.valor)});c.res.forEach(function(d){net[d.mes]=(net[d.mes]||0)-num(d.valor)});
  var keys=Object.keys(net).concat(Object.keys(hist)).sort(),lc=$("iLine");lc.textContent="";
  if(!keys.length){lc.appendChild(el("div","vazio","Sem dados ainda."))}
  else {
    var first=keys[0],cur=nowMes(),ms=[],k=first;
    while(k<=cur&&ms.length<240){ms.push(k);var p=k.split("-"),t=(+p[0])*12+(+p[1]-1)+1;k=Math.floor(t/12)+"-"+String(t%12+1).padStart(2,"0")}
    if(ms.length>24)ms=ms.slice(-24);
    var acc=S0;Object.keys(net).sort().forEach(function(m){if(m<ms[0])acc+=net[m]});
    var s1=ms.map(function(m){acc+=net[m]||0;return acc}),s2=ms.map(function(m){return hist[m]!=null?hist[m]:null});
    var all=s1.concat(s2.filter(function(v){return v!=null}));all.push(0);
    var hi=Math.max.apply(null,all),lo=Math.min.apply(null,all);if(hi===lo)hi=lo+1;
    var W=600,H=200,L=56,R=14,T=12,B=26,n=Math.max(ms.length,2);
    var X=function(i){return L+i*(W-L-R)/(n-1)},Y=function(v){return T+(hi-v)/(hi-lo)*(H-T-B)};
    var sv=svgEl("svg",{viewBox:"0 0 "+W+" "+H,"class":"svgc",role:"img","aria-label":"Aportado líquido e saldo informado por mês"});
    [lo,lo+(hi-lo)/2,hi].forEach(function(g){
      sv.appendChild(svgEl("line",{x1:L,x2:W-R,y1:Y(g),y2:Y(g),stroke:"var(--line)","stroke-width":1}));
      var tx=svgEl("text",{x:L-6,y:Y(g)+4,"text-anchor":"end","font-size":11,fill:"var(--muted)"});tx.textContent=Math.abs(g)>=1000?Math.round(g/1000)+" mil":Math.round(g);sv.appendChild(tx);
    });
    ms.forEach(function(m,i){if(ms.length<=12||i%2===0){var tx=svgEl("text",{x:X(i),y:H-8,"text-anchor":"middle","font-size":11,fill:"var(--muted)"});tx.textContent=MES3[+m.slice(5)-1];sv.appendChild(tx)}});
    sv.appendChild(svgEl("polyline",{points:s1.map(function(v,i){return X(i)+","+Y(v)}).join(" "),fill:"none",stroke:"var(--muted)","stroke-width":2,"stroke-dasharray":"6 4"}));
    var on=[];s2.forEach(function(v,i){if(v!=null)on.push([i,v])});
    if(on.length>1)sv.appendChild(svgEl("polyline",{points:on.map(function(p){return X(p[0])+","+Y(p[1])}).join(" "),fill:"none",stroke:"var(--accent)","stroke-width":2}));
    on.forEach(function(p){var ci=svgEl("circle",{cx:X(p[0]),cy:Y(p[1]),r:5,fill:"var(--accent)",stroke:"var(--card)","stroke-width":2});var tt=svgEl("title",{});tt.textContent=label(ms[p[0]])+": saldo "+money(p[1]);ci.appendChild(tt);sv.appendChild(ci)});
    s1.forEach(function(v,i){var ci=svgEl("circle",{cx:X(i),cy:Y(v),r:10,fill:"transparent"});var tt=svgEl("title",{});tt.textContent=label(ms[i])+": aportado líquido "+money(v);ci.appendChild(tt);sv.appendChild(ci)});
    lc.appendChild(sv);
  }
  $("iLineN").textContent=Object.keys(hist).length?"O saldo é guardado cada vez que você atualiza um investimento.":"Atualize os saldos todo mês para a linha do saldo aparecer.";
  // carteira
  var cb=$("iCart");cb.textContent="";
  if(!carteira.length)cb.appendChild(el("div","vazio","Nenhum investimento cadastrado. Cadastre onde seu dinheiro está (Nubank, CDB, FIIs…) e informe o saldo."));
  carteira.slice().sort(function(a,b){return saldoHoje(b)-saldoHoje(a)}).forEach(function(x){
    var r=el("div","cr"),b=el("button","n");b.type="button";b.setAttribute("aria-label","Editar "+x.nome);
    b.appendChild(el("b",null,x.nome));var m=el("span","m");m.appendChild(el("span","chip cat",x.tipo));
    var est=estimaAtivo(x);if(x.rende&&x.rende.tipo)m.appendChild(el("span","chip inv",rendeTxt(x.rende)));
    if(x.data)m.appendChild(el("span",null,(est!=null?"banco: "+money(num(x.saldo))+" em ":"saldo informado em ")+x.data.split("-").reverse().join("/")));
    var mg=metas.filter(function(g){return g.ativoId===x.id})[0];if(mg)m.appendChild(el("span","chip good","Meta: "+mg.nome));
    var mv=movsDe(x);if(mv.length){var liq=mv.reduce(function(t,d){return t+sinalMov(d)*d.valor},0);m.appendChild(el("span","chip "+(liq<0?"bad":"good"),(liq<0?"− ":"+ ")+money(Math.abs(liq))+" em "+plural(mv.length,"lançamento","lançamentos")))}
    b.appendChild(m);
    b.addEventListener("click",function(){openAtivo(x)});r.appendChild(b);
    var am=el("span","amt",money(saldoHoje(x)));if(est!=null){am.appendChild(el("small","est","estimado hoje"))}r.appendChild(am);cb.appendChild(r);
    if(typeof ligaMenuCtx==="function")ligaMenuCtx(r,function(){return menuAtivo(x)});
  });
  var ii=$("iS0");if(document.activeElement!==ii&&!ii.dataset.editando){ii.value=typeof cinv.saldoInicial==="number"?String(cinv.saldoInicial).replace(".",","):"";$("iS0b").disabled=true;
    $("iS0n").textContent=typeof cinv.saldoInicial==="number"?"Salvo: "+money(cinv.saldoInicial):"Ainda não informado."}
  // metas
  var mb=$("iMetas");mb.textContent="";
  if(!metas.length)mb.appendChild(el("div","vazio","Nenhuma meta ainda. Que tal criar uma?"));
  var ritmo=0,q=nowMes(),mm=[];for(i=0;i<3;i++){mm.push(q);var pp=q.split("-"),tt2=(+pp[0])*12+(+pp[1]-1)-1;q=Math.floor(tt2/12)+"-"+String(tt2%12+1).padStart(2,"0")}
  mm.forEach(function(m){ritmo+=(net[m]||0)});ritmo=ritmo/3;
  var total=temS?S:Math.max(0,base);
  metas.slice().sort(function(a,b){return String(a.prazo).localeCompare(String(b.prazo))}).forEach(function(g){
    var av=metaAtivo(g),atual=av?saldoHoje(av):total,pc0=g.alvo>0?atual/g.alvo:0;
    var box=el("div","meta"),mt=el("div","mt"),nb=el("button",null,g.nome);nb.type="button";nb.addEventListener("click",function(){openMeta(g)});
    var falta=Math.max(0,g.alvo-atual),pc=g.prazo.split("-"),cc=nowMes().split("-"),meses=(+pc[0]-+cc[0])*12+(+pc[1]-+cc[1]);
    /* no ritmo: o que entra por mês (aportes líquidos do investimento ligado, ou da carteira toda) cobre o que falta até o prazo */
    var rit=av?ritmoAtivo(av):ritmo,precisa=meses>0?falta/meses:falta,st=falta<=0?["good","meta atingida"]:meses<=0?["bad","prazo vencido"]:rit>=precisa*0.98?["good","no ritmo"]:rit>=precisa*0.7?["warn","um pouco atrás"]:["bad","atrás do ritmo"];
    var nt=el("span","mtn");nt.appendChild(nb);nt.appendChild(el("span","chip "+st[0],st[1]));
    mt.appendChild(nt);mt.appendChild(el("span",null,PCT.format(Math.min(1,pc0))));box.appendChild(mt);
    box.appendChild(el("div","mde",av?"De onde vem: "+av.nome:"De onde vem: toda a carteira"));
    var pr=el("div","prog marcos"),fl=el("div","fl");fl.style.width=Math.min(100,pc0*100)+"%";pr.appendChild(fl);
    [25,50,75].forEach(function(k){var mk=el("i","mk"+(pc0*100>=k?" ok":""));mk.style.left=k+"%";mk.title=k+"%";pr.appendChild(mk)});
    box.appendChild(pr);
    var ml=el("div","mlab");[25,50,75,100].forEach(function(k){ml.appendChild(el("span",pc0*100>=k?"ok":null,(pc0*100>=k?"★ ":"")+k+"%"))});box.appendChild(ml);
    var txt=money(atual)+" de "+money(g.alvo)+" · prazo "+label(g.prazo);
    if(falta>0&&meses>0)txt+=" · faltam "+money(falta)+": cerca de "+money(precisa)+" por mês (ritmo recente: "+money(rit)+")";
    else if(falta>0)txt+=" · faltam "+money(falta);
    box.appendChild(el("div","note",txt));mb.appendChild(box);
    if(typeof ligaMenuCtx==="function")ligaMenuCtx(box,function(){return {titulo:g.nome,itens:[{t:"Editar meta",fn:function(){openMeta(g)}},av?{t:"Abrir "+av.nome,fn:function(){openAtivo(av)}}:{t:"Escolher o investimento",fn:function(){openMeta(g);$("mAtv").focus()}},{sep:true},{t:"Excluir meta",perigo:true,fn:function(){excluir([{path:"metas/"+g.id,data:sem(g)}],"Meta “"+g.nome+"” excluída").catch(function(){})}}]}});
    marcosMeta(g,pc0);
  });
  // aportes por tipo
  var tp={},tt=0;c.ap.forEach(function(d){var k=tipoDe(d.descricao);tp[k]=(tp[k]||0)+num(d.valor);tt+=num(d.valor)});
  var tb=$("iTipos");tb.textContent="";
  if(!tt)tb.appendChild(el("div","vazio","Sem aportes pagos."));
  TIPOS.slice(0,3).concat(["Sem tipo"]).forEach(function(k){
    if(!tp[k])return;var h=el("div","hbar");h.appendChild(el("span",null,k));var t=el("div","t"),f=el("i");f.style.width=(tp[k]/tt*100)+"%";t.appendChild(f);h.appendChild(t);
    h.appendChild(el("span","amt",money(tp[k])+" · "+PCT.format(tp[k]/tt)));tb.appendChild(h);
  });  if(typeof renderInvPer==="function")renderInvPer();
}
function openAtivo(x){
  ativoEd=x||null;$("err3").textContent="";$("dt3").textContent=x?"Editar investimento":"Novo investimento";
  $("aTipo").textContent="";var LT=TIPOS_ATIVO.slice();if(x&&x.tipo&&LT.indexOf(x.tipo)<0)LT.unshift(x.tipo);
  LT.forEach(function(t){var o=el("option",null,t);o.value=t;$("aTipo").appendChild(o)});
  $("aNome").value=x?x.nome:"";$("aTipo").value=x?x.tipo:"Caixinha Nubank";$("aData").value=x&&movsDe(x).length?isoHoje():((x&&x.data)||isoHoje());$("aSaldo").value=x&&x.saldo!=null?String(Math.round(saldoHoje(x)*100)/100).replace(".",","):"";
  if(x&&estimaAtivo(x)!=null)$("aData").value=isoHoje();
  var sr=$("aRende");if(!sr.options.length)RENDE_TIPOS.forEach(function(t){var o=el("option",null,t[1]);o.value=t[0];sr.appendChild(o)});
  var rd=x&&x.rende?x.rende:(!x?{tipo:"cdi",taxa:100}:null);sr.value=rd&&rd.tipo?rd.tipo:"";$("aTaxa").value=rd&&rd.taxa!=null?String(rd.taxa).replace(".",","):"";rendeCampos();
  $("del3").hidden=!x;$("del3").textContent="Excluir";$("del3").dataset.sure="";$("ov3").hidden=false;(x?$("aSaldo"):$("aNome")).focus();
}
function closeAtivo(){$("ov3").hidden=true;ativoEd=null}
/* campos do "Como rende": a taxa muda de nome conforme o índice, e a nota explica a conta */
function rendeCampos(){
  var t=$("aRende").value,n=$("aRendeN");$("lTaxa").hidden=!t||t==="poupanca";
  $("lTaxaT").textContent=t==="cdi"?"Porcentagem do CDI":t==="fixa"?"Taxa ao ano (%)":"Taxa além do índice (% ao ano)";
  $("aTaxa").placeholder=t==="cdi"?"ex.: 100":"ex.: 6,5";
  n.hidden=!t;if(!t)return;
  var r={tipo:t,taxa:t==="poupanca"?0:(parseVal($("aTaxa").value)||0)},v=parseVal($("aSaldo").value),d=$("aData").value;
  var base="Rendendo "+rendeTxt(r)+(t==="cdi"||t==="selic"?" em dias úteis":"")+" desde a data do saldo, o app estima quanto tem hoje (valor bruto, antes do IR). Quando você informar o saldo do banco de novo, ele vira a nova base.";
  if(v&&!isNaN(v)&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<isoHoje()){var f=fatorRende(r,d,isoHoje());if(f!=null)base="Rendendo "+rendeTxt(r)+" desde "+brData(d)+", o app estima "+money(v*f)+" hoje (valor bruto, antes do IR). Quando você informar o saldo do banco de novo, ele vira a nova base."}
  var ik=t==="poupanca"?"poup":t;if(t!=="fixa"&&!(idxArr[ik]||[]).length)base+=" Os índices do Banco Central são buscados quando você salvar.";
  n.textContent=base;
}
$("aRende").addEventListener("change",function(){if($("aRende").value==="cdi"&&!$("aTaxa").value)$("aTaxa").value="100";rendeCampos()});
$("aTaxa").addEventListener("input",rendeCampos);$("aSaldo").addEventListener("input",rendeCampos);$("aData").addEventListener("change",rendeCampos);
/* menu de clique direito de um investimento */
function menuAtivo(x){
  return {titulo:x.nome,itens:[{t:"Renomear",fn:function(){pedeTexto("Renomear investimento",x.nome,function(t){guard(db.doc("carteira/"+x.id).update({nome:t})).then(function(){toast("Investimento salvo")}).catch(function(){})})}},{t:"Atualizar saldo do banco",fn:function(){openAtivo(x)}},
    {t:"Nova aplicação",fn:function(){openDlg(null,false,null,"saida");$("fCat").value="Investimento";$("fDesc").value=x.nome;camposLigados();$("fAtv").value=x.id}},
    {t:"Novo resgate ou provento",fn:function(){openDlg(null,false,null,"entrada");$("fCat").value="Investimentos";camposLigados();$("fAtv").value=x.id}},
    {sep:true},{t:"Editar “Como rende”",fn:function(){openAtivo(x);$("aRende").focus()}},{t:"Excluir…",perigo:true,fn:function(){openAtivo(x);$("del3").click();$("del3").focus()}}]};
}
function guardarHist(lista,mesSaldo){
  var tot=lista.reduce(function(t,x){return t+saldoHoje(x)},0),m=mesSaldo||nowMes();
  /* guarda também o saldo de cada investimento, para a evolução de cada um deixar de ser estimada */
  var it={};lista.forEach(function(x){if(x.id)it[x.id]=Math.round(saldoHoje(x)*100)/100});
  return db.doc("invest_hist/"+m).set({mes:m,saldo:tot,itens:it});
}
$("form3").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("err3").textContent="O banco de dados não está disponível agora.";return}
  var v=parseVal($("aSaldo").value);if(v===null||isNaN(v)||v<0){$("err3").textContent="Informe o saldo no formato 1.234,56.";return}
  var nome=$("aNome").value.trim();if(!nome){$("err3").textContent="Escreva o nome.";return}
  var dia=$("aData").value;if(!/^\d{4}-\d{2}-\d{2}$/.test(dia)||dia>isoHoje()){$("err3").textContent="Escolha a data do saldo (hoje ou antes).";return}
  var id=ativoEd?ativoEd.id:"a"+Date.now().toString(36);
  var o={nome:nome,tipo:$("aTipo").value,saldo:v,data:dia},rt=$("aRende").value;
  if(rt){var tx=rt==="poupanca"?0:parseVal($("aTaxa").value);if(tx===null)tx=rt==="cdi"?100:0;if(isNaN(tx)||tx<0||tx>(rt==="cdi"?300:100)){$("err3").textContent="Confira a taxa (só números, ex.: 100 ou 6,5).";return}o.rende={tipo:rt,taxa:tx}}
  var nova=carteira.filter(function(x){return x.id!==id}).concat([Object.assign({id:id},o)]);
  $("salvar3").disabled=true;
  guard(Promise.all([db.doc("carteira/"+id).set(o),guardarHist(nova,dia.slice(0,7))])).then(function(){var ed=!!ativoEd;closeAtivo();toast(ed?"Investimento atualizado":"Investimento adicionado")}).catch(function(){}).then(function(){$("salvar3").disabled=false});
});
$("del3").addEventListener("click",function(){
  if(!ativoEd||!db)return;var b=$("del3");
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Confirmar exclusão";return}
  var a0=ativoEd,resto=carteira.filter(function(x){return x.id!==a0.id});
  excluir([{path:"carteira/"+a0.id,data:sem(a0)}],"Investimento “"+a0.nome+"” excluído",function(){closeAtivo();guardarHist(resto).catch(function(){})},function(){guardarHist(resto.concat([a0])).catch(function(){})}).catch(function(){});
});
/* metas: cada meta pode ter 1 investimento de onde vem o dinheiro (e cada investimento serve a 1 meta) */
function metaAtivo(g){return g&&g.ativoId?carteira.filter(function(x){return x.id===g.ativoId})[0]||null:null}
function ritmoAtivo(x){
  var q=nowMes(),L=[];for(var i=0;i<3;i++){L.push(q);q=shift(q,-1)}
  return docs.filter(function(d){return d.ativoId===x.id&&isPago(d)&&L.indexOf(d.mes)>-1}).reduce(function(t,d){return t+sinalMov(d)*num(d.valor)},0)/3;
}
var MARCOS={25:"Um quarto do caminho.",50:"Metade do caminho.",75:"Falta pouco!",100:"Meta completa!"};
/* comemora uma vez cada marco (25, 50, 75 e 100%). Marcos que já tinham passado antes desta versão entram sem festa. */
function marcosMeta(g,pc){
  if(!db||!g.id)return;var feitos=Array.isArray(g.marcos)?g.marcos:null,ating=[25,50,75,100].filter(function(k){return pc*100>=k-1e-9});
  if(!feitos){db.doc("metas/"+g.id).update({marcos:ating}).catch(function(){});g.marcos=ating;return}
  var novos=ating.filter(function(k){return feitos.indexOf(k)<0});if(!novos.length)return;
  g.marcos=feitos.concat(novos);db.doc("metas/"+g.id).update({marcos:g.marcos}).catch(function(){});
  var k=novos[novos.length-1];celebra(g.nome+" chegou a "+k+"%! "+MARCOS[k]);
}
var celebraTm=null;
/* cnq: conquista comemorada, para o balão também abrir o escudo dela */
function celebra(txt,cnq){
  var c=$("celebra");if(!c)return;if(cnq)c.dataset.cnq=cnq;else delete c.dataset.cnq;som("conquista");c.textContent="";c.classList.toggle("brilho",typeof gamOn==="function"&&gamOn("gamBrilho")&&!(perfil&&perfil.semAnim));c.appendChild(el("span","st","★"));c.appendChild(el("span",null,txt));
  clearTimeout(celebraTm);c.hidden=false;void c.offsetWidth;c.classList.add("on");
  celebraTm=setTimeout(function(){c.classList.remove("on");setTimeout(function(){if(!c.classList.contains("on"))c.hidden=true},300)},4000);
}
function metaOpcoes(g){
  var s=$("mAtv");s.textContent="";var o0=el("option",null,"Toda a carteira");o0.value="";s.appendChild(o0);
  carteira.slice().sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),"pt-BR")}).forEach(function(x){
    var dono=metas.filter(function(m){return m.ativoId===x.id&&(!g||m.id!==g.id)})[0];
    var o=el("option",null,x.nome+" · "+money(saldoHoje(x))+(dono?" (já é da meta "+dono.nome+")":""));o.value=x.id;o.disabled=!!dono;s.appendChild(o)});
  s.value=g&&g.ativoId&&metaAtivo(g)?g.ativoId:"";mAtvNota();
}
function mAtvNota(){var x=carteira.filter(function(c){return c.id===$("mAtv").value})[0];$("mAtvN").textContent=x?"O progresso usa o saldo de "+x.nome+(x.rende&&x.rende.tipo?", com o rendimento calculado até hoje.":"."):"O progresso usa a soma de todos os investimentos.";}
$("mAtv").addEventListener("change",mAtvNota);
function openMeta(g){
  metaEd=g||null;$("err4").textContent="";$("dt4").textContent=g?"Editar meta":"Nova meta de investimento";
  $("mNome").value=g?g.nome:"";$("mAlvo").value=g?String(g.alvo).replace(".",","):"";$("mPrazo").value=g?g.prazo:"";metaOpcoes(g);
  $("del4").hidden=!g;$("del4").textContent="Excluir";$("del4").dataset.sure="";$("ov4").hidden=false;$("mNome").focus();
}
function closeMeta(){$("ov4").hidden=true;metaEd=null}
$("form4").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("err4").textContent="O banco de dados não está disponível agora.";return}
  var v=parseVal($("mAlvo").value);if(v===null||isNaN(v)||v<=0){$("err4").textContent="Informe o valor alvo, ex.: 10.000,00.";return}
  var pz=$("mPrazo").value;if(!/^\d{4}-\d{2}$/.test(pz)){$("err4").textContent="Escolha o mês do prazo.";return}
  var nome=$("mNome").value.trim();if(!nome){$("err4").textContent="Escreva o nome da meta.";return}
  var o={nome:nome,alvo:v,prazo:pz,ativoId:$("mAtv").value||""};$("salvar4").disabled=true;
  /* marcos já comemorados continuam valendo; meta nova começa sem nenhum */
  var av0=carteira.filter(function(x){return x.id===o.ativoId})[0],at0=av0?saldoHoje(av0):carteira.reduce(function(t,x){return t+saldoHoje(x)},0),pc1=at0/v*100;
  o.marcos=metaEd&&Array.isArray(metaEd.marcos)?metaEd.marcos.filter(function(k){return pc1>=k}):[25,50,75,100].filter(function(k){return pc1>=k});
  var p=metaEd?db.doc("metas/"+metaEd.id).set(o):db.collection("metas").add(o);
  guard(p).then(function(){var ed=!!metaEd;closeMeta();toast(ed?"Meta atualizada":"Meta criada")}).catch(function(){}).then(function(){$("salvar4").disabled=false});
});
$("del4").addEventListener("click",function(){
  if(!metaEd||!db)return;var b=$("del4");
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Confirmar exclusão";return}
  var m0=metaEd;excluir([{path:"metas/"+m0.id,data:sem(m0)}],"Meta “"+m0.nome+"” excluída",closeMeta).catch(function(){});
});
function s0Igual(){var v=parseVal($("iS0").value),a=typeof cinv.saldoInicial==="number"?cinv.saldoInicial:null;return v===a}
$("iS0").addEventListener("input",function(){
  var ii=$("iS0"),v=parseVal(ii.value);ii.dataset.editando="1";
  if(v!==null&&isNaN(v)){$("iS0b").disabled=true;$("iS0n").textContent="Use o formato 1.234,56.";return}
  $("iS0b").disabled=s0Igual();$("iS0n").textContent=s0Igual()?"Sem mudanças.":"Toque em Salvar para guardar.";
});
$("iS0").addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();if(!$("iS0b").disabled)$("iS0b").click()}});
$("iS0b").addEventListener("click",function(){
  if(!db){$("iS0n").textContent="Sem conexão com o banco agora.";return}
  var v=parseVal($("iS0").value);if(v!==null&&isNaN(v)){$("iS0n").textContent="Use o formato 1.234,56.";return}
  var b=$("iS0b");b.disabled=true;$("iS0n").textContent="Salvando…";
  guard(db.doc("config/invest").set(Object.assign({},cinv,{saldoInicial:v}))).then(function(){
    delete $("iS0").dataset.editando;$("iS0n").textContent=v===null?"Saldo de 2025 removido.":"Salvo: "+money(v);toast(v===null?"Saldo de 2025 removido":"Saldo de 2025 salvo");
  }).catch(function(){b.disabled=false;$("iS0n").textContent="Não foi possível salvar. Tente de novo."});
});
$("addAtivo").addEventListener("click",function(){openAtivo(null)});
$("addMeta").addEventListener("click",function(){openMeta(null)});
$("canc3").addEventListener("click",closeAtivo);$("canc4").addEventListener("click",closeMeta);
$("ov3").addEventListener("click",function(e){if(e.target===$("ov3"))closeAtivo()});
$("ov4").addEventListener("click",function(e){if(e.target===$("ov4"))closeMeta()});
$("iAnoP").addEventListener("click",function(){invAno--;renderInv()});
$("iAnoN").addEventListener("click",function(){invAno++;renderInv()});

function render(){renderIni();renderRecap();renderFin();renderRec();if(recVis==="busca")renderBusca();if(recVis==="cli")renderFat();renderAlert();renderInv();renderSugHist();renderOrg();if(typeof renderDesejos==="function")renderDesejos();if(typeof renderGam==="function"){renderGam();clearTimeout(gamConfTm);gamConfTm=setTimeout(confereConquistas,1500)}}

function diasAviso(k,pad){var v=perfil&&perfil[k];return typeof v==="number"&&v>=0?v:pad}
function avisosPag(){return docs.filter(function(d){return d.tipo==="saida"&&!isPago(d)&&d.dia!=null})
    .map(function(d){return {d:d,n:daysTo(dueDate(d))}}).filter(function(x){return x.n<=diasAviso("diasPag",7)}).sort(function(a,b){return a.n-b.n})}
function avisosDem(){var lim=diasAviso("diasDem",2);return (typeof allDem==="function"?allDem():[]).filter(function(d){return comigo(d)&&d.prazo})
    .map(function(d){return {d:d,n:nDias(d.prazo)}}).filter(function(x){return x.n<=lim}).sort(function(a,b){return a.n-b.n})}
var avLidos={},avVistos={},avLidoAte=0,avAbertoAte=0;
/* só anota chegadas depois de ler a lista da nuvem: antes disso um aviso antigo pareceria novo, e a lista poderia ser gravada por cima */
var avCarregado=false;
/* cada aviso tem uma chave por estado: "vai vencer" (p), "vence hoje" (h) e "venceu/atrasou" (v/a).
   Quando o estado muda, vira um aviso novo, que sobe para o topo da lista. */
function avKey(x,t){return t==="p"?"p:"+x.d.id+":"+(x.n<0?"v":x.n===0?"h":"p"):"d:"+x.d.id+":"+(x.n<0?"a":x.n===0?"h":"p")}
/* lido = marcado um a um (lista sincronizada) ou chegou antes do último "Marcar todas como lidas" (vale para todos os aparelhos) */
function avLido(k){return !!avLidos[k]||(avLidoAte>0&&(avVistos[k]||0)<=avLidoAte)}
function naoLido(t){return function(x){return !avLido(avKey(x,t))}}
/* o número do sino conta só o que chegou depois da última vez que o painel foi aberto */
function avNovoNoSino(k){return (avVistos[k]||0)>avAbertoAte}
/* avisos ficam no sino por até 3 dias depois que chegam; depois somem sozinhos (o lançamento ou a demanda continua no app) */
var AV_DIAS=3,avSalvaTm=null;
/* "Atenção" quando um prazo passa com o app aberto (não toca nos primeiros segundos, enquanto os dados chegam,
   nem logo depois de outro som, como o da demanda nova que já chega atrasada) */
var AV_T0=Date.now(),avSomTm=null;
function somAtraso(k){if(!/:[va]$/.test(k)||Date.now()-AV_T0<10000||document.hidden)return;clearTimeout(avSomTm);avSomTm=setTimeout(function(){if(Date.now()-somUltimo>1500)som("atencao")},1200)}
function avChegou(x,t){
  var k=avKey(x,t);
  if(!avCarregado)return avVistos[k]||Date.now();
  if(!avVistos[k]){avVistos[k]=Date.now();somAtraso(k);clearTimeout(avSalvaTm);avSalvaTm=setTimeout(avSalva,1500)}
  return avVistos[k];
}
function avSalva(){
  if(!db||!avCarregado)return;var lim=Date.now()-30*86400000;
  /* chaves de demandas novas ("n:") só saem quando a demanda já não existe mais no ClickUp/Trello,
     senão uma demanda antiga voltaria a aparecer como nova */
  var ext=typeof cuDem!=="undefined"?cuDem.concat(trDem):[],abertas={};ext.forEach(function(d){abertas["n:"+d.id]=1});
  Object.keys(avVistos).forEach(function(k){
    if(k.indexOf("n:_ini:")===0)return;
    if(k.indexOf("n:")===0){if(ext.length&&!abertas[k]&&avVistos[k]<lim)delete avVistos[k];return}
    if(avVistos[k]<lim)delete avVistos[k]});
  db.doc("config/avisos").set({vistos:avVistos},{mergeFields:["vistos"]}).catch(function(){});
}
/* lista do sino: só o que chegou há menos de 3 dias, mais novos primeiro */
function avRecentes(L,t){
  var lim=Date.now()-AV_DIAS*86400000;
  return L.map(function(x){x.em=avChegou(x,t);return x}).filter(function(x){return x.em>lim})
    .sort(function(a,b){return b.em-a.em||a.n-b.n});
}
/* demandas novas do ClickUp e do Trello: ficam no sino por 3 dias depois de chegarem.
   Na primeira leitura de cada fonte, o que já existe conta como antigo (não enche o sino de uma vez). */
/* separa as demandas de fora por fonte: ClickUp e cada quadro do Trello (assim um quadro ligado depois também tem a sua primeira leitura) */
function porFonte(cu,tr){
  var Q={},R=[{k:"cu",L:cu}];
  tr.forEach(function(d){var k="tr"+(d._q?":"+d._q:"");if(!Q[k]){Q[k]={k:k,L:[]};R.push(Q[k])}Q[k].L.push(d)});
  return R;
}
function avNovasSino(){
  if(typeof cuDem==="undefined"||!avCarregado)return [];
  var agora=Date.now(),R=[],mudou=false,M={};allDem().forEach(function(d){M[d.id]=d});
  porFonte(cuDem,trDem).forEach(function(f){
    var L=f.L.filter(function(d){return d.status!=="entregue"});if(!L.length)return;
    /* quem já usava o app: a fonte conta como conhecida se alguma demanda dela já foi vista */
    var ini="n:_ini:"+f.k,prim=!avVistos[ini];if(prim&&L.some(function(d){return avVistos["n:"+d.id]})){prim=false;avVistos[ini]=agora;mudou=true}if(prim){avVistos[ini]=agora;mudou=true}
    L.forEach(function(d){var k="n:"+d.id;if(!avVistos[k]){avVistos[k]=prim?1:agora;mudou=true}R.push({d:M[d.id]||d,k:k,em:avVistos[k]})});
  });
  if(mudou){clearTimeout(avSalvaTm);avSalvaTm=setTimeout(avSalva,1500)}
  var lim=agora-AV_DIAS*86400000;
  return R.filter(function(x){return x.em>lim}).sort(function(a,b){return b.em-a.em});
}
function novaNaoLida(x){return !avLido(x.k)}
/* lembrete mensal de backup (Configurações › Dados): chega no dia escolhido se ainda não houve backup desde então */
function avBackupSino(){
  if(!perfil||perfil.backupLembrete===false||!db||!avCarregado)return [];
  var t=today(),dia=Math.min(28,Math.max(1,+perfil.backupDia||1)),m=t.getFullYear()+"-"+pad(t.getMonth()+1),marco=m+"-"+pad(dia);
  if(isoHoje()<marco||(perfil.ultimoBackup||"")>=marco)return [];
  var k="b:"+m;if(!avVistos[k]){avVistos[k]=Date.now();clearTimeout(avSalvaTm);avSalvaTm=setTimeout(avSalva,1500)}
  return avVistos[k]>Date.now()-AV_DIAS*86400000?[{k:k,em:avVistos[k]}]:[];
}
function avPagSino(){return avRecentes(avisosPag(),"p")}
function avDemSino(){return avRecentes(avisosDem(),"d")}
function renderAlert(){
  var box=$("alerta");box.textContent="";
  var Lp=avPagSino().filter(naoLido("p")).sort(function(a,b){return a.n-b.n}),Ld=avDemSino().filter(naoLido("d")).sort(function(a,b){return a.n-b.n}),tot=Lp.filter(function(x){return avNovoNoSino(avKey(x,"p"))}).length+Ld.filter(function(x){return avNovoNoSino(avKey(x,"d"))}).length+avNovasSino().concat(avBackupSino()).filter(function(x){return novaNaoLida(x)&&avNovoNoSino(x.k)}).length;
  $("avN").hidden=!tot;$("avN").textContent=String(tot);$("avBtn").setAttribute("aria-label",tot?"Avisos: "+tot+(tot===1?" não lido":" não lidos"):"Avisos");
  if(!$("ov9").hidden)renderAvisos();
  /* a faixa mostra só o que vence até amanhã (ou já venceu); o resto fica no sino */
  function abreSino(){var b=el("button","mini","Ver todos no sino");b.type="button";b.addEventListener("click",function(){$("avBtn").click()});return b}
  if(document.body.dataset.area==="org"){
    var D=Ld.filter(function(x){return x.n<=1});
    if(!D.length){box.hidden=true;return}
    box.hidden=false;box.className="alerta "+(D.some(function(x){return x.n<0})?"bad":"warn");
    var nAt=D.filter(function(x){return x.n<0}).length;box.appendChild(el("strong",null,nAt===D.length?(D.length===1?"Ei, 1 entrega atrasada":"Ei, "+D.length+" entregas atrasadas"):(D.length===1?"Ei, 1 entrega pra hoje ou amanhã":"Ei, "+D.length+" entregas pedindo atenção")));
    var G={},ord=[];D.forEach(function(x){var k=x.d.clienteId+"|"+x.d.prazo;if(!G[k]){G[k]=[];ord.push(k)}G[k].push(x)});
    ord.slice(0,3).forEach(function(k){var g=G[k],x=g[0],r=el("div","ai");
      r.appendChild(el("span",null,(g.length>1?cliNome(x.d.clienteId)+" · "+plural(g.length,"demanda","demandas"):x.d.titulo+" · "+cliNome(x.d.clienteId))+" · "+quando(x.n)));box.appendChild(r)});
    var r2=el("div","ai fim");if(ord.length>3)r2.appendChild(el("span",null,"e mais "+plural(ord.length-3,"grupo","grupos")+"."));r2.appendChild(abreSino());box.appendChild(r2);
    return;
  }
  var L=Lp.filter(function(x){return x.n<=1});
  if(!L.length){box.hidden=true;return}
  box.hidden=false;box.className="alerta "+(L.some(function(x){return x.n<0})?"bad":"warn");
  box.appendChild(el("strong",null,L.length===1?"Ei, 1 boleto pedindo atenção":"Ei, "+L.length+" boletos pedindo atenção"));
  L.slice(0,3).forEach(function(x){
    var r=el("div","ai");
    r.appendChild(el("span",null,curto(x.d)+" · "+quandoVence(x.n)+(typeof x.d.valor==="number"?" · "+money(x.d.valor):" · valor a informar")));
    var b=el("button","mini","Marcar como pago");b.type="button";b.addEventListener("click",function(){toggle(x.d)});r.appendChild(b);box.appendChild(r);
  });
  if(L.length>3){var r3=el("div","ai fim");r3.appendChild(el("span",null,"e mais "+(L.length-3)+"."));r3.appendChild(abreSino());box.appendChild(r3)}
}

function kvRow(dl,k,v,nd){dl.appendChild(el("dt",null,k));dl.appendChild(el("dd",nd?"nd":null,v))}
/* imóvel quitado (cfg.quitadoEm = AAAA-MM-DD): as cobranças do imóvel que ficaram em aberto saem de todas as telas, avisos e
   calendários. Nada é apagado: elas continuam guardadas (docsTodos) e voltam se a opção for desmarcada. */
var FIN_ANO0=2026,quitDet=false;
function quitado(){return /^\d{4}-\d{2}-\d{2}$/.test(cfg.quitadoEm||"")}
function doImovel(d){return GRUPOS_APT.indexOf(d.grupo)>-1}
function filtraQuitado(){docs=quitado()?docsTodos.filter(function(d){return !doImovel(d)||isPago(d)}):docsTodos}
function finAnoMax(){return quitado()?+cfg.quitadoEm.slice(0,4):9999}
function finAnoHoje(){return Math.max(FIN_ANO0,Math.min(new Date().getFullYear(),finAnoMax()))}
/* tela de conclusão, no ano da quitação */
function renderQuitado(){
  var q=quitado(),on=q&&finVis==="ano"&&finAno===finAnoMax();$("fQuit").hidden=!on;$("v-financiamento").classList.toggle("quitado",on&&!quitDet);if(!on)return;
  var P=docs.filter(function(d){return doImovel(d)&&isPago(d)}).sort(byMes),dt=cfg.quitadoEm.split("-"),temS=P.some(function(d){return d.grupo==="sinal"}),tot=sum(P)+(!temS&&typeof cfg.sinal==="number"?cfg.sinal:0),nome=((perfil&&perfil.nome)||"").trim().split(" ")[0];
  $("fQuitT").textContent="Parabéns"+(nome?", "+nome:"")+"! O imóvel é todo seu desde "+(+dt[2])+" de "+MESES[+dt[1]-1].toLowerCase()+" de "+dt[0]+".";
  var k=$("fQuitK");k.textContent="";
  var itens=[["Total pago",money(tot)],["Pagamentos feitos",String(P.length)]];
  if(P.length){var a=P[0].mes.split("-"),n=(+dt[0]-+a[0])*12+(+dt[1]-+a[1]);if(n>0)itens.push(["Do primeiro pagamento à quitação",plural(n,"mês","meses")])}
  itens.forEach(function(x){var b=el("div");b.appendChild(el("b",null,x[1]));b.appendChild(el("span","note",x[0]));k.appendChild(b)});
  $("fQuitV").textContent=quitDet?"Esconder os pagamentos":"Ver os pagamentos de "+finAno;
}
function renderFin(){
  finAno=Math.max(FIN_ANO0,Math.min(finAno,finAnoMax()));var qt=quitado();renderQuitado();
  var mens=docs.filter(function(d){return d.grupo==="entrada_mensal"}).sort(byMes);
  var anu=docs.filter(function(d){return d.grupo==="entrada_anual"}).sort(byMes);
  var ent=mens.concat(anu).sort(byMes);
  var ob=docs.filter(function(d){return d.grupo==="obra"}).sort(byMes);
  var sinal=typeof cfg.sinal==="number"?cfg.sinal:sum(docs.filter(function(d){return d.grupo==="sinal"&&isPago(d)})),lanc=sum(ent),pagoE=sinal+sum(ent.filter(isPago));
  var temTot=typeof cfg.entradaTotal==="number";
  var totE=temTot?cfg.entradaTotal:sinal+lanc;
  // resumo
  $("fPago").textContent=money(pagoE);
  $("fPagoN").textContent=totE?PCT.format(Math.min(1,pagoE/totE))+" de "+money(totE):"Sem parcelas lançadas";
  $("fFalta").textContent=money(qt?0:Math.max(0,totE-pagoE));
  $("fFaltaN").textContent=qt?"Imóvel quitado":temTot?"Pelo total da entrada informado":"Só considera o que está lançado";
  var pend=ent.concat(ob).concat(docs.filter(function(d){return d.grupo==="financiamento"})).filter(function(d){return !isPago(d)&&d.dia!=null}).sort(function(a,b){return dueDate(a)-dueDate(b)});
  if(pend.length){var p=pend[0];$("fProx").textContent=fdate(p).slice(0,5);$("fProxN").textContent=curto(p)+" · "+quandoVence(daysTo(dueDate(p)))}
  else{$("fProx").textContent="—";$("fProxN").textContent=qt?"Imóvel quitado":"Nenhum boleto pendente"}
  // progresso e gráfico da entrada
  $("fProgFl").style.width=(totE?Math.min(100,pagoE/totE*100):0)+"%";
  $("fProgN").textContent=money(pagoE)+" pagos de "+money(totE)+(temTot?"":" lançados (informe o total da entrada em Dados do contrato)");
  var mc=$("fMc");mc.textContent="";
  var anoAt=String(finAno);$("fAno").textContent=anoAt;$("fAnoBox").hidden=finVis!=="ano";$("fAnoH").hidden=finAno===finAnoHoje();$("fAnoP").disabled=finAno<=FIN_ANO0;$("fAnoN").disabled=finAno>=finAnoMax();$("addPagFin").hidden=qt;$("addAmort").parentNode.classList.toggle("quit",qt);
  var apt=docs.filter(function(d){return d.grupo==="entrada_mensal"||d.grupo==="entrada_anual"||d.grupo==="sinal"||d.grupo==="obra"||d.grupo==="financiamento"||d.grupo==="amortizacao"});
  var por={};apt.forEach(function(d){if(finVis==="ano"&&d.mes.slice(0,4)!==anoAt)return;var o=por[d.mes]||(por[d.mes]={t:0,p:0});o.t+=num(d.valor);if(isPago(d))o.p+=num(d.valor)});
  var ks=Object.keys(por).sort(),lista=[],mx=0;
  if(finVis==="ano"){for(var q=1;q<=12;q++)lista.push(anoAt+"-"+pad(q))}
  else if(ks.length){var c0=ks[0],gu=0;while(c0<=ks[ks.length-1]&&gu++<600){lista.push(c0);c0=shift(c0,1)}}
  ks.forEach(function(k){mx=Math.max(mx,por[k].t)});
  $("fvN").textContent=finVis==="ano"?"":(lista.length?"De "+label(lista[0])+" a "+label(lista[lista.length-1]):"");
  if(!lista.length)mc.appendChild(el("div","vazio","Sem pagamentos lançados."));
  lista.forEach(function(k){
    var o=por[k]||{t:0,p:0},c=el("div","mc"+(o.t?"":" vz"));c.dataset.k=k;c.title=label(k)+": "+(o.t?money(o.p)+" pagos de "+money(o.t):"sem lançamentos");
    var st=el("div","st");st.style.height=(o.t?Math.max(3,o.t/mx*100):2)+"%";
    var i=el("i");i.style.height=(o.t?o.p/o.t*100:0)+"%";st.appendChild(i);c.appendChild(st);
    var lt=el("span","l",MES3[+k.slice(5)-1]);lt.setAttribute("aria-label",label(k));lt.appendChild(el("small",null,k.slice(0,4)));c.appendChild(lt);mc.appendChild(c);
  });
  var cur=mc.querySelector('[data-k="'+(finVis==="ano"&&anoAt!==initialMes().slice(0,4)?anoAt+"-01":initialMes())+'"]');$("fMcW").scrollLeft=cur?Math.max(0,cur.offsetLeft-120):0;
  // lista de parcelas
  var fl=$("fList");fl.textContent="";
  if(!ent.length)fl.appendChild(el("div","vazio","Nenhuma parcela da entrada lançada."));
  else if(finVis==="ano"&&!ent.some(function(d){return d.mes.slice(0,4)===anoAt}))fl.appendChild(el("div","vazio","Nenhuma parcela da entrada em "+anoAt+". Veja a visão geral."));
  ent.filter(function(d){return finVis!=="ano"||d.mes.slice(0,4)===anoAt}).forEach(function(d){fl.appendChild(row(d,true))});
  var tm=mens.length?mens[0].total:0,ta=anu.length?anu[0].total:0,parts=[];
  if(tm-mens.length>0)parts.push((tm-mens.length)+" mensais");
  if(ta-anu.length>0)parts.push((ta-anu.length)+" anuais");
  $("fPN").textContent=parts.length&&!qt?"Faltam lançar: "+parts.join(" e "):"";
  // contrato
  var cm=$("fComp");cm.textContent="";
  if(typeof cfg.valorImovel==="number"&&cfg.valorImovel>0){
    var e1=num(cfg.entradaTotal),f1=num(cfg.saldoFinanciado),sb=num(cfg.subsidios),soma=e1+f1+sb,resto=Math.max(0,cfg.valorImovel-soma);
    var seg=[["Entrada",e1,"var(--good)"],["Financiamento Caixa",f1,"var(--chart-b)"],["Subsídios (FGTS/União e CEHAB)",sb,"var(--payne)"],[typeof cfg.condicionada==="number"?"Condicionada menos abatimento (dispensada)":"Diferença a conferir",resto,"var(--warn)"]];
    if(soma<=0){var vz=el("div","vazio-c");vz.appendChild(el("b",null,"Complete os dados do contrato"));vz.appendChild(el("span","note","Informe o total da entrada, o saldo financiado pela Caixa e os subsídios em Dados do contrato. Aí a barra mostra como os "+money(cfg.valorImovel)+" do imóvel são pagos."));var bt=el("button","btn ghost sm","Abrir Dados do contrato");bt.type="button";bt.addEventListener("click",function(){$("editCfg").click()});vz.appendChild(bt);cm.appendChild(vz)}else{
    var comp=el("div","comp");
    seg.forEach(function(x){if(x[1]>0){var i=el("i");i.style.width=(x[1]/Math.max(cfg.valorImovel,soma)*100)+"%";i.style.background=x[2];i.title=x[0]+": "+money(x[1]);comp.appendChild(i)}});
    cm.appendChild(comp);
    cm.appendChild(el("div","note",seg.filter(function(x){return x[1]>0}).map(function(x){return x[0]+" "+money(x[1])}).join("  ·  ")));}
  } else cm.appendChild(el("div","note","Informe o valor do imóvel em Dados do contrato para ver como ele é pago."));
  var kv=$("fKv");kv.textContent="";
  function put(k,v,f){var ok=typeof v==="number";kvRow(kv,k,ok?f(v):"Não informado",!ok)}
  put("Valor do imóvel",cfg.valorImovel,money);put("Sinal pago",cfg.sinal,money);put("Total da entrada",cfg.entradaTotal,money);
  put("Saldo financiado (Caixa)",cfg.saldoFinanciado,money);put("Prazo",cfg.prazo,function(v){return plural(v,"mês","meses")});
  put("Subsídios (não saem do seu bolso)",cfg.subsidios,money);
  put("Parcela estimada (sem seguro)",cfg.parcelaEstimada,money);
  put("Parcela móvel (construtora, paga com o financiamento)",cfg.parcelaMovel,money);put("Parcela condicionada (dispensada se adimplente)",cfg.condicionada,money);put("Seguro mensal (MIP e DFI)",cfg.seguro,money);
  if(cfg.primeiroEncargo)kvRow(kv,"Primeiro encargo (juros de obra)",cfg.primeiroEncargo.split("-").reverse().join("/"),false);
  kvRow(kv,"Entrega das chaves",cfg.chaves?label(cfg.chaves):"Não informado",!cfg.chaves);
  if(qt)kvRow(kv,"Quitado em",brD(cfg.quitadoEm),false);
  else if(typeof cfg.parcelaEstimada==="number"&&typeof cfg.prazo==="number")kvRow(kv,"Total estimado a pagar à Caixa",money((cfg.parcelaEstimada+num(cfg.seguro))*cfg.prazo),false);
  // pagamentos Caixa
  function vis(d){return finVis!=="ano"||d.mes.slice(0,4)===anoAt}
  var obraL=docs.filter(function(d){return d.grupo==="obra"}).sort(byMes);
  var finL=docs.filter(function(d){return d.grupo==="financiamento"}).sort(byMes);
  var amL=docs.filter(function(d){return d.grupo==="amortizacao"}).sort(byMes);
  finL.forEach(function(d,ix){d.parc=ix+1});
  var prz=typeof cfg.prazo==="number"?cfg.prazo:null,pc=typeof cfg.parcelaEstimada==="number"&&cfg.parcelaEstimada>0?cfg.parcelaEstimada:null;
  var totAm=sum(amL.filter(isPago)),nAm=pc?Math.floor(totAm/pc+1e-9):0,pagas=finL.filter(isPago).length;
  var semObra=semObraEm(),cxView=cxVer();$("cx-obra").hidden=semObra;$("cxSub").hidden=semObra;
  $("cx-obra").setAttribute("aria-pressed",cxView==="obra");$("cx-fin").setAttribute("aria-pressed",cxView==="fin");
  $("fCxAm").hidden=cxView!=="fin";$("fCxBar").hidden=cxView!=="fin";
  var k2=$("fCxKv");k2.textContent="";var cl=$("fCxList");cl.textContent="";var lst;
  if(cxView==="obra"){
    kvRow(k2,"Total pago em evolução de obra",money(sum(obraL.filter(isPago))),false);
    kvRow(k2,"Lançamentos pagos",obraL.filter(isPago).length+" de "+obraL.length,false);
    kvRow(k2,"Ainda a pagar",money(sum(obraL.filter(function(d){return !isPago(d)}))),false);
    lst=obraL.filter(vis);
    if(!lst.length)cl.appendChild(el("div","vazio",obraL.length?"Nada de evolução de obra em "+anoAt+". Veja a visão geral.":"Nenhum pagamento de evolução de obra registrado. Use “+ Registrar pagamento”."));
    $("fCxN").textContent="A evolução de obra em si você acompanha no app Habitação Caixa; aqui ficam só os valores que você paga.";
  } else {
    var feitas=Math.min(prz||1e9,pagas+nAm);
    kvRow(k2,"Parcelas pagas",prz?pagas+" de "+prz:String(pagas),false);
    kvRow(k2,"Parcelas quitadas por amortização",pc?"≈ "+nAm:"informe a parcela em Dados do contrato",!pc);
    if(prz)kvRow(k2,"Parcelas restantes",qt?"0":String(Math.max(0,prz-feitas)),false);
    kvRow(k2,"Total pago em parcelas",money(sum(finL.filter(isPago))),false);
    kvRow(k2,"Total amortizado",money(totAm),false);
    if(pc&&prz&&!qt)kvRow(k2,"Falta pagar, estimativa (com seguro)",money(Math.max(0,prz-feitas)*(pc+num(cfg.seguro))),false);
    $("fCxFl").style.width=(qt?100:prz?Math.min(100,feitas/prz*100):0)+"%";
    lst=finL.concat(amL).sort(byMes).filter(vis);
    if(!lst.length)cl.appendChild(el("div","vazio",finL.length+amL.length?"Nada do financiamento em "+anoAt+". Veja a visão geral.":"Nenhuma parcela ou amortização registrada ainda."));
    $("fCxN").textContent="Amortização: o valor dividido pela parcela estimada dá o número aproximado de parcelas quitadas, que contam como pagas. O número exato vem do extrato da Caixa.";
  }
  lst.forEach(function(d){cl.appendChild(row(d,true))});
  $("fKvN").textContent=qt?"":"As parcelas do financiamento só começam depois da entrega das chaves. Quando você informar a parcela e a data, elas entram aqui.";
}

var CFGMAP={cImovel:"valorImovel",cSinal:"sinal",cEntrada:"entradaTotal",cSaldo:"saldoFinanciado",cParcela:"parcelaEstimada",cSub:"subsidios",cSeg:"seguro",cMovel:"parcelaMovel",cCond:"condicionada"};
function openCfg(){
  $("err2").textContent="";
  Object.keys(CFGMAP).forEach(function(id){var v=cfg[CFGMAP[id]];$(id).value=typeof v==="number"?String(v).replace(".",","):""});
  $("cPrazo").value=typeof cfg.prazo==="number"?cfg.prazo:"";$("cChaves").value=cfg.chaves||"";$("cEnc").value=cfg.primeiroEncargo||"";
  $("cQuit").checked=quitado();$("cQuitD").value=quitado()?cfg.quitadoEm:"";$("cQuitD").max=isoHoje();quitCampos();
  $("ov2").hidden=false;$("cImovel").focus();
}
function quitCampos(){
  var on=$("cQuit").checked,A=docsTodos.filter(function(d){return doImovel(d)&&!isPago(d)});$("lQuit").hidden=!on;$("cQuitD").disabled=!on;if(on&&!$("cQuitD").value)$("cQuitD").value=isoHoje();
  $("cQuitN").textContent=A.length?plural(A.length,"cobrança em aberto será encerrada","cobranças em aberto serão encerradas")+" ("+money(sum(A))+"). O que já foi pago continua.":"Não há cobranças em aberto.";
}
$("cQuit").addEventListener("change",quitCampos);
function closeCfg(){$("ov2").hidden=true}
$("editCfg").addEventListener("click",openCfg);
$("canc2").addEventListener("click",closeCfg);
$("ov2").addEventListener("click",function(e){if(e.target===$("ov2"))closeCfg()});
$("form2").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("err2").textContent="O banco de dados não está disponível agora.";return}
  var o={},bad=false;
  Object.keys(CFGMAP).forEach(function(id){var v=parseVal($(id).value);if(v!==null&&isNaN(v)){bad=true;v=null}o[CFGMAP[id]]=v});
  if(bad){$("err2").textContent="Algum valor está inválido. Use o formato 1.234,56.";return}
  var pz=$("cPrazo").value?Number($("cPrazo").value):null;if(pz!==null&&(!isFinite(pz)||pz<1)){$("err2").textContent="Prazo inválido.";return}
  o.prazo=pz;o.chaves=$("cChaves").value||null;o.primeiroEncargo=$("cEnc").value||null;
  var q0=quitado()?cfg.quitadoEm:null,q1=$("cQuit").checked?$("cQuitD").value:null;
  if(q1!==null&&(!/^\d{4}-\d{2}-\d{2}$/.test(q1)||q1>isoHoje()||+q1.slice(0,4)<FIN_ANO0)){$("err2").textContent="Escolha a data da quitação, de "+FIN_ANO0+" até hoje.";return}
  o.quitadoEm=q1;$("salvar2").disabled=true;
  guard(db.doc("config/contrato").set(Object.assign({},cfg,o))).then(function(){closeCfg();if(q1&&!q0){quitDet=false;finVis="ano";$("fv-ano").setAttribute("aria-pressed",true);$("fv-all").setAttribute("aria-pressed",false);finAno=+q1.slice(0,4);renderFin();window.scrollTo(0,0);celebra("Imóvel quitado!")}else toast(q0&&!q1?"Quitação desfeita: as cobranças voltaram":"Dados do contrato salvos")}).catch(function(){}).then(function(){$("salvar2").disabled=false});
});

function aviso(t){var a=$("aviso");a.textContent=t||"";a.hidden=!t}
function guard(p){return p.catch(function(e){toast("Não foi possível salvar agora ("+(e&&e.code||"erro")+"). Tente de novo.","erro");throw e})}
function isoHoje(){var t=today();return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0")}
function toggle(d){
  if(!db)return;if(!d||!d.id){aviso("Não foi possível identificar este lançamento. Recarregue a página.");return}
  if(quitado()&&doImovel(d)&&isPago(d)){toast("O imóvel já está quitado","erro");return}
  var novo=d.status==="pago"?"pendente":"pago";
  guard(db.doc("lancamentos/"+d.id).update({status:novo,pagoEm:novo==="pago"?isoHoje():""})).then(function(){if(novo==="pago")som("pago");toast(novo==="pago"?(d.tipo==="entrada"?"Marcado como recebido":"Marcado como pago"):"Voltou para em aberto")}).catch(function(){});
}

var natSel=null;
function lerNat(){return tipo==="entrada"&&$("fCat").value==="Investimentos"?(natSel||(RE_PROV.test($("fDesc").value)?"provento":"resgate")):null}
/* data em que foi pago/recebido: editável (não precisa ser hoje) */
function campoPagoEm(){
  var vis=!!(editing&&editing.status==="pago")||(!editing&&$("fJaPago").checked);
  $("lPagoEm").hidden=!vis;$("lPagoEmT").textContent=tipo==="entrada"?"Recebido em":"Pago em";
  if(vis&&!$("fPagoEm").value)$("fPagoEm").value=(editing&&editing.pagoEm)||isoHoje();
}
var GRUPOS_APT=["entrada_mensal","entrada_anual","sinal","obra","financiamento","amortizacao"];
function setTipo(t){
  tipo=t;if($("lPagoT"))$("lPagoT").textContent=t==="entrada"?"Já foi recebido":"Já está pago";$("tSai").setAttribute("aria-pressed",t==="saida");$("tEnt").setAttribute("aria-pressed",t==="entrada");
  var cur=$("fCat").value,L=t==="saida"?CATS_SAI:CATS_ENT;$("fCat").textContent="";
  L.forEach(function(c){var o=el("option",null,c);o.value=c;$("fCat").appendChild(o)});
  /* editando um lançamento de uma categoria que saiu da lista (ou veio de uma importação): ela continua como opção */
  var fora=editing&&editing.tipo===t&&editing.categoria&&L.indexOf(editing.categoria)<0?editing.categoria:"";
  if(fora){var of0=el("option",null,fora);of0.value=fora;$("fCat").appendChild(of0)}
  var on=el("option",null,"+ Nova ou editar categorias…");on.value="__nova";$("fCat").appendChild(on);
  if(cur&&(L.indexOf(cur)>-1||cur===fora))$("fCat").value=cur;$("fCat").dataset.ant=$("fCat").value;
  var e=t==="entrada";
  $("lDesc").textContent=e?"De onde vem (cliente, serviço…)":"Com o que é o gasto";
  $("fDesc").placeholder=e?"ex.: cliente fixo, freela de identidade visual":"ex.: Internet, fatura do cartão";
  $("lDia").textContent=e?"Data do recebimento":"Data do vencimento";
  $("salvar").textContent=e?"Salvar entrada":"Salvar saída";
  $("salvar").className="btn "+(e?"ent":"sai");
  $("dt").textContent=(editing?"Editar ":"Nova ")+(e?"entrada":"saída");
  $("lGrp").hidden=e||!!(editing&&/^(entrada_|sinal)/.test(editing.grupo||""));
  $("lCli").hidden=!e;if(e)cliOpcoes();
  camposLigados();campoPagoEm();
}
/* mostra "Em qual investimento?" para aportes/resgates e destaca "Parte do apartamento" para gastos do apartamento */
var RE_APT=/apart|financ|obra|caixa|construt|imovel|imóvel/i;
function grupoPorTexto(t){t=norm(t);if(/amortiza/.test(t))return "amortizacao";if(/juros de obra|evolucao de obra|obra/.test(t))return "obra";if(/sinal/.test(t))return "sinal";if(/anual|intermedi|balao/.test(t))return "entrada_anual";if(/entrada|construtora/.test(t))return "entrada_mensal";if(/financiamento|caixa/.test(t))return "financiamento";return ""}
function camposLigados(){
  var cat=$("fCat").value,inv=(tipo==="saida"&&cat==="Investimento")||(tipo==="entrada"&&cat==="Investimentos");
  $("lAtv").hidden=!inv;$("fAtvN").hidden=!inv;
  var ent=tipo==="entrada"&&inv;$("lNat").hidden=!ent;
  if(ent){var nat=natSel||(RE_PROV.test($("fDesc").value)?"provento":"resgate");$("nProv").setAttribute("aria-pressed",nat==="provento");$("nRes").setAttribute("aria-pressed",nat==="resgate")}
  if(inv){
    var s=$("fAtv"),v=s.dataset.escolhi?s.value:s.value||(editing&&editing.ativoId)||"";s.textContent="";
    var o0=el("option",null,"Não ligar a um investimento");o0.value="";s.appendChild(o0);
    carteira.slice().sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),"pt-BR")}).forEach(function(x){var o=el("option",null,x.nome+" · "+money(saldoHoje(x)));o.value=x.id;s.appendChild(o)});
    if(tipo==="saida"){var on=el("option",null,"+ Novo investimento com este nome");on.value="__novo";s.appendChild(on)}
    if(!v&&!editing&&!s.dataset.escolhi){var g=ativoPorNome($("fDesc").value);if(g)v=g.id}
    s.value=[].some.call(s.options,function(x){return x.value===v})?v:"";
    var prov=ent&&nat==="provento";
    $("fAtvN").textContent=prov?"Entra como renda e soma no Lucro do mês. Não muda o saldo do investimento.":tipo==="saida"?"Quando estiver pago, o valor soma no saldo desse investimento.":"Quando estiver recebido, o valor sai do saldo desse investimento (resgate ou venda).";
  }
  var apt=tipo==="saida"&&(RE_APT.test(cat)||!!$("fGrp").value);
  $("lGrp").classList.toggle("destaque",apt&&!$("lGrp").hidden);
  if(apt&&!editing&&!$("fGrp").value){var gg=grupoPorTexto($("fDesc").value);if(gg)$("fGrp").value=gg}
}
$("fCat").addEventListener("change",function(){
  var s=$("fCat");
  if(s.value==="__nova"){s.value=s.dataset.ant||(tipo==="saida"?CATS_SAI:CATS_ENT)[0];
    openCats(tipo,function(novas){var n=(tipo==="saida"?novas.saida:novas.entrada)[0];if(n){$("fCat").value=n;$("fCat").dataset.ant=n;camposLigados()}});return}
  s.dataset.ant=s.value;camposLigados();
});
$("fDesc").addEventListener("change",camposLigados);
$("fAtv").addEventListener("change",function(){$("fAtv").dataset.escolhi="1"});
$("fGrp").addEventListener("change",function(){var g=$("fGrp").value;if(g&&CATS_SAI.indexOf("Apartamento")>-1&&!RE_APT.test($("fCat").value))$("fCat").value="Apartamento";camposLigados()});
function cliOpcoes(){var s=$("fCli"),v=s.value;s.textContent="";var o=el("option",null,"Descobrir pelo nome");o.value="";s.appendChild(o);
  clientes.slice().sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),"pt-BR")}).forEach(function(c){var x=el("option",null,c.nome);x.value=c.id;s.appendChild(x)});
  if([].some.call(s.options,function(x){return x.value===v}))s.value=v}
function openDlg(d,focusVal,preset,tipoNovo){
  editing=d||null;$("err").textContent="";
  
  setTipo(d?d.tipo:(tipoNovo||"saida"));
  $("fDesc").value=d?d.descricao:"";
  $("fVal").value=d&&d.valor!=null?String(d.valor).replace(".",","):"";
  $("fData").value=d?dataTxt(d.mes,d.dia):"";
  if(d){$("fCat").value=d.categoria;$("fCat").dataset.ant=$("fCat").value}
  $("fCli").value=d&&d.clienteId&&[].some.call($("fCli").options,function(x){return x.value===d.clienteId})?d.clienteId:"";
  $("fData").placeholder="DD/MM/AAAA";$("fDataN").textContent="Digite só números. Sem dia certo? Use mês e ano. Vazio = "+label(d?d.mes:mes).toLowerCase()+".";
  $("lGrp").hidden=tipo==="entrada";$("fGrp").value=d?(GRUPOS_APT.indexOf(d.grupo)>-1?d.grupo:""):(preset||"");
  $("fAtv").value="";delete $("fAtv").dataset.escolhi;
  var forcaSai=!!(d&&GRUPOS_APT.indexOf(d.grupo)>-1);$("tSai").parentNode.hidden=!d||forcaSai;
  if(!d&&preset){$("fDesc").value="Parcela do financiamento (Caixa)";if(preset==="obra")$("fDesc").value="Juros de obra (Caixa)";$("fCat").value="Apartamento"}
  $("del").hidden=!d;$("del").textContent="Excluir";$("del").dataset.sure="";
  var ser=!!(d&&d.serie);
  $("del2").hidden=!ser;$("del2").textContent="Excluir este e os próximos";$("del2").dataset.sure="";
  $("recBox").hidden=!!d;$("fRep").value="0";$("fAte").value="";$("lAte").hidden=true;
  $("lEsc").hidden=!ser;$("fEsc").value="um";
  $("recNote").hidden=!ser;if(ser)$("recNote").textContent="Este lançamento faz parte de uma série ("+d.numero+" de "+d.total+"). Escolha acima se a mudança vale só para ele ou também para os próximos meses.";
  $("lPago").hidden=!!d;$("fJaPago").checked=false;
  natSel=d&&d.natureza?d.natureza:(d&&d.categoria==="Investimentos"&&d.tipo==="entrada"?(ehProvento(d)?"provento":"resgate"):null);
  $("fPagoEm").value=d&&d.status==="pago"&&d.pagoEm?d.pagoEm:"";
  camposLigados();campoPagoEm();
  $("ov").hidden=false;(focusVal?$("fVal"):$("fDesc")).focus();
}
function closeDlg(){$("ov").hidden=true;editing=null}

$("form").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("err").textContent="O banco de dados não está disponível agora.";return}
  if(editing&&!editing.id){$("err").textContent="Não foi possível identificar este lançamento. Recarregue a página.";return}
  var v=parseVal($("fVal").value);if(v!==null&&isNaN(v)){$("err").textContent="Valor inválido. Use o formato 1.234,56.";return}
  var dt=lerData($("fData").value,editing?editing.mes:mes);if(dt.erro){$("err").textContent=dt.erro;$("fData").focus();return}
  var dia=dt.dia,m=dt.mes;
  var o={tipo:tipo,descricao:$("fDesc").value.trim(),valor:v,dia:dia,categoria:$("fCat").value,mes:m};
  if(tipo==="entrada")o.clienteId=$("fCli").value||"";
  if(!$("lGrp").hidden){if($("fGrp").value)o.grupo=$("fGrp").value;else if(editing&&GRUPOS_APT.indexOf(editing.grupo)>-1)o.grupo=""}
  if(!o.descricao){$("err").textContent="Escreva uma descrição.";return}
  if(quitado()&&o.grupo&&!(editing&&isPago(editing))){$("err").textContent="O imóvel já está quitado. Desmarque em Financiamento › Dados do contrato para lançar cobranças dele.";return}
  var nt=lerNat();if(nt)o.natureza=nt;else if(editing&&editing.natureza)o.natureza="";
  var pgEm=null;if(!$("lPagoEm").hidden){pgEm=$("fPagoEm").value||isoHoje();if(!/^\d{4}-\d{2}-\d{2}$/.test(pgEm)){$("err").textContent="Confira a data de pagamento.";return}if(editing)o.pagoEm=pgEm}
  var novoAtv=null;
  if(!$("lAtv").hidden){var av=$("fAtv").value;
    if(av==="__novo"){novoAtv={id:"a"+Date.now().toString(36),nome:o.descricao,tipo:tipoPorNome(o.descricao),saldo:0,data:""};o.ativoId=novoAtv.id}
    else o.ativoId=av||"";
  }else if(editing&&editing.ativoId)o.ativoId="";
  $("salvar").disabled=true;
  var p;
  function dim(mm,dd){if(dd==null)return null;var q=mm.split("-");return Math.min(dd,new Date(+q[0],+q[1],0).getDate())}
  function addM(mm,n){var q=mm.split("-"),t=(+q[0])*12+(+q[1]-1)+n;return Math.floor(t/12)+"-"+String(t%12+1).padStart(2,"0")}
  if(editing){
    var alvo=[editing.id];
    var base=Object.assign({},o);
    p=db.doc("lancamentos/"+editing.id).update(base);
    if(editing.serie&&$("fEsc").value==="prox"){
      var outros=docs.filter(function(x){return x.serie===editing.serie&&x.id!==editing.id&&x.mes>editing.mes});
      var ps=[p].concat(outros.map(function(x){return db.doc("lancamentos/"+x.id).update(Object.assign({tipo:o.tipo,descricao:o.descricao,valor:o.valor,dia:dim(x.mes,o.dia),categoria:o.categoria},o.clienteId!=null?{clienteId:o.clienteId}:{},o.ativoId!=null?{ativoId:o.ativoId}:{},o.grupo!=null?{grupo:o.grupo}:{},o.natureza!=null?{natureza:o.natureza}:{}))}));
      p=Promise.all(ps);
    }
  } else {
    var rep=Number($("fRep").value)||0;
    if(rep>0){
      var ate=lerData($("fAte").value,"").mes;
      if(!ate||lerData($("fAte").value,"").dia!=null||ate<m){$("err").textContent="Escolha o mês final da repetição (igual ou depois do mês inicial).";$("salvar").disabled=false;return}
      var lista=[],cur=m;while(cur<=ate&&lista.length<121){lista.push(cur);cur=addM(cur,rep)}
      if(lista.length>120){$("err").textContent="A série pode ter no máximo 120 lançamentos.";$("salvar").disabled=false;return}
      var sid="s"+Date.now().toString(36);
      var jobs=lista.map(function(mm,i){return function(){return db.doc("lancamentos/"+sid+"-"+mm).set(Object.assign({status:"pendente",fixo:true,serie:sid,numero:i+1,total:lista.length},o,{mes:mm,dia:dim(mm,o.dia)},i===0&&$("fJaPago").checked?{status:"pago",pagoEm:pgEm||isoHoje()}:{}))}});
      p=(function run(i){if(i>=jobs.length)return Promise.resolve();return Promise.all(jobs.slice(i,i+20).map(function(f){return f()})).then(function(){return run(i+20)})})(0);
    } else p=db.collection("lancamentos").add(Object.assign({status:"pendente",fixo:false},o,$("fJaPago").checked?{status:"pago",pagoEm:pgEm||isoHoje()}:{}));
  }
  if(novoAtv){var na=novoAtv,p0=p;p=db.doc("carteira/"+na.id).set({nome:na.nome,tipo:na.tipo,saldo:0,data:""}).then(function(){return p0})}
  var eraNovo=!editing,pagoJa=$("fJaPago").checked;
  guard(p).then(function(){mes=m;closeDlg();render();toast(eraNovo?(o.tipo==="entrada"?"Entrada adicionada":"Saída adicionada")+(pagoJa?(o.tipo==="entrada"?" como recebida":" como paga"):""):"Lançamento atualizado")}).catch(function(){}).then(function(){$("salvar").disabled=false});
});
$("fRep").addEventListener("change",function(){var on=$("fRep").value!=="0";$("lAte").hidden=!on;if(on&&!$("fAte").value){var q=lerData($("fData").value,editing?editing.mes:mes);if(q.mes)$("fAte").value=dataTxt(q.mes,null)}});
/* data num campo só: DD/MM/AAAA (com dia) ou MM/AAAA (sem dia certo). A barra entra sozinha. */
function dataTxt(m,d){var q=m.split("-");return (d!=null?pad(d)+"/":"")+q[1]+"/"+q[0]}
function mascaraData(inp,soMes){
  inp.addEventListener("input",function(){
    var dg=inp.value.replace(/\D/g,"").slice(0,soMes?6:8);
    inp.value=soMes?(dg.length>2?dg.slice(0,2)+"/"+dg.slice(2):dg):(dg.length>4?dg.slice(0,2)+"/"+dg.slice(2,4)+"/"+dg.slice(4):dg.length>2?dg.slice(0,2)+"/"+dg.slice(2):dg);
  });
  /* 6 números num campo de data completa: 122026 → 12/2026 (mês e ano) · 011226 → 01/12/2026 (dia, mês e ano curto) */
  inp.addEventListener("blur",function(){var dg=inp.value.replace(/\D/g,"");if(soMes||dg.length!==6)return;inp.value=dg.slice(0,2)+"/"+(seisComDia(dg)?dg.slice(2,4)+"/20"+dg.slice(4):dg.slice(2))});
}
/* em 6 números, o par do meio só pode ser um mês (01 a 12) quando a data tem dia; em MM/AAAA ele é "20" */
function seisComDia(dg){var m=+dg.slice(2,4);return m>=1&&m<=12}
mascaraData($("fData"),false);mascaraData($("fAte"),true);
function lerData(txt,padrao){
  var p=String(txt||"").trim().split(/\D+/).filter(Boolean),dg=String(txt||"").replace(/\D/g,"");
  if(!dg)return padrao?{mes:padrao,dia:null}:{erro:"Digite mês e ano, ex.: 12/2026."};
  var d=null,mm,aa;
  if(dg.length===6&&(p.length===1||(p.length===3&&p[2].length===2))){if(seisComDia(dg)){d=+dg.slice(0,2);mm=+dg.slice(2,4);aa=+dg.slice(4)}else{mm=+dg.slice(0,2);aa=+dg.slice(2)}}
  else if(p.length===3){d=+p[0];mm=+p[1];aa=+p[2]}
  else if(p.length===2){mm=+p[0];aa=+p[1]}
  else if(dg.length===8){d=+dg.slice(0,2);mm=+dg.slice(2,4);aa=+dg.slice(4)}
  else return {erro:"Data incompleta. Use DD/MM/AAAA ou só MM/AAAA."};
  if(aa<100)aa+=2000;
  if(!(mm>=1&&mm<=12))return {erro:"O mês vai de 01 a 12."};
  if(!(aa>=2000&&aa<=2100))return {erro:"Confira o ano (4 números, ex.: 2026)."};
  if(d!=null){var ult=new Date(aa,mm,0).getDate();if(!(d>=1&&d<=ult))return {erro:"Esse mês vai só até o dia "+ult+"."}}
  return {mes:aa+"-"+pad(mm),dia:d};
}
$("del").addEventListener("click",function(){
  if(!editing||!db)return;var b=$("del");
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Confirmar exclusão";return}
  var d0=editing;excluir([{path:"lancamentos/"+d0.id,data:sem(d0)}],"Lançamento “"+d0.descricao+"” excluído",closeDlg).catch(function(){});
});
$("del2").addEventListener("click",function(){
  if(!editing||!db||!editing.serie)return;var b=$("del2");
  var lista=docs.filter(function(x){return x.serie===editing.serie&&x.mes>=editing.mes});
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Confirmar: excluir "+lista.length+(lista.length===1?" lançamento":" lançamentos")+" (até "+label(lista[lista.length-1].mes)+")";return}
  excluir(lista.map(function(x){return {path:"lancamentos/"+x.id,data:sem(x)}}),(lista.length===1?"1 lançamento da série excluído":lista.length+" lançamentos da série excluídos"),closeDlg).catch(function(){});
});
$("nProv").addEventListener("click",function(){natSel="provento";camposLigados()});
$("nRes").addEventListener("click",function(){natSel="resgate";camposLigados()});
$("fJaPago").addEventListener("change",campoPagoEm);
$("tSai").addEventListener("click",function(){setTipo("saida")});
$("tEnt").addEventListener("click",function(){setTipo("entrada")});
$("canc").addEventListener("click",closeDlg);
$("ov").addEventListener("click",function(e){if(e.target===$("ov"))closeDlg()});
$("novoEnt").addEventListener("click",function(){openDlg(null,false,null,"entrada")});
$("novoSai").addEventListener("click",function(){openDlg(null,false,null,"saida")});
function pad(n){return String(n).padStart(2,"0")}
function openCx(tipoIni){
  $("err7").textContent="";$("cxTipo").options[0].hidden=$("cxTipo").options[0].disabled=semObraEm();$("cxTipo").value=tipoIni;$("cxVal").value="";$("cxData").value=tipoIni==="obra"&&obraFora(+isoHoje().slice(0,4))?"":isoHoje();$("cxPago").checked=false;
  $("dt7").textContent=tipoIni==="amortizacao"?"Registrar amortização":"Registrar pagamento";cxNota();$("ov7").hidden=false;$("cxVal").focus();
}
function closeCx(){$("ov7").hidden=true}
function cxNota(){
  var n=$("cxNote");n.textContent="";if($("cxTipo").value!=="amortizacao")return;
  if(!(typeof cfg.parcelaEstimada==="number"&&cfg.parcelaEstimada>0)){n.textContent="Informe a parcela estimada em Dados do contrato para calcular quantas parcelas serão quitadas.";return}
  var v=parseVal($("cxVal").value);n.textContent=(v&&!isNaN(v))?"≈ "+(Math.round(v/cfg.parcelaEstimada*10)/10).toString().replace(".",",")+" parcelas quitadas (valor ÷ parcela estimada de "+money(cfg.parcelaEstimada)+"). O número exato vem do extrato da Caixa.":"O valor ÷ a parcela estimada indica quantas parcelas serão quitadas.";
}
$("cxTipo").addEventListener("change",cxNota);$("cxVal").addEventListener("input",cxNota);
$("addPagFin").addEventListener("click",function(){openCx(cxVer()==="fin"?"financiamento":"obra")});
/* tópicos de "Pagamentos à Caixa": a evolução de obra acaba na entrega das chaves, então pode sair da área
   do ano escolhido em diante (cfg.semObraDe). Os anos anteriores continuam com ela, e os lançamentos ficam. */
function obraFora(ano){return typeof cfg.semObraDe==="number"&&ano>=cfg.semObraDe}
function semObraEm(){return finVis==="ano"&&obraFora(finAno)}
function cxVer(){return semObraEm()?"fin":cxView}
function abreCxEd(){
  var ano=finVis==="ano"?finAno:finAnoHoje(),fora=obraFora(ano);
  var b=$("cxEdL");b.textContent="";var ob=docs.filter(function(d){return d.grupo==="obra"}),pend=ob.filter(function(d){return !isPago(d)}).length;
  var info=typeof cfg.semObraDe==="number"?"Removida de "+cfg.semObraDe+" em diante":ob.length?plural(ob.length,"lançamento","lançamentos")+" · "+money(sum(ob.filter(isPago)))+" pagos"+(pend?" · "+pend+" a pagar":""):"Nenhum lançamento";
  [["Evolução de obra",info,true],["Valores do financiamento","Parcelas e amortizações",false]].forEach(function(x){
    var r=el("div","cxed"+(x[2]&&fora?" fora":"")),t=el("div");t.appendChild(el("b",null,x[0]));t.appendChild(el("span","note",x[1]));r.appendChild(t);
    if(x[2]){var bt=el("button","btn sm"+(fora?"":" ghost"),fora?"Mostrar de novo":"Remover de "+ano+" em diante");bt.type="button";bt.id="cxEdObra";bt.addEventListener("click",function(){var v=fora?null:ano;cfg=Object.assign({},cfg,{semObraDe:v});if(fora)cxView="obra";
      guard(db.doc("config/contrato").set({semObraDe:v},{mergeFields:["semObraDe"]})).then(function(){toast(v?"Evolução de obra removida de "+v+" em diante":"Evolução de obra de volta")}).catch(function(){});renderFin();abreCxEd()});r.appendChild(bt)}
    b.appendChild(r)});
  $("ovCx").hidden=false;($("cxEdObra")||$("cancCx")).focus();
}
$("cxEd").addEventListener("click",abreCxEd);
$("cancCx").addEventListener("click",function(){$("ovCx").hidden=true});$("ovCx").addEventListener("click",function(e){if(e.target===$("ovCx"))$("ovCx").hidden=true});
$("addAmort").addEventListener("click",function(){openCx("amortizacao")});
$("canc7").addEventListener("click",closeCx);$("ov7").addEventListener("click",function(e){if(e.target===$("ov7"))closeCx()});
$("form7").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("err7").textContent="O banco de dados não está disponível agora.";return}
  var v=parseVal($("cxVal").value);if(v===null||isNaN(v)||v<=0){$("err7").textContent="Informe o valor, ex.: 719,99.";return}
  var dt=$("cxData").value;if(!/^\d{4}-\d{2}-\d{2}$/.test(dt)){$("err7").textContent="Escolha a data.";return}
  if($("cxTipo").value==="obra"&&obraFora(+dt.slice(0,4))){$("err7").textContent="A evolução de obra foi removida de "+cfg.semObraDe+" em diante. Escolha uma data anterior.";return}
  var tp=$("cxTipo").value,nomes={obra:"Evolução de obra (Caixa)",financiamento:"Parcela do financiamento (Caixa)",amortizacao:"Amortização do financiamento"};
  var o={tipo:"saida",categoria:"Apartamento",descricao:nomes[tp],valor:v,mes:dt.slice(0,7),dia:Number(dt.slice(8)),status:$("cxPago").checked?"pago":"pendente",fixo:false,grupo:tp};
  if($("cxPago").checked)o.pagoEm=dt;
  $("salvar7").disabled=true;
  guard(db.collection("lancamentos").add(o)).then(function(){cxView=tp==="obra"?"obra":"fin";closeCx();renderFin()}).catch(function(){}).then(function(){$("salvar7").disabled=false});
});
$("fAnoP").addEventListener("click",function(){finAno--;renderFin()});
$("fAnoN").addEventListener("click",function(){finAno++;renderFin()});
$("fQuitV").addEventListener("click",function(){quitDet=!quitDet;renderFin()});
$("fAnoH").addEventListener("click",function(){finAno=finAnoHoje();renderFin()});
$("fv-ano").addEventListener("click",function(){finVis="ano";$("fv-ano").setAttribute("aria-pressed",true);$("fv-all").setAttribute("aria-pressed",false);renderFin()});
$("fv-all").addEventListener("click",function(){finVis="all";$("fv-all").setAttribute("aria-pressed",true);$("fv-ano").setAttribute("aria-pressed",false);renderFin()});
$("cx-obra").addEventListener("click",function(){cxView="obra";renderFin()});
$("cx-fin").addEventListener("click",function(){cxView="fin";renderFin()});
$("prev").addEventListener("click",function(){mes=shift(mes,-1);render()});
$("next").addEventListener("click",function(){mes=shift(mes,1);render()});
/* ===== Fechar o mês: marca de uma vez o que ficou em aberto, cada um com a sua data ===== */
function dataPrevista(d){
  var q=d.mes.split("-"),ult=new Date(+q[0],+q[1],0).getDate(),dd=d.dia!=null?Math.min(d.dia,ult):ult;
  var iso=d.mes+"-"+pad(dd),h=isoHoje();return iso>h?h:iso;
}
function abreFecharMes(so){
  var L=Array.isArray(so)?so:of(mes).filter(function(d){return !isPago(d)&&typeof d.valor==="number"}).sort(byDia);
  var box=$("fmL");box.textContent="";$("errFm").textContent="";
  $("dtFm").textContent=Array.isArray(so)?(L[0]&&L[0].tipo==="entrada"?"Marcar como recebido":"Marcar como pago"):"Fechar "+label(mes).toLowerCase();
  if(!L.length){$("fmN").textContent="Nada em aberto neste mês. Tudo já foi marcado como pago ou recebido.";$("salvarFm").hidden=true}
  else{
    $("fmN").textContent=Array.isArray(so)?"A data não precisa ser hoje: escolha quando foi.":plural(L.length,"lançamento ainda em aberto","lançamentos ainda em aberto")+". A data prevista já vem preenchida: ajuste o que for preciso e marque de uma vez.";
    $("salvarFm").hidden=false;
    L.forEach(function(d){
      var r=el("div","fmr");r.dataset.id=d.id;
      var lb=el("label","fmc"),ck=document.createElement("input");ck.type="checkbox";ck.checked=true;ck.className="fmk";
      ck.setAttribute("aria-label","Marcar "+d.descricao);ck.addEventListener("change",fmConta);
      lb.appendChild(ck);var tx=el("span",null);tx.appendChild(el("b",null,d.descricao));tx.appendChild(el("span","m",(d.tipo==="entrada"?"Entrada":"Saída")+" · "+money(d.valor)));lb.appendChild(tx);r.appendChild(lb);
      var dl=el("label","fmd");dl.appendChild(el("span",null,d.tipo==="entrada"?"Recebido em":"Pago em"));var di=document.createElement("input");di.type="date";di.value=dataPrevista(d);di.className="fmdt";dl.appendChild(di);r.appendChild(dl);
      box.appendChild(r);
    });
  }
  fmConta();$("ovFm").hidden=false;($("fmL").querySelector("input")||$("cancFm")).focus();
}
function fmConta(){var n=$("fmL").querySelectorAll(".fmk:checked").length;$("salvarFm").disabled=!n;$("salvarFm").textContent=n?"Marcar "+n+(n===1?" lançamento":" lançamentos"):"Nada marcado"}
function fechaFm(){$("ovFm").hidden=true}
$("fechaMes").addEventListener("click",function(){abreFecharMes()});
$("cancFm").addEventListener("click",fechaFm);
$("ovFm").addEventListener("click",function(e){if(e.target===$("ovFm"))fechaFm()});
$("formFm").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db)return;
  var J=[].filter.call($("fmL").querySelectorAll(".fmr"),function(r){return r.querySelector(".fmk").checked}).map(function(r){return {id:r.dataset.id,em:r.querySelector(".fmdt").value}});
  if(J.some(function(j){return !/^\d{4}-\d{2}-\d{2}$/.test(j.em)})){$("errFm").textContent="Confira as datas.";return}
  $("salvarFm").disabled=true;
  guard(Promise.all(J.map(function(j){return db.doc("lancamentos/"+j.id).update({status:"pago",pagoEm:j.em})}))).then(function(){fechaFm();som("pago");toast(plural(J.length,"lançamento marcado","lançamentos marcados"))}).catch(function(){}).then(function(){$("salvarFm").disabled=false});
});
