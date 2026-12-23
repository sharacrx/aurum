/* Aurum · Preferências: modo discreto, cidade, acessibilidade, integrações e restauração de backup */
/* grava só o que mudou: antes ia o perfil inteiro e, com a internet lenta, um perfil ainda não lido apagava nome e cidade */
function salvaPerfil(patch){if(!db)return Promise.reject();return guard(db.doc("config/perfil").set(patch,{mergeFields:Object.keys(patch).filter(function(k){return patch[k]!==undefined})}))}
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
  if(perfil.balaoManual){falaPausa=true;balaoAntes=true;clearInterval(falaTm)}
  else if(balaoAntes){balaoAntes=false;falaPausa=false;reinicia()} /* desligado em outro aparelho: o balão volta a andar */
}
var balaoAntes=false;
$("olhoBtn").addEventListener("click",function(){
  var novo=!perfil.discreto;perfil=Object.assign({},perfil,{discreto:novo});aplicaPrefs();render();
  salvaPerfil({discreto:novo}).catch(function(){});
});
/* integrações e acessibilidade: valem na hora */
function prefsNoForm(){
  $("cfPausaCU").checked=!!perfil.pausaCU;$("cfPausaTR").checked=!!perfil.pausaTR;
  $("cfSemAnim").checked=!!perfil.semAnim;$("cfBalao").checked=!!perfil.balaoManual;$("cfTexto").value=perfil.texto||"normal";
  $("cfSom").checked=!perfil.semSom;$("cfSomVol").value=somVolume();$("cfSomVol").disabled=!!perfil.semSom;
}
[["cfPausaCU","pausaCU"],["cfPausaTR","pausaTR"],["cfSemAnim","semAnim"],["cfBalao","balaoManual"]].forEach(function(x){
  $(x[0]).addEventListener("change",function(){var p={};p[x[1]]=$(x[0]).checked;perfil=Object.assign({},perfil,p);
    if(x[1]==="balaoManual"&&!p[x[1]]){falaPausa=false;reinicia()}
    aplicaPrefs();renderIni();salvaPerfil(p).catch(function(){})});
});
/* sons: liga/desliga e volume (toca uma amostra ao mudar) */
$("cfSom").addEventListener("change",function(){var p={semSom:!$("cfSom").checked};perfil=Object.assign({},perfil,p);$("cfSomVol").disabled=p.semSom;if(!p.semSom)som("notif");salvaPerfil(p).catch(function(){})});
$("cfSomVol").addEventListener("change",function(){var v=Math.max(0,Math.min(100,parseInt($("cfSomVol").value,10)||0));perfil=Object.assign({},perfil,{somVol:v});som("notif");salvaPerfil({somVol:v}).catch(function(){})});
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
  colecao("lancamentos",docsTodos,o.lancamentos);colecao("carteira",carteira,o.carteira);colecao("metas",metas,o.metas);
  if(o.desejos)colecao("desejos",desItens,o.desejos);if(o.desejosListas)colecao("desejos_listas",desListas,o.desejosListas);
  colecao("clientes",clientes,o.clientes);colecao("demandas",demandas,o.demandas);
  if(Array.isArray(o.mural))colecao("mural",muralNotas,o.mural);
  if(Array.isArray(o.eventos))colecao("eventos",eventos,o.eventos);
  if(Array.isArray(o.planner))colecao("planner",Object.keys(plDocs).map(function(k){return {id:k}}),o.planner);
  function mapa(nome,atual,novo,conv){var ks={};Object.keys(novo||{}).forEach(function(k){ks[k]=1;jobs.push(function(){return db.doc(nome+"/"+k).set(conv(k,novo[k]))})});Object.keys(atual||{}).forEach(function(k){if(!ks[k])jobs.push(function(){return db.doc(nome+"/"+k).delete()})})}
  mapa("invest_hist",hist,o.saldosInvestimento,function(k,v){return {mes:k,saldo:v}});
  if(o.extEstado)mapa("ext_estado",extEst,o.extEstado,function(k,v){return v});
  if(o.tagsCliente)mapa("tags_cliente",tagsCli,o.tagsCliente,function(k,v){return {tags:v}});
  function cfgDoc(p,v){if(v&&typeof v==="object")jobs.push(function(){return db.doc(p).set(v)})}
  cfgDoc("config/contrato",o.contrato);cfgDoc("config/planner",o.cfgPlanner);cfgDoc("config/invest",o.configInvest);cfgDoc("config/conta",o.conta);cfgDoc("config/perfil",o.perfil);
  if(o.categorias&&Array.isArray(o.categorias.saida))cfgDoc("config/categorias",o.categorias);
  if(o.textos)cfgDoc("config/textos",{lista:Object.keys(o.textos).map(function(k){return {k:k,v:o.textos[k]}})});
  if(typeof o.notas==="string")cfgDoc("config/notas",{texto:o.notas});
  if(Array.isArray(o.ordemClientes))cfgDoc("config/ordemClientes",{ids:o.ordemClientes});
  cfgDoc("config/gamificacao",o.gamificacao);
  cfgDoc("config/clickup",o.cfgClickup);cfgDoc("config/trello",o.cfgTrello);
  if(Array.isArray(o.avisosLidos))cfgDoc("config/avisos",{lidos:o.avisosLidos,vistos:o.avisosVistos&&typeof o.avisosVistos==="object"?o.avisosVistos:{}});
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

/* ===== importação sem apagar (tipo "pacote") =====
   Usada por dois lugares: Configurações › Dados (arquivo) e Configurações › Integrações › Claude (bloco colado).
   Grava por cima pelos ids do pacote e nunca apaga, exceto quando o pacote pede para substituir a carteira
   (e o app mostra o que sai antes). Conteúdo aceito:
   lancamentos[], carteira{substituir,data,itens[]}, desejos{listas[],itens[]}, configInvest{}, saldosInvestimento{}, categoriasExtras{} */
function pcCarteira(o){
  var c=o&&o.carteira;if(!c||!Array.isArray(c.itens))return null;
  var d=/^\d{4}-\d{2}-\d{2}$/.test(c.data||"")?c.data:isoHoje();
  var it=c.itens.filter(function(x){return x&&x.id&&x.nome&&typeof x.saldo==="number"&&x.saldo>=0});
  return {subst:!!c.substituir,data:d,itens:it,total:it.reduce(function(t,x){return t+x.saldo},0)};
}
function pcDesejos(o){
  var d=o&&o.desejos;if(!d||typeof d!=="object")return null;
  var L=(Array.isArray(d.listas)?d.listas:[]).filter(function(x){return x&&x.id&&x.nome});
  var I=(Array.isArray(d.itens)?d.itens:[]).filter(function(x){return x&&x.id&&x.nome}).map(function(x){return Object.assign({lista:"enxoval",status:"pendente",ambiente:"",valor:0},x,{valor:typeof x.valor==="number"?x.valor:0})});
  return (L.length||I.length)?{listas:L,itens:I}:null;
}
function pcLe(texto){
  var t=String(texto||"").trim().replace(/^```(?:json)?\s*/i,"").replace(/```\s*$/,"").trim();
  var a=t.indexOf("{"),z=t.lastIndexOf("}");if(a>0||z<t.length-1){if(a<0||z<a)return {erro:"Não achei os dados no texto. Copie o bloco inteiro que o Claude gerou."};t=t.slice(a,z+1)}
  var o;try{o=JSON.parse(t)}catch(e){return {erro:"Os dados vieram incompletos ou alterados. Copie de novo o bloco inteiro, do primeiro { ao último }."}}
  if(!o||o.app!=="Aurum")return {erro:"Esse texto não é um bloco do Aurum."};
  if(o.tipo!=="pacote")return {erro:Array.isArray(o.lancamentos)?"Esse é um backup completo: use Configurações › Dados › Restaurar de um backup.":"Esse bloco não é uma importação do Aurum."};
  o.lancamentos=(Array.isArray(o.lancamentos)?o.lancamentos:[]).filter(function(x){return x&&x.id&&/^\d{4}-\d{2}$/.test(x.mes)&&(x.tipo==="entrada"||x.tipo==="saida")&&typeof x.valor==="number"});
  if(!o.lancamentos.length&&!pcCarteira(o)&&!pcDesejos(o)&&!o.configInvest)return {erro:"O bloco não tem nada para adicionar."};
  return {o:o};
}
function pcMesesExistentes(o){
  if(!o)return [];var ids={};o.lancamentos.forEach(function(x){ids[x.id]=1});
  var meses={};o.lancamentos.forEach(function(x){meses[x.mes]=1});
  return Object.keys(meses).sort().filter(function(m){return docs.some(function(d){return d.mes===m&&!ids[d.id]})});
}
function pcResumoTxt(o){
  var ok=o.lancamentos,meses={};ok.forEach(function(x){meses[x.mes]=1});var ks=Object.keys(meses).sort(),fr=[];
  var tot=function(a){return a.reduce(function(t,x){return t+x.valor},0)};
  if(o.titulo)fr.push(o.titulo+".");
  if(ok.length){var ent=ok.filter(function(x){return x.tipo==="entrada"}),sai=ok.filter(function(x){return x.tipo==="saida"});
    fr.push(plural(ok.length,"lançamento","lançamentos")+" de "+label(ks[0])+(ks.length>1?" a "+label(ks[ks.length-1]):"")+": entradas "+money(tot(ent))+", saídas "+money(tot(sai))+".")}
  var cv=pcCarteira(o);
  if(cv){fr.push("Investimentos: "+plural(cv.itens.length,"item","itens")+" com saldo em "+cv.data.split("-").reverse().join("/")+", total "+money(cv.total)+".");
    if(cv.subst&&carteira.length)fr.push("Vai substituir os "+plural(carteira.length,"investimento cadastrado","investimentos cadastrados")+" hoje ("+carteira.map(function(x){return x.nome+" "+money(saldoAtivo(x))}).join("; ")+").")}
  var dz=pcDesejos(o);
  if(dz){var porL={};dz.itens.forEach(function(x){porL[x.lista]=(porL[x.lista]||0)+1});
    var nomeL=function(id){var l=dz.listas.filter(function(x){return x.id===id})[0]||listasDes().filter(function(x){return x.id===id})[0];return l?l.nome:id};
    var ja=dz.itens.filter(function(x){return desItens.some(function(y){return y.id===x.id})}).length;
    fr.push("Lista de desejos: "+Object.keys(porL).map(function(k){return plural(porL[k],"item","itens")+" em “"+nomeL(k)+"”"}).join(", ")+(dz.itens.length?", total estimado "+money(dz.itens.reduce(function(t,x){return t+x.valor},0)):"")+"."+(ja?" "+plural(ja,"item já existe e será atualizado","itens já existem e serão atualizados")+".":""));
    var nl=dz.listas.filter(function(x){return !desListas.some(function(y){return y.id===x.id})});if(nl.length)fr.push("Listas novas: "+nl.map(function(x){return x.nome}).join(", ")+".")}
  if(o.configInvest&&typeof o.configInvest.saldoInicial==="number")fr.push("Define o saldo de investimentos em 31/12/2025 como "+money(o.configInvest.saldoInicial)+".");
  return fr.join(" ");
}
function pcAplica(o,pulaMeses,progresso){
  var pula={};(pulaMeses||[]).forEach(function(m){pula[m]=1});
  var L=o.lancamentos.filter(function(x){return !pula[x.mes]}),jobs=L.map(function(x){return function(){return db.doc("lancamentos/"+x.id).set(semId(x))}});
  var cv=pcCarteira(o);
  if(cv){
    var novos=cv.itens.map(function(x){return {id:x.id,nome:x.nome,tipo:x.tipo||tipoPorNome(x.nome),saldo:x.saldo,data:cv.data}}),idsN={};novos.forEach(function(x){idsN[x.id]=1});
    if(cv.subst)carteira.filter(function(x){return !idsN[x.id]}).forEach(function(x){jobs.push(function(){return db.doc("carteira/"+x.id).delete()})});
    novos.forEach(function(x){jobs.push(function(){return db.doc("carteira/"+x.id).set({nome:x.nome,tipo:x.tipo,saldo:x.saldo,data:x.data})})});
    var lista=cv.subst?novos:carteira.filter(function(x){return !idsN[x.id]}).concat(novos);
    jobs.push(function(){return guardarHist(lista,cv.data.slice(0,7))});
  }
  var dz=pcDesejos(o);
  if(dz){
    dz.listas.forEach(function(x){jobs.push(function(){return db.doc("desejos_listas/"+x.id).set(Object.assign({},(desListas.filter(function(y){return y.id===x.id})[0])||{},semId(x)))})});
    if(dz.itens.some(function(x){return x.lista==="enxoval"})&&!desListas.some(function(x){return x.id==="enxoval"})&&!dz.listas.some(function(x){return x.id==="enxoval"}))jobs.push(function(){return db.doc("desejos_listas/enxoval").set(semId(LISTA_PADRAO))});
    dz.itens.forEach(function(x){var atual=desItens.filter(function(y){return y.id===x.id})[0];
      /* item que já existe: mantém o que você já marcou como comprado */
      var dados=semId(x);if(atual&&atual.status==="comprado"){dados.status="comprado";dados.compra=atual.compra||null}
      jobs.push(function(){return db.doc("desejos/"+x.id).set(dados)})});
  }
  Object.keys(o.saldosInvestimento||{}).forEach(function(k){var v=o.saldosInvestimento[k];if(typeof v==="number"&&!(k in hist))jobs.push(function(){return db.doc("invest_hist/"+k).set({mes:k,saldo:v})})});
  if(o.configInvest&&typeof o.configInvest==="object")jobs.push(function(){return db.doc("config/invest").set(Object.assign({},cinv,o.configInvest))});
  var ce=o.categoriasExtras||{},ns=CATS_SAI.slice(),ne=CATS_ENT.slice(),mud=false;
  (ce.saida||[]).forEach(function(c){if(ns.indexOf(c)<0){ns.splice(Math.max(0,ns.length-1),0,c);mud=true}});
  (ce.entrada||[]).forEach(function(c){if(ne.indexOf(c)<0){ne.splice(Math.max(0,ne.length-1),0,c);mud=true}});
  if(mud)jobs.push(function(){return db.doc("config/categorias").set({saida:ns,entrada:ne})});
  var feito=0,tot=jobs.length;
  return emSerie(jobs.map(function(f){return function(){return f().then(function(){feito++;if(progresso&&(feito%10===0||feito===tot))progresso(feito,tot)})}}),4)
    .then(function(){return {lanc:L.length,pulados:Object.keys(pula).length,cv:cv,dz:dz}},function(e){e.feito=feito;e.tot=tot;throw e});
}
function pcFim(r){
  var fr=[];if(r.lanc)fr.push(plural(r.lanc,"lançamento adicionado","lançamentos adicionados")+(r.pulados?" ("+plural(r.pulados,"mês pulado","meses pulados")+")":""));
  if(r.cv)fr.push("investimentos atualizados ("+money(r.cv.total)+")");
  if(r.dz)fr.push(plural(r.dz.itens.length,"item na lista de desejos","itens na lista de desejos")+(r.dz.listas.length?" e "+plural(r.dz.listas.length,"lista","listas"):""));
  return "Pronto! "+fr.join(", ")+".";
}
/* liga um formulário de importação (arquivo ou bloco colado) aos botões */
function pcUi(u){
  var dados=null;
  function limpa(){dados=null;$(u.acts).hidden=true;$(u.pulaL).hidden=true;$(u.ok).textContent="Adicionar ao app";if(u.aoLimpar)u.aoLimpar()}
  function mostra(texto){
    dados=null;$(u.acts).hidden=true;$(u.pulaL).hidden=true;var r=pcLe(texto);
    if(r.erro){$(u.resumo).textContent=r.erro;return}
    dados=r.o;var ex=pcMesesExistentes(dados);
    if(ex.length){$(u.pulaL).hidden=false;$(u.pula).checked=true;$(u.pulaT).textContent="Pular os meses que já têm lançamentos no app ("+ex.map(function(m){return label(m)}).join(", ")+"), para não duplicar"}
    var cv=pcCarteira(dados);$(u.ok).textContent=cv&&cv.subst&&carteira.length?"Substituir investimentos":"Adicionar ao app";
    $(u.resumo).textContent=pcResumoTxt(dados);$(u.acts).hidden=false;
  }
  $(u.canc).addEventListener("click",function(){limpa();$(u.resumo).textContent=""});
  $(u.ok).addEventListener("click",function(){
    if(!db||!dados)return;var b=$(u.ok),pm=!$(u.pulaL).hidden&&$(u.pula).checked?pcMesesExistentes(dados):[];
    b.disabled=true;$(u.canc).disabled=true;
    pcAplica(dados,pm,function(f,t){$(u.resumo).textContent="Adicionando… "+f+" de "+t})
      .then(function(r){$(u.resumo).textContent=pcFim(r);toast("Importação concluída");limpa()})
      .catch(function(e){$(u.resumo).textContent="A importação parou no meio ("+(e.feito||0)+" de "+(e.tot||"?")+"). Pode importar de novo: o que já entrou não duplica."})
      .then(function(){b.disabled=false;$(u.canc).disabled=false});
  });
  return {mostra:mostra};
}
var pcArqUi=pcUi({resumo:"pcResumo",acts:"pcActs",ok:"pcOk",canc:"pcCanc",pulaL:"lPcPula",pula:"pcPula",pulaT:"pcPulaT",aoLimpar:function(){$("pcArq").value=""}});
$("pcArq").addEventListener("change",function(){
  var f=$("pcArq").files&&$("pcArq").files[0];$("pcResumo").textContent="";if(!f)return;
  if(f.size>20*1024*1024){$("pcResumo").textContent="Arquivo grande demais.";return}
  var rd=new FileReader();rd.onload=function(){pcArqUi.mostra(String(rd.result))};rd.onerror=function(){$("pcResumo").textContent="Não deu pra ler o arquivo."};rd.readAsText(f);
});

/* ===== Claude (Configurações › Integrações) =====
   O Claude do chat não entra no banco do Aurum: ele gera um bloco de dados, você cola aqui, confere e confirma. */
var claudeUi=pcUi({resumo:"clResumo",acts:"clActs",ok:"clOk",canc:"clCanc",pulaL:"lClPula",pula:"clPula",pulaT:"clPulaT",aoLimpar:function(){$("clTexto").value=""}});
$("clLer").addEventListener("click",function(){var t=$("clTexto").value;if(!t.trim()){$("clResumo").textContent="Cole primeiro o bloco que o Claude gerou.";return}claudeUi.mostra(t)});
var INSTR_CLAUDE=["Quero adicionar dados ao meu app Aurum. Gere um único bloco JSON (sem comentários) neste formato, e só com as partes que eu pedir:",
'{"app":"Aurum","tipo":"pacote","titulo":"<resumo curto do que é>",',
' "lancamentos":[{"id":"<id único e fixo, ex.: cl-2026-12-s01>","tipo":"saida|entrada","descricao":"<texto>","valor":123.45,"categoria":"<categoria>","mes":"AAAA-MM","dia":10,"status":"pago|pendente","pagoEm":"AAAA-MM-DD (só se pago)","natureza":"provento|resgate (só em entradas da categoria Investimentos)"}],',
' "carteira":{"substituir":false,"data":"AAAA-MM-DD","itens":[{"id":"<id fixo>","nome":"<investimento>","tipo":"Caixinha Nubank|CDB prefixado|CDB pós-fixado|LCI|LCA|Tesouro Direto|Ações (Bolsa de Valores)|FIIs|ETFs|Criptomoedas|Outro","saldo":100.00}]},',
' "desejos":{"listas":[{"id":"<id fixo>","nome":"<nome>","grupo":"Ambiente|Categoria","categoria":"<categoria da saída à vista>","rotuloPct":"<nome do indicador>"}],"itens":[{"id":"<id fixo>","lista":"enxoval ou id da lista","nome":"<produto>","ambiente":"<grupo>","valor":100.00,"link":"","status":"pendente","ordem":1}]},',
' "categoriasExtras":{"saida":[],"entrada":[]}}',
"Regras: valores como número com ponto decimal; ids fixos (repetir o bloco não duplica); não inclua CPF, agência ou número de conta. Categorias de saída que já uso: "+"{CATS_SAI}"+". De entrada: "+"{CATS_ENT}"+".",
"Depois de gerar, me lembre de colar em Configurações › Integrações › Claude no Aurum."].join("\n");
$("clCopia").addEventListener("click",function(){
  var t=INSTR_CLAUDE.replace("{CATS_SAI}",CATS_SAI.join(", ")).replace("{CATS_ENT}",CATS_ENT.join(", "));
  var ok=function(){$("clCopiaN").textContent="Instruções copiadas. Cole no começo da conversa com o Claude e diga o que quer adicionar.";toast("Instruções copiadas")};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,function(){$("clInstr").hidden=false;$("clInstr").value=t;$("clInstr").select();$("clCopiaN").textContent="Copie o texto selecionado acima."});
  else{$("clInstr").hidden=false;$("clInstr").value=t;$("clInstr").select();$("clCopiaN").textContent="Copie o texto selecionado acima."}
});
