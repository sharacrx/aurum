/* Aurum · Mural de notas do Cronograma (v1.3) e do Planejamento do Planner (v1.5.3)
   Post-its por mês: as notas de um mês não aparecem no mês seguinte (dá para levar uma nota adiante pelo menu).
   No computador é um mural livre (arraste as notas para onde quiser); no celular vira uma grade de duas colunas.
   Clique direito (ou segure o dedo) abre o menu da nota: editar, cor, duplicar, fixar, levar para o próximo mês e excluir.
   v1.5.1: no celular, segurar a nota a "levanta"; soltando sem mexer abre o menu, e arrastando muda a nota de lugar na grade. */
var muralNotas=[],muralCarregado=false,notasMigradas=false,notasCarregadas=false,muralEditando=null;
/* o mural é redesenhado sempre que chega qualquer dado novo (inclusive a própria nota recém-criada).
   Ao redesenhar, a caixa de texto em edição sai da tela e o navegador avisa que ela "perdeu o foco":
   antes isso era lido como "terminei de escrever" e a nota nova, ainda vazia, era apagada na hora.
   Agora o redesenho guarda o que já foi digitado e devolve o cursor para a nota. */
var muralRedesenhando=false,muralRascunho=null;
var CORES_NOTA=[["#fdf1a8","Amarelo"],["#fbd3e0","Rosa"],["#cfe6f7","Azul"],["#d7efc6","Verde"],["#fde0bf","Laranja"],["#e3d9f5","Lilás"]];
var NOTA_L=200;
function corNota(c){return CORES_NOTA.some(function(x){return x[0]===c})?c:CORES_NOTA[0][0]}
/* mês do mural: acompanha o período escolhido no Cronograma */
function muralMes(){
  var t=today(),r=(typeof perRef!=="undefined"&&perRef)||t;
  if(typeof perTipo!=="undefined"&&perTipo==="ano")return r.getFullYear()===t.getFullYear()?initialMes():r.getFullYear()+"-01";
  if(typeof perTipo!=="undefined"&&perTipo==="semana"&&perRef){var P=periodoOrg();r=P.ini.getMonth()===P.fim.getMonth()?P.ini:(t>=P.ini&&t<=P.fim?t:P.ini)}
  return r.getFullYear()+"-"+pad(r.getMonth()+1);
}
/* a ordem da grade do celular: notas fixadas primeiro; depois a ordem escolhida arrastando (campo "ordem");
   notas que nunca foram arrastadas seguem a data de criação e as novas vão para o fim */
function ordemNota(n){return typeof n.ordem==="number"?n.ordem:(n.criadaEm||0)}
/* v1.5.3: o Planejamento do Planner tem o seu próprio mural (notas com area:"planner"); o do Cronograma segue sem área */
var MURAL_PL="planner";
function plMuralMes(){return plAno+"-"+pad(plMes+1)}
function areaNota(n){return n.area===MURAL_PL?MURAL_PL:null}
function notasDoMes(m,area){area=area||null;return muralNotas.filter(function(n){return n.mes===m&&areaNota(n)===area}).sort(function(a,b){return (b.fixa?1:0)-(a.fixa?1:0)||ordemNota(a)-ordemNota(b)})}
function muralCelular(){return window.matchMedia("(max-width:700px)").matches}

/* as notas antigas (um texto só) viram a primeira nota do mês atual, uma vez */
function migraNotas(){
  if(!db||!notasCarregadas||!muralCarregado||notasMigradas)return;
  notasMigradas=true;
  var t=String(notasSalvas||"").trim(),jobs=[];
  if(t&&!muralNotas.length){var id="nota_antiga";jobs.push(db.doc("mural/"+id).set({mes:initialMes(),texto:t.slice(0,2000),cor:CORES_NOTA[0][0],x:2,y:12,fixa:false,criadaEm:Date.now()}))}
  jobs.push(db.doc("config/notas").set({migrado:true},{merge:true}));
  Promise.all(jobs).catch(function(){notasMigradas=false});
}

function renderMural(){
  var q=$("oMuralQ");if(!q)return;
  var m=muralMes();
  $("oMuralT").textContent="Mural de notas · "+label(m).toLowerCase().replace(/ (\d{4})$/," de $1");
  desenhaMural(q,null,m);
}
/* mural do mês aberto no Planejamento do Planner (só quando ele está na tela) */
function renderMuralPl(){var q=$("plMuralQ");if(q&&q.isConnected)desenhaMural(q,MURAL_PL,plMuralMes())}
function muralRedesenha(){renderMural();renderMuralPl()}
function desenhaMural(q,area,m){
  var L=notasDoMes(m,area),cel=muralCelular();
  var velho=q.querySelector(".nota-tx");
  if(velho&&muralEditando)muralRascunho={id:muralEditando,v:velho.value,ini:velho.selectionStart,fim:velho.selectionEnd};
  muralRedesenhando=true;try{q.textContent=""}finally{muralRedesenhando=false}
  q.classList.toggle("grade",cel);q.classList.toggle("livre",!cel);
  if(!L.length){var v=el("div","vazio",m<initialMes()?"Nenhuma nota neste mês.":"Nenhuma nota neste mês ainda. Toque em “+ Nota” para criar um post-it.");q.appendChild(v);q.style.height="";return}
  var alt=0;
  L.forEach(function(n,i){
    var c=el("div","nota"+(n.fixa?" fixa":"")+(muralEditando===n.id?" editando":""));c.setAttribute("role","listitem");c.dataset.id=n.id;c.tabIndex=0;
    c.style.background=corNota(n.cor);c.setAttribute("aria-label","Nota: "+(n.texto||"vazia")+(n.fixa?" (fixada)":""));
    if(!cel){var x=typeof n.x==="number"?n.x:2+(i%4)*24,y=typeof n.y==="number"?n.y:12+Math.floor(i/4)*150;c.style.left=Math.max(0,Math.min(x,100))+"%";c.style.top=Math.max(0,y)+"px";alt=Math.max(alt,y+170);if(n.fixa)c.style.zIndex=5}
    if(n.fixa){var pin=el("span","pino","📌");pin.setAttribute("aria-hidden","true");c.appendChild(pin)}
    if(muralEditando===n.id){
      var ta=el("textarea","nota-tx"),rs=muralRascunho&&muralRascunho.id===n.id?muralRascunho:null;ta.value=rs?rs.v:(n.texto||"");ta.maxLength=600;ta.setAttribute("aria-label","Texto da nota");
      ta.addEventListener("blur",function(){if(muralRedesenhando||!ta.isConnected)return;salvaTextoNota(n,ta.value)});
      ta.addEventListener("keydown",function(e){if(e.key==="Escape"){e.stopPropagation();ta.blur()}if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();ta.blur()}});
      c.appendChild(ta);setTimeout(function(){if(!ta.isConnected)return;ta.focus();var a=rs?rs.ini:ta.value.length,b=rs?rs.fim:ta.value.length;ta.setSelectionRange(a,b)},0);
    }else{
      c.appendChild(el("div","nota-t",n.texto||"Nota vazia"));
      c.addEventListener("dblclick",function(){editaNota(n)});
      c.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();editaNota(n)}if(e.key==="Delete"){e.preventDefault();excluiNota(n)}});
      if(cel)c.addEventListener("click",function(){editaNota(n)});else ligaArrastoNota(c,n);
      ligaToqueNota(c,n);
    }
    ligaMenuCtx(c,function(){return {titulo:"Nota",itens:menuNota(n)}},{semToque:muralEditando!==n.id});
    q.appendChild(c);
  });
  q.style.height=cel?"":Math.max(area?220:340,alt+16)+"px";
}
function menuNota(n){
  var prox=shift(n.mes,1);
  return [
    {t:"Editar",fn:function(){editaNota(n)}},
    {t:"Mudar cor",cores:CORES_NOTA,atual:corNota(n.cor),fn:function(c){gravaNota(n,{cor:c})}},
    {t:"Duplicar",fn:function(){duplicaNota(n)}},
    {t:n.fixa?"Desafixar":"Fixar no topo",fn:function(){gravaNota(n,{fixa:!n.fixa})}},
    {t:"Levar para "+MESES[+prox.slice(5)-1].toLowerCase(),fn:function(){gravaNota(n,{mes:prox}).then(function(){toast("Nota levada para "+MESES[+prox.slice(5)-1].toLowerCase())})}},
    {sep:true},
    {t:"Excluir",perigo:true,fn:function(){excluiNota(n)}}
  ];
}
function gravaNota(n,patch){if(!db){aviso("Sem conexão com o banco: a nota não foi salva.");return Promise.reject()}Object.assign(n,patch);muralRedesenha();return guard(db.doc("mural/"+n.id).update(patch))}
function novaNota(area){
  if(!db){aviso("Entre na sua conta para criar notas.");return}
  area=area===MURAL_PL?MURAL_PL:null;
  var m=area?plMuralMes():muralMes(),L=notasDoMes(m,area),i=L.length,id="n"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  /* a nota nova vai para o primeiro lugar livre do mural */
  var x=2+(i%4)*24,y=12+Math.floor(i/4)*150;
  var n={id:id,mes:m,texto:"",cor:CORES_NOTA[i%CORES_NOTA.length][0],x:x,y:y,fixa:false,criadaEm:Date.now()};
  var dados={mes:n.mes,texto:"",cor:n.cor,x:x,y:y,fixa:false,criadaEm:n.criadaEm};if(area){n.area=area;dados.area=area}
  muralNotas.push(n);muralEditando=id;muralRedesenha();
  guard(db.doc("mural/"+id).set(dados)).catch(function(){});
}
function editaNota(n){muralEditando=n.id;muralRascunho=null;muralRedesenha()}
function salvaTextoNota(n,v){
  if(muralEditando!==n.id)return;muralEditando=null;muralRascunho=null;v=String(v||"").trim();
  if(!v&&!n.texto){excluiNota(n,true);return}
  if(v===n.texto){muralRedesenha();return}
  gravaNota(n,{texto:v}).then(function(){toast("Nota salva")}).catch(function(){});
}
function duplicaNota(n){
  if(!db)return;var id="n"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  var c={mes:n.mes,texto:n.texto||"",cor:corNota(n.cor),x:Math.min(80,(n.x||2)+3),y:(n.y||12)+24,fixa:false,criadaEm:Date.now()};if(areaNota(n))c.area=areaNota(n);
  muralNotas.push(Object.assign({id:id},c));muralRedesenha();
  guard(db.doc("mural/"+id).set(c)).then(function(){toast("Nota duplicada")}).catch(function(){});
}
function excluiNota(n,quieto){
  if(!db)return;var dados=Object.assign({},n);delete dados.id;
  muralNotas=muralNotas.filter(function(x){return x.id!==n.id});muralRedesenha();
  if(quieto){db.doc("mural/"+n.id).delete().catch(function(){});return}
  excluir([{path:"mural/"+n.id,data:dados}],"Nota excluída").catch(function(){});
}
/* arrastar a nota pelo mural (computador) */
function ligaArrastoNota(c,n){
  c.addEventListener("pointerdown",function(e){
    if(e.button!==0||e.pointerType!=="mouse")return;
    var q=c.closest(".mquadro"),qr=q.getBoundingClientRect(),r=c.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top,movido=false,x0=e.clientX,y0=e.clientY;
    function mv(ev){
      if(!movido&&Math.abs(ev.clientX-x0)+Math.abs(ev.clientY-y0)<5)return;
      if(!movido){movido=true;c.classList.add("movendo")}
      var lx=Math.max(0,Math.min(ev.clientX-qr.left-dx,qr.width-r.width)),ly=Math.max(0,ev.clientY-qr.top-dy);
      c.style.left=(lx/qr.width*100)+"%";c.style.top=ly+"px";
    }
    function up(){
      document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);
      if(!movido)return;c.classList.remove("movendo");
      var x=Math.round(parseFloat(c.style.left)*10)/10,y=Math.round(parseFloat(c.style.top));
      gravaNota(n,{x:x,y:y}).catch(function(){});
    }
    document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up);
  });
}
/* toque (celular e tablet): segurar ~0,4 s levanta a nota.
   Soltar sem mexer abre o menu; mexer o dedo com a nota levantada leva a nota junto
   (na grade do celular ela troca de lugar com as outras; no mural livre vai para onde o dedo soltar).
   Antes o toque longo ficava com o Android (seleção de texto), que cancelava o toque e o menu nunca abria. */
var NOTA_SEGURA_MS=400;
function ligaToqueNota(c,n){
  var tm=null,x0=0,y0=0,ergueu=false,moveu=false,pid=null,q=null,qr=null,r0=null,dx=0,dy=0;
  function limpa(){clearTimeout(tm);tm=null;document.removeEventListener("pointermove",mv,true);document.removeEventListener("pointerup",fim,true);document.removeEventListener("pointercancel",cancela,true)}
  function mv(e){
    if(e.pointerId!==pid)return;
    if(!ergueu){if(Math.abs(e.clientX-x0)+Math.abs(e.clientY-y0)>10)limpa();return}
    e.preventDefault();
    if(!moveu&&Math.abs(e.clientX-x0)+Math.abs(e.clientY-y0)<6)return;
    moveu=true;
    if(q.classList.contains("grade")){
      var irmaos=[].slice.call(q.querySelectorAll(".nota"));
      irmaos.forEach(function(o){if(o===c)return;var r=o.getBoundingClientRect();
        if(e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom){
          var depois=irmaos.indexOf(o)>irmaos.indexOf(c);q.insertBefore(c,depois?o.nextSibling:o)}});
    }else{
      var lx=Math.max(0,Math.min(e.clientX-qr.left-dx,qr.width-r0.width)),ly=Math.max(0,e.clientY-qr.top-dy);
      c.style.left=(lx/qr.width*100)+"%";c.style.top=ly+"px";
    }
  }
  function solta(){c.classList.remove("erguida");if(q)q.classList.remove("arrastando");setTimeout(function(){delete c.dataset.toque},400)}
  function cancela(e){if(e.pointerId!==pid)return;limpa();if(ergueu){ergueu=false;solta();if(moveu)muralRedesenha()}}
  function fim(e){
    if(e.pointerId!==pid)return;limpa();if(!ergueu)return;ergueu=false;solta();
    /* o clique que o navegador manda depois de soltar é ignorado (e a marca some logo, para o próximo toque funcionar) */
    c.dataset.segurou="1";setTimeout(function(){delete c.dataset.segurou},500);
    if(!moveu){abreMenuCtx(x0,y0,menuNota(n),"Nota");return}
    if(q.classList.contains("grade"))gravaOrdemNotas([].map.call(q.querySelectorAll(".nota"),function(o){return o.dataset.id}));
    else gravaNota(n,{x:Math.round(parseFloat(c.style.left)*10)/10,y:Math.round(parseFloat(c.style.top))}).catch(function(){});
  }
  c.addEventListener("pointerdown",function(e){
    if(e.pointerType==="mouse"||!e.isPrimary)return;
    limpa();x0=e.clientX;y0=e.clientY;pid=e.pointerId;ergueu=false;moveu=false;c.dataset.toque="1";
    document.addEventListener("pointermove",mv,true);document.addEventListener("pointerup",fim,true);document.addEventListener("pointercancel",cancela,true);
    tm=setTimeout(function(){tm=null;ergueu=true;q=c.closest(".mquadro");qr=q.getBoundingClientRect();r0=c.getBoundingClientRect();dx=x0-r0.left;dy=y0-r0.top;
      c.classList.add("erguida");q.classList.add("arrastando");if(navigator.vibrate)try{navigator.vibrate(15)}catch(er){}},NOTA_SEGURA_MS);
  });
  /* com a nota levantada, o dedo arrasta a nota e não a tela */
  c.addEventListener("touchmove",function(e){if(ergueu&&e.cancelable)e.preventDefault()},{passive:false});
  c.addEventListener("pointerup",function(){if(!ergueu)setTimeout(function(){if(!ergueu)delete c.dataset.toque},400)});
  /* o toque longo não vira clique (que abriria a edição) */
  c.addEventListener("click",function(e){if(c.dataset.segurou){delete c.dataset.segurou;e.preventDefault();e.stopImmediatePropagation()}},true);
}
function gravaOrdemNotas(ids){
  if(!db)return;var jobs=[];
  ids.forEach(function(id,i){var n=muralNotas.find(function(x){return x.id===id});if(n&&n.ordem!==i){n.ordem=i;jobs.push(db.doc("mural/"+id).update({ordem:i}))}});
  muralRedesenha();
  if(jobs.length)guard(Promise.all(jobs)).then(function(){toast("Ordem das notas salva")}).catch(function(){});
}
$("oMuralAdd").addEventListener("click",function(){novaNota(null)});
/* o mural acompanha o período do Cronograma e muda de formato ao girar o celular */
var _renderOrgHomeMural=renderOrgHome;
renderOrgHome=function(){_renderOrgHomeMural();renderMural()};
window.matchMedia("(max-width:700px)").addEventListener("change",muralRedesenha);
