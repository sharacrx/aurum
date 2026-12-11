/* Aurum · Sugestões de investimento */
/* ===== Sub-abas de Investimentos ===== */
/* Sugestões fica numa área retrátil dentro de Investimentos, fechada por padrão */
function sugAtvOpcoes(){var s=$("sAtv");if(!s)return;var v=s.value;s.textContent="";var o=el("option",null,"Ainda não");o.value="";s.appendChild(o);
  carteira.slice().sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),"pt-BR")}).forEach(function(x){var q=el("option",null,"Sim, em "+x.nome+" · "+money(saldoHoje(x)));q.value=x.id;s.appendChild(q)});
  if([].some.call(s.options,function(x){return x.value===v}))s.value=v}
$("iSugD").addEventListener("toggle",function(){if($("iSugD").open)sugAtvOpcoes()});

/* ===== Sugestões de investimento ===== */
var OBJS={reserva:"Reserva de emergência",curto:"Compra ou viagem planejada",apto:"Entrada ou quitação do apartamento",patrimonio:"Crescer meu patrimônio",renda:"Renda passiva mensal",aposent:"Aposentadoria / longo prazo"};
var sugUlt=null;
function sugHist(){
  function calcM(keys){
    var n=0,ap=0,gs=0,rd=0,rg=0,pv=0;
    keys.forEach(function(m){
      var L=docs.filter(function(d){return d.mes===m&&isPago(d)});if(!L.length)return;n++;
      L.forEach(function(d){var v=num(d.valor);
        if(d.tipo==="saida"){if(d.categoria==="Investimento")ap+=v;else gs+=v}
        else if(d.categoria==="Investimentos"){if(!ehProvento(d))rg+=v;else pv+=v}
        else rd+=v;
      });
    });
    var f=n||1;return {n:n,aporte:ap/f,gastos:gs/f,renda:rd/f,sobra:(rd-gs)/f,resg:rg,prov:pv/f};
  }
  var keys=[],k=shift(initialMes(),-1),i;for(i=0;i<6;i++){keys.unshift(k);k=shift(k,-1)}
  var h=calcM(keys);if(!h.n)h=calcM([initialMes()]);
  h.saldo=carteira.reduce(function(a,c){return a+num(c.saldo)},0);return h;
}
function renderSugHist(){
  var kv=$("sHist");if(!kv)return;kv.textContent="";var h=sugHist();
  if(!h.n){kvRow(kv,"Meses com lançamentos pagos","nenhum ainda",true);$("sHistN").textContent="Marque lançamentos como pagos em Receitas e despesas para o app calcular sua capacidade de aporte.";return}
  kvRow(kv,"Meses usados na média",String(h.n)+(h.n===1?" mês":" meses")+" (os 6 anteriores ao atual)",false);
  kvRow(kv,"Renda média por mês",money(h.renda),false);
  kvRow(kv,"Gastos médios por mês (sem investimentos)",money(h.gastos),false);
  kvRow(kv,"Lucro médio antes de investir",money(h.sobra),false);
  kvRow(kv,"Aporte médio por mês",money(h.aporte),false);
  if(h.resg>0)kvRow(kv,"Resgates no período",money(h.resg),false);
  if(h.saldo>0)kvRow(kv,"Saldo informado na carteira",money(h.saldo),false);
  $("sHistN").textContent="Média simples dos lançamentos marcados como pagos. Renda variável de freelas faz o lucro oscilar: use a média como ponto de partida, não como garantia.";
}
function irAliq(d){return d<=180?22.5:d<=360?20:d<=720?17.5:15}
function pctTxt(v){return String(v).replace(".",",")+"%"}
function sugPlano(obj,dias,risco){
  var P={
    selic:{n:"Tesouro Selic",c:"var(--accent)",why:"Acompanha a Selic, oscila pouco e pode ser resgatado em D+1. É a base de reserva e de prazos curtos.",at:"Se resgatar antes do vencimento, o preço pode variar um pouco; costuma ser mínimo. Há taxa de custódia da B3 (confira o valor atual)."},
    cdb:{n:"CDB",c:"var(--chart-b)",why:"Emitido por banco; o FGC cobre até R$ 250 mil por CPF e instituição. Compare o percentual do CDI entre bancos e escolha vencimento igual ou menor que o seu prazo.",at:"Liquidez diária paga menos que CDB com vencimento. Em CDB com vencimento, resgatar antes pode não ser possível."},
    ipca:{n:"Tesouro IPCA+",c:"var(--warn)",why:"Paga inflação mais uma taxa fixa: protege o poder de compra. Escolha vencimento próximo ou posterior ao seu prazo.",at:"Se vender antes do vencimento, o preço de mercado pode estar abaixo do que você pagou. Só entra se o prazo for compatível."},
    fii:{n:"FIIs (fundos imobiliários)",c:"var(--payne)",why:"Distribuem rendimentos todo mês e diversificam em imóveis ou títulos de crédito imobiliário.",at:"Sem FGC. A cota oscila na bolsa, e o rendimento mensal varia. Veja a tributação vigente e comece por fundos grandes e diversificados."}
  };
  var it=[],faixa;
  if(obj==="reserva"){faixa="Reserva de emergência: liquidez vale mais que rentabilidade";it=[[P.selic,50],[P.cdb,50]];P.cdb.n="CDB com liquidez diária"}
  else if(dias<=365){faixa="Curto prazo (até 1 ano)";it=[[P.cdb,60],[P.selic,40]]}
  else if(dias<=730){faixa="Curto a médio prazo (1 a 2 anos)";it=[[P.cdb,50],[P.selic,30],[P.ipca,20]]}
  else if(dias<=1825){faixa="Médio prazo (2 a 5 anos)";var f=obj==="apto"?0:(risco==="baixa"?0:risco==="media"?10:20);it=[[P.ipca,40],[P.cdb,45-f/2],[P.selic,15-f/2],[P.fii,f]]}
  else{faixa="Longo prazo (mais de 5 anos)";var t={baixa:[50,40,10],media:[45,30,25],alta:[40,20,40]}[risco];
    if(obj==="apto")t=[50,50,0];if(obj==="renda"&&t[2]>0)t=[t[0]-10,t[1]-5,t[2]+15];
    it=[[P.ipca,t[0]],[P.cdb,Math.round(t[1]*0.6)],[P.selic,t[1]-Math.round(t[1]*0.6)],[P.fii,t[2]]]}
  it=it.filter(function(x){return x[1]>0}).map(function(x){return {p:x[0],pct:Math.round(x[1])}});
  var tot=it.reduce(function(a,x){return a+x.pct},0);if(tot!==100&&it.length)it[0].pct+=100-tot;
  return {faixa:faixa,it:it};
}
$("sForm").addEventListener("submit",function(ev){
  ev.preventDefault();var box=$("sRes");box.textContent="";$("sErr").textContent="";
  var q=Number($("sQtd").value);if(!(q>0)){$("sErr").textContent="Informe em quanto tempo (número maior que zero).";return}
  var obj=$("sObj").value,un=$("sUn").value,risco=$("sRisco").value;
  var dias=Math.max(1,Math.round(q*(un==="dias"?1:un==="meses"?30.4375:365.25)));
  var alvo=parseVal($("sAlvo").value),ap=parseVal($("sAporte").value),tx=parseVal($("sTax").value);
  if([alvo,ap,tx].some(function(x){return x!==null&&isNaN(x)})){$("sErr").textContent="Algum valor está inválido. Use o formato 1.234,56.";return}
  var h=sugHist(),pl=sugPlano(obj,dias,risco),meses=Math.max(1,Math.round(dias/30.4375));
  var nome=$("sNome").value.trim()||OBJS[obj];
  var c1=el("div","card");c1.appendChild(el("h2",null,"Para: "+nome));
  c1.appendChild(el("div","note","Prazo de "+dias+" dias (cerca de "+meses+(meses===1?" mês":" meses")+"). Faixa: "+pl.faixa+"."));
  var comp=el("div","comp");pl.it.forEach(function(x){var i=el("i");i.style.width=x.pct+"%";i.style.background=x.p.c;i.title=x.p.n+": "+x.pct+"%";comp.appendChild(i)});c1.appendChild(comp);
  var lg=el("div","sleg");pl.it.forEach(function(x){var sp=el("span");var i=el("i");i.style.background=x.p.c;sp.appendChild(i);sp.appendChild(document.createTextNode(x.p.n+" "+x.pct+"%"));lg.appendChild(sp)});c1.appendChild(lg);
  var rf=pl.it.some(function(x){return x.p.n.indexOf("FIIs")<0});
  if(rf)c1.appendChild(el("div","note","Renda fixa (CDB e Tesouro): o Imposto de Renda regressivo para "+dias+" dias é de "+pctTxt(irAliq(dias))+" sobre o rendimento, e há IOF só em resgates com menos de 30 dias."));
  box.appendChild(c1);
  var c2=el("div","card");c2.appendChild(el("h2",null,"Onde aplicar e por quê"));
  pl.it.forEach(function(x){var d=el("div","sit");var h3=el("h3",null,x.p.n);h3.appendChild(el("span","chip good",x.pct+"% do aporte"));d.appendChild(h3);d.appendChild(el("p",null,x.p.why));d.appendChild(el("p","at","Atenção: "+x.p.at));c2.appendChild(d)});
  box.appendChild(c2);
  // capacidade e projeção
  var c3=el("div","card");c3.appendChild(el("h2",null,"Cabe no seu bolso?"));var kv=el("dl","kv");c3.appendChild(kv);
  var aporte=ap!==null?ap:h.aporte,fonte=ap!==null?"informado por você":"média dos seus aportes";
  var atv=carteira.filter(function(x){return x.id===$("sAtv").value})[0],ja=atv?saldoHoje(atv):0;
  if(atv)kvRow(kv,"Já guardado em "+atv.nome,money(ja),false);
  if(obj==="reserva"&&h.gastos>0)kvRow(kv,"Reserva de 3 a 6 meses de gastos",money(h.gastos*3)+" a "+money(h.gastos*6),false);
  if(h.n)kvRow(kv,"Lucro médio antes de investir",money(h.sobra),false);
  kvRow(kv,"Aporte mensal considerado ("+fonte+")",money(aporte),false);
  var n=meses,r=tx!==null?Math.pow(1+tx/100,1/12)-1:0;
  var fv=aporte*(r>0?(Math.pow(1+r,n)-1)/r:n);
  kvRow(kv,tx!==null?"Acumulado em "+plural(n,"mês","meses")+" a "+pctTxt(tx)+" ao ano":"Acumulado em "+plural(n,"mês","meses")+", sem rendimento",money(fv),false);
  if(alvo!==null&&alvo>0){
    var resto=Math.max(0,alvo-ja*(r>0?Math.pow(1+r,n):1)),pmt=r>0?resto*r/(Math.pow(1+r,n)-1):resto/n;
    kvRow(kv,"Aporte mensal necessário para "+money(alvo),money(pmt),false);
    var ok=aporte>=pmt;kvRow(kv,"Situação",ok?"Seu aporte considerado cobre a meta":"Faltam "+money(pmt-aporte)+" por mês",!ok);
    if(h.n&&pmt>h.sobra&&h.sobra>0)kvRow(kv,"Alerta","O aporte necessário passa do seu lucro médio",true);
  }
  c3.appendChild(el("div","note","A projeção usa só a taxa que você digitou; nenhuma taxa é presumida pelo app."+(atv?" O que já está em "+atv.nome+" entra na conta.":"")));
  var ac=el("div","acts");ac.style.marginTop="10px";var rr=el("div","r");
  if(alvo!==null&&alvo>0){
    /* cria a meta, ou atualiza a que já tem o mesmo nome; o investimento escolhido vira "de onde vem o dinheiro" */
    var ex=metas.filter(function(m){return norm(m.nome)===norm(nome)})[0],livre=atv&&!metas.some(function(m){return m.ativoId===atv.id&&(!ex||m.id!==ex.id)});
    var bm=el("button","btn",ex?"Atualizar a meta "+ex.nome:"Criar meta com este plano");bm.type="button";bm.addEventListener("click",function(){
    if(!db){aviso("O banco de dados não está disponível agora.");return}bm.disabled=true;
    var o={nome:ex?ex.nome:nome,alvo:alvo,prazo:shift(initialMes(),meses),ativoId:livre?atv.id:(ex&&ex.ativoId)||""};
    var pc=(o.ativoId?ja:0)/alvo*100;o.marcos=ex&&Array.isArray(ex.marcos)?ex.marcos.filter(function(k){return pc>=k}):[25,50,75,100].filter(function(k){return pc>=k});
    guard(ex?db.doc("metas/"+ex.id).set(o):db.collection("metas").add(o)).then(function(){bm.textContent=ex?"Meta atualizada ✓":"Meta criada ✓";toast(ex?"Meta atualizada":"Meta criada")}).catch(function(){bm.disabled=false})});rr.appendChild(bm)}
  ac.appendChild(rr);c3.appendChild(ac);box.appendChild(c3);
  var c4=el("div","note","Conteúdo educativo, calculado por regras simples. Não é recomendação individual nem substitui um assessor ou consultor de investimentos registrado. Taxas, liquidez, garantias e tributação mudam: confirme na corretora ou no banco antes de aplicar.");box.appendChild(c4);
  box.scrollIntoView({behavior:"smooth",block:"start"});
});
