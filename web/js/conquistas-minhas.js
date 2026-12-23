/* Aurum · Painel de conquistas e conquistas criadas pela pessoa (v1.8)
   Dois jeitos de criar: sugerida pelo app (sorteada a partir do que já foi feito até hoje, e o app acompanha sozinho)
   ou manual (só o nome, e a pessoa marca quando conseguir).
   Cada uma é um documento "conquista-<id>" na coleção "planner" (assim já entra no backup e sincroniza uma a uma):
   nome (título), desc (o que é preciso fazer), modo ("app" | "mao"), criada, feita (data) e, nas do app, tipo, alvo, ref e ano. */
function cqMinhas(){return Object.keys(plDocs).filter(function(k){return k.indexOf("conquista-")===0&&plDocs[k].nome}).map(function(k){var d=plDocs[k];return Object.assign({},d,{id:k,minha:true,area:d.modo==="app"&&CQ_TIPOS[d.tipo]?CQ_TIPOS[d.tipo].area:"minha"})}).sort(function(a,b){return (b.criada||0)-(a.criada||0)})}
function cqTodas(){return cqMinhas().concat(CONQUISTAS)}
function cqDoAno(d,ano){return !!d.mes&&d.mes.slice(0,4)===String(ano)}
function cqProximo(v,L){return L.filter(function(x){return x>v})[0]||null}
function cqCima(v,p){return (Math.floor(v/p+1e-9)+1)*p}
function cqMil(v){return "R$ "+v.toLocaleString("pt-BR")}
/* maior sequência de meses fechados em que fn(mês) é verdade */
function cqSeguidos(fn){var M=mesesGam().filter(function(m){return m<nowMes()}),s=0,b=0;M.forEach(function(m,i){if(i&&M[i-1]!==shift(m,-1))s=0;s=fn(m)?s+1:0;b=Math.max(b,s)});return b}
/* maior sequência de dias de um hábito, atravessando os meses */
function cqDiasSeguidos(ref){
  var q=ref.split("/"),D=[];Object.keys(plDocs).forEach(function(k){if(k.indexOf("subd-"+q[0]+"-")!==0)return;var am=k.slice(-7).split("-"),F=((plDocs[k].m||{})[q[1]])||{};Object.keys(F).forEach(function(d){if(F[d])D.push(Math.round(Date.UTC(+am[0],+am[1]-1,+d)/864e5))})});
  D.sort(function(a,b){return a-b});var s=0,b=0;D.forEach(function(d,i){s=i&&D[i-1]===d-1?s+1:1;b=Math.max(b,s)});return b;
}
function cqMeta(id){return metas.filter(function(g){return g.id===id})[0]||null}
/* como o app mede cada tipo: v = quanto já foi feito; tx = como mostrar */
var CQ_TIPOS={
  livros:{area:"org",v:function(c){return (plListasLeitura(c.ano).filter(function(l){return l.id==="lidos"})[0].itens||[]).length},tx:function(v,a){return v+" de "+plural(a,"livro","livros")}},
  diario:{area:"org",v:function(c){var n=0;Object.keys(plDocs).forEach(function(k){if(/^subd-/.test(k)&&k.slice(-7,-3)===String(c.ano))n+=Object.keys(plDocs[k].dias||{}).length});return n},tx:function(v,a){return v+" de "+a+" páginas"}},
  pixels:{area:"org",v:function(c){return Object.keys((plDocs["ano-"+c.ano]||{}).pix||{}).length},tx:function(v,a){return v+" de "+a+" dias"}},
  habito:{area:"org",v:function(c){return cqDiasSeguidos(c.ref)},tx:function(v,a){return "melhor sequência: "+v+" de "+a+" dias"}},
  entregas:{area:"org",v:function(){return allDem().filter(function(d){return !comigo(d)}).length},tx:function(v,a){return v+" de "+a+" entregas"}},
  desejos:{area:"org",v:function(c){var L=itensDe(c.ref);return L.length?Math.floor(L.filter(comprado).length/L.length*100):0},tx:function(v,a){return v+"% de "+a+"%"}},
  carteira:{area:"inv",v:function(){return totalCarteira()},tx:function(v,a){return money(v)+" de "+money(a)}},
  aportes:{area:"inv",v:function(c){return sum(docs.filter(function(d){return cqDoAno(d,c.ano)&&d.tipo==="saida"&&d.categoria==="Investimento"&&isPago(d)}))},tx:function(v,a){return money(v)+" de "+money(a)}},
  meta:{area:"inv",v:function(c){var g=cqMeta(c.ref);if(!g||!(g.alvo>0))return 0;var x=metaAtivo(g);return Math.floor((x?saldoHoje(x):totalCarteira())/g.alvo*100)},tx:function(v,a){return v+"% de "+a+"%"}},
  emdia:{area:"fin",v:function(){return cqSeguidos(function(m){return habitos(m)[0].ok})},tx:function(v,a){return v+" de "+a+" meses"}},
  lucro:{area:"fin",v:function(){return cqSeguidos(function(m){var c=calc(m);return c.n&&c.sobra>0})},tx:function(v,a){return v+" de "+a+" meses"}},
  clientes:{area:"fin",v:function(c){var o={};docs.forEach(function(d){if(cqDoAno(d,c.ano)&&ehReceita(d)&&isPago(d))o[clienteDe(d)]=1});return Object.keys(o).length},tx:function(v,a){return v+" de "+plural(a,"cliente","clientes")}}
};
function cqProg(c){var t=c.modo==="app"&&CQ_TIPOS[c.tipo];if(!t||!(c.alvo>0))return null;var v=t.v(c);return {v:v,ok:v>=c.alvo-0.005,pct:Math.max(0,Math.min(1,v/c.alvo)),tx:t.tx(v,c.alvo)}}

/* títulos das sugeridas: a explicação fica na descrição */
var CQ_TITULOS={
  livros:["Devorando páginas","Traça de biblioteca","Só mais um capítulo"],diario:["Querido diário","Memórias em construção","Tinta que não acaba"],
  pixels:["Arco-íris de emoções","Coração em alta definição","Um pixel por vez"],habito:["Embalo bom","Ninguém me segura","No piloto automático","Um dia de cada vez","Rotina de respeito","Corrente inquebrável","Já virou costume","Constância é meu charme"],
  entregas:["Entrega relâmpago","Cliente feliz, eu também","Prazo é meu sobrenome"],desejos:["Caça ao tesouro","Carrinho com propósito","Lista riscada"],
  carteira:["Montanha de moedas","Cofre com vista","Próximo degrau"],aportes:["Chuva de aportes","Regando o futuro","Presente para mim"],
  meta:["Rumo ao topo","Foguete sem ré","Falta só um pouquinho"],emdia:["Boletos sob controle","Agenda sem susto","Nada escapa"],
  lucro:["Maré azul","Verão no caixa","Onda boa"],clientes:["Agenda disputada","Portfólio na boca do povo","Fila na porta"]
};
/* o primeiro título do assunto que ainda não está em uso; se todos já foram, volta ao começo da lista */
function cqTitulo(tipo,L){var T=CQ_TITULOS[tipo],us=cqMinhas().concat(L).map(function(c){return c.nome});return T.filter(function(t){return us.indexOf(t)<0})[0]||T[L.length%T.length]}

/* ===== sugestões: olham o que já foi feito e propõem o próximo passo ===== */
function cqIdeias(){
  var hj=today(),a0=hj.getFullYear(),fim=hj.getMonth()===11,ano=fim?a0+1:a0,L=[],resta=Math.round((new Date(a0,11,31)-new Date(a0,hj.getMonth(),hj.getDate()))/864e5);
  var v=function(tipo,p){return CQ_TIPOS[tipo].v(Object.assign({ano:a0},p))},poe=function(tipo,alvo,desc,pq,p){if(alvo)L.push(Object.assign({tipo:tipo,alvo:alvo,nome:cqTitulo(tipo,L),desc:desc,pq:pq},p))};
  /* em dezembro as metas "do ano" já são para o ano que vem, com base no que foi feito neste */
  var n=v("livros"),al=n?Math.max(n+2,Math.ceil(n*1.25)):3;poe("livros",al,"Ler "+al+" livros em "+ano,n?"Você leu "+plural(n,"livro","livros")+" em "+a0:"Nenhum livro registrado em "+a0,{ano:ano});
  if(plSubs().some(function(s){return s.func==="diario"&&plSubNoAno(s,ano)})){n=v("diario");al=cqProximo(n,[10,30,60,100,200,300]);if(fim||al<=n+resta+1)poe("diario",al,"Escrever "+al+" páginas de diário em "+ano,"Você escreveu "+plural(n,"página","páginas")+" em "+a0,{ano:ano})}
  n=v("pixels");al=cqProximo(fim?Math.min(n,364):n,[30,100,200,300,330,350,365]);if(al&&(fim||al<=n+resta+1))poe("pixels",al,"Registrar o sentimento de "+al+" dias em "+ano,"Você registrou "+plural(n,"dia","dias")+" em "+a0,{ano:ano});
  plSubs().forEach(function(s){if(s.func!=="habitos"||!plSubNoAno(s,a0))return;((plDocs[plSubDoc(s,a0)]||{}).habitos||[]).forEach(function(h){var r=s.id+"/"+h.id,b=v("habito",{ref:r}),x=cqProximo(b,[7,14,21,30,60,100]);if(h.nome)poe("habito",x,h.nome+" por "+x+" dias seguidos",b?"Sua melhor sequência é de "+plural(b,"dia","dias"):"Este hábito ainda não foi marcado",{ref:r})})});
  n=v("entregas");if(n){al=cqCima(n,n<100?25:50);if(al===50)al=75;poe("entregas",al,"Chegar a "+al+" entregas feitas","Você já fez "+plural(n,"entrega","entregas"))}
  listasDes().forEach(function(l){if(!itensDe(l.id).length)return;var b=v("desejos",{ref:l.id}),x=cqProximo(b,[25,50,75,100]);poe("desejos",x,x===100?"Completar a lista "+l.nome:"Comprar "+x+"% da lista "+l.nome,"Você já comprou "+b+"%",{ref:l.id})});
  n=v("carteira");if(n>0){var p=n<50000?5000:n<200000?10000:50000;al=cqCima(n,p);if(al===10000||al===50000)al+=p;poe("carteira",al,"Chegar a "+cqMil(al)+" investidos","Sua carteira tem "+money(n)+" hoje")}
  n=v("aportes");if(n>0){al=Math.ceil(n*1.1/500)*500;poe("aportes",al,"Investir "+cqMil(al)+" em "+ano,"Você investiu "+money(n)+" em "+a0,{ano:ano})}
  metas.forEach(function(g){var b=v("meta",{ref:g.id}),x=cqProximo(b,[25,50,75,100]);poe("meta",x,x===100?"Concluir a meta "+g.nome:"Chegar a "+x+"% da meta "+g.nome,"Você está em "+b+"%",{ref:g.id})});
  n=v("emdia");poe("emdia",cqProximo(n,[2,3,6,12]),"Contas em dia por "+cqProximo(n,[2,3,6,12])+" meses seguidos","Sua melhor sequência é de "+plural(n,"mês","meses"));
  n=v("lucro");poe("lucro",cqProximo(n,[6,9,12,24]),"Lucro positivo por "+cqProximo(n,[6,9,12,24])+" meses seguidos","Sua melhor sequência é de "+plural(n,"mês","meses"));
  n=v("clientes");if(n){al=n+(n<5?1:2);poe("clientes",al,"Receber de "+al+" clientes diferentes em "+ano,"Você recebeu de "+plural(n,"cliente","clientes")+" em "+a0,{ano:ano})}
  var M=cqMinhas();return L.filter(function(x){return !M.some(function(c){return (c.desc||c.nome)===x.desc||(!c.feita&&c.tipo===x.tipo&&(c.ref||"")===(x.ref||""))})});
}
/* sorteia 3 de assuntos diferentes e evita repetir as que acabaram de aparecer */
var cqVez=[];
function cqSorteia(){
  var ant=cqVez.map(function(x){return x.desc}),T=cqIdeias().map(function(x){return {x:x,o:Math.random()+(ant.indexOf(x.desc)>-1?2:0)}}).sort(function(a,b){return a.o-b.o}).map(function(y){return y.x}),us={},R=[],resto=[];
  T.forEach(function(x){if(R.length<3&&!us[x.tipo]){us[x.tipo]=1;R.push(x)}else resto.push(x)});cqVez=R.concat(resto.slice(0,3-R.length));
}

/* ===== gravar, marcar e excluir ===== */
function cqAtualiza(){renderGam();cqPinta()}
function cqCria(o){plGrava("conquista-"+plNovoId("q"),Object.assign({criada:Date.now(),feita:""},o),"Conquista criada");cqAtualiza()}
function cqMarca(c){
  plGrava(c.id,{feita:isoHoje()});cqAtualiza();if(gamOn("gamEstrelas"))celebra("Conquista: "+c.nome+"! +10 estrelas",c.id);
  toast("Conquista liberada",function(){plGrava(c.id,{feita:""});cqAtualiza()});
}
function cqExclui(c){var g=plDocs[c.id];plApaga([c.id]);cqAtualiza();toast("Conquista excluída",function(){plDocs[c.id]=g;if(db)db.doc("planner/"+c.id).set(g).catch(function(){});cqAtualiza()})}
/* as do app são conferidas sozinhas, junto com as outras conquistas */
function cqConfere(festa){
  if(!plLido)return;var N=cqMinhas().filter(function(c){if(c.feita)return false;var p=cqProg(c);return p&&p.ok});if(!N.length)return;
  N.forEach(function(c){plGrava(c.id,{feita:isoHoje()})});if(festa&&gamOn("gamEstrelas"))celebra("Conquista: "+N[0].nome+"! +"+(N.length*10)+" estrelas",N[0].id);cqAtualiza();
}
/* chegou dado novo do Planner (deste ou do outro aparelho) */
var cqAssin="";
function cqPlannerMudou(){var a=JSON.stringify(cqMinhas());if(a!==cqAssin){cqAssin=a;renderGam()}if(!$("ovCnq").hidden)cqPinta();clearTimeout(gamConfTm);gamConfTm=setTimeout(confereConquistas,1500)}

/* ===== painel ===== */
var cqModo="app",cqEd=null;
function cqBtn(cls,tx,fn,rot){var b=el("button",cls,tx);b.type="button";if(rot)b.setAttribute("aria-label",rot);b.addEventListener("click",fn);return b}
function cqLinha(c){
  var ok=conqLiberada(c),r=el("li","cql"+(ok?" ok":"")),ic=el("span","cnqi"),t=el("div","cqt"),p=!ok&&c.minha?cqProg(c):null;
  if(ok)ic.appendChild(estrelaSvg());else ic.textContent="?";r.dataset.cnq=c.id;r.appendChild(ic);t.appendChild(cqBtn("cqnm",c.nome,function(){}));
  if(ok)t.appendChild(el("span","note",brD(conqData(c))));
  else if(p){var g=el("div","gbar"),i=el("i");i.style.width=p.pct*100+"%";g.appendChild(i);t.appendChild(g);t.appendChild(el("span","note",p.tx))}
  r.appendChild(t);
  if(c.minha){var ac=el("div","cqa");defMenu(r,function(){return {titulo:c.nome,itens:[!ok&&c.modo==="mao"&&{t:"Consegui!",fn:function(){cqMarca(c)}},c.modo==="mao"&&{t:"Editar",fn:function(){cqAbreNova("mao",c)}},c.modo!=="mao"&&{t:"Renomear",fn:function(){pedeTexto("Renomear conquista",c.nome,function(t){plGrava(c.id,{nome:t.slice(0,50)},"Conquista salva");cqAtualiza()})}},{sep:true},{t:"Excluir",perigo:true,fn:function(){cqExclui(c)}}]}});
    if(!ok&&c.modo==="mao"){ac.appendChild(cqBtn("plok","✓",function(){cqMarca(c)},"Consegui: "+c.nome));ac.appendChild(cqBtn("plx","✎",function(){cqAbreNova("mao",c)},"Editar "+c.nome))}
    ac.appendChild(cqBtn("plx","×",function(){cqExclui(c)},"Excluir "+c.nome));r.appendChild(ac)}
  return r;
}
function cqPinta(){
  if($("ovCnq").hidden)return;
  var T=cqTodas(),lib=T.filter(conqLiberada).sort(function(a,b){return String(conqData(b)).localeCompare(String(conqData(a)))}),min=T.filter(function(c){return c.minha&&!conqLiberada(c)}),fal=T.filter(function(c){return !c.minha&&!conqLiberada(c)});
  $("cqN").textContent=lib.length+" de "+T.length+" liberadas · ★ "+lib.length*10+" estrelas";$("cqB").style.width=(T.length?lib.length/T.length*100:0)+"%";
  var b=$("cqL");b.textContent="";[["Criadas por mim",min],["Liberadas",lib],["A conquistar",fal]].forEach(function(x){if(!x[1].length)return;b.appendChild(el("h3","cfh",x[0]));var u=el("ul","cqu");x[1].forEach(function(c){u.appendChild(cqLinha(c))});b.appendChild(u)});
}
function cqPintaNova(){
  var ap=cqModo==="app";$("cqApp").setAttribute("aria-pressed",ap);$("cqMao").setAttribute("aria-pressed",!ap);$("cqSug").hidden=!ap;$("cqForm").hidden=ap;if(!ap)return;
  var u=$("cqSugL");u.textContent="";if(!cqVez.length)u.appendChild(el("li","vazio","Nenhuma sugestão nova por enquanto."));
  cqVez.forEach(function(x){var r=el("li","cql"),t=el("div","cqt");t.appendChild(el("b",null,x.nome));t.appendChild(el("span",null,x.desc));t.appendChild(el("span","note",x.pq));r.appendChild(t);
    r.appendChild(cqBtn("btn sm","Adicionar",function(){var o=Object.assign({modo:"app"},x);delete o.pq;cqCria(o);cqSorteia();cqPintaNova();$("cqOutras").focus()},"Adicionar: "+x.desc));u.appendChild(r)});
}
function cqAbreNova(modo,c){cqModo=modo;cqEd=c||null;$("cqNova").hidden=false;$("cqMais").hidden=true;$("cqNome").value=c?c.nome:"";$("cqDesc").value=c?c.desc||"":"";$("cqErr").textContent="";if(modo==="app")cqSorteia();cqPintaNova();if(modo==="mao")$("cqNome").focus();else $("cqApp").focus();$("cqNova").scrollIntoView({block:"nearest"})}
function cqFechaNova(){$("cqNova").hidden=true;$("cqMais").hidden=false;cqEd=null}
function abreConquistas(){cqFechaNova();$("ovCnq").hidden=false;cqPinta();$("ovCnq").querySelector(".dlg").scrollTop=0;$("cqMais").focus()}
function fechaConquistas(){fechaEscudo();$("ovCnq").hidden=true}
["gCnqV","iCnqV"].forEach(function(k){$(k).addEventListener("click",abreConquistas)});
$("cancCnq").addEventListener("click",fechaConquistas);
$("ovCnq").addEventListener("click",function(e){if(e.target===$("ovCnq"))fechaConquistas()});
$("cqMais").addEventListener("click",function(){cqAbreNova("app")});
$("cqFecha").addEventListener("click",function(){cqFechaNova();$("cqMais").focus()});
$("cqApp").addEventListener("click",function(){cqAbreNova("app")});
$("cqMao").addEventListener("click",function(){cqAbreNova("mao")});
$("cqOutras").addEventListener("click",function(){cqSorteia();cqPintaNova()});
$("cqForm").addEventListener("submit",function(e){
  e.preventDefault();var n=$("cqNome").value.trim(),ds=$("cqDesc").value.trim(),c=cqEd;if(!n){$("cqErr").textContent="Escreva o título.";$("cqNome").focus();return}
  if(c){plGrava(c.id,{nome:n,desc:ds},"Conquista salva");cqAtualiza()}else cqCria({nome:n,desc:ds,modo:"mao"});cqFechaNova();$("cqMais").focus();
});
