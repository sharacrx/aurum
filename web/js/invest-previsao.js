/* Aurum · Evolução de cada investimento, ano a ano (v1.8)
   Passado: saldo guardado em invest_hist/<mês>.itens quando existe; senão, a conta é feita de trás para a frente a partir do
   saldo de hoje (tira o rendimento e os aportes/resgates pagos de cada mês). A soma nunca passa do total conhecido do mês.
   Futuro: o saldo de hoje rende conforme o "Como rende" do investimento ou, sem ele, conforme o tipo cadastrado,
   somando aportes já lançados e ligados a ele (ou o ritmo dos últimos 3 meses, se a pessoa escolher). Valores brutos, antes do IR. */
var histIt={},PREV_ANOS=5;
/* Selic no fim do ano e IPCA do ano: medianas do Boletim Focus (Banco Central) de 07 e 14/12/2026.
   Bolsa e ETFs: ~6% ao ano (Ibovespa, 10 anos até 2025, Economatica). FIIs: 8,4% ao ano com os proventos (IFIX, 12/2010 a 11/2026, Nexa).
   Cripto não tem previsão confiável: fica em 0 até a pessoa escolher um número. */
var PREV_PADRAO={selic:{2025:15,2026:13.75,2027:13,2028:11},ipca:{2026:5.2,2027:5.32,2028:4.02,2029:4},acoes:6,fii:8.4,cripto:0};
function prevCfg(){return cinv&&cinv.prev&&typeof cinv.prev==="object"?cinv.prev:{}}
function prevAno(k,y){var o=(prevCfg()[k]||{})[y];if(typeof o==="number")return o;var P=PREV_PADRAO[k],a=Object.keys(P).map(Number).sort();var v=P[a[0]];a.forEach(function(q){if(q<=y){v=P[q];var u=(prevCfg()[k]||{})[q];if(typeof u==="number")v=u}});return v}
function prevClasse(k){var v=prevCfg()[k];return typeof v==="number"?v:PREV_PADRAO[k]}
/* como cada tipo rende quando o "Como rende" não foi preenchido */
function regraDe(x){
  if(x.rende&&x.rende.tipo)return {r:x.rende,txt:rendeTxt(x.rende)};
  var t=x.tipo||"",f=function(tp,tx,s){return {r:{tipo:tp,taxa:tx},txt:s||rendeTxt({tipo:tp,taxa:tx}),pad:true}};
  if(/lci|lca/i.test(t))return f("cdi",90);if(/caixinha|cdb/i.test(t))return f("cdi",100);if(/tesouro/i.test(t))return f("selic",0);
  if(/fii/i.test(t))return f("fixa",prevClasse("fii"));if(/a[cç][aãoõ]|bolsa|etf/i.test(t))return f("fixa",prevClasse("acoes"));
  if(/cripto/i.test(t))return prevClasse("cripto")?f("fixa",prevClasse("cripto")):f("fixa",0,"sem previsão");return f("ipca",0,"IPCA");
}
/* rendimento de um mês inteiro */
function rendMes(x,m){
  var y=+m.slice(0,4),g=regraDe(x).r,tx=num(g.taxa)/100,fim=m+"-"+pad(new Date(y,+m.slice(5),0).getDate()),ant=mesSoma(m,-1),ini=ant+"-"+pad(new Date(+ant.slice(0,4),+ant.slice(5),0).getDate());
  if(m<nowMes()){var A=idxArr[g.tipo==="poupanca"?"poup":g.tipo]||[];if(g.tipo==="fixa"||(A.length&&A[0][0]<=mesSoma(m,1))){var f=fatorRende(g,ini,fim);if(f!=null)return f-1}}
  var s=(prevAno("selic",y-1)+prevAno("selic",y))/2/100,cdi=s-.001,a;
  if(y===+nowMes().slice(0,4))s=prevAno("selic",y)/100,cdi=s-.001;
  if(g.tipo==="cdi")a=Math.pow(1+(Math.pow(1+cdi,1/252)-1)*tx,252)-1;else if(g.tipo==="selic")a=(1+s)*(1+tx)-1;else if(g.tipo==="ipca")a=(1+prevAno("ipca",y)/100)*(1+tx)-1;else if(g.tipo==="poupanca")a=s>.085?.0617:s*.7;else a=tx;
  return Math.pow(1+a,1/12)-1;
}
/* série por investimento: S[id][mês]={fim,rd,real}. Ritmo=true soma o aporte médio dos últimos 3 meses */
function invEvolucao(){
  var cur=nowMes(),R=invSerie(),ritmo=!!prevCfg().ritmo,ultimo=(+cur.slice(0,4)+PREV_ANOS)+"-12",O={},pri=R.prim>cur?cur:R.prim,base=mesSoma(pri,-1);
  carteira.forEach(function(x){
    var mv={},pd={};docs.forEach(function(d){if(d.ativoId!==x.id||typeof d.valor!=="number"||!sinalMov(d))return;if(isPago(d))mv[d.mes]=(mv[d.mes]||0)+sinalMov(d)*d.valor;else if(d.mes>=cur)pd[d.mes]=(pd[d.mes]||0)+sinalMov(d)*d.valor});
    var S={},v=saldoHoje(x),m=cur,h=today(),frac=h.getDate()/plDim(h.getFullYear(),h.getMonth()),r=rendMes(x,cur);
    S[cur]={fim:v,hoje:v};
    /* passado */
    while(m>base){var rm=m===cur?r*frac:rendMes(x,m),a=mesSoma(m,-1),re=(histIt[a]||{})[x.id],q=typeof re==="number"?re:Math.max(0,(S[m].fim-(mv[m]||0)*(1+rm/2))/(1+rm));S[a]={fim:q,real:typeof re==="number"};m=a}
    /* futuro: primeiro o que falta do mês atual */
    var rt=ritmo?Math.max(0,ritmoAtivo(x)):0;S[cur].prev=v*(1+r*(1-frac))+(pd[cur]||0);var p=S[cur].prev;
    for(m=mesSoma(cur,1);m<=ultimo;m=mesSoma(m,1)){var rf=rendMes(x,m),ap=pd[m]!=null?pd[m]:rt;p=Math.max(0,p*(1+rf)+ap*(1+rf/2));S[m]={fim:p,prev:p}}
    O[x.id]=S;
  });
  /* a soma estimada do passado não passa do total conhecido naquele mês */
  for(var k=base;k<cur;k=mesSoma(k,1)){var tot=R.M[k]?R.M[k].fim:R.M[mesSoma(k,1)]?R.M[mesSoma(k,1)].ini:null;if(tot==null)continue;
    var so=carteira.reduce(function(t,x){return t+O[x.id][k].fim},0);if(so>tot+.01)carteira.forEach(function(x){O[x.id][k].fim*=tot/so});
    O._tot=O._tot||{};O._tot[k]=tot}
  return {S:O,base:base,cur:cur,ultimo:ultimo,tot:O._tot||{}};
}
/* saldo de um investimento no fim do mês (no mês atual: hoje, ou o previsto para o fim do mês) */
function evSaldo(E,x,m,prev){var o=(E.S[x.id]||{})[m];return !o?0:prev&&o.prev!=null?o.prev:o.fim}
/* quanto rendeu de a (fim do mês) até b, pela mesma regra; o resto da diferença é dinheiro que entrou ou saiu */
function evRend(E,x,a,b,prev){
  var t=0;
  for(var m=mesSoma(a,1);m<=b;m=mesSoma(m,1)){var r=rendMes(x,m);if(m===E.cur&&!prev)r*=today().getDate()/plDim(+m.slice(0,4),+m.slice(5)-1);t+=evSaldo(E,x,mesSoma(m,-1),m>E.cur)*r}
  return t;
}
function evCheio(v){return discreto()?"•••":Math.round(v).toLocaleString("pt-BR")}
/* tabela "Cada investimento": início, entrou/saiu, rendeu e fim do período */
function evTabela(E,a,b,tit,rotIni,rotFim,prev){
  var c=el("div","card ievo");c.appendChild(el("h2",null,tit));var L=carteira.slice().sort(function(p,q){return evSaldo(E,q,b,prev)-evSaldo(E,p,b,prev)});
  if(!L.length){c.appendChild(el("div","vazio","Nenhum investimento cadastrado."));return c}
  var mx=Math.max.apply(null,L.map(function(x){return Math.max(evSaldo(E,x,a,a>=E.cur),evSaldo(E,x,b,prev))}))||1,T=[0,0,0,0];
  var h=el("div","iev iev-h");["Investimento",rotIni,"Entrou ou saiu","Rendeu",rotFim].forEach(function(t){h.appendChild(el("span",null,t))});c.appendChild(h);
  var lin=function(x,v0,mo,rd,v1,tot){
    var r=el("div","iev"+(tot?" tot":"")),n=el("div","iev-n");
    if(x){var bt=el("button",null,x.nome);bt.type="button";bt.addEventListener("click",function(){openAtivo(x)});n.appendChild(bt);var g=regraDe(x);n.appendChild(el("small",null,(x.tipo||"Outro")+" · "+g.txt))}else n.appendChild(el("b",null,tot));
    r.appendChild(n);
    [[rotIni,v0],["Entrou ou saiu",mo],["Rendeu",rd],[rotFim,v1]].forEach(function(q,i){var s=el("div","iev-v"+(i===3?" fim":"")+(q[1]<-.5?" neg":""));s.appendChild(el("small",null,q[0]));var sg=(i===1||i===2)&&Math.abs(q[1])>=.5?(q[1]<0?"− ":"+ "):"";s.appendChild(el("span",null,discreto()?"•••":Math.abs(q[1])<.5&&i&&i<3?"—":sg+"R$ "+evCheio(Math.abs(q[1]))));r.appendChild(s)});
    if(x){var bar=el("div","iev-b"),i0=el("i","a"),i1=el("i","d");i0.style.width=v0/mx*100+"%";i1.style.width=v1/mx*100+"%";bar.appendChild(i1);bar.appendChild(i0);bar.title=rotIni+": "+money(v0)+" · "+rotFim+": "+money(v1);r.appendChild(bar)}
    c.appendChild(r)};
  /* período que já passou: o total que rendeu é conhecido. Com todos os aportes ligados a um investimento, a conta de cada um é direta
     (fim − início − o que entrou + o que saiu); senão, o rendimento total é repartido na proporção do que cada um deveria render */
  var sem0=E.tot[a]!=null?E.tot[a]-L.reduce(function(t,x){return t+evSaldo(E,x,a)},0):0,lig=null,fat=1;
  if(!prev){
    var liq=0,rdT=0,na=docs.filter(function(d){return isPago(d)&&typeof d.valor==="number"&&d.mes>a&&d.mes<=b&&sinalMov(d)});na.forEach(function(d){liq+=sinalMov(d)*d.valor});
    var de=function(x){return na.reduce(function(t,d){return t+(d.ativoId===x.id?sinalMov(d)*d.valor:0)},0)},sl=L.reduce(function(t,x){return t+de(x)},0);
    if(Math.abs(liq-sl)<1&&Math.abs(sem0)<=1)lig=de;
    else{rdT=L.reduce(function(t,x){return t+evSaldo(E,x,b)},0)-(E.tot[a]!=null?E.tot[a]:0)-liq;var es=L.reduce(function(t,x){return t+evRend(E,x,a,b,false)},0);if(es>1&&rdT>0&&E.tot[a]!=null)fat=rdT/es}
  }
  L.forEach(function(x){var v0=evSaldo(E,x,a,a>=E.cur),v1=evSaldo(E,x,b,prev),rd=lig?v1-v0-lig(x):evRend(E,x,a,b,prev)*fat,mo=v1-v0-rd;if(v0<.5&&v1<.5)return;T[0]+=v0;T[1]+=mo;T[2]+=rd;T[3]+=v1;lin(x,v0,mo,rd,v1)});
  /* parte do saldo antigo que não dá para atribuir a um investimento */
  if(sem0>1){lin(null,sem0,-sem0,0,0,"Sem detalhe por investimento");T[0]+=sem0;T[1]-=sem0}
  lin(null,T[0],T[1],T[2],T[3],"Total");return c;
}
/* tabela "De ano em ano": o saldo de cada investimento no fim de cada ano */
function evAnos(E){
  var c=el("div","card"),y1=+E.ultimo.slice(0,4),y0=+E.base.slice(0,4),cy=+E.cur.slice(0,4),Y=[];for(var y=y0;y<=y1;y++)Y.push(y);
  c.appendChild(el("h2",null,"De ano em ano"));var sc=el("div","itab ianos"),t=el("table"),th=el("tr");th.appendChild(el("th",null,"Em 31 de dezembro"));
  Y.forEach(function(y){var h=el("th",(y===invPerAno?"sel":"")+(y>=cy?" prev":"")),b=el("button",null,String(y));b.type="button";if(y>y0||E.base.slice(5)!=="12")b.addEventListener("click",function(){invPerAno=y;renderInvPer()});else b.disabled=true;h.appendChild(b);h.appendChild(el("small",null,y>=cy?"previsto":y===y0?"início":"")) ;th.appendChild(h)});
  var hd=el("thead");hd.appendChild(th);t.appendChild(hd);var bd=el("tbody"),val=function(x,y){return evSaldo(E,x,y===y0&&E.base.slice(5)!=="12"&&y+"-12"<E.base?E.base:y+"-12",y>=cy)};
  var tot=Y.map(function(y){return carteira.reduce(function(s,x){return s+val(x,y)},0)}),mx=Math.max.apply(null,tot)||1;
  carteira.slice().sort(function(a,b){return val(b,y1)-val(a,y1)}).forEach(function(x){var r=el("tr"),n=el("td",null,x.nome);r.appendChild(n);Y.forEach(function(y){var v=val(x,y);r.appendChild(el("td",y===invPerAno?"sel":null,v<.5?"—":evCheio(v)))});bd.appendChild(r)});
  var rt=el("tr","itot");rt.appendChild(el("td",null,"Total"));Y.forEach(function(y,i){var v=y<cy&&E.tot[y+"-12"]!=null?E.tot[y+"-12"]:tot[i];rt.appendChild(el("td",y===invPerAno?"sel":null,evCheio(v)))});bd.appendChild(rt);t.appendChild(bd);sc.appendChild(t);
  c.appendChild(sc);c.appendChild(el("p","note","Valores em reais, sem centavos e antes do imposto de renda. Toque num ano para abrir."));
  setTimeout(function(){var s=t.querySelector("th.sel"),n=t.querySelector("th");if(s)sc.scrollLeft=Math.max(0,s.offsetLeft-n.offsetWidth-8)},0);return c;
}
/* "Como a previsão é feita": números usados, editáveis */
var prevAberta=false;
function evPremissas(){
  var d=el("details","card iprem"),s=el("summary",null,"Como a previsão é feita");d.open=prevAberta;d.addEventListener("toggle",function(){prevAberta=d.open});d.appendChild(s);
  var cy=+nowMes().slice(0,4),Y=[cy+1,cy+2,cy+3],P=prevCfg(),grava=function(p){cinv=Object.assign({},cinv,{prev:Object.assign({},prevCfg(),p)});renderInv();if(db)guard(db.doc("config/invest").set({prev:cinv.prev},{mergeFields:["prev"]})).then(function(){toast("Previsão atualizada")}).catch(function(){})};
  var g=el("div","iprem-g"),campo=function(r,v,fn){var l=el("label",null,r),i=el("input");i.inputMode="decimal";i.value=String(v).replace(".",",");i.addEventListener("change",function(){var n=parseFloat(i.value.replace(",","."));if(!isFinite(n)||n<-50||n>100){i.value=String(v).replace(".",",");toast("Use um número, ex.: 13,5","erro");return}fn(n)});l.appendChild(i);return l};
  [["selic","Selic"],["ipca","IPCA"]].forEach(function(k){Y.forEach(function(y){g.appendChild(campo(k[1]+" "+y+" (%)",prevAno(k[0],y),function(n){var o=Object.assign({},P[k[0]]||{});o[y]=n;var p={};p[k[0]]=o;grava(p)}))})});
  [["acoes","Ações e ETFs (% ao ano)"],["fii","FIIs (% ao ano)"],["cripto","Cripto (% ao ano)"]].forEach(function(k){g.appendChild(campo(k[1],prevClasse(k[0]),function(n){var p={};p[k[0]]=n;grava(p)}))});
  d.appendChild(g);
  ["Renda fixa: acompanha a Selic e o IPCA de cada ano. Vale o “Como rende” de cada investimento; sem ele, o app usa o tipo (Caixinha e CDB: 100% do CDI; LCI e LCA: 90% do CDI; Tesouro: Selic).",
   "Ações, FIIs e cripto oscilam: a taxa é só uma média para comparar. Cripto começa em 0 porque não há previsão confiável. Os FIIs já contam os proventos como se fossem reinvestidos.",
   "Fontes: Selic e IPCA do Boletim Focus, do Banco Central (dezembro de 2026); depois do último ano publicado, repete o último valor. Ibovespa: cerca de 6% ao ano em 10 anos, até 2025 (Economatica). IFIX: 8,4% ao ano de 12/2010 a 11/2026 (Nexa)."].forEach(function(t){d.appendChild(el("p","note",t))});
  if(cinv.prev&&Object.keys(cinv.prev).some(function(k){return k!=="ritmo"})){var b=el("button","btn ghost sm","Voltar aos números das fontes");b.type="button";b.addEventListener("click",function(){cinv=Object.assign({},cinv,{prev:{ritmo:!!prevCfg().ritmo}});renderInv();if(db)db.doc("config/invest").set({prev:cinv.prev},{mergeFields:["prev"]})});d.appendChild(b)}
  return d;
}
function evRitmo(){
  var tot=carteira.reduce(function(t,x){return t+Math.max(0,ritmoAtivo(x))},0),l=el("label","iritmo"),i=el("input");i.type="checkbox";i.id="iRitmo";i.checked=!!prevCfg().ritmo;
  i.addEventListener("change",function(){cinv=Object.assign({},cinv,{prev:Object.assign({},prevCfg(),{ritmo:i.checked})});renderInv();if(db)guard(db.doc("config/invest").set({prev:cinv.prev},{mergeFields:["prev"]})).catch(function(){})});
  l.appendChild(i);l.appendChild(el("span",null,"Contar com novos aportes no meu ritmo atual ("+money(tot)+" por mês)"));return l;
}
/* ano que ainda não chegou: só previsão */
function renderInvFuturo(box,E){
  var y=invPerAno,a=(y-1)+"-12",b=y+"-12",sm=function(m){return carteira.reduce(function(t,x){return t+evSaldo(E,x,m,true)},0)},v0=sm(a),v1=sm(b),rd=carteira.reduce(function(t,x){return t+evRend(E,x,a,b,true)},0),hoje=carteira.reduce(function(t,x){return t+saldoHoje(x)},0);
  var ap=v1-v0-rd;if(Math.abs(ap)<.5)ap=0;var h=el("section","hero eq4");h.setAttribute("aria-label","Previsão do ano");var pv=function(){return el("span","chip est","previsto")};
  h.appendChild(invCard("Saldo em 31/12/"+y,money(v1),[pv()],true));h.appendChild(invCard("Rendimento do ano",money(rd),[invPct(rd,v0),v0>0?" sobre 31/12/"+(y-1):null]));
  h.appendChild(invCard("Aportes no ano",money(ap),prevCfg().ritmo?"Lançados e no seu ritmo atual":"Só os que já estão lançados"));h.appendChild(invCard("Comparado com hoje",(v1<hoje?"− ":"+ ")+money(Math.abs(v1-hoje)),"Hoje: "+money(hoje)));box.appendChild(h);
  var c=el("div","card");c.appendChild(el("h2",null,"Saldo previsto no fim de cada mês"));var V=[];for(var i=1;i<=12;i++)V.push(sm(y+"-"+pad(i)));
  var mx=Math.max.apply(null,V),mn=Math.min(v0,Math.min.apply(null,V))*.85,ch=el("div","ich");
  V.forEach(function(v,i){var o=el("div","icol est"),q=el("i");q.style.height="calc((100% - 20px)*"+Math.max(.02,(v-mn)/((mx-mn)||1))+")";o.title=MESES[i]+": "+money(v);o.appendChild(q);o.appendChild(el("span",null,MES3[i]));ch.appendChild(o)});c.appendChild(ch);box.appendChild(c);
}
