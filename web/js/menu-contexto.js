/* Aurum · Menu de clique direito (v1.3)
   No computador abre com o botão direito; no celular, segurando o dedo no item (vira uma folha que sobe de baixo).
   Cada tela monta só as opções que fazem sentido para ela. */
var menuCtxEl=null,menuCtxVolta=null;
/* menu aberto segurando o dedo: soltar não pode clicar na opção que apareceu embaixo dele. Só o próximo toque vale */
var mctxDedo=false,mctxEspera=false;
document.addEventListener("pointerdown",function(e){mctxEspera=false;mctxDedo=e.pointerType!=="mouse"},true);
["pointerup","pointercancel"].forEach(function(n){document.addEventListener(n,function(){mctxDedo=false},true)});
document.addEventListener("click",function(e){if(mctxEspera&&e.isTrusted){mctxEspera=false;e.preventDefault();e.stopImmediatePropagation()}},true);
/* itens: [{t:"Editar",fn:function(){}}, {sep:true}, {t:"Excluir",perigo:true,fn:…}, {cores:[…],atual:"#…",fn:function(cor){}}] */
function abreMenuCtx(x,y,itens,titulo){
  fechaMenuCtx();
  menuCtxVolta=document.activeElement;mctxEspera=mctxDedo;
  var cel=window.matchMedia("(max-width:700px)").matches;
  var fundo=el("div","mctx-fundo"+(cel?" folha":""));
  var m=el("div","mctx"+(cel?" folha":""));m.setAttribute("role","menu");if(titulo)m.setAttribute("aria-label",titulo);
  if(cel&&titulo)m.appendChild(el("div","mctx-tit",titulo));
  itens.forEach(function(it){
    if(!it)return;
    if(it.sep){m.appendChild(el("div","mctx-sep"));return}
    if(it.cores){
      var linha=el("div","mctx-cores");linha.appendChild(el("span","mctx-lbl",it.t||"Mudar cor"));
      var g=el("span","mctx-sw");it.cores.forEach(function(c){var b=el("button","sw"+(c[0]===it.atual?" on":""));b.type="button";b.style.background=c[0];b.setAttribute("role","menuitemradio");b.setAttribute("aria-checked",String(c[0]===it.atual));b.setAttribute("aria-label","Cor "+c[1]);
        b.addEventListener("click",function(){fechaMenuCtx();it.fn(c[0])});g.appendChild(b)});
      linha.appendChild(g);m.appendChild(linha);return;
    }
    var b=el("button","mctx-i"+(it.perigo?" perigo":"")+(it.forte?" forte":""),it.t);b.type="button";b.setAttribute("role","menuitem");
    if(it.desligado){b.disabled=true}
    b.addEventListener("click",function(){fechaMenuCtx();it.fn()});m.appendChild(b);
  });
  fundo.addEventListener("pointerdown",function(e){if(e.target===fundo)fechaMenuCtx()});
  fundo.addEventListener("contextmenu",function(e){e.preventDefault();fechaMenuCtx()});
  fundo.appendChild(m);document.body.appendChild(fundo);menuCtxEl=fundo;
  if(!cel){
    var r=m.getBoundingClientRect(),vw=window.innerWidth,vh=window.innerHeight;
    m.style.left=Math.max(8,Math.min(x,vw-r.width-8))+"px";m.style.top=Math.max(8,Math.min(y,vh-r.height-8))+"px";
  }
  var prim=m.querySelector("button:not([disabled])");if(prim)try{prim.focus({preventScroll:true})}catch(e){prim.focus()}
  m.addEventListener("keydown",function(e){
    var bs=[].slice.call(m.querySelectorAll("button:not([disabled])")),i=bs.indexOf(document.activeElement);
    if(e.key==="ArrowDown"){e.preventDefault();bs[(i+1)%bs.length].focus()}
    else if(e.key==="ArrowUp"){e.preventDefault();bs[(i-1+bs.length)%bs.length].focus()}
    else if(e.key==="Tab"){e.preventDefault()}
  });
}
function fechaMenuCtx(){if(!menuCtxEl)return;menuCtxEl.remove();menuCtxEl=null;var v=menuCtxVolta;menuCtxVolta=null;if(v&&v.focus&&document.contains(v))try{v.focus({preventScroll:true})}catch(e){}}
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&menuCtxEl){e.stopImmediatePropagation();fechaMenuCtx()}},true);
window.addEventListener("resize",fechaMenuCtx);
window.addEventListener("scroll",function(){if(menuCtxEl&&!menuCtxEl.classList.contains("folha"))fechaMenuCtx()},true);

/* liga o menu a um elemento: botão direito no computador, toque longo no celular, e a tecla de menu / Shift+F10 no teclado */
/* opc.semToque: a própria tela cuida do toque longo (o mural, que também arrasta a nota) */
/* opções de um item para o menu geral (menu-telas.js), que também mostra as do tópico e as da tela */
function defMenu(alvo,montar){alvo._menu=montar;return alvo}
function ligaMenuCtx(alvo,montar,opc){
  alvo._proprio=true;
  var tm=null,x0=0,y0=0;
  alvo.addEventListener("contextmenu",function(e){e.preventDefault();if(alvo.dataset.toque||alvo.dataset.segurou)return;
    /* no celular o próprio sistema também avisa do toque longo: vale quem chegar primeiro, sem abrir duas vezes */
    if(tm){clearTimeout(tm);tm=null;alvo.dataset.segurou="1"}
    var it=montar();if(it)abreMenuCtx(e.clientX,e.clientY,it.itens,it.titulo)});
  alvo.addEventListener("keydown",function(e){if(e.key==="ContextMenu"||(e.shiftKey&&e.key==="F10")){e.preventDefault();var r=alvo.getBoundingClientRect(),it=montar();if(it)abreMenuCtx(r.left+12,r.bottom-4,it.itens,it.titulo)}});
  if(opc&&opc.semToque)return;
  alvo.addEventListener("pointerdown",function(e){if(e.pointerType==="mouse")return;x0=e.clientX;y0=e.clientY;clearTimeout(tm);
    tm=setTimeout(function(){tm=null;alvo.dataset.segurou="1";var it=montar();if(it){if(navigator.vibrate)try{navigator.vibrate(15)}catch(er){}abreMenuCtx(x0,y0,it.itens,it.titulo)}},500)});
  alvo.addEventListener("pointermove",function(e){if(tm&&Math.abs(e.clientX-x0)+Math.abs(e.clientY-y0)>10){clearTimeout(tm);tm=null}});
  ["pointerup","pointercancel","pointerleave"].forEach(function(n){alvo.addEventListener(n,function(){clearTimeout(tm);tm=null;
    /* a marca só vale para o clique deste mesmo toque; se ele não vier, o próximo toque funciona normalmente */
    if(alvo.dataset.segurou)setTimeout(function(){delete alvo.dataset.segurou},400)})});
  /* o toque longo não vira clique */
  alvo.addEventListener("click",function(e){if(alvo.dataset.segurou){delete alvo.dataset.segurou;e.preventDefault();e.stopImmediatePropagation()}},true);
}
