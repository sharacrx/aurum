/* Aurum · Investimentos por mês e ano (v1.7.0)
   Seletor Tudo | Mês | Ano. "Tudo" é a tela de sempre; Mês e Ano mostram a evolução.
   De onde vêm os números (nada novo para digitar):
   - saldo no fim do mês: invest_hist (guardado cada vez que um investimento é atualizado),
     "Saldo em 31/12/2025" das configurações dos investimentos e, no mês atual, o saldo de hoje;
   - aportes, resgates e proventos: lançamentos pagos do mês (o mesmo critério do gráfico de aportes).
   Rendimento do mês = saldo final − saldo inicial − aportes + resgates.
   Entre duas atualizações com meses sem saldo no meio, o rendimento total é dividido igualmente
   por esses meses e marcado como "estimado" (o saldo dos meses sem atualização também). */
var invModo="tudo",invPerMes=null,invPerAno=null;
function mesSoma(k,n){var p=k.split("-"),t=(+p[0])*12+(+p[1]-1)+n;return Math.floor(t/12)+"-"+String(t%12+1).padStart(2,"0")}
function mesFimTxt(k){if(k===nowMes())return "hoje";var p=k.split("-"),d=new Date(+p[0],+p[1],0).getDate();return d+"/"+p[1]+(+p[0]!==new Date().getFullYear()?"/"+p[0]:"")}
function invSerie(){
  var cur=nowMes(),anc={},k;
  for(k in hist)if(k<cur&&typeof hist[k]==="number")anc[k]=hist[k];
  if(typeof cinv.saldoInicial==="number")anc["2025-12"]=cinv.saldoInicial;
  if(carteira.length)anc[cur]=carteira.reduce(function(t,x){return t+saldoHoje(x)},0);
  var mov={};
  docs.forEach(function(d){
    if(!isPago(d)||typeof d.valor!=="number"||!d.mes)return;
    var ap=d.tipo==="saida"&&d.categoria==="Investimento",rt=d.tipo==="entrada"&&d.categoria==="Investimentos";if(!ap&&!rt)return;
    var o=mov[d.mes]||(mov[d.mes]={ap:0,rs:0,prov:0,itens:[]});
    if(ap)o.ap+=d.valor;else if(ehProvento(d))o.prov+=d.valor;else o.rs+=d.valor;
    o.itens.push(d);
  });
  var M={},ks=Object.keys(anc).sort(),i,j;
  for(i=1;i<ks.length;i++){
    var a=ks[i-1],b=ks[i],ms=[];for(k=mesSoma(a,1);k<=b;k=mesSoma(k,1))ms.push(k);
    var liq=ms.reduce(function(t,m){var o=mov[m];return t+(o?o.ap-o.rs:0)},0),g=(anc[b]-anc[a]-liq)/ms.length,sa=anc[a];
    for(j=0;j<ms.length;j++){
      var m=ms[j],o=mov[m]||{ap:0,rs:0,prov:0,itens:[]},ult=j===ms.length-1,fim=ult?anc[b]:sa+o.ap-o.rs+g;
      M[m]={ini:sa,fim:fim,ap:o.ap,rs:o.rs,prov:o.prov,itens:o.itens,rd:g,estRd:ms.length>1,estSaldo:!ult,semAtual:ms.length>1?ms.slice(0,-1):[],de:a,ate:b};
      sa=fim;
    }
  }
  var km=Object.keys(M).sort(),prim=km[0]||cur,ult=km[km.length-1]||cur;
  return {M:M,mov:mov,cur:cur,prim:prim,ult:ult};
}
function invVal(cls,txt){var v=el("div","val",txt);if(cls)v.classList.add(cls);return v}
function invCard(lbl,val,nota,big,neg){
  var c=el("div","card"+(big?" big":""));c.appendChild(el("div","lbl",lbl));var v=el("div","val",val);if(neg)v.style.color="var(--bad)";c.appendChild(v);
  var n=el("div","note");(Array.isArray(nota)?nota:[nota]).forEach(function(x){if(x==null)return;n.appendChild(typeof x==="string"?document.createTextNode(x):x)});c.appendChild(n);return c}
function invPct(v,base){if(!(base>0))return null;return el("span","chip "+(v<0?"bad":"good"),PCT.format(v/base))}
function invEst(){return el("span","chip est","estimado")}
function invSemDados(box,txt){var c=el("div","card");c.appendChild(el("h2",null,"Ainda sem saldo para comparar"));c.appendChild(el("p","note",txt));box.appendChild(c)}
function renderInvMes(box,S){
  var k=invPerMes,d=S.M[k],atual=k===S.cur;
  if(!d){invSemDados(box,"Para mostrar "+label(k).toLowerCase()+", o app precisa do saldo do fim do mês anterior. Ele é guardado sozinho cada vez que você atualiza um investimento. Para começar do ano, informe o Saldo em 31/12/2025 em Onde está o dinheiro (visão Tudo).");return}
  var h=el("section","hero eq4");h.setAttribute("aria-label","Resumo do mês");
  h.appendChild(invCard(atual?"Saldo até hoje":"Saldo no fim do mês",money(d.fim),atual?"Soma dos investimentos hoje":d.estSaldo?"Estimado: sem atualização neste mês":"Informado por você",true));
  h.appendChild(invCard("Aportes",money(d.ap),d.ap?"Aplicações pagas no mês":"Nenhum aporte"));
  h.appendChild(invCard("Resgates",money(d.rs),d.rs?"Saiu dos investimentos":"Nenhum resgate"));
  var pc=invPct(d.rd,d.ini);h.appendChild(invCard("Rendimento",money(d.rd),[pc,pc?" sobre o saldo do início":null,d.estRd?" ":null,d.estRd?invEst():null],false,d.rd<0));
  box.appendChild(h);
  var two=el("section","two"),c1=el("div","card");c1.appendChild(el("h2",null,"Como o saldo mudou em "+MESES[+k.slice(5)-1].toLowerCase()));
  var mx=Math.max(d.ini,d.fim,d.ini+d.ap)||1,fl=el("div","iflow");
  var base=d.ini+d.ap-d.rs;
  [["ini","Saldo em "+mesFimTxt(mesSoma(k,-1)),d.ini,0,d.ini],["ap","+ Aportes",d.ap,d.ini,d.ap],["rs","− Resgates",-d.rs,base,d.rs],
   ["rd"+(d.rd<0?" neg":"")+(d.estRd?" est":""),(d.rd<0?"− ":"+ ")+"Rendimento",d.rd,d.rd<0?base+d.rd:base,Math.abs(d.rd)],["ini",atual?"Saldo hoje":"Saldo em "+mesFimTxt(k),d.fim,0,d.fim]
  ].forEach(function(r){
    var row=el("div","fr "+r[0]);row.appendChild(el("span",null,r[1]));var t=el("div","t"),f=el("i");
    f.style.left=Math.max(0,r[3]/mx*100)+"%";f.style.width=(r[4]?Math.max(1.5,r[4]/mx*100):0)+"%";t.appendChild(f);row.appendChild(t);
    var b=el("b",null,(r[2]<0?"− ":"")+money(Math.abs(r[2])));if(r[2]<0)b.style.color="var(--bad)";row.appendChild(b);fl.appendChild(row);
  });
  c1.appendChild(fl);
  if(d.estRd){
    var sm=d.semAtual.map(function(m){return MESES[+m.slice(5)-1].toLowerCase()}),todos=[];for(var q=mesSoma(d.de,1);q<=d.ate;q=mesSoma(q,1))todos.push(MESES[+q.slice(5)-1].toLowerCase());
    var lista=function(a){return a.length>1?a.slice(0,-1).join(", ")+" e "+a[a.length-1]:a[0]};
    var cl=el("div","icallout");cl.appendChild(el("b",null,"Rendimento estimado. "));
    cl.appendChild(document.createTextNode("Você não atualizou os saldos em "+lista(sm)+", então o app não sabe quanto rendeu em cada mês. Ele pegou o que rendeu entre "+mesFimTxt(d.de)+" e "+mesFimTxt(d.ate)+" e dividiu igualmente entre "+lista(todos)+"."));
    c1.appendChild(cl);
  }
  c1.appendChild(el("p","note","Rendimento = saldo final − saldo inicial − aportes + resgates."+(d.prov?" Proventos do mês: "+money(d.prov)+" (caem na conta e entram no Lucro do mês, por isso não mudam o saldo).":"")));
  two.appendChild(c1);
  var c2=el("div","card");c2.appendChild(el("h2",null,"Aportes e resgates do mês"));
  var grp={};d.itens.forEach(function(x){var id=x.ativoId||"",g=grp[id]||(grp[id]={ap:0,rs:0,prov:0,n:0});g.n++;if(x.tipo==="saida")g.ap+=x.valor;else if(ehProvento(x))g.prov+=x.valor;else g.rs+=x.valor});
  var ids=Object.keys(grp);
  if(!ids.length)c2.appendChild(el("div","vazio","Nenhum aporte, resgate ou provento pago neste mês."));
  ids.sort(function(a,b){return (grp[b].ap-grp[b].rs)-(grp[a].ap-grp[a].rs)}).forEach(function(id){
    var g=grp[id],av=carteira.filter(function(x){return x.id===id})[0],r=el("div","icr");
    r.appendChild(el("span","n",av?av.nome:"Sem investimento ligado"));var liq=g.ap-g.rs;r.appendChild(el("span","s",(liq<0?"− ":"+ ")+money(Math.abs(liq))));
    var p=[];if(g.ap)p.push("aportes "+money(g.ap));if(g.rs)p.push("resgates "+money(g.rs));if(g.prov)p.push("proventos "+money(g.prov));
    r.appendChild(el("span","d",p.join(" · ")));c2.appendChild(r);
  });
  two.appendChild(c2);box.appendChild(two);
}
function renderInvAno(box,S){
  var y=invPerAno,cur=S.cur,ms=[],i;for(i=1;i<=12;i++)ms.push(y+"-"+String(i).padStart(2,"0"));
  var tem=ms.filter(function(m){return S.M[m]});
  if(!tem.length){invSemDados(box,"Para mostrar "+y+", o app precisa de pelo menos dois saldos guardados (por exemplo, o Saldo em 31/12/2025 e o de hoje). Eles são guardados sozinhos cada vez que você atualiza um investimento.");return}
  var ult=S.M[tem[tem.length-1]],pri=S.M[tem[0]],ap=0,rs=0,rd=0,nap=0,nrs=0;
  tem.forEach(function(m){var d=S.M[m];ap+=d.ap;rs+=d.rs;rd+=d.rd;if(d.ap)nap++;if(d.rs)nrs++});
  var anoAtual=+cur.slice(0,4)===y,ini=pri.ini,iniTxt=tem[0]===y+"-01"?"31/12/"+(y-1):mesFimTxt(mesSoma(tem[0],-1));
  var h=el("section","hero eq4");h.setAttribute("aria-label","Resumo do ano");
  h.appendChild(invCard(anoAtual?"Saldo até hoje":"Saldo em "+mesFimTxt(tem[tem.length-1]),money(ult.fim),"Em "+iniTxt+": "+money(ini),true));
  h.appendChild(invCard("Aportado no ano",money(ap),plural(nap,"mês com aporte","meses com aporte")));
  h.appendChild(invCard("Resgatado no ano",money(rs),nrs?plural(nrs,"mês com resgate","meses com resgate"):"Nenhum resgate"));
  var pc=invPct(rd,ini);h.appendChild(invCard("Rendimento do ano",money(rd),[pc,pc?" sobre "+iniTxt:null],false,rd<0));
  box.appendChild(h);
  /* gráfico: saldo no fim de cada mês + rendimento de cada mês */
  var c=el("div","card");c.appendChild(el("h2",null,"Saldo no fim de cada mês"));
  var vals=tem.map(function(m){return S.M[m].fim}),mx=Math.max.apply(null,vals.concat([ini])),mn=Math.min.apply(null,vals.concat([ini]))*0.85;if(mx===mn)mx=mn+1;
  var rmx=Math.max.apply(null,tem.map(function(m){return Math.abs(S.M[m].rd)}))||1;
  var ch=el("div","ich"),rr=el("div","irend");rr.setAttribute("aria-hidden","true");
  ms.forEach(function(m,i){
    var d=S.M[m],b=el("button","icol"+(!d?" fut":d.estSaldo?" est":"")+(m===invPerMes?" sel":""));b.type="button";
    var bar=el("i");bar.style.height=d?"calc((100% - 20px)*"+Math.max(.02,(d.fim-mn)/(mx-mn))+")":"0";b.appendChild(bar);b.appendChild(el("span",null,MES3[i]));
    if(d){b.setAttribute("aria-label",MESES[i]+": saldo "+money(d.fim)+(d.estSaldo?" (estimado)":"")+". Abrir o mês");b.title=MESES[i]+": "+money(d.fim);b.addEventListener("click",function(){invPerMes=m;invModo="mes";renderInvPer();window.scrollTo({top:0,behavior:"smooth"})})}
    else{b.disabled=true;b.setAttribute("aria-label",MESES[i]+": sem dados")}
    ch.appendChild(b);
    var rc=el("div",d?(d.rd<0?"neg":"")+(d.estRd?" est":""):null);if(d){var ri=el("i");ri.style.height=(Math.abs(d.rd)/rmx*48)+"%";if(d.rd<0)ri.style.top="50%";else ri.style.bottom="50%";rc.title=MESES[i]+": "+money(d.rd);rc.appendChild(ri)}rr.appendChild(rc);
  });
  c.appendChild(ch);c.appendChild(el("div","irh","Rendimento de cada mês"));c.appendChild(rr);
  var lg=el("div","ileg");[["","Saldo informado"],["e","Saldo estimado"],["g","Rendimento"],["b","Rendimento negativo"]].forEach(function(x){lg.appendChild(el("span",x[0]||null,x[1]))});c.appendChild(lg);
  c.appendChild(el("p","note","Toque num mês para abrir os detalhes dele. Listras: mês sem atualização de saldo."));
  box.appendChild(c);
  /* tabela mês a mês (no celular: sem centavos, bolinha = estimado) */
  var t=el("div","card");t.appendChild(el("h2",null,"Mês a mês"));var sc=el("div","itab"),tb=el("table");
  var cel=function(v,est,neg){var td=el("td");if(neg)td.className="neg";var f=el("span","ilg",money(v)),cc=el("span","icu",discreto()?"•••":Math.round(v).toLocaleString("pt-BR"));if(est){f.appendChild(document.createTextNode(" "));f.appendChild(invEst());var dt=el("i","dot");dt.title="estimado";cc.appendChild(dt)}td.appendChild(f);td.appendChild(cc);return td};
  var th=el("tr");[["Mês","Mês"],["Aportes","Aportes"],["Resgates","Resgates"],["Rendimento","Rend."],["Saldo","Saldo"]].forEach(function(x){var e=el("th");e.appendChild(el("span","ilg",x[0]));e.appendChild(el("span","icu",x[1]));th.appendChild(e)});
  var thd=el("thead");thd.appendChild(th);tb.appendChild(thd);var bd=el("tbody");
  tem.forEach(function(m){var d=S.M[m],i=+m.slice(5)-1,tr=el("tr","go");tr.tabIndex=0;
    var td=el("td");td.appendChild(el("span","ilg",MESES[i]+(m===cur?" (até hoje)":"")));td.appendChild(el("span","icu",MES3[i]));tr.appendChild(td);
    tr.appendChild(cel(d.ap));if(d.rs)tr.appendChild(cel(d.rs));else tr.appendChild(el("td",null,"—"));tr.appendChild(cel(d.rd,d.estRd,d.rd<0));tr.appendChild(cel(d.fim,d.estSaldo));
    var abre=function(){invPerMes=m;invModo="mes";renderInvPer();window.scrollTo({top:0,behavior:"smooth"})};
    tr.addEventListener("click",abre);tr.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();abre()}});bd.appendChild(tr)});
  var tt=el("tr","itot");tt.appendChild(el("td",null,String(y)));tt.appendChild(cel(ap));tt.appendChild(cel(rs));tt.appendChild(cel(rd,false,rd<0));tt.appendChild(cel(ult.fim));bd.appendChild(tt);
  tb.appendChild(bd);sc.appendChild(tb);t.appendChild(sc);t.appendChild(el("p","note icu","Valores em reais, sem centavos. Bolinha = estimado. Toque numa linha para abrir o mês."));
  box.appendChild(t);
}
function renderInvPer(){
  var box=$("iPer");if(!box)return;
  var S=invSerie(),cur=S.cur,anoCur=+S.ult.slice(0,4),anoPri=+S.prim.slice(0,4);
  if(!invPerMes||invPerMes>S.ult)invPerMes=S.ult;if(invPerMes<S.prim&&S.M[S.prim])invPerMes=S.prim;
  var anoMax=carteira.length?+cur.slice(0,4)+PREV_ANOS:anoCur;
  if(!invPerAno)invPerAno=anoCur;if(invPerAno>anoMax)invPerAno=anoMax;if(invPerAno<anoPri)invPerAno=anoPri;
  [["iVTudo","tudo"],["iVMes","mes"],["iVAno","ano"]].forEach(function(x){$(x[0]).setAttribute("aria-pressed",String(invModo===x[1]))});
  var tudo=invModo==="tudo";$("iGeral").hidden=!tudo;box.hidden=tudo;$("iPerNav").hidden=tudo;
  $("iPerio").classList.toggle("so",tudo);
  if(tudo){$("iPerS").textContent="";box.textContent="";return}
  var mes=invModo==="mes";
  $("iPerM").textContent=mes?label(invPerMes):String(invPerAno);
  $("iPerP").disabled=mes?invPerMes<=S.prim:invPerAno<=anoPri;
  $("iPerN").disabled=mes?invPerMes>=S.ult:invPerAno>=anoMax;
  var dm=S.M[invPerMes];
  $("iPerS").textContent=mes?(invPerMes===cur?"Mês em andamento, até hoje":!dm?"":dm.estRd?"Mês com rendimento estimado":"Saldo atualizado neste mês"):(invPerAno>+cur.slice(0,4)?"Previsão pelo tipo de cada investimento":invPerAno===+cur.slice(0,4)?"Comparando com 31/12/"+(invPerAno-1)+", até hoje":"Comparando com 31/12/"+(invPerAno-1));
  box.textContent="";
  if(mes){renderInvMes(box,S);
    if(dm&&carteira.length){var Em=invEvolucao();box.appendChild(evTabela(Em,mesSoma(invPerMes,-1),invPerMes,"Cada investimento em "+MESES[+invPerMes.slice(5)-1].toLowerCase(),"Em "+mesFimTxt(mesSoma(invPerMes,-1)),invPerMes===cur?"Hoje":"Em "+mesFimTxt(invPerMes),false))}
    return}
  if(!carteira.length){renderInvAno(box,S);return}
  var E=invEvolucao(),ya=+cur.slice(0,4),fut=invPerAno>ya,ini=(invPerAno-1)+"-12";if(ini<E.base)ini=E.base;
  if(fut)renderInvFuturo(box,E);else renderInvAno(box,S);
  var hero=box.querySelector(".hero"),tb=evTabela(E,ini,invPerAno===ya?cur:invPerAno+"-12","Cada investimento em "+invPerAno,"Em "+(fut?"31/12/"+(invPerAno-1):mesFimTxt(ini)),invPerAno===ya?"Hoje":"Em 31/12/"+invPerAno,fut),an=evAnos(E);
  if(hero){hero.after(tb);tb.after(an)}else{box.appendChild(tb);box.appendChild(an)}
  an.appendChild(evRitmo());an.after(evPremissas());
}
[["iVTudo","tudo"],["iVMes","mes"],["iVAno","ano"]].forEach(function(x){$(x[0]).addEventListener("click",function(){invModo=x[1];renderInvPer()})});
$("iPerP").addEventListener("click",function(){if(invModo==="mes")invPerMes=mesSoma(invPerMes,-1);else invPerAno--;renderInvPer()});
$("iPerN").addEventListener("click",function(){if(invModo==="mes")invPerMes=mesSoma(invPerMes,1);else invPerAno++;renderInvPer()});
