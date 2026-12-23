/* Aurum · Escudo da conquista (v1.8)
   Em qualquer lugar do app que mostre uma conquista, basta o elemento ter data-cnq="<id>": passar o mouse, tocar ou
   chegar pelo teclado mostra o escudo com o título, o que é preciso fazer e a situação (data ou andamento). */
var escudoDe=null,escudoFixo=false;
function cqPorId(id){return cqTodas().filter(function(c){return c.id===id})[0]||null}
function escudoTx(c){return c.desc||(c.modo==="mao"?"Conquista criada por mim.":"")}
function escudoPe(c){if(conqLiberada(c))return "Liberada em "+brD(conqData(c));var p=c.minha?cqProg(c):null;return p?p.tx.charAt(0).toUpperCase()+p.tx.slice(1):"Vale 10 estrelas"}
function mostraEscudo(alvo,fixo){
  var c=cqPorId(alvo.dataset.cnq);if(!c)return;escudoFixo=!!fixo;if(escudoDe===alvo&&!$("escudo").hidden)return;
  var E=$("escudo"),ok=conqLiberada(c),s=document.createElementNS("http://www.w3.org/2000/svg","svg"),p=document.createElementNS("http://www.w3.org/2000/svg","path");
  E.textContent="";E.className="escudo"+(ok?"":" falta");escudoDe=alvo;
  s.setAttribute("class","esc-f");s.setAttribute("viewBox","0 0 100 100");s.setAttribute("preserveAspectRatio","none");s.setAttribute("aria-hidden","true");
  p.setAttribute("d","M50 1.5 C36 6 20 7 3 6 V56 C3 78 26 90 50 98.5 C74 90 97 78 97 56 V6 C80 7 64 6 50 1.5 Z");s.appendChild(p);E.appendChild(s);
  var e=el("span","esc-e");e.appendChild(estrelaSvg());E.appendChild(e);E.appendChild(el("b",null,c.nome));var t=escudoTx(c);if(t)E.appendChild(el("p",null,t));E.appendChild(el("small",null,escudoPe(c)));
  E.hidden=false;
  /* acima da conquista; se não couber, embaixo; sempre dentro da tela */
  var r=alvo.getBoundingClientRect(),w=E.offsetWidth,h=E.offsetHeight,y=r.top-h-6;if(y<8)y=r.bottom+6;
  E.style.left=Math.max(8,Math.min(r.left+r.width/2-w/2,innerWidth-w-8))+"px";E.style.top=Math.max(8,Math.min(y,innerHeight-h-8))+"px";
}
function fechaEscudo(){var E=$("escudo");if(E.hidden)return false;E.hidden=true;escudoDe=null;escudoFixo=false;return true}
function escudoAlvo(e){return e.target&&e.target.closest?e.target.closest("[data-cnq]"):null}
/* ouvintes no documento: os cartões se redesenham a cada dado novo e não perdem o escudo */
document.addEventListener("pointerover",function(e){if(e.pointerType!=="mouse")return;var a=escudoAlvo(e);if(a)mostraEscudo(a);else if(!escudoFixo)fechaEscudo()});
document.addEventListener("click",function(e){var a=escudoAlvo(e),b=e.target.closest&&e.target.closest("button");
  if(!a||(b&&b!==a&&!b.classList.contains("cqnm"))){fechaEscudo();return}
  if(escudoFixo&&escudoDe===a)fechaEscudo();else mostraEscudo(a,true)});
document.addEventListener("focusin",function(e){var a=escudoAlvo(e);if(a&&e.target.matches(".cnq:focus-visible,.cqnm:focus-visible"))mostraEscudo(a);else if(!a)fechaEscudo()});
window.addEventListener("scroll",fechaEscudo,{capture:true,passive:true});window.addEventListener("resize",fechaEscudo);
