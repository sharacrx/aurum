/* Aurum · só no app instalado (Windows e Android).
 * Integrações com chaves pessoais (ClickUp e várias contas do Trello), notificações no aparelho,
 * abrir junto com o Windows, conta Google e atualizações. Carregado depois de todos os outros scripts. */
(function(){
if(!window.AurumNativo)return;
var N=window.AurumNativo,PC=N.plataforma==="windows";
document.body.classList.add("nativo","nativo-"+N.plataforma);

/* ===== v1.6.0 · botões da janela na barra do app (só Windows) =====
   A barra padrão do Windows (ícone + "Aurum" + botões) saiu. Minimizar, maximizar e fechar ficam
   no canto direito da barra do app, na cor da área. A barra fica fixa no topo para sempre dar para
   arrastar a janela; duplo clique nela maximiza. Fechar continua escondendo o Aurum perto do relógio. */
(function(){
  var J=N.janela;if(!J)return;
  var top=document.querySelector(".wrap > .top");if(!top)return;
  document.body.classList.add("janela-propria");
  top.setAttribute("data-tauri-drag-region","deep");
  var faixa=el("div","jan-faixa");faixa.id="janFaixa";faixa.setAttribute("data-tauri-drag-region","");faixa.setAttribute("aria-hidden","true");
  var box=el("div","jan");box.id="janBtns";box.setAttribute("role","group");box.setAttribute("aria-label","Janela do Aurum");
  var ic='<svg viewBox="0 0 10 10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1">';
  box.innerHTML=
    '<button type="button" class="jb" id="janMin" aria-label="Minimizar" title="Minimizar">'+ic+'<path d="M0 5.5h10"/></svg></button>'+
    '<button type="button" class="jb" id="janMax" aria-label="Maximizar" title="Maximizar">'+ic+'<rect class="jm1" x=".5" y=".5" width="9" height="9"/><g class="jm2"><rect x=".5" y="2.5" width="7" height="7"/><path d="M2.5 2.5V.5h7v7h-2"/></g></svg></button>'+
    '<button type="button" class="jb jb-x" id="janFechar" aria-label="Fechar (o Aurum continua perto do relógio)" title="Fechar">'+ic+'<path d="M.5.5l9 9M9.5.5l-9 9"/></svg></button>';
  document.body.appendChild(faixa);document.body.appendChild(box);
  function faz(f){return function(e){e.currentTarget.blur();Promise.resolve().then(f).catch(function(){})}}
  $("janMin").addEventListener("click",faz(J.minimizar));
  $("janMax").addEventListener("click",faz(J.maximizar));
  $("janFechar").addEventListener("click",faz(J.fechar));
  function estado(){J.maximizada().then(function(m){
    m=!!m;document.body.classList.toggle("jan-max",m);
    var b=$("janMax"),t=m?"Restaurar":"Maximizar";b.setAttribute("aria-label",t);b.title=t;
  }).catch(function(){})}
  /* altura da barra (para a faixa de arrastar) e espaço livre entre os botões do app e os da janela.
     Com o texto maior a página é ampliada: as medidas da tela são divididas por essa ampliação (z) para virar CSS.
     Se não couber (janela estreita), a barra aperta aos poucos: some o texto, encolhem os botões, some o nome */
  var FOLGA=28,nav=top.querySelector(".nav"),cl=document.body.classList;
  function encaixa(){
    var r=top.getBoundingClientRect(),bx=box.getBoundingClientRect(),z=bx.width/box.offsetWidth||1;
    document.body.style.setProperty("--jan-alt",r.height/z+"px");
    top.style.paddingRight=Math.max(0,Math.ceil((bx.width+FOLGA-(window.innerWidth-r.right))/z))+"px";
    return nav.getBoundingClientRect().right<=bx.left-FOLGA+2;
  }
  /* os nomes das áreas quebrando em mais de uma linha também pedem aperto, mas sem tirar a estrela */
  function quebrou(){var L=[].filter.call(top.querySelectorAll(".tabs .tab"),function(t){return t.offsetParent}).map(function(t){return t.offsetTop});return L.length>1&&Math.max.apply(null,L)-Math.min.apply(null,L)>8}
  function ajusta(){for(var i=1;i<4;i++)cl.remove("jan-aperta"+i);for(i=1;i<4&&(!encaixa()||(i<3&&quebrou()));i++)cl.add("jan-aperta"+i);encaixa()}
  J.aoMudar(function(){estado();ajusta()});estado();ajusta();
  window.addEventListener("resize",ajusta);
  if(window.ResizeObserver){var ro=new ResizeObserver(ajusta);ro.observe(top);ro.observe(nav)};
})();

/* links externos abrem no navegador do sistema */
var abreOrig=window.open;
window.open=function(url){if(/^https?:\/\//.test(String(url||""))){N.abrir(String(url));return null}return abreOrig.apply(window,arguments)};

/* ===== Integrações: textos sem "Claude" ===== */
var cfInt=$("cfInt");
cfInt.querySelector("h3.cfh").textContent="Chaves de acesso";
var pLogin=cfInt.querySelectorAll("p.note")[1];if(pLogin)pLogin.textContent="As chaves ficam guardadas só neste aparelho (não vão para a nuvem). No computador e no celular, cole cada uma uma vez. O Aurum só lê: nada é alterado no ClickUp nem no Trello.";

/* ClickUp: chave pessoal */
var cuBox=cfInt.querySelectorAll(".intc")[0];
var cuK=el("div","chv");
cuK.innerHTML='<label class="f" for="nCuTok">Chave pessoal do ClickUp<input id="nCuTok" type="password" autocomplete="off" spellcheck="false" placeholder="começa com pk_"></label><div class="acts"><span class="note" id="nCuMsg"></span><div class="r"><button type="button" class="btn ghost sm" id="nCuAjuda">Onde acho a chave?</button><button type="button" class="btn sm" id="nCuSalva">Salvar chave</button></div></div><p class="note" id="nCuPasso" hidden>No ClickUp: clique na sua foto (canto superior direito) → Configurações → Apps → API Token → Gerar. Copie o código que começa com <b>pk_</b> e cole aqui.</p>';
cuBox.insertBefore(cuK,cuBox.children[1]);
function cuMostra(){var t=(N.chaves().clickup||{}).token;$("nCuTok").value="";$("nCuTok").placeholder=t?"Chave salva (••••"+t.slice(-4)+"). Cole outra para trocar":"começa com pk_";$("nCuMsg").textContent=t?"Chave salva neste aparelho.":"Sem chave: o ClickUp fica de fora."}
$("nCuAjuda").addEventListener("click",function(){$("nCuPasso").hidden=!$("nCuPasso").hidden});
$("nCuSalva").addEventListener("click",function(){
  var v=$("nCuTok").value.trim();if(!/^pk_\w{10,}/.test(v)){$("nCuMsg").textContent="A chave do ClickUp começa com pk_ e é bem comprida. Confira e cole de novo.";return}
  var c=N.chaves();c.clickup={token:v};N.salvaChaves(c);cuMostra();$("nCuMsg").textContent="Chave salva. Lendo suas tarefas…";cuStart();
});

/* ===== Trello: várias contas e vários quadros ===== */
var trBox=cfInt.querySelectorAll(".intc")[1];
trBox.querySelector(".inth .note").textContent="Contas e quadros lidos pelo app";
$("trQuadro").closest("label").hidden=true;$("trCli").closest("label").hidden=true;
var trK=el("div","chv");
trK.innerHTML='<div id="nTrContas" class="contas"></div>'+
 '<details class="nova"><summary>+ Adicionar conta do Trello</summary>'+
 '<label class="f" for="nTrNome">Nome da conta (só para você reconhecer)<input id="nTrNome" maxlength="40" placeholder="ex.: Trabalho"></label>'+
 '<div id="nTrAuto" class="note" hidden><b>1.</b> Toque em <b>Autorizar no Trello</b>, entre na conta certa e toque em <b>Permitir</b>. <b>2.</b> Copie o token que aparece e cole abaixo.<div class="acts" style="margin-top:6px"><span></span><div class="r"><button type="button" class="btn ghost sm" id="nTrAut">Autorizar no Trello</button></div></div></div>'+
 '<label class="f" for="nTrKey" id="nTrKeyL">Chave da API<input id="nTrKey" type="password" autocomplete="off" spellcheck="false"></label>'+
 '<label class="f" for="nTrTok">Token<input id="nTrTok" type="password" autocomplete="off" spellcheck="false"></label>'+
 '<div class="acts"><span class="note" id="nTrMsg"></span><div class="r"><button type="button" class="btn ghost sm" id="nTrAjuda">Onde acho isso?</button><button type="button" class="btn sm" id="nTrAdd">Adicionar conta</button></div></div>'+
 '<p class="note" id="nTrPasso" hidden>Faça isto uma vez em cada conta do Trello: 1) entre em trello.com/power-ups/admin e crie um Power-Up chamado “Aurum” (os campos de site podem ficar com https://example.com); 2) na aba <b>API Key</b>, toque em <b>Generate a new API Key</b> e copie a <b>chave</b>; 3) ao lado da chave, toque no link <b>Token</b>, autorize e copie o token. Cole os dois aqui.</p></details>'+
 '<h4 class="nq">Quadros lidos</h4><div id="nTrQuadros"></div>';
trBox.insertBefore(trK,trBox.children[1]);
$("nTrAjuda").addEventListener("click",function(){$("nTrPasso").hidden=!$("nTrPasso").hidden});
/* com a chave do Aurum embutida, cada conta só precisa autorizar e colar o token */
var KEY_AURUM=N.trelloKey||"";
if(KEY_AURUM){$("nTrAuto").hidden=false;$("nTrKeyL").hidden=true;$("nTrAjuda").hidden=true;$("nTrPasso").hidden=true}
$("nTrAut").addEventListener("click",function(){
  var q="expiration=never&name=Aurum&scope=read&response_type=token&key="+encodeURIComponent(KEY_AURUM);
  N.abrir("https://trello.com/1/authorize?"+q);
  $("nTrMsg").textContent="Depois de permitir, o Trello mostra o token: copie e cole aqui. Para outra conta, saia do Trello no navegador e entre com ela antes de autorizar.";
});
$("nTrAdd").addEventListener("click",function(){
  var nome=$("nTrNome").value.trim(),k=KEY_AURUM||$("nTrKey").value.trim(),t=$("nTrTok").value.trim();
  if(!nome){$("nTrMsg").textContent="Dê um nome para a conta.";return}
  if(!/^[0-9a-f]{32}$/i.test(k)){$("nTrMsg").textContent="A chave da API tem 32 letras e números. Confira.";return}
  if(t.length<40){$("nTrMsg").textContent="O token parece incompleto. Copie de novo.";return}
  var c=N.chaves();c.trello=(c.trello||[]).filter(function(x){return x.nome!==nome});c.trello.push({nome:nome,key:k,token:t});N.salvaChaves(c);
  $("nTrNome").value=$("nTrKey").value=$("nTrTok").value="";$("nTrMsg").textContent="";trK.querySelector("details").open=false;
  renderTrContas();escolheQuadros(nome);
});
function trQuadros(){return (trCfg&&Array.isArray(trCfg.quadros))?trCfg.quadros:[]}
function salvaQuadros(L){if(!db)return;guard(db.doc("config/trello").set(Object.assign({},trCfg,{quadros:L}))).catch(function(){})}
function renderTrContas(){
  var b=$("nTrContas");b.textContent="";var L=N.chaves().trello||[];
  if(!L.length)b.appendChild(el("div","note","Nenhuma conta do Trello neste aparelho ainda."));
  L.forEach(function(c){
    var r=el("div","conta"),l=el("div");l.appendChild(el("b",null,c.nome));l.appendChild(el("div","st ok","Chave salva neste aparelho"));r.appendChild(l);
    var rr=el("div","r"),q=el("button","btn ghost sm","Escolher quadros");q.type="button";q.addEventListener("click",function(){escolheQuadros(c.nome)});
    var x=el("button","btn ghost sm","Remover");x.type="button";x.addEventListener("click",function(){
      if(x.dataset.sure!=="1"){x.dataset.sure="1";x.textContent="Remover mesmo?";return}
      var cc=N.chaves();cc.trello=(cc.trello||[]).filter(function(y){return y.nome!==c.nome});N.salvaChaves(cc);renderTrContas();trStart()});
    rr.appendChild(q);rr.appendChild(x);r.appendChild(rr);b.appendChild(r);
  });
  renderTrQuadros();
}
function escolheQuadros(nome){
  var b=$("nTrQuadros");b.textContent="";b.appendChild(el("div","note","Buscando os quadros de “"+nome+"”…"));
  MCP.callTool("Trello","trelloReadBoard",{action:"list",conta:nome}).then(function(r){
    var B=(r.payload&&r.payload.boards)||[],Q=trQuadros();b.textContent="";
    var cx=el("div","escq");cx.appendChild(el("b",null,"Quadros de “"+nome+"”: marque os que o Aurum deve ler"));
    B.forEach(function(q){var lb=el("label","f chk2"),i=el("input");i.type="checkbox";i.checked=Q.some(function(x){return x.id===q.id});
      i.addEventListener("change",function(){var L=trQuadros().filter(function(x){return x.id!==q.id});if(i.checked)L.push({id:q.id,nome:q.name,conta:nome,clienteId:""});salvaQuadros(L)});
      lb.appendChild(i);lb.appendChild(document.createTextNode(" "+q.name));cx.appendChild(lb)});
    if(!B.length)cx.appendChild(el("div","note","Essa conta não tem quadros abertos."));
    var ok=el("button","btn ghost sm","Pronto");ok.type="button";ok.addEventListener("click",renderTrQuadros);cx.appendChild(ok);b.appendChild(cx);
  }).catch(function(e){b.textContent="";b.appendChild(el("div","note",(e&&e.message)||"Não deu pra listar os quadros."));var v=el("button","btn ghost sm","Voltar");v.type="button";v.addEventListener("click",renderTrQuadros);b.appendChild(v)});
}
function renderTrQuadros(){
  var b=$("nTrQuadros");if(!b)return;b.textContent="";var Q=trQuadros(),contas=(N.chaves().trello||[]).map(function(c){return c.nome});
  if(!Q.length){b.appendChild(el("div","note","Nenhum quadro escolhido. Toque em “Escolher quadros” numa conta."));return}
  Q.forEach(function(q){
    var r=el("div","intq"),h=el("div");h.appendChild(el("b",null,q.nome));
    h.appendChild(el("div","note","Conta: "+q.conta+(contas.indexOf(q.conta)<0?" · chave não está neste aparelho":"")));r.appendChild(h);
    var lb=el("label","f"),sel=el("select");lb.appendChild(document.createTextNode("Cartões vão para"));lb.appendChild(sel);
    var o0=el("option",null,"Grupo separado “"+q.nome+" (Trello)”");o0.value="";sel.appendChild(o0);
    clientes.slice().sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),"pt-BR")}).forEach(function(c){var o=el("option",null,c.nome);o.value=c.id;sel.appendChild(o)});
    sel.value=q.clienteId||alvoAuto(q)||"";
    sel.addEventListener("change",function(){salvaQuadros(trQuadros().map(function(x){return x.id===q.id?Object.assign({},x,{clienteId:sel.value}):x}))});
    r.appendChild(lb);b.appendChild(r);
  });
}
function alvoAuto(q){var qn=norm(q.nome).replace(/[’']/g,""),m=clientes.filter(function(c){var n=norm(c.nome).replace(/[’']/g,"");return n&&(qn.indexOf(n)>-1||n.indexOf(qn)>-1)})[0];return m?m.id:""}
function alvoQuadro(q){if(q.clienteId&&clientes.some(function(c){return c.id===q.clienteId}))return q.clienteId;return alvoAuto(q)||"__trq_"+q.id}

/* leitura de todos os quadros escolhidos */
var trW={},trPorQ={};
trStart=function(){
  Object.keys(trW).forEach(function(k){trW[k]()});trW={};
  if(perfil&&perfil.pausaTR){trDem=[];trPorQ={};trMsg("Trello pausado. Desmarque “Pausar” para voltar a ler.");renderOrg();return}
  var Q=trQuadros();
  Object.keys(trPorQ).forEach(function(id){if(!Q.some(function(q){return q.id===id}))delete trPorQ[id]});
  FONTES.tr.vazio=!Q.length;renderFontes();
  if(!Q.length){trDem=[];trMsg("Trello: nenhum quadro escolhido ainda.");renderOrg();return}
  trMsg("Trello: lendo "+plural(Q.length,"quadro","quadros")+"…");
  Q.forEach(function(q){
    trW[q.id]=MCP.watchTool("Trello","trelloReadCard",{action:"list_by_board",boardIdOrUrl:q.id,conta:q.conta,limit:50,filter:"open"},function(ev){trDadosQ(q,ev)},{refetchInterval:300000});
  });
};
function trDadosQ(q,ev){
  if(ev.type==="error"){FONTES.tr.erro=true;renderFontes();trMsg("Trello · "+q.nome+": "+((ev.error&&ev.error.message)||"não foi possível ler."));renderOrg();return}
  var lists=(ev.result.payload&&ev.result.payload.lists)||[];
  trPorQ[q.id]=trItens(lists).map(function(d){return Object.assign(d,{_q:q.id})});
  var at=ev.result.cache?new Date(ev.result.cache.storedAt):new Date();FONTES.tr={at:at,erro:false};
  trDem=[].concat.apply([],Object.keys(trPorQ).map(function(k){return trPorQ[k]}));
  var ab=trDem.filter(function(d){return d.status!=="entregue"}).length;
  trMsg("Trello: "+plural(trDem.length,"cartão","cartões")+" ("+ab+" em aberto) em "+plural(Object.keys(trPorQ).length,"quadro","quadros")+".");
  renderOrg();
}
var trAttN=$("trAtt").cloneNode(true);$("trAtt").replaceWith(trAttN);
trAttN.addEventListener("click",function(){trMsg("Trello: atualizando…");trStart()});
var cuAttN=$("cuAtt").cloneNode(true);$("cuAtt").replaceWith(cuAttN);
cuAttN.addEventListener("click",function(){cuMsg("ClickUp: atualizando…");MCP.callTool("ClickUp","clickup_filter_tasks",CU_IN).then(function(r){cuDados({type:"data",result:r})}).catch(cuErro)});
cuErro=function(e){var c=e&&e.code;FONTES.cu.vazio=c==="sem_chave";FONTES.cu.erro=!FONTES.cu.vazio;renderFontes();if(c==="sem_chave"||c==="needs_reauth")cuDem=[];cuMsg("ClickUp: "+((e&&e.message)||"não foi possível ler as tarefas."));renderOrg()};

/* demandas: cada quadro vai para o seu cliente */
allDem=function(){var a=cuAlvo(),Q={};trQuadros().forEach(function(q){Q[q.id]=q});
  return aplicaEstados(demandas.concat(cuDem.map(function(d){return Object.assign({},d,{clienteId:a})})).concat(trDem.map(function(d){var q=Q[d._q];return Object.assign({},d,{clienteId:q?alvoQuadro(q):"__trello"})})))};
cliList=function(){
  var L=clientes.slice();
  if(cuDem.length&&cuAlvo()==="__clickup")L.push({id:"__clickup",nome:"ClickUp",obs:"Demandas atribuídas a você no ClickUp. Escolha um cliente em Configurações → Integrações para juntá-las a ele.",virtual:true});
  trQuadros().forEach(function(q){if(alvoQuadro(q)==="__trq_"+q.id&&trPorQ[q.id]&&trPorQ[q.id].length)L.push({id:"__trq_"+q.id,nome:q.nome+" (Trello)",obs:"Cartões do quadro "+q.nome+" (conta "+q.conta+"). Escolha um cliente em Configurações → Integrações para juntá-los a ele.",virtual:true})});
  return L.sort(porOrdemCli);
};
var cliNomeOrig=cliNome;
cliNome=function(id){if(String(id).indexOf("__trq_")===0){var q=trQuadros().filter(function(x){return "__trq_"+x.id===id})[0];return q?q.nome+" (Trello)":"Trello"}return cliNomeOrig(id)};

/* a tela de Integrações nativa substitui a de contas do Claude */
renderContas=function(){var b=$("contas");if(b)b.hidden=true;cuMostra();renderTrContas()};
carregaQuadros=function(){renderTrQuadros()};

/* quando a configuração dos quadros muda (em outro aparelho também), relê */
var assinaQ="";
setInterval(function(){var s=JSON.stringify(trQuadros().map(function(q){return [q.id,q.conta]}));if(s!==assinaQ){assinaQ=s;if(MCP)trStart()}},2000);

/* ===== Notificações: um resumo por dia, no horário escolhido ===== */
function diaIso(dt){return dt.getFullYear()+"-"+pad(dt.getMonth()+1)+"-"+pad(dt.getDate())}
function difDias(a,b){return Math.round((new Date(b.getFullYear(),b.getMonth(),b.getDate())-new Date(a.getFullYear(),a.getMonth(),a.getDate()))/86400000)}
function quandoTxt(n,venc){return n<0?(venc?"venceu":"atrasada"):n===0?(venc?"vence hoje":"entrega hoje"):n===1?(venc?"vence amanhã":"entrega amanhã"):(venc?"vence em ":"entrega em ")+n+" dias"}
function montaAgenda(){
  if(!notifLigada())return [];
  var hm=horaAviso().split(":"),hoje=today(),L=[];
  var dP=diasAviso("diasPag",7),dD=diasAviso("diasDem",2);
  var bol=docs.filter(function(d){return d.tipo==="saida"&&!isPago(d)&&d.dia!=null});
  var dem=allDem().filter(function(d){return comigo(d)&&d.prazo});
  for(var k=0;k<14;k++){
    var dia=new Date(hoje.getFullYear(),hoje.getMonth(),hoje.getDate()+k,+hm[0],+hm[1]);
    var P=bol.map(function(d){return {d:d,n:difDias(dia,dueDate(d))}}).filter(function(x){return x.n<=dP&&(x.n>=0||k===0)}).sort(function(a,b){return a.n-b.n});
    var D=dem.map(function(d){return {d:d,n:difDias(dia,pIso(d.prazo))}}).filter(function(x){return x.n<=dD&&(x.n>=0||k===0)}).sort(function(a,b){return a.n-b.n});
    if(!P.length&&!D.length)continue;
    var partes=[];if(P.length)partes.push(plural(P.length,"boleto","boletos"));if(D.length)partes.push(plural(D.length,"entrega","entregas"));
    var itens=P.map(function(x){return curto(x.d)+" "+quandoTxt(x.n,true)+(typeof x.d.valor==="number"&&!discreto()?" ("+money(x.d.valor)+")":"")})
      .concat(D.map(function(x){return x.d.titulo+" "+quandoTxt(x.n,false)}));
    L.push({id:"resumo-"+diaIso(dia),canal:"prazos",quando:dia.getTime(),titulo:"Aurum · "+partes.join(" e ")+(P.length+D.length===1?" pede":" pedem")+" atenção",corpo:itens.slice(0,3).join(" · ")+(itens.length>3?" · e mais "+(itens.length-3):"")});
  }
  /* atrasos: avisa no momento em que o prazo passa e a demanda/boleto não foi concluído
     (com horário do ClickUp/Trello quando existe; senão, quando o dia do prazo termina) */
  var agora=Date.now(),lim=agora+30*86400000;
  dem.forEach(function(d){
    var q=d.prazoHora||new Date(pIso(d.prazo).getTime()+86400000).getTime();
    if(q<=agora-12*3600000||q>lim)return;
    L.push({id:"atraso-d-"+d.id+"-"+q,canal:"prazos",quando:q,titulo:"Prazo vencido: "+d.titulo,corpo:"A entrega de "+cliNome(d.clienteId)+" passou do prazo e ainda não foi concluída."});
  });
  bol.forEach(function(d){
    var v=dueDate(d);if(!v)return;var q=new Date(v.getFullYear(),v.getMonth(),v.getDate()+1).getTime();
    if(q<=agora-12*3600000||q>lim)return;
    L.push({id:"atraso-b-"+d.id+"-"+q,canal:"prazos",quando:q,titulo:"Boleto vencido: "+curto(d),corpo:(typeof d.valor==="number"&&!discreto()?money(d.valor)+" · ":"")+"venceu ontem e ainda não foi marcado como pago."});
  });
  return L;
}
var assinaN="";
function reagenda(){
  if(!ready)return;
  var L=montaAgenda(),s=JSON.stringify(L);if(s===assinaN)return;assinaN=s;
  N.agendar(L).then(function(r){var m=$("cfNotifN");if(m&&r&&r.motivo==="sem_permissao")m.textContent="O aparelho não deu permissão para notificações. Libere nas configurações do sistema."}).catch(function(){assinaN=""}); /* falhou: tenta de novo na próxima conferida */
}
setInterval(reagenda,60000);document.addEventListener("visibilitychange",function(){if(!document.hidden)setTimeout(reagenda,1500)});
setTimeout(reagenda,5000);
/* mudou horário, dias de aviso ou o liga/desliga: reagenda na hora */
var _apl=aplicaPrefs;aplicaPrefs=function(){_apl.apply(this,arguments);setTimeout(reagenda,300)};
window.AurumReagenda=function(){assinaN="";reagenda()};

/* ===== Novas demandas: avisa na hora, com som ===== */
var CONHECIDAS="aurum-dem-conhecidas";
function somNovidade(){
  if(document.hidden)return; /* com o app aberto: um "plim" além da notificação do sistema */
  som("notif");
  var b=$("avBtn");if(b){b.classList.remove("toca");void b.offsetWidth;b.classList.add("toca")}
}
function verificaNovas(){
  if(!ready||!notifLigada())return;
  var ext=cuDem.concat(trDem).filter(function(d){return d.status!=="entregue"});
  if(!ext.length)return;
  var conh={};try{conh=JSON.parse(localStorage.getItem(CONHECIDAS)||"null")}catch(e){conh=null}
  conh=conh||{};
  /* a primeira leitura de cada fonte (ClickUp ou um quadro do Trello) só aprende o que já existe */
  var novas=[];
  porFonte(cuDem,trDem).forEach(function(f){
    var L=f.L.filter(function(d){return d.status!=="entregue"});if(!L.length)return;
    var marca="_f:"+f.k,conhecida=conh[marca]||L.some(function(d){return conh[d.id]});conh[marca]=Date.now();
    if(conhecida)novas=novas.concat(L.filter(function(d){return !conh[d.id]}));
  });
  ext.forEach(function(d){conh[d.id]=Date.now()});
  var lim=Date.now()-60*86400000;Object.keys(conh).forEach(function(k){if(conh[k]<lim)delete conh[k]});
  localStorage.setItem(CONHECIDAS,JSON.stringify(conh));
  if(!novas.length)return;
  var M=allDem(),nome=function(d){var x=M.filter(function(y){return y.id===d.id})[0];return x?cliNome(x.clienteId):(d.src||"ClickUp")};
  var corpo=novas.length===1?"Nova demanda: "+novas[0].titulo+" · "+nome(novas[0])+(novas[0].prazo?" · "+prazoDem(novas[0]):""):
    plural(novas.length,"nova demanda","novas demandas")+": "+novas.slice(0,3).map(function(d){return d.titulo}).join(" · ")+(novas.length>3?" · e mais "+(novas.length-3):"");
  N.notificarAgora({titulo:"Nova notificação!",corpo:corpo});
  somNovidade();
  aviso("⭐ Nova notificação! "+corpo);setTimeout(function(){aviso("")},8000);
}
var _ro=renderOrg;renderOrg=function(){_ro.apply(this,arguments);clearTimeout(verificaNovas._t);verificaNovas._t=setTimeout(verificaNovas,800)};
window.AurumVerificaNovas=verificaNovas;
window.AurumLidoAgora=function(srv){var k=srv==="ClickUp"?"cu":"tr";FONTES[k]={at:new Date(),erro:false};renderFontes()};

/* ===== Seção “App” nas Configurações ===== */
var pers=$("cfApp"),ap=el("div");
ap.innerHTML='<div class="appk"><div><b id="nConta">Conta Google</b><div class="note" id="nVer"></div></div><div class="r"><button type="button" class="btn ghost sm" id="nAtt">Procurar atualização</button><button type="button" class="btn ghost sm" id="nSair">Sair da conta</button></div></div>'+
 (PC?'<label class="f" for="nAuto" style="flex-direction:row;align-items:center;gap:8px;min-height:44px"><input type="checkbox" id="nAuto" style="width:18px;height:18px"> Abrir o Aurum junto com o Windows (fica perto do relógio e avisa dos prazos)</label>':'');
pers.insertBefore(ap,pers.querySelector(".acts"));
function appInfo(){var u=N.usuario();$("nConta").textContent=u?(u.nome||"Conta Google")+" · "+u.email:"Conta Google";N.versaoApp().then(function(v){$("nVer").textContent="Versão "+v+(PC?" para Windows":" para Android")})}
$("nAtt").addEventListener("click",function(){N.procurarAtualizacao(true)});
$("nSair").addEventListener("click",function(){var b=$("nSair");if(b.dataset.sure!=="1"){b.dataset.sure="1";b.textContent="Sair mesmo? Os dados continuam salvos na nuvem";return}N.sair()});
if(PC){N.autoinicio().then(function(v){$("nAuto").checked=!!v});$("nAuto").addEventListener("change",function(){N.autoinicio($("nAuto").checked)})}
/* primeira vez no computador: já deixa abrindo com o Windows */
if(PC)try{if(!localStorage.getItem("aurum-autoinicio-feito")){localStorage.setItem("aurum-autoinicio-feito","1");N.autoinicio(true)}}catch(e){}
var _cfA=cfAba;cfAba=function(w){_cfA(w);if(w==="app")appInfo();if(w==="int"){cuMostra();renderTrContas()}};
})();

/* ===== Sincronizar entre celular e computador =====
   O Firebase já atualiza sozinho, em tempo real, enquanto o app está aberto. Por isso (v1.5.0)
   a reconexão completa só acontece quando a internet volta e quando você volta ao app depois
   de pelo menos 5 minutos fora (no celular a conexão pode ter "dormido" nesse tempo).
   Trocar de janela rapidinho no PC não reconecta nada. Sem repetição a cada 2 minutos.
   Manual: o botão de setas no topo, ao lado do olho. */
(function(){
  var N=window.AurumNativo,b=$("sincBtn");if(!b||!N||!N.sincronizar)return;b.hidden=false;
  var auto=0;
  function hora(t){var d=new Date(t);return pad(d.getHours())+":"+pad(d.getMinutes())}
  function motivo(e){
    var c=(e&&e.code)||"";
    if(c==="sem-internet"||!navigator.onLine)return "Este aparelho está sem internet. O que você mudar aqui fica guardado e sobe quando a conexão voltar.";
    if(c==="permission-denied")return "O servidor do Firebase recusou o acesso desta conta. As regras do banco precisam estar publicadas no Firebase (Firestore › Regras).";
    if(c==="unauthenticated")return "O login venceu neste aparelho. Toque em “Sair da conta” e entre de novo com o mesmo Google.";
    if(c==="demorou"||c==="unavailable"||c==="deadline-exceeded")return "Não consegui falar com o servidor agora (a conexão está lenta ou bloqueada). Tente de novo em instantes.";
    if(c==="sem-banco")return "O banco ainda não abriu. Espere o app carregar e tente de novo.";
    return "Não consegui sincronizar ("+(c||"erro")+").";
  }
  function pintaEstado(){
    var box=$("nSinc");if(!box)return;var e=N.estadoSincronizacao(),t=box.querySelector(".st");
    $("nSincConta").textContent=(e.conta||"sem conta")+(e.id?" · id "+e.id:"");
    if(e.erro){t.textContent=motivo({code:e.erro});t.className="st bad"}
    else if(e.servidorEm){t.textContent="Última conversa com o servidor às "+hora(e.servidorEm)+".";t.className="st ok"}
    else{t.textContent="Ainda não conversou com o servidor nesta abertura do app.";t.className="st"}
  }
  function rodar(manual){
    if(!manual&&Date.now()-auto<30000)return Promise.resolve();auto=Date.now();
    b.classList.add("girando");b.disabled=true;var bt=$("nSincB");if(bt)bt.disabled=true;
    return N.sincronizar(!!manual).then(function(t){
      b.title="Sincronizado às "+hora(t)+". Toque para sincronizar de novo.";b.setAttribute("aria-label","Sincronizar agora (última vez às "+hora(t)+")");
      if(manual){toast("Sincronizado com seus aparelhos");try{if(typeof trStart==="function")trStart()}catch(e){}try{if(typeof cuStart==="function")cuStart()}catch(e){}}
    }).catch(function(e){
      if(manual)toast(motivo(e),"erro");
    }).then(function(){b.classList.remove("girando");b.disabled=false;if(bt)bt.disabled=false;pintaEstado()});
  }
  /* bloco "Sincronização" na aba Sobre o app */
  var cf=$("cfApp");
  if(cf){var d=el("div");d.id="nSinc";d.className="sincbox";
    d.innerHTML='<h3 class="cfh">Sincronização</h3><p class="note" style="margin:0">Celular e computador mostram os mesmos dados quando estão na <b>mesma conta Google</b>. Confira se a conta e o id abaixo são iguais nos dois aparelhos.</p><div class="sincl"><span>Conta</span><b id="nSincConta"></b></div><p class="st" role="status" aria-live="polite"></p><button type="button" class="btn ghost sm" id="nSincB">Testar e sincronizar agora</button>';
    cf.insertBefore(d,cf.querySelector(".acts"));
    $("nSincB").addEventListener("click",function(){rodar(true)});
    var _cfB=cfAba;cfAba=function(w){_cfB(w);if(w==="app")pintaEstado()};
  }
  b.addEventListener("click",function(){rodar(true)});
  var foraDesde=0;
  function saiu(){if(!foraDesde)foraDesde=Date.now()}
  function voltou(){var f=foraDesde;foraDesde=0;if(f&&Date.now()-f>=(typeof window.AURUM_SINC_FORA_MS==="number"?window.AURUM_SINC_FORA_MS:5*60*1000))rodar(false)}
  document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")voltou();else saiu()});
  window.addEventListener("blur",saiu);
  window.addEventListener("focus",voltou);
  window.addEventListener("online",function(){auto=0;rodar(false)});
  window.AurumSincronizar=rodar;
})();

/* ===== Atalhos ao segurar o ícone do Aurum no Android (v1.5.0) =====
   aurum://novo-lancamento · aurum://nova-demanda · aurum://planner-hoje */
(function(){
  var feito=null,espera=null;
  function abre(url,desde){
    if(!url||url===feito)return;
    var q=String(url).replace(/^aurum:\/\//,"").replace(/[\/?#].*$/,"");clearTimeout(espera);window.AURUM_ATALHO=null;
    /* com o app fechado, o atalho chega antes dos dados: a demanda precisa da lista de clientes (espera até 20 s) */
    desde=desde||Date.now();
    if(q==="nova-demanda"&&!cliLidos){if(Date.now()-desde<20000)espera=setTimeout(function(){abre(url,desde)},200);return}
    feito=url;
    [].forEach.call(document.querySelectorAll(".ov"),function(o){o.hidden=true});
    if(q==="novo-lancamento"){irPara("receitas");openDlg(null,false,null,"saida")}
    else if(q==="nova-demanda"){irPara("organizacao");openDem(null,null,"")}
    else if(q==="planner-hoje"){abreSemana(isoD(today()))}
    setTimeout(function(){feito=null},1500);
  }
  window.addEventListener("aurum-atalho",function(e){abre(e.detail)});
  if(window.AURUM_ATALHO)setTimeout(function(){abre(window.AURUM_ATALHO)},0);
})();
