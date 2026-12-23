/* Aurum · Configurações: textos, categorias, exportação e desfazer */
/* ===== Configurações de textos ===== */
var TXT=[],textos={},cfgDraft={};
var AREA_NOMES={geral:"Cabeçalho e abas","v-receitas":"Receitas e despesas","v-investimentos":"Investimentos","v-financiamento":"Financiamento","v-organizacao":"Cronograma"};
function txt(k,def){return textos[k]||def}
(function scan(){
  var sel='h1,.gl,.tab,h2.vt,p.sub,.card h2,.card .lbl,.leg>span,.stab,.card>.head>h2';
  var seen={};
  document.querySelectorAll(sel).forEach(function(e){
    if(e.closest(".ov"))return;
    if(e.id&&!/^(tab-|st-|fv-|cx-)/.test(e.id))return;
    if(e.children.length)return;var t=e.textContent.trim();if(!t)return;
    var v=e.closest('[id^="v-"]'),area=v?v.id:"geral",k=area+"|"+t;
    if(k==="geral|Aurum"||k==="geral|Organização"||k==="geral|Cronograma"||k==="geral|Finanças")return;
    if(seen[k]){seen[k].push(e);return}seen[k]=[e];TXT.push({k:k,def:t,area:area,els:seen[k]});
  });
  TXT.push({k:"v-organizacao|Apresentação",def:"Apresentação",area:"v-organizacao",els:[]});
})();
function $$h1(){var h=document.querySelector("h1");if(h)h.textContent="Aurum"}
function applyTextos(){
  TXT.forEach(function(x){var v=txt(x.k,x.def);x.els.forEach(function(e){e.textContent=v})});
  document.title="Aurum";$$h1();
}
function cfgLista(){
  var a=$("cfgArea").value,box=$("cfgList");box.textContent="";
  TXT.filter(function(x){return x.area===a}).forEach(function(x,i){
    var id="cfgI"+i,l=el("label","f");l.htmlFor=id;l.appendChild(el("span","note","Original: "+x.def));
    var inp=el("input");inp.id=id;inp.maxLength=80;inp.value=cfgDraft[x.k]!=null?cfgDraft[x.k]:txt(x.k,x.def);
    inp.addEventListener("input",function(){cfgDraft[x.k]=inp.value});l.appendChild(inp);box.appendChild(l);
  });
}
var perfil={},catDraft=null;
function cfAba(w){var fm=$("form8");if(fm)fm.scrollTop=0;var M={sobre:"cfSobre",pers:"cfPers",orc:"cfOrc",int:"cfInt",exp:"cfExp",ace:"cfAce",atl:"cfAtl",app:"cfApp"};if(typeof CF_EXTRA!=="undefined")Object.assign(M,CF_EXTRA);Object.keys(M).forEach(function(k){$(M[k]).hidden=k!==w;$("cf-"+k).setAttribute("aria-pressed",k===w)});if(w==="exp"){expInfo();if(typeof bkForm==="function")bkForm()}if(w==="orc"&&typeof orcForm==="function")orcForm();if(w==="atl"&&typeof atlForm==="function")atlForm();if(w==="int"||w==="ace")prefsNoForm()}
$("cf-int").addEventListener("click",function(){cfAba("int")});
$("cf-ace").addEventListener("click",function(){cfAba("ace")});
$("cf-app").addEventListener("click",function(){cfAba("app")});
$("canc8e").addEventListener("click",function(){closeCfgTxt()});
$("canc8c").addEventListener("click",function(){closeCfgTxt()});
$("canc8d").addEventListener("click",function(){closeCfgTxt()});
$("cf-pers").addEventListener("click",function(){cfAba("pers")});
$("cf-exp").addEventListener("click",function(){cfAba("exp")});
function catRender(){
  [["saida","catSai"],["entrada","catEnt"]].forEach(function(x){
    var box=$(x[1]);box.textContent="";
    catDraft[x[0]].forEach(function(c,i){
      var r=el("div","catr"),fixa=CATS_FIX[x[0]].indexOf(c.orig)>-1;
      var inp=el("input");inp.value=c.nome;inp.maxLength=30;inp.disabled=fixa;inp.setAttribute("aria-label","Categoria "+c.orig);
      inp.addEventListener("input",function(){c.nome=inp.value});r.appendChild(inp);
      if(fixa){r.appendChild(el("span","note","🔒"))}
      else{var n=docs.filter(function(d){return d.tipo===x[0]&&d.categoria===c.orig}).length;
        var b=el("button","btn ghost sm",c.orig&&n?n+" lanç.":"Excluir");b.type="button";
        if(c.orig&&n){b.disabled=true;b.title="Usada por "+plural(n,"lançamento","lançamentos")+"; renomeie em vez de excluir"}
        b.addEventListener("click",function(){catDraft[x[0]].splice(i,1);catRender()});r.appendChild(b)}
      box.appendChild(r);
    });
  });
}
function catAdd(t,id){var v=$(id).value.trim();if(!v)return;if(catDraft[t].some(function(c){return norm(c.nome)===norm(v)})){$("errCat").textContent="Essa categoria já existe.";return}catDraft[t].push({orig:"",nome:v});$(id).value="";$("errCat").textContent="";catRender()}
["catSaiN","catEntN"].forEach(function(id){$(id).addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();catAdd(id==="catSaiN"?"saida":"entrada",id)}})});
/* editor de categorias (Finanças › Receitas e despesas) */
var catDepois=null;
function openCats(tipoFoco,depois){
  catDraft={saida:CATS_SAI.map(function(c){return {orig:c,nome:c}}),entrada:CATS_ENT.map(function(c){return {orig:c,nome:c}})};
  catDepois=depois||null;$("errCat").textContent="";catRender();$("ovCat").hidden=false;
  (tipoFoco==="entrada"?$("catEntN"):$("catSaiN")).focus();
}
function closeCats(){$("ovCat").hidden=true;catDepois=null}
$("catsBtn").addEventListener("click",function(){openCats("saida")});
$("cfCatsIr").addEventListener("click",function(){closeCfgTxt();irPara("receitas");openCats("saida")});
$("cancCat").addEventListener("click",closeCats);
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("ovCat").hidden)closeCats()});
$("formCat").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("errCat").textContent="O banco de dados não está disponível agora.";return}
  ["catSaiN","catEntN"].forEach(function(id){if($(id).value.trim())catAdd(id==="catSaiN"?"saida":"entrada",id)});
  var erro="",ren=[],cats={};
  ["saida","entrada"].forEach(function(t){
    var vistos={};cats[t]=[];
    catDraft[t].forEach(function(c){var v=c.nome.trim();if(!v){erro="Há uma categoria sem nome.";return}if(vistos[norm(v)]){erro="A categoria “"+v+"” aparece duas vezes.";return}vistos[norm(v)]=1;cats[t].push(v);if(c.orig&&c.orig!==v)ren.push({t:t,de:c.orig,para:v})});
  });
  if(erro){$("errCat").textContent=erro;return}
  var afetados=[];ren.forEach(function(r){docsTodos.filter(function(d){return d.tipo===r.t&&d.categoria===r.de}).forEach(function(d){afetados.push({id:d.id,para:r.para})})});
  var novas={saida:cats.saida.filter(function(c){return CATS_SAI.indexOf(c)<0}),entrada:cats.entrada.filter(function(c){return CATS_ENT.indexOf(c)<0})};
  $("salvarCat").disabled=true;$("errCat").textContent=afetados.length?"Atualizando "+plural(afetados.length,"lançamento","lançamentos")+"…":"";
  guard(db.doc("config/categorias").set({saida:cats.saida,entrada:cats.entrada}))
    .then(function(){CATS_SAI=cats.saida.slice();CATS_ENT=cats.entrada.slice();return emSerie(afetados.map(function(x){return function(){return db.doc("lancamentos/"+x.id).update({categoria:x.para})}}),5)})
    .then(function(){var f=catDepois;closeCats();setTipo(tipo);toast("Categorias salvas"+(afetados.length?" · "+plural(afetados.length,"lançamento atualizado","lançamentos atualizados"):""));if(f)f(novas)})
    .catch(function(){$("errCat").textContent="Não foi possível salvar. Tente de novo."})
    .then(function(){$("salvarCat").disabled=false});
});
$("catSaiA").addEventListener("click",function(){catAdd("saida","catSaiN")});
$("catEntA").addEventListener("click",function(){catAdd("entrada","catEntN")});
function openCfgTxt(){
  cfgDraft={};$("err8").textContent="";var s=$("cfgArea");s.textContent="";
  Object.keys(AREA_NOMES).forEach(function(k){var o=el("option",null,AREA_NOMES[k]);o.value=k;s.appendChild(o)});
  clearTimeout(prefTm);$("cfPrefSt").textContent="Estas opções salvam sozinhas assim que você muda.";$("cfHora").value=horaAviso();$("cfNotif").checked=notifLigada();$("cfNotifN").textContent=APP_NATIVO?"Prazos próximos chegam num resumo, nesse horário. Atrasos avisam na hora em que o prazo passa, e novas demandas avisam assim que chegam, com som.":"Aqui no navegador os avisos aparecem no sino. Notificações no celular e no computador funcionam no app instalado.";$("cfDP").value=diasAviso("diasPag",7);$("cfDisc").checked=!!perfil.discreto;$("cfTema").value=perfil.tema||"auto";$("cfDD").value=diasAviso("diasDem",2);
  cfgLista();cfAba("sobre");$("cfgReset").dataset.sure="";$("cfgReset").textContent="Restaurar textos originais";$("expMsg").textContent="";$("ov8").hidden=false;$("smNome").focus();
}
function closeCfgTxt(){if(prefTm){clearTimeout(prefTm);prefTm=null;salvaPrefsGerais()}$("ov8").hidden=true}
$("cfgBtn").addEventListener("click",openCfgTxt);
$("cfgArea").addEventListener("change",cfgLista);
$("canc8").addEventListener("click",closeCfgTxt);$("canc8b").addEventListener("click",closeCfgTxt);
$("ov8").addEventListener("click",function(e){if(e.target===$("ov8"))closeCfgTxt()});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("ov8").hidden)closeCfgTxt()});
function salvaTextos(map){
  var lista=Object.keys(map).map(function(k){return {k:k,v:map[k]}});
  return guard(db.doc("config/textos").set({lista:lista}));
}
function emSerie(fns,n){var i=0;function prox(){if(i>=fns.length)return Promise.resolve();var lote=fns.slice(i,i+n);i+=n;return Promise.all(lote.map(function(f){return f()})).then(prox)}return prox()}
$("form8").addEventListener("submit",function(ev){
  ev.preventDefault();if(!db){$("err8").textContent="O banco de dados não está disponível agora.";return}
  var novo=Object.assign({},textos);
  Object.keys(cfgDraft).forEach(function(k){var v=cfgDraft[k].trim(),x=TXT.filter(function(t){return t.k===k})[0];if(!v||(x&&v===x.def))delete novo[k];else novo[k]=v});
  $("salvar8").disabled=true;$("err8").textContent="";
  var dP=Math.round(Number($("cfDP").value)),dD=Math.round(Number($("cfDD").value));
    if(!(dP>=0&&dP<=30)||!(dD>=0&&dD<=30)){$("err8").textContent="Os dias de aviso devem ficar entre 0 e 30.";$("cfPrefSt").textContent="Use um número de 0 a 30.";cfAba("pers");$("cfDP").focus();$("salvar8").disabled=false;return}
  salvaTextos(novo)
    .then(function(){return guard(db.doc("config/perfil").set(Object.assign({},perfil,{diasPag:dP,diasDem:dD,tema:$("cfTema").value,discreto:$("cfDisc").checked})))})
    .then(function(){$("err8").textContent="";closeCfgTxt();toast("Configurações salvas")})
    .catch(function(){$("err8").textContent="Parte das mudanças não foi salva. Tente de novo.";toast("Não foi possível salvar tudo","erro")})
    .then(function(){$("salvar8").disabled=false});
});
$("cfgReset").addEventListener("click",function(){
  if(!db)return;var b=$("cfgReset");
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Confirmar: voltar todos os textos ao original";return}
  salvaTextos({}).then(closeCfgTxt).catch(function(){});
});
/* exportar */
function expInfo(){
  $("exN1").textContent=plural(docs.length,"lançamento","lançamentos")+", todos os meses";
  $("exN2").textContent=plural(demandas.length,"demanda","demandas")+" do app e "+plural(clientes.length,"cliente","clientes")+" (ClickUp e Trello ficam nos próprios apps)";
  $("exN3").textContent=plural(carteira.length,"investimento","investimentos")+", "+plural(metas.length,"meta","metas")+" e o histórico de saldos";
}
function csvCel(v){if(v==null)return "";if(typeof v==="number")return String(v).replace(".",",");var t=String(v);return /[;"\n\r]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t}
function csv(cab,linhas){return "﻿"+[cab].concat(linhas).map(function(l){return l.map(csvCel).join(";")}).join("\r\n")}
function sem(o){var c=Object.assign({},o);delete c.id;delete c.parc;return c}
function baixar(nome,conteudo){
  var msg=$("expMsg");msg.textContent="Preparando "+nome+"…";
  return claude.use("downloads").then(function(dl){
    if(!dl){msg.textContent="Esta visualização não permite baixar arquivos. Abra o app em claude.ai no navegador para exportar.";return false}
    return dl.save({filename:nome,data:conteudo}).then(function(){msg.textContent="Arquivo "+nome+" enviado para download.";return true}).catch(function(e){var c=e&&e.code;
      msg.textContent=c==="declined"?"Download cancelado.":c==="rate_limited"?"Já há um download aguardando confirmação. Tente em instantes.":c==="host_unavailable"?"Este app não salva arquivos. Abra em um navegador ou computador.":"Não foi possível baixar ("+(c||"erro")+")."});
  }).catch(function(){msg.textContent="Download indisponível nesta visualização."});
}
var EXP={
  lanc:function(){var L=docs.slice().sort(byMes);return ["aurum-lancamentos.csv",csv(["Mês","Dia","Tipo","Descrição","Categoria","Valor (R$)","Status","Pago em","Vínculo","Série"],L.map(function(d){return [d.mes,d.dia,d.tipo==="entrada"?"Entrada":"Saída",d.descricao,d.categoria,typeof d.valor==="number"?d.valor:"",d.status,d.pagoEm||"",d.grupo||"",d.serie?d.numero+"/"+d.total:""]}))]},
  dem:function(){var et={a_fazer:"A fazer",andamento:"Em andamento",revisao:"Em revisão",entregue:"Entregue"};return ["aurum-demandas.csv",csv(["Cliente","Demanda","Detalhes","Entrega","Prioridade","Etapa","Origem"],allDem().slice().sort(porPrazo).map(function(d){return [cliNome(d.clienteId),d.titulo,d.detalhes||"",d.prazo||"",d.prioridade||"normal",et[d.status]||d.status,d.cu?(d.src||"ClickUp"):"Aurum"]}))]},
  inv:function(){var L=[];carteira.forEach(function(c){L.push(["Investimento",c.nome,c.tipo||"",typeof c.saldo==="number"?c.saldo:"",c.data||""])});metas.forEach(function(m){L.push(["Meta",m.nome,"",m.alvo,m.prazo])});Object.keys(hist).sort().forEach(function(k){L.push(["Saldo do mês",k,"",hist[k],""])});return ["aurum-investimentos.csv",csv(["Registro","Nome","Tipo","Valor (R$)","Data ou prazo"],L)]},
  json:function(){var o={app:"Aurum",geradoEm:new Date().toISOString(),lancamentos:docsTodos.map(function(d){return Object.assign({id:d.id},sem(d))}),contrato:cfg,carteira:carteira,metas:metas,desejos:desItens,desejosListas:desListas,saldosInvestimento:hist,configInvest:cinv,clientes:clientes,demandas:demandas,textos:textos,categorias:{saida:CATS_SAI,entrada:CATS_ENT},perfil:perfil,conta:conta,extEstado:extEst,tagsCliente:tagsCli,notas:notasSalvas,cfgClickup:cuCfg,cfgTrello:trCfg,avisosLidos:Object.keys(avLidos),avisosVistos:avVistos,mural:muralNotas,ordemClientes:ordemCli,gamificacao:gam,eventos:eventos,planner:Object.keys(plDocs).map(function(k){return Object.assign({id:k},plDocs[k])}),cfgPlanner:plCfg};return ["aurum-backup-"+isoD(today())+".json",JSON.stringify(o,null,2)]}
};
/* o backup completo também registra a data (para o lembrete mensal) */
function baixarBackup(){var r=EXP.json();return baixar(r[0],r[1]).then(function(ok){if(ok&&typeof backupFeito==="function")backupFeito();return ok})}
document.querySelectorAll("[data-exp]").forEach(function(b){b.addEventListener("click",function(){if(b.dataset.exp==="json"){baixarBackup();return}var r=EXP[b.dataset.exp]();baixar(r[0],r[1])})});

/* desfazer */
var toastFn=null,toastTm=null;
/* todos os avisos ficam o mesmo tempo na tela e somem sozinhos; com o mouse em cima, esperam */
var AVISO_MS=4000;
/* avisos rápidos: toast("Salvo") · toast("Falhou","erro") · toast("Excluído",desfazer) */
function toast(t,b){
  var el=$("toast"),undo=typeof b==="function"?b:null,erro=b==="erro";
  clearTimeout(toastTm);toastFn=undo;$("toastT").textContent=t;$("toastU").hidden=!undo;
  el.className="toast"+(erro?" erro":"");el.hidden=false;if(typeof somDoToast==="function")somDoToast(erro);void el.offsetWidth;el.classList.add("on");
  toastTm=setTimeout(fechaToast,AVISO_MS);
}
function fechaToast(){var el=$("toast");el.classList.remove("on");toastFn=null;setTimeout(function(){if(!el.classList.contains("on"))el.hidden=true},280)}
$("toast").addEventListener("pointerenter",function(e){if(e.pointerType==="mouse")clearTimeout(toastTm)});
$("toast").addEventListener("pointerleave",function(e){if(e.pointerType==="mouse"){clearTimeout(toastTm);toastTm=setTimeout(fechaToast,AVISO_MS/2)}});
$("toastU").addEventListener("click",function(){var f=toastFn;clearTimeout(toastTm);fechaToast();if(f)f()});
function excluir(itens,rotulo,depois,aposDesfazer){
  // itens: [{path, data}]
  return guard(Promise.all(itens.map(function(x){return db.doc(x.path).delete()}))).then(function(){
    if(depois)depois();
    toast(rotulo,function(){guard(Promise.all(itens.map(function(x){return db.doc(x.path).set(x.data)}))).then(function(){toast("Exclusão desfeita",null);if(aposDesfazer)aposDesfazer()}).catch(function(){})});
  });
}

/* painel de avisos de prazo */
function chegouEm(ms){var d=difDiasAv(new Date(ms),today());return d<=0?"chegou hoje":d===1?"chegou ontem":"chegou há "+d+" dias · some em breve"}
function difDiasAv(a,b){return Math.round((new Date(b.getFullYear(),b.getMonth(),b.getDate())-new Date(a.getFullYear(),a.getMonth(),a.getDate()))/86400000)}
function renderAvisos(){
  var Lp=avPagSino(),Ld=avDemSino(),Ln=avNovasSino(),Lb=avBackupSino(),nl=Lp.filter(naoLido("p")).length+Ld.filter(naoLido("d")).length+Ln.filter(novaNaoLida).length+Lb.filter(novaNaoLida).length;
  var bb=$("avBkp");bb.textContent="";$("avAba-bkp").hidden=!Lb.length;
  Lb.forEach(function(x){var lido=avLido(x.k),r=el("div","avi"+(lido?" lido":"")),t=el("div");t.appendChild(el("span",null,"Hora do backup do mês"));if(lido)t.appendChild(el("span","lt","lido"));
    t.appendChild(el("span","q",perfil.ultimoBackup?"último: "+brD(perfil.ultimoBackup):"nenhum backup ainda"));t.appendChild(el("span","q",chegouEm(x.em)));r.appendChild(t);
    var b=el("button","btn ghost sm","Baixar backup agora");b.type="button";b.addEventListener("click",function(){baixarBackup().then(function(ok){if(ok)toast("Backup baixado")})});r.appendChild(b);bb.appendChild(r)});
  var bn=$("avNov");bn.textContent="";if(!Ln.length)bn.appendChild(el("div","vazio","Nenhuma demanda nova do ClickUp ou do Trello nos últimos 3 dias."));
  Ln.forEach(function(x){var lido=avLido(x.k),r=el("div","avi"+(lido?" lido":"")),t=el("div");t.appendChild(el("span",null,x.d.titulo+" · "+(x.d.clienteId?cliNome(x.d.clienteId):(x.d.src||"ClickUp"))));if(lido)t.appendChild(el("span","lt","lido"));
    t.appendChild(el("span","q",x.d.prazo?"entrega "+brD(x.d.prazo)+" · "+quando(nDias(x.d.prazo)):"sem prazo"));t.appendChild(el("span","q",chegouEm(x.em)));r.appendChild(t);
    var b=el("button","btn ghost sm","Abrir no "+(x.d.src||"ClickUp"));b.type="button";b.addEventListener("click",function(){if(/^https:\/\//.test(x.d.url||""))window.open(x.d.url,"_blank","noopener")});r.appendChild(b);bn.appendChild(r)});
  $("avLer").disabled=!nl;$("avLer").textContent=nl?"Marcar todas como lidas ("+nl+")":"Tudo lido";
  var bp=$("avPag");bp.textContent="";if(!Lp.length)bp.appendChild(el("div","vazio","Nenhum pagamento apertando. Tranquilo!"));
  Lp.forEach(function(x){var lido=avLido(avKey(x,"p")),r=el("div","avi"+(lido?" lido":"")),t=el("div");t.appendChild(el("span",null,curto(x.d)+(typeof x.d.valor==="number"?" · "+money(x.d.valor):" · valor a informar")));if(lido)t.appendChild(el("span","lt","lido"));
    t.appendChild(el("span","q"+(x.n<0?" late":""),fdate(x.d)+" · "+quandoVence(x.n)));t.appendChild(el("span","q",chegouEm(x.em)));r.appendChild(t);
    var b=el("button","btn ghost sm","Marcar como pago");b.type="button";b.addEventListener("click",function(){toggle(x.d)});r.appendChild(b);bp.appendChild(r)});
  var bd=$("avDem");bd.textContent="";if(!Ld.length)bd.appendChild(el("div","vazio","Nenhuma entrega apertando. Bom demais!"));
  Ld.forEach(function(x){var lido=avLido(avKey(x,"d")),r=el("div","avi"+(lido?" lido":"")),t=el("div");t.appendChild(el("span",null,x.d.titulo+" · "+cliNome(x.d.clienteId)));if(lido)t.appendChild(el("span","lt","lido"));
    t.appendChild(el("span","q"+(x.n<0?" late":""),brD(x.d.prazo)+" · "+quando(x.n)));t.appendChild(el("span","q",chegouEm(x.em)));r.appendChild(t);
    var b=el("button","btn ghost sm",x.d.cu?"Abrir no "+(x.d.src||"ClickUp"):"Abrir");b.type="button";
    b.addEventListener("click",function(){if(x.d.cu){if(/^https:\/\//.test(x.d.url||""))window.open(x.d.url,"_blank","noopener")}else{$("ov9").hidden=true;openDem(x.d)}});r.appendChild(b);bd.appendChild(r)});
  avContaAba("nov",Ln.length,Ln.filter(novaNaoLida).length);avContaAba("pag",Lp.length,Lp.filter(naoLido("p")).length);avContaAba("dem",Ld.length,Ld.filter(naoLido("d")).length);avContaAba("bkp",Lb.length,Lb.filter(novaNaoLida).length);
  if(!avAba||(avAba==="bkp"&&!Lb.length))avAba=avAbaInicial(Ln,Lp,Ld,Lb);avMostraAba(avAba);
}
/* abas do sino: cada grupo numa aba só com ícone (o nome aparece como subtítulo da lista); o backup é um grupo como os outros.
   v1.5.3: o número da aba conta só os avisos ainda não lidos; depois de lidos ele some (pedido da Shara) */
var avAba=null,AV_ABAS=["nov","pag","dem","bkp"];
function avContaAba(k,tot,nl){var c=$("avC-"+k);c.textContent=nl;c.hidden=!nl;c.classList.toggle("novo",nl>0);
  $("avAba-"+k).setAttribute("aria-label",$("avAba-"+k).dataset.nome+(tot?", "+plural(tot,"aviso","avisos")+(nl?", "+nl+" não lido"+(nl>1?"s":""):""):", nenhum aviso"))}
/* ao abrir, vai para o primeiro grupo com aviso não lido; se não houver, o primeiro com algum aviso; senão, Pagamentos */
function avAbaInicial(Ln,Lp,Ld,Lb){
  var G=[["nov",Ln,novaNaoLida],["pag",Lp,naoLido("p")],["dem",Ld,naoLido("d")],["bkp",Lb,novaNaoLida]];
  for(var i=0;i<G.length;i++)if(G[i][1].some(G[i][2]))return G[i][0];
  for(i=0;i<G.length;i++)if(G[i][1].length)return G[i][0];
  return "pag";
}
function avMostraAba(k){avAba=k;AV_ABAS.forEach(function(a){var on=a===k;$("avAba-"+a).setAttribute("aria-selected",on?"true":"false");$("avAba-"+a).tabIndex=on?0:-1;$("avPn-"+a).hidden=!on})}
document.querySelectorAll(".avaba").forEach(function(b){
  b.addEventListener("click",function(){avMostraAba(b.dataset.aba);$("ov9").querySelector(".dlg").scrollTop=0});
  b.addEventListener("keydown",function(e){var L=AV_ABAS.filter(function(a){return !$("avAba-"+a).hidden}),i=L.indexOf(b.dataset.aba);
    if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();var n=L[(i+(e.key==="ArrowRight"?1:L.length-1))%L.length];avMostraAba(n);$("avAba-"+n).focus()}});
});
/* abrir o painel zera o número do sino (os avisos continuam marcados como novos até "Marcar todas como lidas");
   o painel sempre abre no topo, com os mais novos à vista */
$("avBtn").addEventListener("click",function(){
  avAba=null;renderAvisos();$("ov9").hidden=false;var dl=$("ov9").querySelector(".dlg");dl.scrollTop=0;$("ov9").scrollTop=0;
  var t=$("dt9");t.setAttribute("tabindex","-1");try{t.focus({preventScroll:true})}catch(e){t.focus()}
  avAbertoAte=Date.now();renderAlert();if(db)db.doc("config/avisos").set({abertoAte:avAbertoAte},{merge:true}).catch(function(){});
});
$("canc9").addEventListener("click",function(){$("ov9").hidden=true});
$("avLer").addEventListener("click",function(){
  if(!db){aviso("O banco de dados não está disponível agora.");return}
  var ks=avPagSino().map(function(x){return avKey(x,"p")}).concat(avDemSino().map(function(x){return avKey(x,"d")})).concat(avNovasSino().map(function(x){return x.k})).concat(avBackupSino().map(function(x){return x.k}));
  /* soma às marcações que já existiam (não substitui) e guarda o momento: o que chegou até agora conta como lido em todos os aparelhos,
     mesmo o que este aparelho ainda não tinha recebido */
  ks.forEach(function(k){avLidos[k]=1});avLidoAte=Date.now();avAbertoAte=Math.max(avAbertoAte,avLidoAte);renderAlert();renderAvisos();
  var todos=Object.keys(avLidos).filter(function(k){return avVistos[k]});
  guard(db.doc("config/avisos").set({lidos:todos,lidoAte:avLidoAte,abertoAte:avAbertoAte,vistos:avVistos},{mergeFields:["lidos","lidoAte","abertoAte","vistos"]})).then(function(){toast("Avisos marcados como lidos")}).catch(function(){});
});
$("ov9").addEventListener("click",function(e){if(e.target===$("ov9"))$("ov9").hidden=true});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("ov9").hidden)$("ov9").hidden=true});

/* avisos de prazo, tema e modo discreto: salvam sozinhos ao mudar (não dependem do botão Salvar de outra aba) */
var prefTm=null;
function diasCampo(id){var raw=String($(id).value).trim();if(raw==="")return null;var n=Math.round(Number(raw));return isNaN(n)?null:n}
function salvaPrefsGerais(){
  var dP=diasCampo("cfDP"),dD=diasCampo("cfDD"),st=$("cfPrefSt");
  if(dP===null||dD===null){st.textContent="Digite um número de 0 a 30 nos dois campos.";return}
  if(dP<0||dP>30||dD<0||dD>30){st.textContent="Use um número de 0 a 30 (você digitou "+(dP<0||dP>30?dP:dD)+").";return}
  var hr=String($("cfHora").value||"");if(!/^\d{2}:\d{2}$/.test(hr)){st.textContent="Escolha um horário para as notificações.";return}
  var patch={diasPag:dP,diasDem:dD,tema:$("cfTema").value,discreto:$("cfDisc").checked,horaAviso:hr,notifAparelho:$("cfNotif").checked};
  if(perfil.diasPag===dP&&perfil.diasDem===dD&&(perfil.tema||"auto")===patch.tema&&!!perfil.discreto===patch.discreto&&horaAviso()===hr&&notifLigada()===patch.notifAparelho){st.textContent="Salvo.";return}
  st.textContent="Salvando…";
  salvaPerfil(patch).then(function(){st.textContent="Salvo: pagamentos com "+plural(dP,"dia","dias")+" e entregas com "+plural(dD,"dia","dias")+" de antecedência"+(patch.notifAparelho?", resumo de prazos às "+hr:"")+"."}).catch(function(){st.textContent="Não foi possível salvar agora. Tente de novo."});
}
["cfDP","cfDD"].forEach(function(id){
  $(id).addEventListener("focus",function(){try{this.select()}catch(e){}});
  $(id).addEventListener("input",function(){clearTimeout(prefTm);prefTm=setTimeout(function(){prefTm=null;salvaPrefsGerais()},700)});
  $(id).addEventListener("change",function(){clearTimeout(prefTm);prefTm=null;salvaPrefsGerais()});
});
$("cfTema").addEventListener("change",salvaPrefsGerais);
$("cfHora").addEventListener("change",salvaPrefsGerais);
$("cfNotif").addEventListener("change",salvaPrefsGerais);
$("cfDisc").addEventListener("change",salvaPrefsGerais);
