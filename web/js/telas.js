/* Aurum · Redesenhar só a tela aberta (v1.5.0)
   Antes, cada dado novo que chegava do banco redesenhava TODAS as áreas, mesmo as escondidas.
   Agora cada área só é redesenhada quando está na tela. Se ela estiver escondida, fica marcada
   como "pendente" e é redesenhada na hora em que você abre aquela área.
   (O sino e as listas das Integrações continuam sempre em dia, porque aparecem em qualquer tela.) */
var TELAS_PENDENTES={};
function telaVisivel(v){var e=$("v-"+v);return !!e&&!e.hidden}
function soNaTela(nome,telas,quandoEscondida){
  var orig=window[nome];if(typeof orig!=="function")return;
  var f=function(){
    if(telas.some(telaVisivel)){delete TELAS_PENDENTES[nome];return orig.apply(this,arguments)}
    TELAS_PENDENTES[nome]=telas;if(quandoEscondida)quandoEscondida();
  };
  f.original=orig;window[nome]=f;
}
soNaTela("renderIni",["inicio"]);
soNaTela("renderRecap",["inicio"]);
soNaTela("renderGam",["inicio","investimentos"]);
soNaTela("renderRec",["receitas"]);
soNaTela("renderBusca",["receitas"]);
soNaTela("renderFat",["receitas"]);
soNaTela("renderInv",["investimentos"]);
soNaTela("renderSugHist",["investimentos"]);
soNaTela("renderFin",["financiamento"]);
soNaTela("renderMural",["organizacao"]);
soNaTela("renderDesejos",["desejos"]);
soNaTela("renderPlanner",["planner"]);
/* o Cronograma também mantém em dia o sino, as listas das Integrações e o Planner */
soNaTela("renderOrg",["organizacao"],function(){
  try{cuSel();trSel()}catch(e){}
  renderAlert();renderPlanner();
});
/* ao abrir uma área, redesenha o que ficou pendente nela */
function rodaPendentes(){
  Object.keys(TELAS_PENDENTES).forEach(function(nome){
    if(TELAS_PENDENTES[nome]&&TELAS_PENDENTES[nome].some(telaVisivel))window[nome]();
  });
}
(function(){var _route=route;route=function(){_route.apply(this,arguments);rodaPendentes()}})();
window.addEventListener("hashchange",rodaPendentes);
