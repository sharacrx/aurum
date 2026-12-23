/* tela de carregamento: some quando os dados chegam (ou em até 6 s), e um toque pula */
var splashFeito=false;
function fechaSplash(){if(splashFeito)return;splashFeito=true;var sp=$("splash");if(!sp)return;sp.classList.add("sai");setTimeout(function(){sp.hidden=true},400)}
$("splash").addEventListener("click",fechaSplash);
setTimeout(fechaSplash,6000);
/* indicador de sincronização: salvo · salvando · sem internet · não salvou */
var syncPend=0,syncErro=false,syncPronto=false;
function syncUi(){
  var e=$("sync");if(!e)return;var st,t;
  if(!navigator.onLine){st="off";t="Sem internet"}else if(syncPend>0){st="ing";t="Salvando…"}else if(syncErro){st="err";t="Não salvou"}else if(!db){st="ing";t=syncPronto?"Sem banco":"Conectando…"}else{st="ok";t="Tudo salvo"}
  e.dataset.st=st;$("syncT").textContent=t;var sb=$("sincBtn");if(sb){sb.dataset.st=st;sb.setAttribute("data-estado",t)}e.title=st==="off"?"Você está sem internet. O que mudar agora pode não ser salvo até a conexão voltar.":st==="err"?"A última alteração não foi salva. Tente de novo.":t;
}
function rastreia(p){syncPend++;syncErro=false;syncUi();return Promise.resolve(p).then(function(r){syncPend--;syncUi();return r},function(er){syncPend--;syncErro=true;syncUi();throw er})}
function embrulha(ref){
  if(!ref||typeof ref!=="object")return ref;
  var w={},vistos={},o=ref;
  while(o&&o!==Object.prototype){Object.getOwnPropertyNames(o).forEach(function(k){if(vistos[k]||k==="constructor")return;vistos[k]=1;
    var v;try{v=ref[k]}catch(e){return}
    if(typeof v==="function"){
      if(k==="set"||k==="update"||k==="delete"||k==="add")w[k]=function(){return rastreia(ref[k].apply(ref,arguments))};
      else if(k==="doc"||k==="collection")w[k]=function(){return embrulha(ref[k].apply(ref,arguments))};
      else w[k]=function(){return ref[k].apply(ref,arguments)};
    }else Object.defineProperty(w,k,{get:function(){return ref[k]},enumerable:true});
  });o=Object.getPrototypeOf(o)}
  return w;
}
function rastreiaDb(d){try{return embrulha(d)}catch(e){return d}}
window.addEventListener("online",syncUi);window.addEventListener("offline",syncUi);
/* Aurum · Foco nos diálogos, carga inicial e assinaturas do banco */
/* foco nos diálogos (WCAG 2.4.3) */
var foraFoco=null;
document.addEventListener("focusin",function(e){if(!e.target.closest(".ov"))foraFoco=e.target});
new MutationObserver(function(ms){ms.forEach(function(m){var o=m.target;if(!o.classList||!o.classList.contains("ov"))return;
  if(!o.hidden){o._volta=foraFoco}else if(o._volta&&document.contains(o._volta)&&!o._volta.closest("[hidden]")){try{o._volta.focus()}catch(e){}o._volta=null}})}).observe(document.body,{subtree:true,attributes:true,attributeFilter:["hidden"]});
document.addEventListener("keydown",function(e){
  if(e.key!=="Tab")return;var abertos=[].slice.call(document.querySelectorAll(".ov")).filter(function(o){return !o.hidden});if(!abertos.length)return;
  var ov=abertos[abertos.length-1],f=[].slice.call(ov.querySelectorAll("button,input,select,textarea,a[href],[tabindex]:not([tabindex='-1'])")).filter(function(x){return !x.disabled&&x.offsetParent!==null});
  if(!f.length)return;var i=f.indexOf(document.activeElement);
  if(e.shiftKey&&(i<=0)){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&(i===-1||i===f.length-1)){e.preventDefault();f[0].focus()}
});

/* Esc no computador e botão Voltar no Android: fecham só o que está por cima (o menu aberto ou a última janela).
   Antes cada janela cuidava do próprio Esc, e com duas abertas as duas fechavam, perdendo o que já estava preenchido. */
var FECHA_DLG={ov:closeDlg,ov2:closeCfg,ov3:closeAtivo,ov4:closeMeta,ov5:closeCli,ov6:closeDem,ov7:closeCx,ov8:closeCfgTxt,ov9:function(){$("ov9").hidden=true},ov10:fechaTags,ovCat:closeCats,ovEv:fechaEvento,ovFm:fechaFm,ovD1:closeItem,ovD2:closeCompra,ovD3:closeLista,ovSub:fechaSub,ovCor:fechaCor,ovTx:fechaTx,ovCnq:fechaConquistas};
function fechaDeCima(){
  if(menuCtxEl){fechaMenuCtx();return true}
  if(escudoFixo){fechaEscudo();return true}fechaEscudo();
  var ab=[].slice.call(document.querySelectorAll(".ov")).filter(function(o){return !o.hidden}),o=ab[ab.length-1];if(!o)return false;
  if(FECHA_DLG[o.id])FECHA_DLG[o.id]();else o.hidden=true;return true;
}
window.AurumVoltar=fechaDeCima;
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!e.defaultPrevented)fechaDeCima()});

/* o app fica aberto por dias perto do relógio: quando o dia vira, as telas se atualizam sozinhas.
   Quem estava no mês atual passa para o mês novo; quem estava olhando outro mês continua nele. */
var diaAberto=isoHoje();
function confereDia(){
  var h=isoHoje();if(h===diaAberto)return;
  var antes=diaAberto.slice(0,7),agora=h.slice(0,7),ya=+antes.slice(0,4),yn=+agora.slice(0,4);diaAberto=h;evCache=null;
  if(antes!==agora){if(mes===antes)mes=agora;if(calMes===antes)calMes=agora}
  if(ya!==yn){if(plAno===ya)plAno=yn;if(finAno===ya)finAno=yn;if(fatAno===ya)fatAno=yn}
  render();if(typeof renderPlanner==="function")renderPlanner();
}
setInterval(confereDia,30000);
document.addEventListener("visibilitychange",function(){if(!document.hidden)confereDia()});

var cliLidos=false;
mes=initialMes();setTipo("saida");route();render();
var timer=setTimeout(function(){if(!ready)aviso("Ainda carregando os dados. Se demorar, verifique a conexão.")},10000);
claude.use("db").then(function(d){
  db=d?rastreiaDb(d):d;syncUi();
  if(!db){syncPronto=true;syncUi();clearTimeout(timer);fechaSplash();aviso("Entre na sua conta para ver e salvar seus lançamentos.");return}
  db.collection("carteira").onSnapshot(function(sn){carteira=sn.docs.map(function(x){return Object.assign({id:x.id},x.data()||{})});renderInv();if(idxLido)atualizaIndices(false)},function(){});
  var idxLido=false;
  db.doc("config/indices").onSnapshot(function(sn){preparaIndices(sn.exists?(sn.data()||{}):{});var p=$("iIdx");if(p)delete p.dataset.erro;var pri=!idxLido;idxLido=true;renderInv();if(pri)atualizaIndices(false)},function(){});
  if(typeof plAssina==="function")plAssina();
  db.collection("desejos_listas").onSnapshot(function(sn){desListas=sn.docs.map(function(x){return Object.assign({id:x.id},x.data()||{})});renderDesejos()},function(){});
  db.collection("desejos").onSnapshot(function(sn){desItens=sn.docs.map(function(x){return Object.assign({id:x.id},x.data()||{})});renderDesejos()},function(){});
  db.collection("metas").onSnapshot(function(sn){metas=sn.docs.map(function(x){return Object.assign({id:x.id},x.data()||{})});renderInv()},function(){});
  db.collection("invest_hist").onSnapshot(function(sn){hist={};histIt={};sn.docs.forEach(function(x){var d=x.data()||{};if(typeof d.saldo==="number")hist[x.id]=d.saldo;if(d.itens&&typeof d.itens==="object")histIt[x.id]=d.itens});renderInv()},function(){});
  db.doc("config/invest").onSnapshot(function(sn){cinv=sn.exists?(sn.data()||{}):{};renderInv()},function(){});
  db.doc("config/textos").onSnapshot(function(sn){textos={};var L=sn.exists?((sn.data()||{}).lista||[]):[];L.forEach(function(x){if(x&&x.k&&x.v)textos[x.k]=String(x.v)});applyTextos();renderOrg()},function(){});
  db.doc("config/categorias").onSnapshot(function(sn){var c=sn.exists?(sn.data()||{}):{};if(Array.isArray(c.saida)&&c.saida.length)CATS_SAI=c.saida.slice();if(Array.isArray(c.entrada)&&c.entrada.length)CATS_ENT=c.entrada.slice();setTipo(tipo);render()},function(){});
  db.doc("config/avisos").onSnapshot(function(sn){avCarregado=true;avLidos={};var a=sn.exists?(sn.data()||{}):{},L=a.lidos||[];L.forEach(function(k){avLidos[k]=1});if(typeof a.lidoAte==="number")avLidoAte=Math.max(avLidoAte,a.lidoAte);if(typeof a.abertoAte==="number")avAbertoAte=Math.max(avAbertoAte,a.abertoAte);
    /* junta com o que este aparelho já viu: vale a chegada mais antiga, para o prazo de 3 dias ser o mesmo nos dois aparelhos */
    var V=a.vistos&&typeof a.vistos==="object"?a.vistos:{};Object.keys(V).forEach(function(k){if(typeof V[k]==="number"&&(!avVistos[k]||V[k]<avVistos[k]))avVistos[k]=V[k]});renderAlert()},function(){});
  db.doc("config/perfil").onSnapshot(function(sn){perfil=sn.exists?(sn.data()||{}):{};aplicaTema(perfil.tema);aplicaPrefs();render()},function(){});
  db.doc("config/conta").onSnapshot(function(sn){conta=sn.exists?(sn.data()||{}):{};render()},function(){});
  db.doc("config/trello").onSnapshot(function(sn){var antes=trCfg.boardId;trCfg=sn.exists?(sn.data()||{}):{};if(MCP&&antes!==trCfg.boardId)trStart();renderOrg()},function(){});
  db.doc("config/clickup").onSnapshot(function(sn){cuCfg=sn.exists?(sn.data()||{}):{};renderOrg()},function(){});
  db.doc("config/gamificacao").onSnapshot(function(sn){var d=sn.exists?(sn.data()||{}):{};gam={desafios:d.desafios&&typeof d.desafios==="object"?d.desafios:{},conq:d.conq&&typeof d.conq==="object"?d.conq:{},iniciado:!!d.iniciado};gamLido=true;renderGam();clearTimeout(gamConfTm);gamConfTm=setTimeout(confereConquistas,1500)},function(){});
  db.doc("config/ordemClientes").onSnapshot(function(sn){var d=sn.exists?(sn.data()||{}):{};ordemCli=Array.isArray(d.ids)?d.ids.filter(function(x){return typeof x==="string"}):[];renderOrg()},function(){});
  db.collection("clientes").onSnapshot(function(sn){cliLidos=true;clientes=sn.docs.map(function(x){return Object.assign({id:x.id},x.data()||{})});renderOrg()},function(){});
  db.collection("ext_estado").onSnapshot(function(sn){extEst={};sn.docs.forEach(function(x){extEst[x.id]=x.data()||{}});renderOrg()},function(){});
  db.collection("tags_cliente").onSnapshot(function(sn){tagsCli={};sn.docs.forEach(function(x){tagsCli[x.id]=((x.data()||{}).tags)||[]});renderOrg()},function(){});
  db.collection("demandas").onSnapshot(function(sn){demandas=sn.docs.map(function(x){return Object.assign({id:x.id},x.data()||{})});renderOrg()},function(){});
  db.doc("config/notas").onSnapshot(function(sn){var d=sn.exists?(sn.data()||{}):{};notasSalvas=d.texto||"";notasMigradas=!!d.migrado;notasCarregadas=true;migraNotas()},function(){});
  db.collection("mural").onSnapshot(function(sn){muralNotas=sn.docs.map(function(x){return Object.assign({id:x.id},x.data()||{})});muralCarregado=true;migraNotas();muralRedesenha()},function(){});
  db.doc("config/contrato").onSnapshot(function(s){var q0=cfg.quitadoEm||"";cfg=s.exists?(s.data()||{}):{};if((cfg.quitadoEm||"")!==q0){filtraQuitado();render()}else renderFin()},function(){});
  db.collection("lancamentos").onSnapshot(function(snap){
    ready=true;clearTimeout(timer);fechaSplash();
    if(!snap.metadata.fromCache)aviso("");
    docsTodos=snap.docs.map(function(s){return vinculaGrupo(Object.assign({},s.data()||{},{id:s.id}))});filtraQuitado();
    render();
  },function(e){clearTimeout(timer);fechaSplash();aviso("Não foi possível ler os dados ("+(e&&e.code||"erro")+").")});
}).catch(function(){syncPronto=true;syncUi();clearTimeout(timer);fechaSplash();aviso("Banco de dados indisponível nesta visualização.")});
