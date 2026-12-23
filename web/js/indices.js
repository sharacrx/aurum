/* Aurum · "Como rende": índices do Banco Central e saldo estimado de cada investimento
   Fonte: API pública do SGS do Banco Central (só leitura, sem chave).
   Séries: 12 = CDI (% ao dia), 11 = Selic (% ao dia), 433 = IPCA (% no mês), 195 = poupança (% no mês, por aniversário).
   Os valores ficam guardados em config/indices, então o celular e o computador usam os mesmos números. */
var indices={},idxArr={},idxAtualizando=false;
var SERIES_BCB={cdi:12,selic:11,ipca:433,poup:195};
var RENDE_TIPOS=[["","Não calcular (só o saldo informado)"],["cdi","% do CDI"],["fixa","Taxa fixa ao ano"],["selic","Selic + taxa"],["ipca","IPCA + taxa"],["poupanca","Poupança"]];
function rendeTxt(r){
  if(!r||!r.tipo)return "";var t=String(num(r.taxa)).replace(".",",");
  return r.tipo==="cdi"?t+"% do CDI":r.tipo==="fixa"?t+"% ao ano":r.tipo==="selic"?(num(r.taxa)?"Selic + "+t+"% ao ano":"Selic"):r.tipo==="ipca"?"IPCA + "+t+"% ao ano":"Poupança";
}
/* organiza os índices guardados em listas ordenadas por data, para as contas */
function preparaIndices(I){
  indices=I||{};idxArr={};
  ["cdi","selic","ipca","poup"].forEach(function(k){var M=indices[k]&&typeof indices[k]==="object"?indices[k]:{};idxArr[k]=Object.keys(M).sort().map(function(d){return [d,+M[d]]}).filter(function(x){return isFinite(x[1])})});
}
function isoDe(dt){return dt.getFullYear()+"-"+pad(dt.getMonth()+1)+"-"+pad(dt.getDate())}
function diaMs(iso){var q=iso.split("-");return new Date(+q[0],+q[1]-1,+q[2]).getTime()}
/* dias úteis (seg a sex) depois de a até b, inclusive b */
function diasUteis(a,b){var n=0,t=diaMs(a)+86400000,f=diaMs(b);while(t<=f&&n<4000){var w=new Date(t).getDay();if(w&&w<6)n++;t+=86400000}return n}
/* quanto R$ 1,00 aplicado no fim do dia d0 vira no fim do dia d1. null = sem índice para calcular */
function fatorRende(r,d0,d1){
  if(!r||!r.tipo||!d0||d1<=d0)return 1;
  var tx=num(r.taxa)/100,dias=(diaMs(d1)-diaMs(d0))/86400000,f=1;
  if(r.tipo==="fixa")return Math.pow(1+tx,dias/365);
  if(r.tipo==="cdi"||r.tipo==="selic"){
    var A=idxArr[r.tipo]||[];if(!A.length)return null;
    var du=0,ult=null;
    A.forEach(function(x){if(x[0]>d0&&x[0]<=d1){f*=1+x[1]/100*(r.tipo==="cdi"?tx:1);du++}});
    ult=A[A.length-1];
    /* dias depois do último valor publicado: usa a última taxa conhecida */
    if(ult[0]<d1){var ex=diasUteis(ult[0]>d0?ult[0]:d0,d1);f*=Math.pow(1+ult[1]/100*(r.tipo==="cdi"?tx:1),ex);du+=ex}
    if(r.tipo==="selic"&&tx)f*=Math.pow(1+tx,du/252);
    return f;
  }
  if(r.tipo==="ipca"||r.tipo==="poupanca"){
    var M=idxArr[r.tipo==="ipca"?"ipca":"poup"]||[];if(!M.length)return null;
    var porMes={};M.forEach(function(x){porMes[x[0].slice(0,7)]=x[1]});var ultimo=M[M.length-1][1];
    var t=diaMs(d0),fim=diaMs(d1);
    while(t<fim){
      var dt=new Date(t),ini=new Date(dt.getFullYear(),dt.getMonth(),1).getTime(),prox=new Date(dt.getFullYear(),dt.getMonth()+1,1).getTime();
      var ate=Math.min(prox,fim),frac=(ate-t)/(prox-ini),k=dt.getFullYear()+"-"+pad(dt.getMonth()+1);
      var v=porMes[k]!=null?porMes[k]:ultimo;f*=Math.pow(1+v/100,frac);t=ate;
    }
    if(r.tipo==="ipca"&&tx)f*=Math.pow(1+tx,dias/365);
    return f;
  }
  return 1;
}
/* saldo estimado hoje: saldo informado (rendendo desde a data dele) + cada aporte/resgate rendendo desde o dia em que foi pago */
function estimaAtivo(x,ate){
  if(!x||!x.rende||!x.rende.tipo||!x.data)return null;
  var hoje=ate||isoHoje(),f0=fatorRende(x.rende,x.data,hoje);if(f0==null)return null;
  var v=num(x.saldo)*f0,ok=true;
  movsDe(x).forEach(function(d){var dm=dataMov(d),f=fatorRende(x.rende,dm,hoje);if(f==null){ok=false;f=1}v+=sinalMov(d)*d.valor*f});
  return ok?Math.max(0,v):null;
}
function saldoHoje(x){var e=estimaAtivo(x);return e==null?saldoAtivo(x):e}
function usaIndice(){return carteira.some(function(x){return x.rende&&/^(cdi|selic|ipca|poupanca)$/.test(x.rende.tipo)})}
/* data mais antiga que alguma conta precisa (limitada a 10 anos, que é o máximo que o Banco Central entrega de uma vez) */
function idxDesde(){
  var lim=new Date(today().getFullYear()-10,today().getMonth(),today().getDate()),d=isoHoje();
  carteira.forEach(function(x){if(x.rende&&x.rende.tipo&&x.data&&x.data<d)d=x.data});
  var s=isoDe(lim);return d<s?s:d;
}
function brData(iso){return iso.split("-").reverse().join("/")}
/* busca os índices quando faltam ou têm mais de 12 horas. forca = buscar agora */
function atualizaIndices(forca){
  if(!db||idxAtualizando||!usaIndice())return Promise.resolve(false);
  var N=window.AurumNativo,desde=idxDesde();
  var velho=!indices.atualizadoEm||Date.now()-indices.atualizadoEm>((indices.faltou||[]).length?1:12)*3600000,falta=!indices.desde||indices.desde>desde;
  if(!forca&&!velho&&!falta)return Promise.resolve(false);
  var busca=N&&typeof N.bcb==="function"?N.bcb:function(s,a,b){return fetch("https://api.bcb.gov.br/dados/serie/bcdata.sgs."+s+"/dados?formato=json&dataInicial="+encodeURIComponent(a)+"&dataFinal="+encodeURIComponent(b)).then(function(r){if(!r.ok)throw new Error("bcb");return r.json()})};
  /* pede com folga para trás: num fim de semana ou no começo do mês o Banco Central ainda não publicou o valor de hoje.
     CDI e Selic: 10 dias antes. IPCA e poupança (mensais): desde o começo de 3 meses antes. Sem passar dos 10 anos. */
  var q0=desde.split("-"),lim=isoDe(new Date(today().getFullYear()-10,today().getMonth(),today().getDate()));
  var folga=function(dt){var s=isoDe(dt);return brData(s<lim?lim:s)};
  var ini=folga(new Date(+q0[0],+q0[1]-1,+q0[2]-10)),iniM=folga(new Date(+q0[0],+q0[1]-4,1)),fim=brData(isoHoje());
  idxAtualizando=true;
  var novo={atualizadoEm:Date.now(),desde:desde},faltou=[];
  return Promise.all(Object.keys(SERIES_BCB).map(function(k){
    return busca(SERIES_BCB[k],k==="ipca"||k==="poup"?iniM:ini,fim).then(function(L){
      var M={};(L||[]).forEach(function(x){var p=String(x.data||"").split("/"),v=parseFloat(String(x.valor).replace(",","."));if(p.length===3&&isFinite(v))M[p[2]+"-"+p[1]+"-"+p[0]]=v});
      novo[k]=M;
    }).catch(function(){
      /* um índice que falha não derruba os outros: fica o último valor guardado e tenta de novo em 1 hora */
      faltou.push(k);if(indices[k])novo[k]=indices[k];
    });
  })).then(function(){
    if(faltou.length===Object.keys(SERIES_BCB).length)throw new Error("bcb");
    novo.faltou=faltou;
    return db.doc("config/indices").set(novo).then(function(){return true});
  }).catch(function(){
    $("iIdx")&&($("iIdx").dataset.erro="1",renderIdxStatus());return false;
  }).then(function(r){idxAtualizando=false;return r});
}
function renderIdxStatus(){
  var p=$("iIdx");if(!p)return;var on=usaIndice();p.hidden=!on;if(!on)return;
  p.textContent="";
  if(indices.atualizadoEm){var d=new Date(indices.atualizadoEm);p.appendChild(document.createTextNode("Índices do Banco Central atualizados em "+pad(d.getDate())+"/"+pad(d.getMonth()+1)+" às "+pad(d.getHours())+":"+pad(d.getMinutes())+" · CDI, Selic, IPCA e poupança"))}
  else p.appendChild(document.createTextNode("Buscando os índices do Banco Central…"));
  if(p.dataset.erro)p.appendChild(el("span","chip bad","sem conexão com o Banco Central agora"));
}
/* confere de hora em hora (o próprio atualizaIndices só busca se tiver mais de 12 horas) */
setInterval(function(){atualizaIndices(false)},3600000);
