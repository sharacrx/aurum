/* Aurum · Subáreas do Planner criadas pela pessoa (v1.8)
   Cada subárea tem nome, função (lista, hábitos, diário, vision board ou livre) e a opção "Levar para o próximo ano".
   Dados na coleção "planner":
   - "sub-<id>"            nome, func, anual, anoBase (ano em que foi criada: sem a opção, ela só aparece nesse ano)
   - "subc-<id>[-AAAA]"    conteúdo (com "Levar para o próximo ano", uma página por ano; o ano base usa o documento sem ano)
   - "subd-<id>-AAAA-MM"   marcas dos hábitos e textos do diário, por mês
   - "subi-<id>"           uma imagem reduzida do vision board ou da página livre */
var PL_FUNCS=[
  ["lista","Lista","Itens para marcar"],
  ["habitos","Habit tracker","Hábitos dia a dia"],
  ["diario","Diário","Um texto por dia"],
  ["vision","Vision board","Imagens e frases"],
  ["livre","Livre","Texto, lista e imagem"]];
var PL_ICONES={
  lista:'<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M12 6h8M12 12h8M12 18h8"/>',
  habitos:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" fill="currentColor"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" fill="currentColor"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  diario:'<path d="M6 4h11a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2zM6 18a2 2 0 0 1 2-2h11M10 8h5"/>',
  vision:'<rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="9" cy="9.5" r="1.6"/><path d="M4 17l5-4 3.5 3 3-2.5L20 17"/>',
  livre:'<path d="M5 19l1-4L16 5l3 3L9 18zM13.5 7.5l3 3"/>'};
var plSubMes=null,plDiaSel=null;
function plSubs(){return Object.keys(plDocs).filter(function(k){return k.indexOf("sub-")===0}).map(function(k){return Object.assign({id:k.slice(4),k:k},plDocs[k])}).sort(function(a,b){return (a.criada||0)-(b.criada||0)})}
/* a subárea mora no ano em que foi criada; com "Levar para o próximo ano", aparece também nos seguintes */
function plSubAno(s){return s.anoBase||2026}
function plSubNoAno(s,ano){return s.anual?ano>=plSubAno(s):ano===plSubAno(s)}
function plSubDe(k){return plSubs().filter(function(s){return s.k===k})[0]||null}
function plSubDoc(s,ano){return !s.anual||(ano||plAno)===plSubAno(s)?"subc-"+s.id:"subc-"+s.id+"-"+(ano||plAno)}
/* ano novo sem conteúdo: a estrutura (hábitos, nomes das listas) vem do ano anterior, sem as marcas nem os itens */
function plSubConteudo(s){
  var id=plSubDoc(s);if(plDocs[id])return plDocs[id];if(!s.anual)return {};
  for(var a=plAno-1;a>=2026;a--){var d=plDocs[plSubDoc(s,a)];if(d)return s.func==="habitos"?{habitos:d.habitos||[]}:s.func==="lista"?{listas:(d.listas||[]).map(function(l){return {id:l.id,nome:l.nome,itens:[]}})}:{}}
  return {};
}
function plSubGrava(s,patch,msg){plGrava(plSubDoc(s),Object.assign({},plSubConteudo(s),patch),msg)}
function plApaga(ids){ids.forEach(function(id){delete plDocs[id];if(db)db.doc("planner/"+id).delete().catch(function(){})})}
function plIcone(f){var i=el("span","plico");i.setAttribute("aria-hidden","true");i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(PL_ICONES[f]||"")+"</svg>";return i}

/* ---------- criar e configurar ---------- */
var subEd=null;
function abreSub(s){
  subEd=s||null;$("subTit").textContent=s?"Configurar subárea":"Nova subárea";$("subNome").value=s?s.nome:"";$("subErr").textContent="";$("subAnual").checked=!!(s&&s.anual);
  var g=$("subFun");g.textContent="";
  PL_FUNCS.forEach(function(f,i){var l=el("label","plfun"),r=el("input");r.type="radio";r.name="subFunc";r.value=f[0];r.checked=s?s.func===f[0]:i===0;l.appendChild(r);l.appendChild(plIcone(f[0]));var t=el("span");t.appendChild(el("b",null,f[1]));t.appendChild(el("small",null,f[2]));l.appendChild(t);g.appendChild(l)});
  $("subDel").hidden=!s;$("subDel").dataset.sure="";$("subDel").textContent="Excluir";$("ovSub").hidden=false;$("subNome").focus();
}
function fechaSub(){$("ovSub").hidden=true;subEd=null}
$("cancSub").addEventListener("click",fechaSub);
$("ovSub").addEventListener("click",function(e){if(e.target===$("ovSub"))fechaSub()});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("ovSub").hidden)fechaSub()});
$("subForm").addEventListener("submit",function(e){
  e.preventDefault();var n=$("subNome").value.trim(),f=$("subFun").querySelector("input:checked").value,an=$("subAnual").checked,s=subEd;
  if(!n){$("subErr").textContent="Dê um nome à subárea.";return}
  var k=s?s.k:"sub-"+plNovoId("s"),o={nome:n,func:f,anual:an};
  if(!s){o.criada=Date.now();o.anoBase=plAno}else if(!an)plAno=plSubAno(s);
  fechaSub();plPag=k;plGrava(k,o,s?"Subárea salva":"Subárea criada");
});
$("subDel").addEventListener("click",function(){var b=$("subDel"),s=subEd;if(!s)return;if(!b.dataset.sure){b.dataset.sure="1";b.textContent="Tem certeza?";return}fechaSub();plExcluiSub(s)});
function plExcluiSub(s){
  var ids=Object.keys(plDocs).filter(function(k){return k===s.k||k==="subc-"+s.id||k.indexOf("subc-"+s.id+"-")===0||k.indexOf("subd-"+s.id+"-")===0}),guarda=[];
  ids.slice().forEach(function(k){var d=plDocs[k];(d.itens||[]).concat(d.blocos||[]).forEach(function(b){if(b.img&&plDocs[b.img])ids.push(b.img)})});
  ids.forEach(function(k){guarda.push([k,plDocs[k]])});
  if(plPag===s.k)plPag="abertura";plApaga(ids);renderPlanner();
  toast("Subárea excluída",function(){guarda.forEach(function(g){plDocs[g[0]]=g[1];if(db)db.doc("planner/"+g[0]).set(g[1]).catch(function(){})});plPag=s.k;renderPlanner()});
}
function plLigaAno(s){
  if(s.anual){plAno=plSubAno(s);plGrava(s.k,{anual:false},"A subárea fica só em "+plSubAno(s))}
  else plGrava(s.k,{anual:true,anoBase:plSubAno(s)},"A subárea vai aparecer também em "+(plSubAno(s)+1));
}
function menuSub(s){return {titulo:s.nome,itens:[
  {t:(s.anual?"✓ ":"")+"Levar para o próximo ano",forte:!!s.anual,fn:function(){plLigaAno(s)}},
  {t:"Renomear",fn:function(){pedeTexto("Renomear subárea",s.nome,function(t){plGrava(s.k,{nome:t.slice(0,40)},"Subárea salva")})}},{t:"Configurar",fn:function(){abreSub(s)}},{sep:true},
  {t:"Excluir",perigo:true,fn:function(){plExcluiSub(s)}}]}}

/* ---------- página da subárea ---------- */
function plSubPagina(pg,s){
  var h=el("section","plhero plsubh");
  if(s.anual){var tt=el("div","plano");tt.appendChild(plEstrela("plest"));tt.appendChild(el("span",null,String(plAno)));tt.appendChild(plEstrela("plest"));h.appendChild(tt)}
  defMenu(pg,function(){return menuAba(s.k)});
  var l=el("div","plsub-n");l.appendChild(plIcone(s.func));l.appendChild(el("h2",null,s.nome));
  var mb=plBtn("plx plsub-m","⋯",function(){var r=mb.getBoundingClientRect(),m=menuSub(s);abreMenuCtx(r.left,r.bottom+4,m.itens,m.titulo)},"Opções de "+s.nome);l.appendChild(mb);h.appendChild(l);pg.appendChild(h);
  ({lista:plSubLista,habitos:plSubHabitos,diario:plSubDiario,vision:plSubVision,livre:plSubLivre}[s.func]||plSubLivre)(pg,s);
}
/* campo de nome que salva ao sair ou com Enter */
function plCampoNome(cls,valor,rot,salva){
  var i=el("input",cls);i.value=valor;i.maxLength=60;i.setAttribute("aria-label",rot);
  i.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();i.blur()}else if(e.key==="Escape"){e.stopPropagation();i.value=valor;i.blur()}});
  i.addEventListener("change",function(){var t=i.value.trim();if(!t){i.value=valor;return}if(t!==valor)salva(t)});return i;
}
function plAdd(ph,fn){
  var f=el("form","pladd"),i=el("input");i.placeholder=ph;i.maxLength=200;i.setAttribute("aria-label",ph);var b=plBtn("btn sm","+",null,"Adicionar");b.type="submit";f.appendChild(i);f.appendChild(b);
  f.addEventListener("submit",function(e){e.preventDefault();var t=i.value.trim();if(!t)return;i.value="";i.blur();fn(t);var n=document.querySelector('#v-planner .pladd input[placeholder="'+ph+'"]');if(n&&!plCelular())n.focus()});return f;
}
function plItens(box,itens,grava){
  var ul=el("ul"),ix=itens.map(function(_,n){return n});
  itens.forEach(function(it,i){var li=el("li"),lb=el("label"),cb=el("input");cb.type="checkbox";cb.checked=!!it.ok;
    defMenu(li,function(){return {titulo:it.t,itens:[{t:it.ok?"Desmarcar":"Marcar",fn:function(){cb.click()}},{t:"Renomear",fn:function(){pedeTexto("Renomear item",it.t,function(t){var L=itens.slice();L[i]=Object.assign({},it,{t:t});grava(L)})}}].concat(mtMover(ix,i,function(o){grava(o.map(function(n){return itens[n]}))},true),[{sep:true},{t:"Remover",perigo:true,fn:function(){grava(itens.filter(function(_,n){return n!==i}))}}])}});
    cb.addEventListener("change",function(){var L=itens.slice();L[i]=Object.assign({},it,{ok:cb.checked});if(cb.checked)som("concluir");grava(L)});
    lb.appendChild(cb);lb.appendChild(el("span",it.ok?"ok":null,it.t));li.appendChild(lb);
    li.appendChild(plBtn("plx","×",function(){var L=itens.slice();L.splice(i,1);grava(L)},"Remover "+it.t));ul.appendChild(li)});
  box.appendChild(ul);
}

/* Lista: uma ou mais listas lado a lado */
function plSubLista(pg,s){
  var C=plSubConteudo(s),L=C.listas&&C.listas.length?C.listas:[{id:"l1",nome:"Minha lista",itens:[]}],w=el("div","plleit");
  var troca=function(i,p,msg){var A=plSubConteudo(s).listas,N=(A&&A.length?A:L).map(function(x){return x.id===L[i].id?Object.assign({},x,p):x});plSubGrava(s,{listas:N},msg)};
  L.forEach(function(l,i){var c=el("section","card plcard plchk"),h=el("div","head");
    defMenu(c,function(){return {titulo:l.nome,itens:[{t:"Renomear lista",fn:function(){pedeTexto("Renomear lista",l.nome,function(t){troca(i,{nome:t.slice(0,60)},"Lista salva")})}}].concat(mtMover(L.map(function(x){return x.id}),l.id,function(ids){plSubGrava(s,{listas:ids.map(function(q){return L.filter(function(x){return x.id===q})[0]})},"Ordem salva")}),L.length>1?[{t:"Excluir lista",perigo:true,fn:function(){plSubGrava(s,{listas:L.filter(function(x){return x.id!==l.id})});toast("Lista excluída",function(){plSubGrava(s,{listas:L})})}}]:[],[{sep:true}],menuSub(s).itens.map(function(x){return x.sep?x:Object.assign({},x,{t:x.t==="Renomear"?"Renomear subárea":x.t==="Excluir"?"Excluir subárea":x.t})}))}});h.appendChild(plCampoNome("pltit",l.nome,"Nome da lista",function(t){troca(i,{nome:t},"Lista salva")}));
    if(l.itens.length)h.appendChild(el("span","note",l.itens.filter(function(x){return x.ok}).length+"/"+l.itens.length));
    if(L.length>1)h.appendChild(plBtn("plx","×",function(){var N=L.slice();N.splice(i,1);plSubGrava(s,{listas:N});toast("Lista excluída",function(){plSubGrava(s,{listas:L})})},"Excluir a lista "+l.nome));
    c.appendChild(h);plItens(c,l.itens,function(I){troca(i,{itens:I})});c.appendChild(plAdd("Novo item em "+l.nome,function(t){troca(i,{itens:l.itens.concat([{t:t,ok:false}])},"Item salvo")}));w.appendChild(c)});
  pg.appendChild(w);
  var ac=el("div","pllin");ac.appendChild(plBtn("btn ghost","+ Nova lista",function(){plSubGrava(s,{listas:L.concat([{id:plNovoId("l"),nome:"Nova lista",itens:[]}])},"Lista criada")}));
  /* ano novo: dá para trazer o que ficou sem marcar */
  if(s.anual){var ant=plDocs[plSubDoc(s,plAno-1)],pend=ant?(ant.listas||[]).reduce(function(t,l){return t+l.itens.filter(function(x){return !x.ok}).length},0):0;
    if(pend&&!L.some(function(l){return l.itens.length}))ac.appendChild(plBtn("btn ghost","Trazer "+plural(pend,"item","itens")+" sem marcar de "+(plAno-1),function(){plSubGrava(s,{listas:ant.listas.map(function(l){return Object.assign({},l,{itens:l.itens.filter(function(x){return !x.ok})})})},"Itens trazidos")}))}
  pg.appendChild(ac);
}

/* mês em uso nas funções por dia: fica sempre dentro do ano em que a subárea está */
function plSubMesAtual(s){
  var n=nowMes();if(!plSubMes)plSubMes=n;
  if(plSubMes.slice(0,4)!==String(plAno))plSubMes=n.slice(0,4)===String(plAno)?n:plAno+"-01";
  return plSubMes;
}
function plNavMes(s){
  var k=plSubMesAtual(s),w=el("div","planosel plnavm"),vai=function(n){plSubMes=shift(k,n);plDiaSel=null;renderPlanner()};
  var a=plBtn("ic sm","‹",function(){vai(-1)},"Mês anterior"),b=plBtn("ic sm","›",function(){vai(1)},"Próximo mês");
  a.disabled=k<=plAno+"-01";b.disabled=k>=plAno+"-12";
  w.appendChild(a);w.appendChild(el("b",null,MESES[+k.slice(5)-1]));w.appendChild(b);return w;
}
/* Habit tracker: hábitos nas linhas, dias do mês nas colunas */
function plSubHabitos(pg,s){
  var H=plSubConteudo(s).habitos||[],k=plSubMesAtual(s),y=+k.slice(0,4),m=+k.slice(5)-1,n=plDim(y,m),id="subd-"+s.id+"-"+k,M=(plDocs[id]||{}).m||{},tI=isoD(today());
  var c=plCard("Hábitos",plNavMes(s));
  if(!H.length)c.appendChild(el("div","vazio","Nenhum hábito ainda."));
  else{
    var rol=el("div","plhab-rol"),g=el("div","plhab");g.style.setProperty("--n",n);
    g.appendChild(el("span","plhab-n"));for(var d=1;d<=n;d++){var iso0=plIso(y,m,d),hd=el("span","plhab-d"+(iso0===tI?" hoje":""));hd.appendChild(el("small",null,PL_SEM1[new Date(y,m,d).getDay()]));hd.appendChild(document.createTextNode(d));g.appendChild(hd)}g.appendChild(el("span","plhab-t","Total"));
    H.forEach(function(h,i){
      var nm=el("div","plhab-n");nm.appendChild(plCampoNome("plhab-i",h.nome,"Nome do hábito",function(t){plSubGrava(s,{habitos:(plSubConteudo(s).habitos||[]).map(function(x){return x.id===h.id?Object.assign({},x,{nome:t}):x})},"Hábito salvo")}));
      defMenu(nm,function(){return {titulo:h.nome,itens:[{t:"Renomear hábito",fn:function(){pedeTexto("Renomear hábito",h.nome,function(t){plSubGrava(s,{habitos:H.map(function(x){return x.id===h.id?Object.assign({},x,{nome:t.slice(0,60)}):x})},"Hábito salvo")})}}].concat(mtMover(H.map(function(x){return x.id}),h.id,function(ids){plSubGrava(s,{habitos:ids.map(function(q){return H.filter(function(x){return x.id===q})[0]})},"Ordem salva")},true),[{sep:true},{t:"Remover hábito",perigo:true,fn:function(){plSubGrava(s,{habitos:H.filter(function(x){return x.id!==h.id})});toast("Hábito removido",function(){plSubGrava(s,{habitos:H})})}}])}});
      nm.appendChild(plBtn("plx","×",function(){plSubGrava(s,{habitos:H.filter(function(x){return x.id!==h.id})});toast("Hábito removido",function(){plSubGrava(s,{habitos:H})})},"Remover "+h.nome));g.appendChild(nm);
      var F=M[h.id]||{},tot=0;
      for(var d=1;d<=n;d++)(function(d){var iso=plIso(y,m,d),on=!!F[d];if(on)tot++;
        var b=plBtn("plhab-c"+(on?" on":"")+(iso===tI?" hoje":""),on?"✓":"",function(){var N=Object.assign({},(plDocs[id]||{}).m||{}),f=Object.assign({},N[h.id]||{});if(f[d])delete f[d];else{f[d]=1;som("concluir")}N[h.id]=f;plGrava(id,{m:N})},h.nome+", dia "+d);
        b.setAttribute("aria-pressed",String(on));b.disabled=iso>tI;g.appendChild(b)})(d);
      g.appendChild(el("b","plhab-t",String(tot)));
    });
    rol.appendChild(g);c.appendChild(rol);c.appendChild(plBarraRol(rol,"Mover os dias para o lado"));
    var ch=s.id+k,alvo=plRolHab&&plRolHab.k===ch?plRolHab.x:null;rol.addEventListener("scroll",function(){if(rol.isConnected)plRolHab={k:ch,x:rol.scrollLeft}});
    setTimeout(function(){if(alvo!=null)rol.scrollLeft=alvo;else if(k===nowMes()){var hj=g.querySelector(".plhab-d.hoje");if(hj)rol.scrollLeft=Math.max(0,hj.offsetLeft-rol.clientWidth*.7)}},0);
  }
  c.appendChild(plAdd("Novo hábito",function(t){plSubGrava(s,{habitos:H.concat([{id:plNovoId("h"),nome:t}])},"Hábito criado")}));pg.appendChild(c);
}
var plRolHab=null;
/* barra sempre visível para mover uma área larga para o lado (arrastar com o mouse ou o dedo, ou setas do teclado). Some quando tudo cabe */
function plBarraRol(rol,rot){
  var r=el("input","plbarra");r.type="range";r.min=0;r.step=1;r.setAttribute("aria-label",rot);
  var mede=function(){if(!rol.isConnected)return;var m=rol.scrollWidth-rol.clientWidth;r.hidden=m<2;r.max=Math.max(1,m);r.value=rol.scrollLeft;r.style.setProperty("--pega",Math.max(56,Math.round(rol.clientWidth/rol.scrollWidth*rol.clientWidth))+"px")};
  r.addEventListener("input",function(){rol.scrollLeft=+r.value});rol.addEventListener("scroll",function(){r.value=rol.scrollLeft});
  new ResizeObserver(mede).observe(rol);setTimeout(mede,0);return r;
}

/* Diário: calendário do mês à esquerda (dias escritos em destaque) e o texto do dia à direita */
function plSubDiario(pg,s){
  var k=plSubMesAtual(s),y=+k.slice(0,4),m=+k.slice(5)-1,id="subd-"+s.id+"-"+k,D=(plDocs[id]||{}).dias||{},tI=isoD(today());
  if(!plDiaSel||plDiaSel.slice(0,7)!==k)plDiaSel=tI.slice(0,7)===k?tI:k+"-01";
  var w=el("div","pldiario"),c=plCard("Dias",plNavMes(s)),g=el("div","pldg");
  PL_SEM1.forEach(function(x){g.appendChild(el("span","plcal-h",x))});for(var i=0;i<new Date(y,m,1).getDay();i++)g.appendChild(el("span"));
  for(var d=1;d<=plDim(y,m);d++)(function(d){var iso=plIso(y,m,d),b=plBtn("pldg-d"+(D[d]?" tem":"")+(iso===plDiaSel?" sel":"")+(iso===tI?" hoje":""),String(d),function(){plDiaSel=iso;renderPlanner()},d+" de "+MESES[m]+(D[d]?", escrito":""));b.disabled=iso>tI;g.appendChild(b)})(d);
  c.appendChild(g);c.appendChild(el("p","note",plural(Object.keys(D).length,"dia escrito","dias escritos")+" em "+MESES[m].toLowerCase()));w.appendChild(c);
  var dd=+plDiaSel.slice(8),dt=pIso(plDiaSel),c2=plCard(["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"][dt.getDay()]+", "+dd+" de "+MESES[m].toLowerCase()),ta=el("textarea","pldtx");
  ta.value=D[dd]||"";ta.rows=11;ta.maxLength=8000;ta.placeholder="Como foi o seu dia?";ta.setAttribute("aria-label","Texto do dia "+dd);ta.disabled=plDiaSel>tI;
  /* salva ao sair do campo e também no botão; o botão não grava de novo o que já está salvo */
  var salvo=function(){return ((plDocs[id]||{}).dias||{})[dd]||""},gravou=false;
  var salva=function(){var N=Object.assign({},(plDocs[id]||{}).dias||{}),t=ta.value.trim();if(t===salvo())return false;if(t)N[dd]=t;else delete N[dd];plGrava(id,{dias:N},t?"Diário salvo":"Página apagada");return gravou=true};
  ta.addEventListener("change",salva);
  var bs=plBtn("btn pldsalva","✓ Salvar",function(){if(salva()||gravou){gravou=false;return}if(salvo())toast("Diário salvo");else ta.focus()},"Salvar o texto do dia "+dd);bs.disabled=ta.disabled;
  c2.appendChild(ta);c2.appendChild(bs);w.appendChild(c2);pg.appendChild(w);
}

/* imagem escolhida no aparelho, reduzida antes de guardar */
function plLeImagem(fn){
  var f=el("input");f.type="file";f.accept="image/*";
  f.addEventListener("change",function(){var a=f.files&&f.files[0];if(!a)return;var u=URL.createObjectURL(a),im=new Image();
    im.onload=function(){var e=Math.min(1,900/Math.max(im.width,im.height)),cv=document.createElement("canvas");cv.width=Math.max(1,Math.round(im.width*e));cv.height=Math.max(1,Math.round(im.height*e));var cx=cv.getContext("2d");cx.fillStyle="#fff";cx.fillRect(0,0,cv.width,cv.height);cx.drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(u);
      var q=.82,src=cv.toDataURL("image/jpeg",q);while(src.length>400000&&q>.3){q-=.15;src=cv.toDataURL("image/jpeg",q)}
      var id="subi-"+plNovoId("i");plGrava(id,{src:src});fn(id)};
    im.onerror=function(){URL.revokeObjectURL(u);toast("Não consegui abrir essa imagem","erro")};im.src=u});
  f.click();
}
function plImg(id,alt){var im=el("img","plimg"),d=plDocs[id];if(d&&/^data:image\//.test(d.src||""))im.src=d.src;im.alt=alt||"Imagem";im.draggable=false;return im}
/* Vision board: imagens com legenda e frases; segure para mudar de lugar */
function plSubVision(pg,s){
  var I=plSubConteudo(s).itens||[],grava=function(N,msg){plSubGrava(s,{itens:N},msg)};
  var ac=el("div","pllin");ac.appendChild(plBtn("btn","+ Imagem",function(){plLeImagem(function(id){grava((plSubConteudo(s).itens||[]).concat([{id:plNovoId("v"),img:id,leg:""}]),"Imagem salva")})}));
  ac.appendChild(plBtn("btn ghost","+ Frase",function(){grava(I.concat([{id:plNovoId("v"),txt:"Nova frase"}]),"Frase criada")}));pg.appendChild(ac);
  if(!I.length)pg.appendChild(el("div","vazio plvz","O seu quadro está vazio."));
  var w=el("div","plvis");
  I.forEach(function(it){var f=el("figure","plv"+(it.img?"":" frase"));f.dataset.k=it.id;
    var muda=function(p,msg){grava((plSubConteudo(s).itens||[]).map(function(x){return x.id===it.id?Object.assign({},x,p):x}),msg)};
    if(it.img){f.appendChild(plImg(it.img,it.leg));f.appendChild(plCampoLegenda(it.leg||"","Legenda",function(t){muda({leg:t},"Legenda salva")}))}
    else{var ta=el("textarea");ta.value=it.txt;ta.rows=3;ta.maxLength=200;ta.setAttribute("aria-label","Frase");ta.enterKeyHint="done";ta.addEventListener("keydown",function(e){if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();ta.blur()}});ta.addEventListener("change",function(){muda({txt:ta.value.trim()||it.txt},"Frase salva")});f.appendChild(ta)}
    defMenu(f,function(){return {titulo:it.img?it.leg||"Imagem":"Frase",itens:[it.img?{t:"Editar legenda",fn:function(){pedeTexto("Legenda",it.leg||"",function(t){muda({leg:t.slice(0,80)},"Legenda salva")})}}:{t:"Editar frase",fn:function(){ta.focus()}},it.img&&{t:"Trocar imagem",fn:function(){plLeImagem(function(id){muda({img:id},"Imagem salva")})}}].concat(mtMover(I.map(function(x){return x.id}),it.id,function(ids){grava(ids.map(function(q){return I.filter(function(x){return x.id===q})[0]}),"Ordem salva")}),[{sep:true},{t:"Remover do quadro",perigo:true,fn:function(){grava(I.filter(function(x){return x.id!==it.id}));toast("Removido do quadro",function(){grava(I)})}}])}});
    f.appendChild(plBtn("plx plv-x","×",function(){grava(I.filter(function(x){return x.id!==it.id}));toast("Removido do quadro",function(){grava(I)})},"Remover"));
    plSegura(f.firstChild,function(){return {lista:w,item:f,sel:".plv",fim:function(ks){grava(ks.map(function(k){return I.filter(function(x){return x.id===k})[0]}),"Ordem salva")}}});
    w.appendChild(f)});
  pg.appendChild(w);
}
function plCampoLegenda(v,ph,fn){var i=el("input","plleg-v");i.value=v;i.placeholder=ph;i.maxLength=80;i.setAttribute("aria-label",ph);i.addEventListener("keydown",function(e){if(e.key==="Enter")i.blur()});i.addEventListener("change",function(){fn(i.value.trim())});return i}
/* Livre: blocos de título, texto, checklist e imagem na ordem que quiser */
function plSubLivre(pg,s){
  var B=plSubConteudo(s).blocos||[],grava=function(N,msg){plSubGrava(s,{blocos:N},msg)},c=el("section","card plcard pllivre");
  if(!B.length)c.appendChild(el("div","vazio","Página em branco. Escolha o que adicionar."));
  B.forEach(function(b,i){var w=el("div","pllv pllv-"+b.tipo),muda=function(p,msg){grava((plSubConteudo(s).blocos||[]).map(function(x){return x.id===b.id?Object.assign({},x,p):x}),msg)};
    var co=el("div","pllv-c");
    if(b.tipo==="titulo")co.appendChild(plCampoNome("pltit",b.t,"Título",function(t){muda({t:t},"Título salvo")}));
    else if(b.tipo==="texto"){var ta=el("textarea","pldtx");ta.value=b.t||"";ta.placeholder="Escreva aqui";ta.maxLength=8000;ta.rows=Math.max(3,Math.min(14,Math.ceil((b.t||"").length/70)+(b.t||"").split("\n").length));ta.setAttribute("aria-label","Texto");ta.addEventListener("change",function(){muda({t:ta.value},"Texto salvo")});co.appendChild(ta)}
    else if(b.tipo==="check"){co.classList.add("plchk");plItens(co,b.itens||[],function(I){muda({itens:I})});co.appendChild(plAdd("Novo item "+(i+1),function(t){muda({itens:(b.itens||[]).concat([{t:t,ok:false}])},"Item salvo")}))}
    else if(b.tipo==="img")co.appendChild(plImg(b.img));
    w.appendChild(co);
    var ac=el("div","pllv-a"),mv=function(n){var N=B.slice();N.splice(i,1);N.splice(i+n,0,b);grava(N)};
    var up=plBtn("plx","↑",function(){mv(-1)},"Subir"),dn=plBtn("plx","↓",function(){mv(1)},"Descer");up.disabled=!i;dn.disabled=i===B.length-1;
    defMenu(w,function(){return {titulo:"Bloco",itens:[i>0&&{t:"Mover para cima",fn:function(){mv(-1)}},i<B.length-1&&{t:"Mover para baixo",fn:function(){mv(1)}},{t:"Duplicar bloco",fn:function(){var N=B.slice();N.splice(i+1,0,Object.assign({},b,{id:plNovoId("b")}));grava(N,"Bloco duplicado")}},{sep:true},{t:"Remover bloco",perigo:true,fn:function(){grava(B.filter(function(x){return x.id!==b.id}));toast("Bloco removido",function(){grava(B)})}}]}});
    ac.appendChild(up);ac.appendChild(dn);ac.appendChild(plBtn("plx","×",function(){var N=B.slice();N.splice(i,1);grava(N);toast("Bloco removido",function(){grava(B)})},"Remover bloco"));w.appendChild(ac);c.appendChild(w)});
  pg.appendChild(c);
  var l=el("div","pllin");[["+ Título",{tipo:"titulo",t:"Novo título"}],["+ Texto",{tipo:"texto",t:""}],["+ Checklist",{tipo:"check",itens:[]}]].forEach(function(x){l.appendChild(plBtn("btn ghost",x[0],function(){grava(B.concat([Object.assign({id:plNovoId("b")},x[1])]))}))});
  l.appendChild(plBtn("btn ghost","+ Imagem",function(){plLeImagem(function(id){grava((plSubConteudo(s).blocos||[]).concat([{id:plNovoId("b"),tipo:"img",img:id}]),"Imagem salva")})}));pg.appendChild(l);
}

/* ---------- seletor de cor com o espectro inteiro (RGB) ---------- */
function hexRgb(h){var n=parseInt(String(h).replace("#",""),16)||0;return [n>>16&255,n>>8&255,n&255]}
function rgbHex(r){return "#"+r.map(function(v){return ("0"+Math.max(0,Math.min(255,Math.round(v))).toString(16)).slice(-2)}).join("")}
function rgbHsv(r){var a=r.map(function(v){return v/255}),x=Math.max.apply(null,a),n=Math.min.apply(null,a),d=x-n,h=0;if(d){h=x===a[0]?((a[1]-a[2])/d+6)%6:x===a[1]?(a[2]-a[0])/d+2:(a[0]-a[1])/d+4}return [h*60,x?d/x:0,x]}
function hsvRgb(c){var f=function(n){var k=(n+c[0]/60)%6;return 255*(c[2]-c[2]*c[1]*Math.max(0,Math.min(k,4-k,1)))};return [f(5),f(3),f(1)]}
var corFim=null;
function abreCor(titulo,cor,fn){
  corFim=fn;$("corTit").textContent=titulo;var hsv=rgbHsv(hexRgb(cor)),area=$("corArea"),mt=$("corMat"),ini=cor;
  var pinta=function(de){var rgb=hsvRgb(hsv).map(Math.round),hx=rgbHex(rgb);area.style.setProperty("--mat","hsl("+hsv[0]+" 100% 50%)");$("corPto").style.left=hsv[1]*100+"%";$("corPto").style.top=(1-hsv[2])*100+"%";$("corPto").style.background=hx;$("corAntes").style.background=ini;$("corAgora").style.background=hx;
    if(de!=="mat")mt.value=hsv[0];if(de!=="rgb")["corR","corG","corB"].forEach(function(i,j){$(i).value=rgb[j]});if(de!=="hex")$("corHex").value=hx;$("ovCor").dataset.cor=hx};
  var usa=function(rgb,de){var n=rgbHsv(rgb);if(!n[1])n[0]=hsv[0];hsv=n;pinta(de)};
  var pt=function(e){var r=area.getBoundingClientRect();hsv[1]=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));hsv[2]=1-Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));pinta()};
  area.onpointerdown=function(e){area.setPointerCapture(e.pointerId);pt(e);area.onpointermove=pt};area.onpointerup=area.onpointercancel=function(){area.onpointermove=null};
  area.onkeydown=function(e){var q={ArrowLeft:[1,-.02],ArrowRight:[1,.02],ArrowUp:[2,.02],ArrowDown:[2,-.02]}[e.key];if(!q)return;e.preventDefault();hsv[q[0]]=Math.max(0,Math.min(1,hsv[q[0]]+q[1]));pinta()};
  mt.oninput=function(){hsv[0]=+mt.value;pinta("mat")};
  ["corR","corG","corB"].forEach(function(i){$(i).oninput=function(){usa(["corR","corG","corB"].map(function(j){return Math.max(0,Math.min(255,+$(j).value||0))}),"rgb")}});
  $("corHex").oninput=function(){var v=$("corHex").value.trim();if(/^#?[0-9a-f]{6}$/i.test(v))usa(hexRgb(v),"hex")};
  var sw=$("corSw");sw.textContent="";PL_CORES.concat(["#d9534f","#e88fb0","#4f7f5b","#3f6fa3","#6b4f9e","#a0714f","#3d3a45","#f4e3c1"]).forEach(function(c){var b=plBtn("sw",null,function(){usa(hexRgb(c))},"Cor "+c);b.style.background=c;sw.appendChild(b)});
  pinta();$("ovCor").hidden=false;area.focus();
}
function fechaCor(){$("ovCor").hidden=true;corFim=null}
$("cancCor").addEventListener("click",fechaCor);$("ovCor").addEventListener("click",function(e){if(e.target===$("ovCor"))fechaCor()});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("ovCor").hidden)fechaCor()});
$("corForm").addEventListener("submit",function(e){e.preventDefault();var f=corFim,c=$("ovCor").dataset.cor;fechaCor();if(f)f(c)});
