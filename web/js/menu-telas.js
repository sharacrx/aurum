/* Aurum · Botão direito em todas as telas (v1.8)
   O menu junta, do mais perto para o mais geral: as opções do item clicado (defMenu), as ações do tópico (os botões do
   cartão) e as da tela. No celular é o mesmo menu, segurando o dedo. Itens com menu próprio (ligaMenuCtx) continuam com o deles. */
function mtBotao(id,rot){var b=$(id);return b&&!b.disabled&&b.offsetParent!==null?{t:rot||mtRotulo(b),fn:function(){b.click()}}:null}
function mtRotulo(b){var t=(b.textContent||"").trim();return t.length>2?t:b.getAttribute("aria-label")||t}
function mtLanc(tp,cat){return function(){openDlg(null,false,null,tp);if(cat){$("fCat").value=cat;camposLigados()}}}
function mtCfg(aba){return function(){$("cfgBtn").click();if($("cf-"+aba))$("cf-"+aba).click()}}
function mtMoveIds(ids,id,n){var L=ids.slice(),i=L.indexOf(id);if(i<0||i+n<0||i+n>=L.length)return null;L.splice(i,1);L.splice(i+n,0,id);return L}
function mtMover(ids,id,grava,vert){var a=mtMoveIds(ids,id,-1),b=mtMoveIds(ids,id,1);return [a&&{t:vert?"Mover para cima":"Mover para a esquerda",fn:function(){grava(a)}},b&&{t:vert?"Mover para baixo":"Mover para a direita",fn:function(){grava(b)}}]}

/* ===== opções de cada tela ===== */
var MENU_TELA={
  inicio:function(){return [{t:"+ Entrada",fn:mtLanc("entrada")},{t:"+ Saída",fn:mtLanc("saida")},{t:"+ Demanda",fn:function(){openDem(null)}},{t:"+ Evento",fn:function(){abreEvento(null,isoD(today()))}},{sep:true},
    gamOn("gamEstrelas")&&{t:"Ver conquistas",fn:abreConquistas},{t:"Personalizar o app",fn:mtCfg("pers")}]},
  receitas:function(){return [{t:"+ Entrada",fn:mtLanc("entrada")},{t:"+ Saída",fn:mtLanc("saida")},{sep:true},mtBotao("fechaMes"),{t:"Editar categorias",fn:function(){$("catsBtn").click()}},{t:"Editar a divisão do orçamento",fn:mtCfg("orc")}]},
  investimentos:function(){return [{t:"+ Investimento",fn:function(){openAtivo(null)}},{t:"+ Aplicação",fn:mtLanc("saida","Investimento")},{t:"+ Resgate ou provento",fn:mtLanc("entrada","Investimentos")},{t:"+ Meta",fn:function(){openMeta(null)}},{sep:true},gamOn("gamEstrelas")&&{t:"Ver conquistas",fn:abreConquistas}]},
  financiamento:function(){return [!quitado()&&{t:"+ Registrar pagamento",fn:function(){openCx(cxVer()==="fin"?"financiamento":"obra")}},!quitado()&&{t:"+ Registrar amortização",fn:function(){openCx("amortizacao")}},{sep:true},{t:"Dados do contrato",fn:openCfg},{t:"Editar Pagamentos à Caixa",fn:abreCxEd}]},
  organizacao:function(){var c=clientes.filter(function(x){return x.id===orgSel})[0];return [{t:"+ Demanda",fn:function(){openDem(null,c&&c.id)}},{t:"+ Novo cliente",fn:function(){openCli(null)}},{t:"+ Evento",fn:function(){abreEvento(null,isoD(today()))}},mtBotao("oMuralAdd"),{sep:true},c&&{t:"Editar "+c.nome,fn:function(){openCli(c)}},mtBotao("oFontesAtt","Atualizar ClickUp e Trello")]},
  planner:function(){return [{t:"+ Subárea",fn:function(){abreSub(null)}},{t:"+ Evento",fn:function(){abreEvento(null,isoD(today()))}}].concat(plPag==="leitura"?[{t:"+ Lista de leitura",fn:function(){document.querySelector(".plnova").click()}}]:[])},
  desejos:function(){return [{t:"+ Item",fn:function(){openItem(null)}},{t:"+ Lista",fn:function(){openLista(null)}},{sep:true},{t:"Editar a lista "+listaAtual().nome,fn:function(){openLista(listaAtual())}}]}
};
/* botões de ação do cartão clicado (as setas, os × e os botões que são de um item ficam de fora) */
function mtTopico(alvo){
  var c=alvo.closest(".view .card,.view .plhero");if(!c)return null;
  var L=[].filter.call(c.querySelectorAll("button.btn,button.cnqv"),function(b){var t=mtRotulo(b);if(b.disabled||b.offsetParent===null||b.type==="submit"||t.length<4||t.length>40)return false;
    for(var p=b.parentElement;p&&p!==c;p=p.parentElement)if(p._menu||p._proprio||p.tagName==="LI")return false;return true}).slice(0,6);
  var h=c.querySelector("h2");return {titulo:h?h.textContent.trim():"",itens:L.map(function(b){return {t:mtRotulo(b),fn:function(){b.click()}}})};
}
/* junta os grupos, sem repetir opção nem separador solto */
function mtJunta(gs){
  var R=[],vistos={};gs.forEach(function(g){var add=[];(g||[]).forEach(function(i){if(!i)return;if(i.sep){if(add.length&&!add[add.length-1].sep)add.push(i);return}if(!i.cores){if(vistos[i.t])return;vistos[i.t]=1}add.push(i)});
    while(add.length&&add[add.length-1].sep)add.pop();if(add.length){if(R.length)R.push({sep:true});R=R.concat(add)}});return R;
}
function mtMonta(alvo){
  var it=null;for(var p=alvo;p&&p!==document.body;p=p.parentElement)if(p._menu){it=p._menu();if(it)break}
  if(alvo.closest(".ov"))return it?{titulo:it.titulo,itens:mtJunta([it.itens])}:null;
  var tela=document.body.dataset.view,tp=mtTopico(alvo),g=MENU_TELA[tela]&&(!it||alvo.closest(".view"))?MENU_TELA[tela]():[];
  var I=mtJunta([it&&it.itens,tp&&tp.itens,g]);return I.length?{titulo:it&&it.titulo||tp&&tp.titulo||(document.querySelector("#v-"+tela+" h2")||{}).textContent||"Opções",itens:I}:null;
}
/* campo em edição, texto selecionado e links ficam com o menu do sistema (colar, copiar, abrir) */
var mtFoco=null,mtTm=null;
document.addEventListener("pointerdown",function(e){mtFoco=document.activeElement;clearTimeout(mtTm);
  if(e.pointerType==="mouse"||e.isPrimary===false||!mtVale(e.target,true))return;var a=e.target,x=e.clientX,y=e.clientY;
  mtTm=setTimeout(function(){mtTm=null;if(menuCtxEl)return;var m=mtMonta(a);if(!m)return;if(navigator.vibrate)try{navigator.vibrate(15)}catch(er){}abreMenuCtx(x,y,m.itens,m.titulo)},550);
  var x0=x,y0=y;mtMove=function(ev){if(Math.abs(ev.clientX-x0)+Math.abs(ev.clientY-y0)>10)clearTimeout(mtTm)}},true);
var mtMove=null;
document.addEventListener("pointermove",function(e){if(mtMove)mtMove(e)},{capture:true,passive:true});
["pointerup","pointercancel"].forEach(function(n){document.addEventListener(n,function(){clearTimeout(mtTm);mtMove=null},true)});
window.addEventListener("scroll",function(){clearTimeout(mtTm)},{capture:true,passive:true});
function mtVale(a,toque){
  if(!a||!a.closest||a.closest(".mctx-fundo,.toast,.celebra,a[href]"))return false;
  if(toque){if(a.closest("input,textarea,select"))return false;for(var p=a;p&&p!==document.body;p=p.parentElement)if(p._proprio)return false}
  else{var c=a.closest("input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,select");if(c){if(c===mtFoco)return false;for(var q=c;q&&!q._menu;)q=q.parentElement;if(!q)return false}
    if(String(window.getSelection()||"").trim())return false}
  return true;
}
document.addEventListener("contextmenu",function(e){
  if(e.defaultPrevented)return;if(menuCtxEl){e.preventDefault();return}if(!mtVale(e.target,false))return;
  var m=mtMonta(e.target);if(!m)return;e.preventDefault();
  /* o botão direito põe o cursor no campo: tira, para a tela poder se redesenhar depois da ação */
  var f=document.activeElement;if(f&&f!==mtFoco&&f.matches("input,textarea,select"))f.blur();
  abreMenuCtx(e.clientX,e.clientY,m.itens,m.titulo)});
/* abas do topo: já oferecem as ações da tela para onde levam */
VIEWS.forEach(function(v){var t=$("tab-"+v);if(!t||!MENU_TELA[v])return;t._menu=function(){return {titulo:mtRotulo(t),itens:[{t:"Abrir",forte:true,fn:function(){irPara(v)}},{sep:true}].concat(v==="planner"?[{t:"+ Subárea",fn:function(){irPara(v);abreSub(null)}},{t:"+ Evento",fn:function(){abreEvento(null,isoD(today()))}}]:MENU_TELA[v]().filter(function(i){return i&&/^\+/.test(i.t)}).map(function(i){return {t:i.t,fn:function(){irPara(v);i.fn()}}}))}}});

/* ===== janela pequena para renomear ===== */
var txFim=null;
function pedeTexto(titulo,valor,fn){txFim=fn;$("txTit").textContent=titulo;$("txVal").value=valor||"";$("ovTx").hidden=false;$("txVal").focus();$("txVal").select()}
function fechaTx(){$("ovTx").hidden=true;txFim=null}
$("txForm").addEventListener("submit",function(e){e.preventDefault();var t=$("txVal").value.trim(),f=txFim;if(!t)return;fechaTx();f(t)});
$("cancTx").addEventListener("click",fechaTx);$("ovTx").addEventListener("click",function(e){if(e.target===$("ovTx"))fechaTx()});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("ovTx").hidden)fechaTx()});
