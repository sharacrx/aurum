/* Aurum · Configurações › Orçamento (divisão 50/30/20 editável e grupo de cada categoria),
   Configurações › Atalhos, lembrete de backup e menus de clique direito das listas */

/* ===== Orçamento ===== */
var GRUPOS_ORC=[["ess","Essencial"],["est","Estilo de vida"],["fut","Futuro (investir)"]];
function orcForm(){
  var D=divisao();$("orEss").value=D.ess;$("orEst").value=D.est;$("orFut").value=D.fut;orcSoma();
  var box=$("orGrp");box.textContent="";
  CATS_SAI.forEach(function(c){
    var r=el("div","orr");r.appendChild(el("span",null,c));
    if(c==="Investimento"){r.appendChild(el("span","note","Futuro (sempre)"));box.appendChild(r);return}
    var s=document.createElement("select");s.setAttribute("aria-label","Grupo da categoria "+c);
    GRUPOS_ORC.forEach(function(g){var o=el("option",null,g[1]);o.value=g[0];s.appendChild(o)});
    s.value=grupoGasto(c);
    s.addEventListener("change",function(){var D0=perfil.divisao||{},G=Object.assign({},D0.grupos||{});G[c]=s.value;salvaDivisao({grupos:G},"Grupo de "+c+" salvo")});
    r.appendChild(s);box.appendChild(r);
  });
}
function orcVals(){return {ess:Math.round(Number($("orEss").value)),est:Math.round(Number($("orEst").value)),fut:Math.round(Number($("orFut").value))}}
function orcSoma(){
  var v=orcVals(),t=v.ess+v.est+v.fut,ok=[v.ess,v.est,v.fut].every(function(x){return x>=0&&x<=100})&&t===100;
  $("orSoma").textContent=ok?"Soma 100%. Tudo certo.":"A soma está em "+(isNaN(t)?"?":t)+"%: ajuste para fechar 100%.";
  $("orSoma").className="note "+(ok?"ok":"erro");return ok;
}
var orcTm=null;
["orEss","orEst","orFut"].forEach(function(id){$(id).addEventListener("input",function(){clearTimeout(orcTm);if(!orcSoma())return;orcTm=setTimeout(function(){var v=orcVals();salvaDivisao(v,"Divisão "+v.ess+"/"+v.est+"/"+v.fut+" salva")},600)})});
$("orPad").addEventListener("click",function(){$("orEss").value=50;$("orEst").value=30;$("orFut").value=20;orcSoma();salvaDivisao({ess:50,est:30,fut:20},"Divisão 50/30/20 de volta")});
function salvaDivisao(patch,msg){
  var D=Object.assign({},perfil.divisao||{},patch);perfil=Object.assign({},perfil,{divisao:D});render();
  salvaPerfil({divisao:D}).then(function(){toast(msg)}).catch(function(){});
}
$("cf-orc").addEventListener("click",function(){cfAba("orc")});
$("canc8f").addEventListener("click",function(){closeCfgTxt()});

/* ===== Atalhos ===== */
var ATALHOS=[["N","Novo lançamento"],["D","Nova demanda"],["P","Nova nota no mural"],["/","Buscar"],["A","Abrir os avisos"],["1 a 4","Ir para Início, Finanças, Organização ou Configurações"],["?","Mostrar esta lista"]];
function atlForm(){var dl=$("atlL");if(dl.childNodes.length)return;ATALHOS.forEach(function(a){var dt=el("dt");dt.appendChild(el("kbd",null,a[0]));dl.appendChild(dt);dl.appendChild(el("dd",null,a[1]))})}
$("cf-atl").addEventListener("click",function(){cfAba("atl")});
$("canc8g").addEventListener("click",function(){closeCfgTxt()});
function digitando(t){return t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))}
function algumDialogo(){return [].some.call(document.querySelectorAll(".ov"),function(o){return !o.hidden})||!!document.querySelector(".mctx")}
function abreCfg(aba){$("cfgBtn").click();if(aba)cfAba(aba)}
document.addEventListener("keydown",function(e){
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||digitando(e.target)||algumDialogo())return;
  var k=e.key,f=null;
  if(k==="n"||k==="N")f=function(){irPara("receitas");openDlg(null,false,null,"saida")};
  else if(k==="d"||k==="D")f=function(){irPara("organizacao");openDem(null,typeof orgSel!=="undefined"?orgSel:null)};
  else if(k==="p"||k==="P")f=function(){irPara("organizacao");if(orgSel!=="home"){orgSel="home";renderOrg()}if(typeof novaNota==="function")setTimeout(function(){novaNota()},60)};
  else if(k==="/")f=function(){$("buscaBtn").click()};
  else if(k==="a"||k==="A")f=function(){$("avBtn").click()};
  else if(k==="1")f=function(){irPara("inicio")};
  else if(k==="2")f=function(){irPara(typeof ultimaFin!=="undefined"&&ultimaFin||"receitas")};
  else if(k==="3")f=function(){irPara(typeof ultimaOrg!=="undefined"&&ultimaOrg||"organizacao")};
  else if(k==="4")f=function(){abreCfg(null)};
  else if(k==="?")f=function(){abreCfg("atl")};
  if(!f)return;e.preventDefault();f();
});

/* ===== Lembrete de backup ===== */
function bkForm(){
  $("bkOn").checked=perfil.backupLembrete!==false;$("bkDia").value=Math.min(28,Math.max(1,+perfil.backupDia||1));$("bkDia").disabled=!$("bkOn").checked;
  $("bkN").textContent=(perfil.ultimoBackup?"Último backup: "+brD(perfil.ultimoBackup)+". ":"Nenhum backup baixado ainda. ")+"O aviso chega no sino com o botão “Baixar backup agora”.";
}
$("bkOn").addEventListener("change",function(){var v=$("bkOn").checked;perfil=Object.assign({},perfil,{backupLembrete:v});bkForm();renderAlert();salvaPerfil({backupLembrete:v}).then(function(){toast(v?"Lembrete de backup ligado":"Lembrete de backup desligado")}).catch(function(){})});
$("bkDia").addEventListener("change",function(){var n=Math.round(Number($("bkDia").value));if(!(n>=1&&n<=28)){$("bkN").textContent="Escolha um dia de 1 a 28.";return}perfil=Object.assign({},perfil,{backupDia:n});renderAlert();salvaPerfil({backupDia:n}).then(function(){toast("Lembrete no dia "+n)}).catch(function(){})});
function backupFeito(){var h=isoHoje();perfil=Object.assign({},perfil,{ultimoBackup:h});if($("bkN"))bkForm();renderAlert();if(!$("ov9").hidden)renderAvisos();salvaPerfil({ultimoBackup:h}).catch(function(){})}

/* ===== Menus de clique direito das listas (só opções da tela atual) ===== */
function proxMes(m){return shift(m,1)}
function menuLanc(d){
  var I=[];
  if(!isPago(d)&&typeof d.valor==="number")I.push({t:d.tipo==="entrada"?"Marcar como recebido em…":"Marcar como pago em…",fn:function(){abreFecharMes([d])}});
  else if(isPago(d))I.push({t:"Voltar para em aberto",fn:function(){toggle(d)}});
  I.push({t:"Editar",fn:function(){openDlg(d)}});
  I.push({t:"Duplicar para "+label(proxMes(d.mes)).toLowerCase(),fn:function(){duplicaLanc(d)}});
  I.push({t:"Mudar categoria",fn:function(){openDlg(d);$("fCat").focus()}});
  if(d.categoria==="Investimento"||d.categoria==="Investimentos")I.push({t:"Ligar a um investimento",fn:function(){openDlg(d);$("fAtv").focus()}});
  I.push({sep:true});
  I.push({t:"Excluir",perigo:true,fn:function(){excluir([{path:"lancamentos/"+d.id,data:sem(d)}],"Lançamento “"+d.descricao+"” excluído").catch(function(){})}});
  return {titulo:d.descricao,itens:I};
}
function duplicaLanc(d){
  if(!db)return;var m=proxMes(d.mes),q=m.split("-"),ult=new Date(+q[0],+q[1],0).getDate();
  var o=sem(d);["serie","numero","total","fixo","pagoEm","desejoId","lista"].forEach(function(k){delete o[k]});
  o.mes=m;o.status="pendente";o.fixo=false;if(o.dia!=null)o.dia=Math.min(o.dia,ult);
  guard(db.collection("lancamentos").add(o)).then(function(){toast("Duplicado para "+label(m).toLowerCase())}).catch(function(){});
}
function menuDem(d){
  if(d.cu)return {titulo:d.titulo,itens:[{t:"Abrir no "+(d.src||"ClickUp"),fn:function(){if(/^https:\/\//.test(d.url||""))window.open(d.url,"_blank","noopener")}}]};
  var I=[{t:"Editar",fn:function(){openDem(d)}}];
  if(d.status!=="entregue")I.push({t:"Marcar como entregue",fn:function(){guard(db.doc("demandas/"+d.id).update({status:"entregue"})).then(function(){som("concluir");toast("Demanda entregue")}).catch(function(){})}});
  else I.push({t:"Voltar para a fazer",fn:function(){guard(db.doc("demandas/"+d.id).update({status:"a_fazer"})).then(function(){toast("Demanda reaberta")}).catch(function(){})}});
  I.push({t:d.prioridade==="urgente"?"Tirar urgência":"Marcar como urgente",fn:function(){var u=d.prioridade!=="urgente",tg=(d.tags||[]).filter(function(t){return t!=="Urgente"});if(u)tg.push("Urgente");guard(db.doc("demandas/"+d.id).update({prioridade:u?"urgente":"normal",tags:tg})).then(function(){toast("Prioridade atualizada")}).catch(function(){})}});
  I.push({sep:true},{t:"Excluir",perigo:true,fn:function(){excluir([{path:"demandas/"+d.id,data:sem(d)}],"Demanda “"+d.titulo+"” excluída").catch(function(){})}});
  return {titulo:d.titulo,itens:I};
}
