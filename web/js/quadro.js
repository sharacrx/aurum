/* Aurum · Quadro do cliente: mover etapas (botão ou arraste), cores e tags */
var extEst={},tagsCli={};
var CORES_TAG=["org","fin","inv","rec","accent","warn"];
function corTag(cid,nome){var L=tagsCli[cid]||[];var t=L.filter(function(x){return x.nome===nome})[0];return t&&CORES_TAG.indexOf(t.cor)>-1?t.cor:"accent"}
function aplicaEstados(L){
  return L.map(function(d){
    var x=Object.assign({},d);x.tags=(d.tags||[]).slice();
    if(d.cu){x.srcStatus=d.status;var e=extEst[d.id];
      if(e){if(e.status&&e.origem===d.status){x.status=e.status;x.manual=true}x.tags=(e.tags||[]).slice()}}
    if(x.tags.indexOf("Urgente")>-1)x.prioridade="urgente";
    return x;
  });
}
function moverDem(d,st){
  if(!db)return;if(d.status===st)return;if(st==="entregue")som("concluir");
  if(d.cu){var e=extEst[d.id]||{},o={status:st===d.srcStatus?"":st,origem:st===d.srcStatus?"":d.srcStatus,tags:e.tags||[]};
    extEst[d.id]=o;renderOrg();guard(db.doc("ext_estado/"+d.id).set(o)).catch(function(){});return}
  guard(db.doc("demandas/"+d.id).update({status:st})).catch(function(){});
}
var arrastaId=null;
function renderQuadro(c){
  var bd=$("oBoard");bd.textContent="";var L=allDem().filter(function(d){return d.clienteId===c.id}),porId={};L.forEach(function(d){porId[d.id]=d});
  ST.forEach(function(s,ix){
    var col=el("div","kcol k-"+s[0]),cs=L.filter(function(d){return (d.status||"a_fazer")===s[0]}).sort(porPrazo);
    col.setAttribute("aria-label","Etapa "+s[1]);
    var h3=el("h3",null,s[1]);h3.appendChild(el("span","lbl",String(cs.length)));col.appendChild(h3);
    if(!cs.length)col.appendChild(el("div","note","Nada aqui. Arraste uma demanda pra cá."));
    col.addEventListener("dragover",function(e){if(arrastaId){e.preventDefault();col.classList.add("alvo")}});
    col.addEventListener("dragleave",function(e){if(!col.contains(e.relatedTarget))col.classList.remove("alvo")});
    col.addEventListener("drop",function(e){e.preventDefault();col.classList.remove("alvo");var d=porId[arrastaId];arrastaId=null;if(d)moverDem(d,s[0])});
    cs.forEach(function(d){
      var card=el("div","dc");card.draggable=true;
      card.addEventListener("dragstart",function(e){arrastaId=d.id;card.classList.add("arrastando");try{e.dataTransfer.setData("text/plain",d.id);e.dataTransfer.effectAllowed="move"}catch(x){}});
      card.addEventListener("dragend",function(){card.classList.remove("arrastando");arrastaId=null;[].forEach.call(document.querySelectorAll(".kcol.alvo"),function(k){k.classList.remove("alvo")})});
      card.appendChild(demLinha(d,false));
      if(d.detalhes)card.appendChild(el("div","note",d.detalhes));
      var l2=el("div","linha2"),tb=el("button","tgb","+ Tags");tb.type="button";tb.setAttribute("aria-label","Editar tags de "+d.titulo);tb.addEventListener("click",function(){abreTags(d,c)});l2.appendChild(tb);
      if(d.manual){var vb=el("button","tgb","Voltar ao "+d.src);vb.type="button";vb.title="Desfaz a etapa escolhida aqui e volta a seguir o "+d.src;vb.addEventListener("click",function(){moverDem(d,d.srcStatus)});l2.appendChild(vb)}
      card.appendChild(l2);
      var ac=el("div","acts");
      if(ix>0){var v=el("button","btn ghost sm","‹ "+ST[ix-1][1]);v.type="button";v.setAttribute("aria-label","Mover "+d.titulo+" para "+ST[ix-1][1]);v.addEventListener("click",function(){moverDem(d,ST[ix-1][0])});ac.appendChild(v)}else ac.appendChild(el("span"));
      if(ix<3){var a=el("button","btn sm",ST[ix+1][1]+" ›");a.type="button";a.setAttribute("aria-label","Mover "+d.titulo+" para "+ST[ix+1][1]);a.addEventListener("click",function(){moverDem(d,ST[ix+1][0])});ac.appendChild(a)}
      card.appendChild(ac);col.appendChild(card)});
    bd.appendChild(col)});
}
/* tags */
var tgDem=null,tgCli=null,tgSel={},tgNovas=[];
function abreTags(d,c){
  tgDem=d;tgCli=c;tgSel={};(d.tags||[]).forEach(function(t){tgSel[t]=1});if(d.prioridade==="urgente"&&!d.cu)tgSel["Urgente"]=1;tgNovas=[];
  $("dt10").textContent="Tags · "+d.titulo;$("tgSub").textContent="Marque as tags desta demanda. “Urgente” vale pra todos os clientes; as outras são só de "+c.nome+".";
  $("err10").textContent="";$("tgNome").value="";listaTags();$("ov10").hidden=false;$("tgNome").focus();
}
function tagsDoCliente(){return [{nome:"Urgente",cor:"bad",fixa:true}].concat((tagsCli[tgCli.id]||[]).concat(tgNovas))}
function listaTags(){
  var box=$("tgList");box.textContent="";
  tagsDoCliente().forEach(function(t){
    var r=el("div","tgi"),lb=el("label"),cb=el("input");cb.type="checkbox";cb.checked=!!tgSel[t.nome];cb.addEventListener("change",function(){if(cb.checked)tgSel[t.nome]=1;else delete tgSel[t.nome]});
    lb.appendChild(cb);lb.appendChild(el("span","chip "+(t.fixa?"urg":"tg tg-"+t.cor),t.nome));r.appendChild(lb);
    if(!t.fixa){
      var ac=el("div","tga"),rn=el("button","btn ghost sm","Renomear"),ap=el("button","btn danger sm","Apagar");rn.type="button";ap.type="button";
      rn.setAttribute("aria-label","Renomear a tag "+t.nome);ap.setAttribute("aria-label","Apagar a tag "+t.nome);
      rn.addEventListener("click",function(){editaTag(r,t)});
      ap.addEventListener("click",function(){
        var n=usoTag(t.nome);
        if(!ap.dataset.sure){ap.dataset.sure="1";ap.textContent=n?"Apagar de "+n+(n===1?" demanda":" demandas")+"?":"Confirmar";return}
        apagaTag(t);
      });
      ac.appendChild(rn);ac.appendChild(ap);r.appendChild(ac);
    }
    box.appendChild(r);
  });
}
function usoTag(nome){return allDem().filter(function(d){return d.clienteId===tgCli.id&&(d.tags||[]).indexOf(nome)>-1}).length}
function editaTag(r,t){
  r.textContent="";var inp=el("input");inp.value=t.nome;inp.maxLength=24;inp.setAttribute("aria-label","Novo nome da tag");inp.className="tgren";
  var cor=el("select");CORES_TAG.forEach(function(k){var o=el("option",null,{org:"Rosa",fin:"Lavanda",inv:"Lima",rec:"Pêssego",accent:"Teal",warn:"Ocre"}[k]);o.value=k;cor.appendChild(o)});cor.value=t.cor||"accent";cor.setAttribute("aria-label","Cor da tag");
  var ok=el("button","btn sm","Ok"),cc=el("button","btn ghost sm","Cancelar");ok.type="button";cc.type="button";
  var w=el("div","tgedit");w.appendChild(inp);w.appendChild(cor);w.appendChild(ok);w.appendChild(cc);r.appendChild(w);inp.focus();inp.select();
  cc.addEventListener("click",listaTags);
  inp.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();ok.click()}if(e.key==="Escape"){e.stopPropagation();listaTags()}});
  ok.addEventListener("click",function(){
    var n=inp.value.trim();if(!n){$("err10").textContent="A tag precisa de um nome.";return}
    if(norm(n)==="urgente"||tagsDoCliente().some(function(x){return x!==t&&norm(x.nome)===norm(n)})){$("err10").textContent="Já existe uma tag com esse nome.";return}
    $("err10").textContent="";renomeiaTag(t,n,cor.value);
  });
}
function nasDemandas(fn){
  // aplica fn(listaDeTags) em todas as demandas do cliente que usam a tag; devolve lista de gravações
  var jobs=[];
  allDem().filter(function(d){return d.clienteId===tgCli.id}).forEach(function(d){
    var antes=(d.tags||[]),depois=fn(antes.slice());if(JSON.stringify(antes)===JSON.stringify(depois))return;
    if(d.cu){var e=extEst[d.id]||{};jobs.push(function(){return db.doc("ext_estado/"+d.id).set({status:e.status||"",origem:e.origem||"",tags:depois})})}
    else jobs.push(function(){return db.doc("demandas/"+d.id).update({tags:depois})});
  });
  return jobs;
}
function renomeiaTag(t,novo,cor){
  var ehNova=tgNovas.indexOf(t)>-1,velho=t.nome;
  if(tgSel[velho]){delete tgSel[velho];tgSel[novo]=1}
  if(ehNova){t.nome=novo;t.cor=cor;listaTags();return}
  if(!db)return;
  var lista=(tagsCli[tgCli.id]||[]).map(function(x){return x.nome===velho?{nome:novo,cor:cor}:x});
  var jobs=velho===novo?[]:nasDemandas(function(L){return L.map(function(x){return x===velho?novo:x})});
  guard(db.doc("tags_cliente/"+tgCli.id).set({tags:lista})).then(function(){tagsCli[tgCli.id]=lista;listaTags();return emSerie(jobs,5)}).catch(function(){});
}
function apagaTag(t){
  var nome=t.nome;delete tgSel[nome];
  var i=tgNovas.indexOf(t);if(i>-1){tgNovas.splice(i,1);listaTags();return}
  if(!db)return;
  var lista=(tagsCli[tgCli.id]||[]).filter(function(x){return x.nome!==nome});
  var jobs=nasDemandas(function(L){return L.filter(function(x){return x!==nome})});
  guard(db.doc("tags_cliente/"+tgCli.id).set({tags:lista})).then(function(){tagsCli[tgCli.id]=lista;listaTags();return emSerie(jobs,5)}).catch(function(){});
}
$("tgCriar").addEventListener("click",function(){
  var n=$("tgNome").value.trim();if(!n)return;
  if(tagsDoCliente().some(function(t){return norm(t.nome)===norm(n)})){$("err10").textContent="Já existe uma tag com esse nome.";return}
  tgNovas.push({nome:n,cor:$("tgCor").value});tgSel[n]=1;$("tgNome").value="";$("err10").textContent="";listaTags();
});
$("tgNome").addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();$("tgCriar").click()}});
function fechaTags(){$("ov10").hidden=true;tgDem=null}
$("canc10").addEventListener("click",fechaTags);
$("ov10").addEventListener("click",function(e){if(e.target===$("ov10"))fechaTags()});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("ov10").hidden)fechaTags()});
$("salvar10").addEventListener("click",function(){
  if(!db||!tgDem)return;var validos={};tagsDoCliente().forEach(function(t){validos[t.nome]=1});var d=tgDem,lista=Object.keys(tgSel).filter(function(k){return validos[k]}),ps=[];
  if(tgNovas.length)ps.push(db.doc("tags_cliente/"+tgCli.id).set({tags:(tagsCli[tgCli.id]||[]).concat(tgNovas)}));
  if(d.cu){var e=extEst[d.id]||{};ps.push(db.doc("ext_estado/"+d.id).set({status:e.status||"",origem:e.origem||"",tags:lista}))}
  else{var up={tags:lista};if(lista.indexOf("Urgente")>-1)up.prioridade="urgente";else if(d.prioridade==="urgente")up.prioridade="normal";ps.push(db.doc("demandas/"+d.id).update(up))}
  $("salvar10").disabled=true;
  guard(Promise.all(ps)).then(fechaTags).catch(function(){}).then(function(){$("salvar10").disabled=false});
});
