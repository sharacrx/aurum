/* Aurum · Preferências: modo discreto, cidade, acessibilidade, integrações e restauração de backup */
function salvaPerfil(patch){if(!db)return Promise.reject();return guard(db.doc("config/perfil").set(Object.assign({},perfil,patch)))}
/* aplicar preferências sempre que o perfil muda */
var _pausaAnt={cu:null,tr:null};
function aplicaPrefs(){
  var b=document.body;b.classList.toggle("semAnim",!!perfil.semAnim);
  b.classList.toggle("txt-grande",perfil.texto==="grande");b.classList.toggle("txt-maior",perfil.texto==="maior");
  var o=$("olhoBtn"),d=!!perfil.discreto;o.setAttribute("aria-pressed",String(d));o.setAttribute("aria-label",d?"Mostrar valores":"Esconder valores");
  FERC={};
  var lc=localCidade();
  if($("oFerNota"))$("oFerNota").textContent=lc?"Feriados: nacionais, estaduais de "+(NOMES_UF[lc.uf]||lc.uf)+(lc.uf==="PE"&&/^(caruaru|recife)$/.test(norm(lc.nome))?" e municipais de "+lc.nome:"")+((perfil.feriadosExtras||[]).length?", mais os que você cadastrou":"")+". Carnaval e Corpus Christi aparecem como ponto facultativo. Cidade: "+lc.nome+"/"+lc.uf+" (troque em Configurações → Sobre mim).":"Só feriados nacionais. Escolha sua cidade em Configurações → Sobre mim para ver os do seu estado e município.";
  if(typeof MCP!=="undefined"&&MCP){
    if(_pausaAnt.cu!==!!perfil.pausaCU){_pausaAnt.cu=!!perfil.pausaCU;cuStart()}
    if(_pausaAnt.tr!==!!perfil.pausaTR){_pausaAnt.tr=!!perfil.pausaTR;trStart()}
  }
  if(perfil.balaoManual){falaPausa=true;clearInterval(falaTm)}
}
$("olhoBtn").addEventListener("click",function(){
  var novo=!perfil.discreto;perfil=Object.assign({},perfil,{discreto:novo});aplicaPrefs();render();
  salvaPerfil({discreto:novo}).catch(function(){});
});
/* integrações e acessibilidade: valem na hora */
function prefsNoForm(){
  $("cfPausaCU").checked=!!perfil.pausaCU;$("cfPausaTR").checked=!!perfil.pausaTR;
  $("cfSemAnim").checked=!!perfil.semAnim;$("cfBalao").checked=!!perfil.balaoManual;$("cfTexto").value=perfil.texto||"normal";
}
[["cfPausaCU","pausaCU"],["cfPausaTR","pausaTR"],["cfSemAnim","semAnim"],["cfBalao","balaoManual"]].forEach(function(x){
  $(x[0]).addEventListener("change",function(){var p={};p[x[1]]=$(x[0]).checked;perfil=Object.assign({},perfil,p);
    if(x[1]==="balaoManual"&&!p[x[1]]){falaPausa=false;reinicia()}
    aplicaPrefs();renderIni();salvaPerfil(p).catch(function(){})});
});
$("cfTexto").addEventListener("change",function(){var v=$("cfTexto").value;perfil=Object.assign({},perfil,{texto:v});aplicaPrefs();salvaPerfil({texto:v}).catch(function(){})});
/* feriados extras */
var fxDraft=[];
function fxRender(){
  var box=$("fxList");box.textContent="";
  if(!fxDraft.length)box.appendChild(el("div","note","Nenhum feriado extra."));
  fxDraft.slice().sort(function(a,b){return a.d<b.d?-1:1}).forEach(function(x){
    var r=el("div","fxr"),p=x.d.split("-");r.appendChild(el("span",null,p[1]+"/"+p[0]+" · "+x.n));
    var b=el("button","btn ghost sm","Remover");b.type="button";b.setAttribute("aria-label","Remover "+x.n);b.addEventListener("click",function(){fxDraft.splice(fxDraft.indexOf(x),1);fxRender()});r.appendChild(b);box.appendChild(r)});
}
$("fxAdd").addEventListener("click",function(){
  var m=/^(\d{1,2})\/(\d{1,2})$/.exec($("fxDia").value.trim()),n=$("fxNome").value.trim();
  if(!m){$("errSm").textContent="Escreva a data do feriado como dd/mm, ex.: 18/05.";return}
  var d=+m[1],mm=+m[2];if(mm<1||mm>12||d<1||d>new Date(2024,mm,0).getDate()){$("errSm").textContent="Essa data não existe.";return}
  if(!n){$("errSm").textContent="Dê um nome ao feriado.";return}
  fxDraft.push({d:pad(mm)+"-"+pad(d),n:n});$("fxDia").value="";$("fxNome").value="";$("errSm").textContent="";fxRender();
});
/* restaurar backup */
var rsDados=null;
$("rsArq").addEventListener("change",function(){
  var f=$("rsArq").files&&$("rsArq").files[0];rsDados=null;$("rsActs").hidden=true;$("rsResumo").textContent="";
  if(!f)return;if(f.size>20*1024*1024){$("rsResumo").textContent="Esse arquivo é grande demais para ser um backup do Aurum.";return}
  var rd=new FileReader();
  rd.onload=function(){
    var o;try{o=JSON.parse(String(rd.result))}catch(e){$("rsResumo").textContent="Esse arquivo não é um JSON válido.";return}
    if(!o||o.app!=="Aurum"||!Array.isArray(o.lancamentos)){$("rsResumo").textContent="Esse arquivo não parece um backup do Aurum.";return}
    rsDados=o;var q=function(a){return Array.isArray(a)?a.length:0};
    $("rsResumo").textContent="Backup de "+(o.geradoEm?new Date(o.geradoEm).toLocaleString("pt-BR"):"data desconhecida")+": "+plural(q(o.lancamentos),"lançamento","lançamentos")+", "+plural(q(o.clientes),"cliente","clientes")+", "+plural(q(o.demandas),"demanda","demandas")+", "+plural(q(o.carteira),"investimento","investimentos")+" e "+plural(q(o.metas),"meta","metas")+". Hoje o app tem "+plural(docs.length,"lançamento","lançamentos")+", "+plural(clientes.length,"cliente","clientes")+" e "+plural(demandas.length,"demanda","demandas")+".";
    $("rsOk").textContent="Substituir meus dados";$("rsOk").dataset.sure="";$("rsActs").hidden=false;
  };
  rd.onerror=function(){$("rsResumo").textContent="Não deu pra ler o arquivo."};
  rd.readAsText(f);
});
$("rsCanc").addEventListener("click",function(){rsDados=null;$("rsArq").value="";$("rsActs").hidden=true;$("rsResumo").textContent=""});
function semId(x){var c=Object.assign({},x);delete c.id;return c}
$("rsOk").addEventListener("click",function(){
  if(!db||!rsDados)return;var b=$("rsOk");
  if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tem certeza? Isso substitui tudo";return}
  var o=rsDados,jobs=[];
  function colecao(nome,atuais,novos){
    var ids={};(novos||[]).forEach(function(x){if(x&&x.id){ids[x.id]=1;jobs.push(function(){return db.doc(nome+"/"+x.id).set(semId(x))})}});
    atuais.forEach(function(x){if(!ids[x.id])jobs.push(function(){return db.doc(nome+"/"+x.id).delete()})});
  }
  colecao("lancamentos",docs,o.lancamentos);colecao("carteira",carteira,o.carteira);colecao("metas",metas,o.metas);
  colecao("clientes",clientes,o.clientes);colecao("demandas",demandas,o.demandas);
  function mapa(nome,atual,novo,conv){var ks={};Object.keys(novo||{}).forEach(function(k){ks[k]=1;jobs.push(function(){return db.doc(nome+"/"+k).set(conv(k,novo[k]))})});Object.keys(atual||{}).forEach(function(k){if(!ks[k])jobs.push(function(){return db.doc(nome+"/"+k).delete()})})}
  mapa("invest_hist",hist,o.saldosInvestimento,function(k,v){return {mes:k,saldo:v}});
  if(o.extEstado)mapa("ext_estado",extEst,o.extEstado,function(k,v){return v});
  if(o.tagsCliente)mapa("tags_cliente",tagsCli,o.tagsCliente,function(k,v){return {tags:v}});
  function cfgDoc(p,v){if(v&&typeof v==="object")jobs.push(function(){return db.doc(p).set(v)})}
  cfgDoc("config/contrato",o.contrato);cfgDoc("config/invest",o.configInvest);cfgDoc("config/conta",o.conta);cfgDoc("config/perfil",o.perfil);
  if(o.categorias&&Array.isArray(o.categorias.saida))cfgDoc("config/categorias",o.categorias);
  if(o.textos)cfgDoc("config/textos",{lista:Object.keys(o.textos).map(function(k){return {k:k,v:o.textos[k]}})});
  if(typeof o.notas==="string")cfgDoc("config/notas",{texto:o.notas});
  cfgDoc("config/clickup",o.cfgClickup);cfgDoc("config/trello",o.cfgTrello);
  if(Array.isArray(o.avisosLidos))cfgDoc("config/avisos",{lidos:o.avisosLidos});
  var feito=0,tot=jobs.length;b.disabled=true;$("rsCanc").disabled=true;
  var emb=jobs.map(function(f){return function(){return f().then(function(){feito++;if(feito%10===0||feito===tot)$("rsResumo").textContent="Restaurando… "+feito+" de "+tot}).catch(function(e){throw e})}});
  emSerie(emb,4).then(function(){$("rsResumo").textContent="Pronto! Backup restaurado ("+tot+" gravações).";$("rsActs").hidden=true;rsDados=null;$("rsArq").value=""})
    .catch(function(){$("rsResumo").textContent="A restauração parou no meio ("+feito+" de "+tot+"). Tente de novo com o mesmo arquivo: o que já foi gravado é sobrescrito sem problema."})
    .then(function(){b.disabled=false;$("rsCanc").disabled=false});
});

/* Sobre mim: nome, nascimento e cidade com busca */
var cidSel={uf:"",nome:""},_todasCid=null;
function carregaMunicipios(cb){
  if(typeof MUNICIPIOS!=="undefined"){cb();return}
  var sc=document.createElement("script");sc.src="js/municipios.js";sc.onload=cb;sc.onerror=function(){$("cidN").textContent="Não deu pra carregar a lista de cidades agora."};document.head.appendChild(sc);
}
function todasCidades(){if(_todasCid)return _todasCid;_todasCid=[];Object.keys(MUNICIPIOS).forEach(function(uf){MUNICIPIOS[uf].forEach(function(n){_todasCid.push({uf:uf,nome:n,k:norm(n)})})});return _todasCid}
function mostraCid(){
  $("smCid").textContent=cidSel.nome?cidSel.nome+" – "+cidSel.uf:"nenhuma";$("smCidRem").hidden=!cidSel.nome;
  $("cidN").textContent=cidSel.nome?"Feriados de "+NOMES_UF[cidSel.uf]+" entram automaticamente."+(cidSel.uf==="PE"&&/^(caruaru|recife)$/.test(norm(cidSel.nome))?" Os municipais de "+cidSel.nome+" também.":" Os municipais você cadastra logo abaixo (não existe base oficial completa de feriados municipais)."):"";
}
function buscaCid(){
  var q=norm($("smBusca").value),box=$("smRes");box.textContent="";if(q.length<2)return;
  carregaMunicipios(function(){
    if(norm($("smBusca").value)!==q)return;
    var L=todasCidades(),com=[],cont=[];
    L.forEach(function(c){if(c.k.indexOf(q)===0)com.push(c);else if(c.k.indexOf(q)>0)cont.push(c)});
    var R=com.sort(function(a,b){return a.k.length-b.k.length}).concat(cont).slice(0,30);box.textContent="";
    if(!R.length){box.appendChild(el("div","note","Nenhuma cidade com esse nome."));return}
    R.forEach(function(c){var b=el("button");b.type="button";b.setAttribute("role","option");b.appendChild(document.createTextNode(c.nome));b.appendChild(el("small",null,NOMES_UF[c.uf]+" ("+c.uf+")"));
      b.addEventListener("click",function(){cidSel={uf:c.uf,nome:c.nome};$("smBusca").value="";box.textContent="";mostraCid()});box.appendChild(b)});
  });
}
$("smBusca").addEventListener("input",buscaCid);
$("smBusca").addEventListener("keydown",function(e){if(e.key==="ArrowDown"){var f=$("smRes").querySelector("button");if(f){e.preventDefault();f.focus()}}});
$("smRes").addEventListener("keydown",function(e){var b=e.target;if(b.tagName!=="BUTTON")return;if(e.key==="ArrowDown"&&b.nextElementSibling){e.preventDefault();b.nextElementSibling.focus()}if(e.key==="ArrowUp"){e.preventDefault();(b.previousElementSibling||$("smBusca")).focus()}});
$("smCidRem").addEventListener("click",function(){cidSel={uf:"",nome:""};mostraCid()});
function abreSobre(){
  $("smNome").value=perfil.nome||"";$("smNasc").value=perfil.nascimento||"";var lc=localCidade();cidSel=lc?{uf:lc.uf,nome:lc.nome}:{uf:"",nome:""};
  $("smBusca").value="";$("smRes").textContent="";fxDraft=(perfil.feriadosExtras||[]).slice();fxRender();$("errSm").textContent="";mostraCid();
}
$("salvarSm").addEventListener("click",function(){
  if(!db){$("errSm").textContent="O banco de dados não está disponível agora.";return}
  var nasc=$("smNasc").value;if(nasc&&(!/^\d{4}-\d{2}-\d{2}$/.test(nasc)||nasc>isoD(today()))){$("errSm").textContent="Confira a data de nascimento.";return}
  $("salvarSm").disabled=true;
  salvaPerfil({nome:$("smNome").value.trim(),nascimento:nasc||"",uf:cidSel.uf,cidadeNome:cidSel.nome,cidade:"",feriadosExtras:fxDraft})
    .then(function(){$("errSm").textContent="";closeCfgTxt();toast("Seus dados foram salvos")}).catch(function(){}).then(function(){$("salvarSm").disabled=false});
});
$("cancSm").addEventListener("click",function(){closeCfgTxt()});
$("cf-sobre").addEventListener("click",function(){cfAba("sobre")});
/* contas conectadas */
var CONTAS=[{srv:"ClickUp",tool:"clickup_filter_tasks",input:function(){return {assignees:["me"],include_closed:false,page:0,fields:["status"]}}},
            {srv:"Trello",tool:"trelloReadBoard",input:function(){return {action:"list",limit:50}}}];
function renderContas(){
  var box=$("contas");if(!box)return;box.textContent="";
  if(!MCP){box.appendChild(el("div","note","As integrações não estão disponíveis nesta visualização. Abra o Aurum em claude.ai."));return}
  MCP.listTools().then(function(r){
    var por={};(r.servers||[]).forEach(function(s){por[s.server]=s});
    CONTAS.forEach(function(c){
      var s=por[c.srv],st=!s||!(s.tools||[]).length?"desconectado":s.authStatus==="needs_reauth"?"reauth":s.authStatus==="connected"?"ok":"pendente";
      var row=el("div","conta"),l=el("div");l.appendChild(el("b",null,c.srv));
      l.appendChild(el("div","st "+(st==="ok"?"ok":"no"),st==="ok"?"Conectado e autorizado":st==="reauth"?"A conexão expirou: entre de novo":st==="desconectado"?"Não conectado":"Conectado no Claude; falta autorizar o Aurum"));row.appendChild(l);
      var r2=el("div","r");
      if(st!=="ok"){var bt=el("button","btn sm",st==="pendente"?"Autorizar":"Entrar");bt.type="button";bt.addEventListener("click",function(){autoriza(c,bt)});r2.appendChild(bt)}
      var g=el("a","btn ghost sm","Gerenciar no Claude");g.href="https://claude.ai/settings/connectors";g.target="_blank";g.rel="noopener";r2.appendChild(g);
      row.appendChild(r2);box.appendChild(row);
    });
  }).catch(function(){box.appendChild(el("div","note","Não deu pra verificar as conexões agora."))});
}
function autoriza(c,bt){
  bt.disabled=true;bt.textContent="Abrindo…";
  MCP.callTool(c.srv,c.tool,c.input()).then(function(){bt.textContent="Pronto!";if(c.srv==="ClickUp")cuStart();else{trStart();carregaQuadros()}setTimeout(renderContas,600)})
  .catch(function(e){var k=e&&e.code;bt.disabled=false;
    bt.textContent=k==="server_not_connected"||k==="needs_reauth"?"Entre em “Gerenciar no Claude”":k==="approval_required"||k==="not_in_manifest"?"Permissão negada: tente de novo":"Tentar de novo";
    if(k==="server_not_connected"||k==="needs_reauth")window.open("https://claude.ai/settings/connectors","_blank","noopener")});
}
/* quadros do Trello */
function carregaQuadros(){
  var s=$("trQuadro");if(!MCP||(perfil&&perfil.pausaTR)){s.textContent="";var o=el("option",null,trCfg.boardNome||"Quadro do Trello");o.value=trCfg.boardId||"";s.appendChild(o);return}
  MCP.callTool("Trello","trelloReadBoard",{action:"list",limit:50},{cache:{staleTime:300000,gcTime:86400000}}).then(function(r){
    var B=achaChave({a:r&&r.payload,b:r&&r.structuredContent,c:r&&r.content},"boards",0)||[];s.textContent="";
    B.forEach(function(q){var o=el("option",null,String(q.name||"Quadro"));o.value=String(q.id);s.appendChild(o)});
    s.value=TR_IN.boardIdOrUrl;if(s.value!==TR_IN.boardIdOrUrl&&s.options.length)s.selectedIndex=0;
  }).catch(function(){s.textContent="";var o=el("option",null,"Não deu pra listar os quadros (veja Contas conectadas)");o.value="";s.appendChild(o)});
}
$("trQuadro").addEventListener("change",function(){
  var v=$("trQuadro").value;if(!v||!db)return;var nm=$("trQuadro").selectedOptions[0].textContent;
  guard(db.doc("config/trello").set(Object.assign({},trCfg,{boardId:v,boardNome:nm}))).catch(function(){});
});
var _cfAbaOrig=cfAba;cfAba=function(w){_cfAbaOrig(w);if(w==="int"){renderContas();carregaQuadros()}if(w==="sobre")abreSobre()};

/* lupa no topo */
$("buscaBtn").addEventListener("click",function(){
  var a=document.body.dataset.area;
  if(a==="org"){orgSel="busca";renderOrg();setTimeout(function(){$("oBTxt").focus()},30);return}
  if(document.body.dataset.view!=="receitas")irPara("receitas");
  recAba("busca");setTimeout(function(){$("bTxt").focus()},30);
});

/* adicionar lançamentos de um arquivo de importação (tipo "pacote"): grava por cima pelos ids do arquivo, nunca apaga */
var pcDados=null;
/* investimentos do arquivo: {substituir:true, data:"AAAA-MM-DD", itens:[{id,nome,tipo,saldo}]} */
function pcCarteira(o){
  var c=o&&o.carteira;if(!c||!Array.isArray(c.itens))return null;
  var d=/^\d{4}-\d{2}-\d{2}$/.test(c.data||"")?c.data:isoHoje();
  var it=c.itens.filter(function(x){return x&&x.id&&x.nome&&typeof x.saldo==="number"&&x.saldo>=0});
  return {subst:!!c.substituir,data:d,itens:it,total:it.reduce(function(t,x){return t+x.saldo},0)};
}
function pcLimpa(){pcDados=null;$("pcOk").textContent="Adicionar ao app";$("pcArq").value="";$("pcActs").hidden=true;$("lPcPula").hidden=true}
function pcMesesExistentes(){
  if(!pcDados)return [];var ids={};pcDados.lancamentos.forEach(function(x){ids[x.id]=1});
  var meses={};pcDados.lancamentos.forEach(function(x){meses[x.mes]=1});
  return Object.keys(meses).sort().filter(function(m){return docs.some(function(d){return d.mes===m&&!ids[d.id]})});
}
$("pcArq").addEventListener("change",function(){
  var f=$("pcArq").files&&$("pcArq").files[0];pcDados=null;$("pcActs").hidden=true;$("lPcPula").hidden=true;$("pcResumo").textContent="";
  if(!f)return;if(f.size>20*1024*1024){$("pcResumo").textContent="Arquivo grande demais.";return}
  var rd=new FileReader();
  rd.onload=function(){
    var o;try{o=JSON.parse(String(rd.result))}catch(e){$("pcResumo").textContent="Esse arquivo não é um JSON válido.";return}
    if(!o||o.app!=="Aurum"||o.tipo!=="pacote"||!Array.isArray(o.lancamentos)){$("pcResumo").textContent=o&&o.app==="Aurum"&&Array.isArray(o.lancamentos)?"Esse é um backup completo: use “Restaurar de um backup” logo abaixo.":"Esse arquivo não é uma importação do Aurum.";return}
    var ok=o.lancamentos.filter(function(x){return x&&x.id&&/^\d{4}-\d{2}$/.test(x.mes)&&(x.tipo==="entrada"||x.tipo==="saida")});
    o.lancamentos=ok;pcDados=o;
    var meses={};ok.forEach(function(x){meses[x.mes]=(meses[x.mes]||0)+1});var ks=Object.keys(meses).sort();
    var ent=ok.filter(function(x){return x.tipo==="entrada"}),sai=ok.filter(function(x){return x.tipo==="saida"});
    var tot=function(a){return a.reduce(function(t,x){return t+(typeof x.valor==="number"?x.valor:0)},0)};
    var t=(o.titulo?o.titulo+". ":"")+(ok.length?plural(ok.length,"lançamento","lançamentos")+" de "+label(ks[0])+" a "+label(ks[ks.length-1])+": entradas "+money(tot(ent))+", saídas "+money(tot(sai))+".":"");
    var cv=pcCarteira(o);
    if(cv){t+=" Investimentos: "+plural(cv.itens.length,"item","itens")+" com saldo em "+cv.data.split("-").reverse().join("/")+", total "+money(cv.total)+".";
      if(cv.subst&&carteira.length)t+=" Vai substituir os "+plural(carteira.length,"investimento cadastrado","investimentos cadastrados")+" hoje ("+carteira.map(function(x){return x.nome+" "+money(saldoAtivo(x))}).join("; ")+").";
      $("pcOk").textContent=cv.subst&&carteira.length?"Substituir investimentos":"Adicionar ao app"}
    else $("pcOk").textContent="Adicionar ao app";
    if(o.configInvest&&typeof o.configInvest.saldoInicial==="number")t+=" Também define o saldo de investimentos em 31/12/2025 como "+money(o.configInvest.saldoInicial)+".";
    var ex=pcMesesExistentes();
    if(ex.length){$("lPcPula").hidden=false;$("pcPula").checked=true;$("pcPulaT").textContent="Pular os meses que já têm lançamentos no app ("+ex.map(function(m){return label(m)}).join(", ")+"), para não duplicar"}
    $("pcResumo").textContent=t;$("pcActs").hidden=false;
  };
  rd.onerror=function(){$("pcResumo").textContent="Não deu pra ler o arquivo."};
  rd.readAsText(f);
});
$("pcCanc").addEventListener("click",function(){pcLimpa();$("pcResumo").textContent=""});
$("pcOk").addEventListener("click",function(){
  if(!db||!pcDados)return;var o=pcDados,pula={};
  if(!$("lPcPula").hidden&&$("pcPula").checked)pcMesesExistentes().forEach(function(m){pula[m]=1});
  var L=o.lancamentos.filter(function(x){return !pula[x.mes]}),jobs=L.map(function(x){return function(){return db.doc("lancamentos/"+x.id).set(semId(x))}});
  var cv=pcCarteira(o);
  if(cv){
    var novos=cv.itens.map(function(x){return {id:x.id,nome:x.nome,tipo:x.tipo||tipoPorNome(x.nome),saldo:x.saldo,data:cv.data}}),idsN={};novos.forEach(function(x){idsN[x.id]=1});
    if(cv.subst)carteira.filter(function(x){return !idsN[x.id]}).forEach(function(x){jobs.push(function(){return db.doc("carteira/"+x.id).delete()})});
    novos.forEach(function(x){jobs.push(function(){return db.doc("carteira/"+x.id).set({nome:x.nome,tipo:x.tipo,saldo:x.saldo,data:x.data})})});
    var lista=cv.subst?novos:carteira.filter(function(x){return !idsN[x.id]}).concat(novos);
    jobs.push(function(){return guardarHist(lista,cv.data.slice(0,7))});
  }
  if(o.configInvest&&typeof o.configInvest==="object")jobs.push(function(){return db.doc("config/invest").set(Object.assign({},cinv,o.configInvest))});
  Object.keys(o.saldosInvestimento||{}).forEach(function(k){var v=o.saldosInvestimento[k];if(typeof v==="number"&&!(k in hist))jobs.push(function(){return db.doc("invest_hist/"+k).set({mes:k,saldo:v})})});
  var ce=o.categoriasExtras||{},ns=CATS_SAI.slice(),ne=CATS_ENT.slice(),mud=false;
  (ce.saida||[]).forEach(function(c){if(ns.indexOf(c)<0){ns.splice(Math.max(0,ns.length-1),0,c);mud=true}});
  (ce.entrada||[]).forEach(function(c){if(ne.indexOf(c)<0){ne.splice(Math.max(0,ne.length-1),0,c);mud=true}});
  if(mud)jobs.push(function(){return db.doc("config/categorias").set({saida:ns,entrada:ne})});
  var feito=0,tot=jobs.length,b=$("pcOk");b.disabled=true;$("pcCanc").disabled=true;
  emSerie(jobs.map(function(f){return function(){return f().then(function(){feito++;if(feito%10===0||feito===tot)$("pcResumo").textContent="Adicionando… "+feito+" de "+tot})}}),4)
    .then(function(){$("pcResumo").textContent="Pronto! "+(L.length?plural(L.length,"lançamento adicionado","lançamentos adicionados")+(Object.keys(pula).length?" ("+plural(Object.keys(pula).length,"mês pulado","meses pulados")+")":"")+". ":"")+(cv?"Investimentos atualizados: "+money(cv.total)+".":"");toast("Importação concluída");pcLimpa()})
    .catch(function(){$("pcResumo").textContent="A importação parou no meio ("+feito+" de "+tot+"). Pode importar o mesmo arquivo de novo: o que já entrou não duplica."})
    .then(function(){b.disabled=false;$("pcCanc").disabled=false});
});
