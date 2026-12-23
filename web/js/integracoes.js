/* Aurum · Leitura do ClickUp e do Trello */
/* ===== ClickUp ===== */
var cuDem=[],cuCfg={},cuInfo={st:"",n:0};
function norm(t){return String(t||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").trim()}
function cuAlvo(){
  if(cuCfg.clienteId&&clientes.some(function(c){return c.id===cuCfg.clienteId}))return cuCfg.clienteId;
  return "__clickup";
}
/* ordem das abas de clientes (v1.3): a que você arrastar vale também na lista Clientes e no filtro da busca.
   Quem ainda não foi arrastado fica no fim, em ordem alfabética. */
var ordemCli=[];
function porOrdemCli(a,b){var ia=ordemCli.indexOf(a.id),ib=ordemCli.indexOf(b.id);if(ia<0)ia=1e6;if(ib<0)ib=1e6;return ia-ib||String(a.nome).localeCompare(String(b.nome),"pt-BR")}
function cliList(){
  var L=clientes.slice();
  if(cuDem.length&&cuAlvo()==="__clickup")L.push({id:"__clickup",nome:"ClickUp",obs:"Demandas atribuídas a você no ClickUp. Cadastre o cliente ou escolha um em Clientes para juntá-las a ele.",virtual:true});
  if(trDem.length&&trAlvo()==="__trello")L.push({id:"__trello",nome:quadroNome()+" (Trello)",obs:"Cartões do quadro "+quadroNome()+" no Trello. Cadastre o cliente ou escolha um em Clientes para juntá-los a ele.",virtual:true});
  return L.sort(porOrdemCli);
}
function allDem(){var a=cuAlvo(),b=trAlvo();return aplicaEstados(demandas.concat(cuDem.map(function(d){return Object.assign({},d,{clienteId:a})})).concat(trDem.map(function(d){return Object.assign({},d,{clienteId:b})})))}
function cuStatus(t){var x=norm(t);return /finaliz|publicad|entreg|conclu|done|complete/.test(x)?"entregue":/revis/.test(x)?"revisao":/andamento|progress|fazendo/.test(x)?"andamento":"a_fazer"}
function cuMap(t){
  var pz="",ph=0;if(t.due_date){var dt=new Date(Number(t.due_date));if(!isNaN(dt)){pz=isoD(dt);ph=dt.getTime()}}
  var pr=t.priority&&(t.priority.priority||t.priority);pr=norm(pr);
  var tags=(t.tags||[]).map(function(g){return g&&g.name}).filter(Boolean);
  return {id:"cu_"+t.id,cu:true,titulo:String(t.name||"(sem título)"),detalhes:tags.join(" · "),prazo:pz,prazoHora:ph,prioridade:pr==="urgent"?"urgente":pr==="low"?"baixa":"normal",status:cuStatus(t.status&&(t.status.status||t.status)),cuStatus:String(t.status&&(t.status.status||t.status)||""),url:t.url||""};
}
function cuSel(){
  var s=$("cuCli");if(!s)return;var v=cuAlvo();s.textContent="";
  var o0=el("option",null,"Grupo separado “ClickUp”");o0.value="__clickup";s.appendChild(o0);
  clientes.slice().sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),"pt-BR")}).forEach(function(c){var o=el("option",null,c.nome);o.value=c.id;s.appendChild(o)});
  s.value=v;
}
function cuMsg(t){var e=$("cuSt");if(e)e.textContent=t}
var MCP=null,cuUnw=null;
function cuErro(e){FONTES.cu.erro=true;renderFontes();
  var c=e&&e.code;
  if(c==="needs_reauth"){cuDem=[];cuMsg("ClickUp: a conexão expirou. Reconecte o ClickUp em claude.ai, Configurações > Conectores.")}
  else if(c==="server_not_connected"||c==="selection_required"){cuDem=[];cuMsg("ClickUp: conector não encontrado. Adicione o ClickUp em claude.ai, Configurações > Conectores.")}
  else if(c==="not_in_manifest"||c==="blocked_by_policy"||c==="approval_required"||c==="consent_required"){cuDem=[];cuMsg("ClickUp: o app ainda não tem sua permissão. Toque em “Atualizar agora” para autorizar.")}
  else if(c==="server_unavailable"||c==="upstream_error"||c==="rate_limited")cuMsg("ClickUp fora do ar no momento; mostrando a última leitura.");
  else cuMsg("ClickUp: não foi possível ler as tarefas ("+(c||"erro")+").");
  renderOrg();
}
var CU_IN={assignees:["me"],include_closed:false,subtasks:true,order_by:"due_date",reverse:true,fields:["status","priority","tags","due_date","list"]};
function cuMais(base,next){
  if(!MCP)return;
  MCP.callTool("ClickUp","clickup_filter_tasks",Object.assign({},CU_IN,{page:next})).then(function(r){
    var p=r&&r.payload||{};var ja={};cuDem.forEach(function(d){ja[d.id]=1});cuDem=cuDem.concat((p.tasks||[]).map(cuMap).filter(function(d){if(ja[d.id])return false;ja[d.id]=1;return true}));cuInfo.n=cuDem.length;cuMsg("ClickUp: "+plural(cuDem.length,"demanda aberta atribuída","demandas abertas atribuídas")+" a você.");renderOrg();
    if(p.has_more&&p.next_page!=null&&p.next_page!==next&&cuDem.length<600)cuMais(base,p.next_page);
  }).catch(function(){});
}
function cuDados(ev){
  if(ev.type==="error"){cuErro(ev.error);return}
  var p=ev.result&&ev.result.payload;if(typeof p==="string"){try{p=JSON.parse(p)}catch(e){p={}}}p=p||{};
  var tk=achaChave({a:ev.result&&ev.result.payload,b:ev.result&&ev.result.structuredContent,c:ev.result&&ev.result.content},"tasks",0);
  if(!tk){cuDem=[];cuMsg("ClickUp respondeu, mas o app não encontrou as tarefas (campos recebidos: "+chavesDe(ev.result)+"). Me envie esta mensagem para eu ajustar.");renderOrg();return}
  cuDem=tk.map(cuMap);
  var quando=ev.result&&ev.result.cache?new Date(ev.result.cache.storedAt):null;FONTES.cu={at:quando&&!isNaN(quando)?quando:new Date(),erro:false};
  cuMsg("ClickUp: "+plural(cuDem.length,"demanda aberta atribuída","demandas abertas atribuídas")+" a você"+(quando?" · lido às "+pad(quando.getHours())+":"+pad(quando.getMinutes()):"")+".");
  renderOrg();
  if(p.has_more&&p.next_page!=null)cuMais(p,p.next_page);
}
function cuStart(){
  if(!MCP)return;if(cuUnw){cuUnw();cuUnw=null}
  if(perfil&&perfil.pausaCU){cuDem=[];cuMsg("ClickUp pausado. Desmarque “Pausar” para voltar a ler.");renderOrg();return}
  cuUnw=MCP.watchTool("ClickUp","clickup_filter_tasks",CU_IN,cuDados,{cache:{staleTime:120000,gcTime:86400000},refetchInterval:300000});
}
$("cuAtt").addEventListener("click",function(){
  if(!MCP){cuMsg("ClickUp indisponível nesta visualização.");return}
  cuMsg("ClickUp: atualizando…");
  MCP.callTool("ClickUp","clickup_filter_tasks",CU_IN,{cache:{refresh:true,staleTime:120000,gcTime:86400000}}).then(function(r){cuDados({type:"data",result:r})}).catch(cuErro);
});
$("cuCli").addEventListener("change",function(){
  var v=$("cuCli").value;if(!db)return;guard(db.doc("config/clickup").set({clienteId:v==="__clickup"?"":v},{merge:true})).catch(function(){});
});

/* ===== Trello ===== */
var trDem=[],trCfg={},trUnw=null,trFallback=false;
var TR_PADRAO="";
var TR_IN={action:"list_by_board",boardIdOrUrl:TR_PADRAO,limit:50,filter:"open"};
function quadroNome(){return (trCfg&&trCfg.boardNome)||"Quadro do Trello"}
function trAlvo(){
  if(trCfg.clienteId&&clientes.some(function(c){return c.id===trCfg.clienteId}))return trCfg.clienteId;
  var qn=norm(quadroNome()).replace(/[’']/g,""),m=clientes.filter(function(c){var n=norm(c.nome).replace(/[’']/g,"");return n&&(qn.indexOf(n)>-1||n.indexOf(qn)>-1)})[0];return m?m.id:"__trello";
}
function trSel(){
  var s=$("trCli");if(!s)return;var v=trAlvo();s.textContent="";
  var o0=el("option",null,"Grupo separado “"+quadroNome()+" (Trello)”");o0.value="__trello";s.appendChild(o0);
  clientes.slice().sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),"pt-BR")}).forEach(function(c){var o=el("option",null,c.nome);o.value=c.id;s.appendChild(o)});
  s.value=v;
}
function trMsg(t){var e=$("trSt");if(e)e.textContent=t}
function trEtapa(lista,c){
  if(c.complete||(c.due&&c.due.complete))return "entregue";
  var x=norm(lista);return /finaliz|conclu|entreg|done/.test(x)?"entregue":/revis/.test(x)?"revisao":/andamento|fazendo|doing/.test(x)?"andamento":"a_fazer";
}
function trDados(ev){
  if(ev.type==="error"){var c=ev.error&&ev.error.code;FONTES.tr.erro=true;renderFontes();
    if(c==="needs_reauth"){trDem=[];trMsg("Trello: a conexão expirou. Reconecte o Trello em claude.ai, Configurações > Conectores.")}
    else if(c==="server_not_connected"||c==="selection_required"){trDem=[];trMsg("Trello: conector não encontrado. Adicione o Trello em claude.ai, Configurações > Conectores.")}
    else if(c==="not_in_manifest"||c==="blocked_by_policy"||c==="approval_required"||c==="consent_required"){trDem=[];trMsg("Trello: o app ainda não tem sua permissão. Toque em “Atualizar agora” para autorizar.")}
    else if(c==="server_unavailable"||c==="upstream_error"||c==="rate_limited")trMsg("Trello fora do ar no momento; mostrando a última leitura.");
    else if(c==="bad_request"&&!trFallback){trFallback=true;trMsg("Trello: lendo o quadro…");MCP.callTool("Trello","trelloReadCard",TR_IN).then(function(r){trDados({type:"data",result:r})}).catch(function(e){trDados({type:"error",error:e})});return}
    else trMsg("Trello: não foi possível ler o quadro ("+(c||"erro")+(ev.error&&ev.error.message?": "+String(ev.error.message).slice(0,120):"")+").");
    renderOrg();return}
  var lists=achaChave({a:ev.result&&ev.result.payload,b:ev.result&&ev.result.structuredContent,c:ev.result&&ev.result.content},"lists",0)||[];
  if(!lists.length){trDem=[];trMsg("Trello respondeu, mas o app não encontrou as listas do quadro (campos recebidos: "+chavesDe(ev.result)+"). Me envie esta mensagem para eu ajustar.");renderOrg();return}
  var out=trItens(lists);
  trDem=out;var ab=out.filter(function(d){return d.status!=="entregue"}).length;
  var q=ev.result&&ev.result.cache?new Date(ev.result.cache.storedAt):null;FONTES.tr={at:q&&!isNaN(q)?q:new Date(),erro:false};
  trMsg("Trello: "+plural(out.length,"cartão","cartões")+" ("+ab+" em aberto)"+(q?" · lido às "+pad(q.getHours())+":"+pad(q.getMinutes()):"")+".");
  renderOrg();
}
/* cartões do Trello → demandas (usado pelo quadro único do Claude e pelos vários quadros do app instalado) */
function trItens(lists){
  var out=[];
  lists.forEach(function(L){
    var ln=String(L.name||"");if(/links?\b/i.test(norm(ln))&&!/revis|etapa|projeto/.test(norm(ln)))return;
    (L.cards||[]).forEach(function(c){
      var pz="",ph=0;if(c.due&&c.due.date){var dt=new Date(c.due.date);if(!isNaN(dt)){pz=isoD(dt);ph=dt.getTime()}}
      var labs=(c.labels||[]).map(function(l){return l&&l.name}).filter(Boolean);
      out.push({id:"tr_"+String(c.id).split("/").pop(),cu:true,src:"Trello",titulo:String(c.name||"(sem título)"),detalhes:ln.replace(/^[^\wÀ-ÿ]+/,"").trim()+(labs.length?" · "+labs.join(", "):""),prazo:pz,prazoHora:ph,prioridade:"normal",status:trEtapa(ln,c),cuStatus:ln.replace(/^[^\wÀ-ÿ]+/,"").trim(),url:c.shortUrl||c.url||""});
    });
  });
  return out;
}
function achaChave(o,k,prof){
  if(!o||typeof o!=="object"||prof>6)return null;
  if(Array.isArray(o[k]))return o[k];
  var ks=Object.keys(o);for(var i=0;i<ks.length;i++){var v=o[ks[i]];
    if(typeof v==="string"&&v.length>1&&/^[\[{]/.test(v.trim())){try{var j=JSON.parse(v);var r=achaChave(j,k,prof+1);if(r)return r}catch(e){}}
    else if(v&&typeof v==="object"){var r2=achaChave(v,k,prof+1);if(r2)return r2}}
  return null;
}
function payloadDe(res){
  var p=res&&res.payload;if(typeof p==="string"){try{p=JSON.parse(p)}catch(e){}}
  return {p:p,res:res};
}
function chavesDe(res){try{var p=res&&res.payload;return p&&typeof p==="object"?Object.keys(p).slice(0,6).join(", "):typeof p}catch(e){return "?"}}
function trStart(){if(!MCP)return;TR_IN.boardIdOrUrl=(trCfg&&trCfg.boardId)||TR_PADRAO;if(trUnw){trUnw();trUnw=null}if(perfil&&perfil.pausaTR){trDem=[];trMsg("Trello pausado. Desmarque “Pausar” para voltar a ler.");renderOrg();return}trMsg("Trello: aguardando resposta… se aparecer um pedido de permissão do Claude, toque em Permitir.");trUnw=MCP.watchTool("Trello","trelloReadCard",TR_IN,trDados,{cache:{staleTime:120000,gcTime:86400000},refetchInterval:300000})}
$("trAtt").addEventListener("click",function(){
  if(!MCP){trMsg("Trello indisponível nesta visualização.");return}
  trMsg("Trello: atualizando…");
  MCP.callTool("Trello","trelloReadCard",TR_IN,{cache:{refresh:true,staleTime:120000,gcTime:86400000}}).then(function(r){trDados({type:"data",result:r})}).catch(function(e){trDados({type:"error",error:e})});
});
$("trCli").addEventListener("change",function(){var v=$("trCli").value;if(!db)return;guard(db.doc("config/trello").set({clienteId:v==="__trello"?"":v},{merge:true})).catch(function(){})});
claude.use("mcp").then(function(m){MCP=m;if(!m){cuMsg("ClickUp indisponível nesta visualização.");trMsg("Trello indisponível nesta visualização.");return}_pausaAnt.cu=!!perfil.pausaCU;_pausaAnt.tr=!!perfil.pausaTR;cuStart();trStart()}).catch(function(){cuMsg("ClickUp indisponível nesta visualização.")});

/* "atualizado há X": quando o ClickUp e o Trello foram lidos pela última vez */
var FONTES={cu:{at:null,erro:false},tr:{at:null,erro:false}};
function haQuanto(dt){var m=Math.max(0,Math.round((Date.now()-dt.getTime())/60000));return m<1?"agora há pouco":m<60?"há "+m+" min":m<1440?"há "+Math.round(m/60)+" h":"há "+Math.round(m/1440)+(Math.round(m/1440)===1?" dia":" dias")}
function renderFontes(){
  var b=$("oFontes");if(!b)return;var P=[],ruim=false;
  [["cu","ClickUp","pausaCU"],["tr","Trello","pausaTR"]].forEach(function(x){
    var f=FONTES[x[0]];if(perfil&&perfil[x[2]]){P.push(x[1]+" pausado");return}
    if(f.vazio){P.push(x[1]+" não configurado neste aparelho");return}
    if(!f.at){P.push(x[1]+(f.erro?" sem conexão":" carregando…"));ruim=ruim||f.erro;return}
    P.push(x[1]+" atualizado "+haQuanto(f.at)+(f.erro?" (sem conexão agora, mostrando a última leitura)":""));ruim=ruim||f.erro});
  $("oFontesT").textContent=P.join(" · ");b.classList.toggle("ruim",ruim);
}
$("oFontesAtt").addEventListener("click",function(){if(!(perfil&&perfil.pausaCU))$("cuAtt").click();if(!(perfil&&perfil.pausaTR))$("trAtt").click()});
setInterval(renderFontes,60000);
