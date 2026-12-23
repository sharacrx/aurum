"""Testes da v1.8.0: subáreas do Planner, leitura e investimentos por ano, imóvel quitado, menu do botão direito,
conquistas com escudo e listas lado a lado. Usam os dados de exemplo de falsos/v18-dados.json e o relógio parado
em 23/12/2026, para o resultado não depender do dia. Sozinhos: python3 testes/v18.py (depois de build --teste)."""
import base64,datetime,json,os
DADOS=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'falsos','v18-dados.json'),encoding='utf-8').read()

def abre(b,URL,**k):
    o=dict(viewport={'width':1440,'height':900},locale='pt-BR',timezone_id='America/Recife');o.update(k)
    c=b.new_context(**o);pg=c.new_page();er=[];pg.on('pageerror',lambda e:er.append(str(e)))
    pg.clock.install(time=datetime.datetime(2026,12,23,18,0,tzinfo=datetime.timezone.utc))
    pg.route('https://api.bcb.gov.br/**',lambda r:r.abort())
    # só na primeira abertura: recarregar a página precisa manter o que o teste gravou
    pg.add_init_script("if(!localStorage.getItem('v18')){localStorage.setItem('teste-firestore',"+json.dumps(DADOS)+");localStorage.setItem('teste-logado','1');localStorage.setItem('v18','1')}")
    pg.goto(URL);pg.wait_for_timeout(2300);return c,pg,er

def planner(b,URL,ok):
    # nomes e cores dos sentimentos, leitura por ano, subáreas, balões, evolução de obra e previsão
    c,pg,er=abre(b,URL);ev=pg.evaluate;w=pg.wait_for_timeout
    ev("location.hash='planner'");w(400);ev("plPag='pixels';renderPlanner()")
    I=pg.locator('.plleg-i input');nomes=lambda:ev("plHumores().map(h=>h.nome).join()")
    I.nth(0).click();pg.keyboard.press('Control+A');pg.keyboard.type('Radiante');I.nth(1).click();w(300);pg.keyboard.press('Control+A');pg.keyboard.type('Sere')
    ev("db.doc('config/planner').set({ordem:['pixels'],humores:PL_HUMORES})");w(300);pg.keyboard.type('na');pg.keyboard.press('Tab');w(400)
    ok(nomes().startswith('Radiante,Serena,Produtiva'),'dois nomes seguidos + aparelho com cópia antiga no meio: '+nomes())
    pg.reload();w(2300);ev("plPag='pixels';renderPlanner()");ok(nomes().startswith('Radiante,Serena'),'nomes continuam depois de reabrir')
    pg.locator('.plleg-e').first.click();pg.fill('#corHex','#12ab9f');pg.click('#corForm [type=submit]');w(200);ok(ev("plHumores()[0].cor")=='#12ab9f','cor RGB livre salva')
    ev("plPag='leitura';plAno=2027;renderPlanner()");w(200);ok('Tudo é rio' not in pg.inner_text('.plleit'),'2027 começa sem os livros de 2026')
    pg.locator('.pllista .pladd input').nth(2).fill('Livro 27');pg.keyboard.press('Enter');w(200);ev("plAno=2026;renderPlanner()");t=pg.inner_text('.plleit');ok('Livro 27' not in t and 'Tudo é rio' in t,'2026 mantém só os seus')
    pg.locator('.pllista-t').nth(1).click(button='right');w(100);pg.get_by_role('menuitem',name='Copiar para 2027').click();w(200);ev("plAno=2027;renderPlanner()");t=pg.inner_text('.plleit');ok('Livro 27' in t and 'Tudo é rio' in t,'copiar para 2027 junta sem apagar')
    ev("plAno=2026;renderPlanner()")
    pg.click('.plaba-n');pg.fill('#subNome','Teste livre');pg.locator('.plfun').nth(4).click();pg.click('#subForm [type=submit]');w(200)
    ok(pg.is_visible('.pllivre') and not pg.is_visible('.pltopo .planosel'),'subárea livre criada, sem ano')
    pg.click('text="+ Texto"');w(100);pg.fill('.pllv textarea','Oi 2026');pg.keyboard.press('Tab');w(200)
    ev("plAno=2027;renderPlanner()");ok(pg.locator('.plaba',has_text='Teste livre').count()==0,'sem a opção, não aparece em 2027');ev("plAno=2026;plPag=plSubs().find(s=>s.nome==='Teste livre').k;renderPlanner()");w(100)
    pg.locator('.plaba',has_text='Teste livre').click(button='right');w(100);pg.get_by_role('menuitem',name='Levar para o próximo ano').click();w(200)
    ok(pg.is_visible('.plsubh .plano') and pg.locator('.pllv textarea').input_value()=='Oi 2026','com a opção, aparece o ano e o conteúdo fica em 2026')
    pg.click('#plBox [aria-label="Próximo ano"]');w(200);ok('2027' in pg.inner_text('.plsubh') and pg.locator('.pllv').count()==0,'2027 é uma página nova')
    ev("plPag='sub-hab';renderPlanner()");w(100);ok(pg.locator('.plhab-i').count()==4 and pg.locator('.plhab-c.on').count()==0,'hábitos vão para 2027 sem marcas')
    ev("plAno=2026;renderPlanner()");w(100);n=pg.locator('.plhab-c.on').count();pg.locator('.plhab-c.hoje').first.click();w(150);ok(pg.locator('.plhab-c.on').count()==n+1,'marca hábito de hoje')
    ok(pg.inner_text('.plnavm b')=='Dezembro' and pg.is_disabled('.plnavm [aria-label="Próximo mês"]'),'hábitos: só o mês, sem sair do ano')
    ev("plPag='sub-dia';renderPlanner()");ok(pg.inner_text('.plnavm b')=='Dezembro','diário: só o mês')
    ev("window.__t=[];var _to=toast;toast=function(){__t.push(arguments[0]);return _to.apply(this,arguments)};0")
    B=pg.locator('.pldsalva');G=lambda:ev("plDocs['subd-dia-2026-12'].dias[23]");X=lambda:ev("__t.splice(0).join()")
    pg.locator('.pldg-d.hoje').click();w(150);pg.locator('.pldiario .pldtx').click();pg.keyboard.type('Texto de hoje');B.click();w(300);t=X();ok(G()=='Texto de hoje' and t=='Diário salvo','diário: botão salva e avisa uma vez: '+t)
    ok(pg.locator('.pldtx').input_value()=='Texto de hoje' and 'tem' in pg.locator('.pldg-d.hoje').get_attribute('class'),'texto fica e o dia é marcado')
    B.click();w(200);t=X();ok(t=='Diário salvo','de novo, sem mudança, só avisa: '+t)
    pg.locator('.pldtx').click();pg.keyboard.press('Control+End');pg.keyboard.type('!');pg.locator('.pldg-d',has_text='20').click();w(300);t=X();ok(G()=='Texto de hoje!' and t=='Diário salvo','trocar de dia sem clicar também salva')
    pg.locator('.pldg-d.hoje').click();w(150);pg.locator('.pldtx').fill('');B.click();w(300);t=X();ok(not G() and t=='Página apagada','apagar o texto e salvar: '+t)
    B.click();w(150);ok(X()=='' and ev("document.activeElement.className")=='pldtx','vazio leva o cursor ao texto');ev('document.activeElement.blur()');w(100)
    ev("plPag='sub-vis';renderPlanner()");w(100)
    X();q=lambda:pg.locator('.plv textarea').first;q().click();pg.keyboard.press('Control+A');pg.keyboard.type('Viver de arte');pg.keyboard.press('Enter');w(300);t=X()
    ok(q().input_value()=='Viver de arte' and t=='Frase salva' and ev("document.activeElement.tagName")!='TEXTAREA','vision: Enter salva a frase: '+t)
    q().click();pg.keyboard.press('Control+End');pg.keyboard.press('Shift+Enter');pg.keyboard.type('todo dia');pg.keyboard.press('Enter');w(300);ok(q().input_value()=='Viver de arte\ntodo dia','Shift+Enter pula linha')
    X();L=pg.locator('.plv .plleg-v').first;L.click();pg.keyboard.press('Control+A');pg.keyboard.type('Praia');pg.keyboard.press('Enter');w(300);t=X();ok(L.input_value()=='Praia' and t=='Legenda salva','Enter salva a legenda: '+t)
    IMG=ev("(()=>{var c=document.createElement('canvas');c.width=2400;c.height=1600;var x=c.getContext('2d');x.fillStyle='#5a8cc8';x.fillRect(0,0,2400,1600);return c.toDataURL('image/png').split(',')[1]})()")
    with pg.expect_file_chooser() as fc:pg.click('text="+ Imagem"')
    fc.value.set_files({'name':'t.png','mimeType':'image/png','buffer':base64.b64decode(IMG)});w(900);ok(pg.locator('.plv img').count()==4 and ev("[...document.querySelectorAll('.plv img')].every(i=>i.naturalWidth>0&&i.naturalWidth<=900)"),'imagem do aparelho entra reduzida')
    ev("plPag='sub-via';renderPlanner()");w(100);pg.locator('.plaba',has_text='Mala da praia').click(button='right');w(100);pg.get_by_role('menuitem',name='Excluir').click();w(200);ok(ev("plPag")=='abertura','exclui');pg.click('#toastU');w(300);ok('Protetor' in pg.inner_text('#plBox'),'desfazer traz de volta')
    for f in ("toast('a')","toast('b','erro')","toast('c',function(){})"):
        ev(f);w(3700);a=ev("$('toast').hidden");w(1000);ok(not a and ev("$('toast').hidden"),'balão some em 4 s: '+f)
    ev("location.hash='financiamento'");w(300);pg.click('#cxEd');pg.click('#cxEdObra');w(200);pg.click('#cancCx');ok(not pg.is_visible('#cx-obra') and 'Evolução de obra' not in pg.inner_text('#fCaixa'),'evolução de obra sai');ok(ev("docs.filter(d=>d.grupo==='obra').length")==9 and ev("cfg.valorImovel")==215000,'lançamentos e contrato intactos')
    vis=lambda:pg.is_visible('#cx-obra')
    pg.click('#fAnoN');w(100);ok(not vis() and ev("getComputedStyle($('fCxAm')).display")!='none','2027 sem obra, direto no financiamento')
    pg.click('#fv-all');w(100);ok(vis(),'Tudo mantém o histórico');pg.click('#fv-ano')
    pg.click('#cxEd');pg.click('#cxEdObra');w(150);pg.click('#cxEdObra');w(150);pg.click('#cancCx');a=vis();pg.click('#fAnoP');w(100);ok(vis() and not a,'remover em 2027 não mexe em 2026')
    pg.click('#cx-obra');pg.click('#addPagFin');pg.fill('#cxVal','100');pg.fill('#cxData','2027-03-01');pg.click('#salvar7');w(150);ok('2027 em diante' in pg.inner_text('#err7'),'não deixa lançar obra em ano removido');pg.click('#canc7')
    pg.reload();w(2300);ev("location.hash='financiamento'");w(200);pg.click('#fAnoN');w(100);ok(not vis(),'continua depois de reabrir');pg.click('#cxEd');pg.click('#cxEdObra');w(150);pg.click('#cancCx');ok(vis(),'e pode voltar')
    ev("location.hash='investimentos'");w(200);ev("invModo='ano';invPerAno=2026;renderInvPer()");ok(pg.is_visible('.iev.tot'),'evolução de cada investimento')
    ev("invPerAno=2028;renderInvPer()");a=ev("document.querySelector('#iPer .val').textContent");pg.check('#iRitmo');w(200);b2=ev("document.querySelector('#iPer .val').textContent");ok(a!=b2,'ritmo muda a previsão '+a+' → '+b2)
    ok(not er,'v18 planner: sem erros de código '+str(er[:3]))
    c.close()

def conquistas(b,URL,ok):
    # painel do troféu, sugestões, conquistas próprias e escudo
    c,pg,er=abre(b,URL);ev=pg.evaluate;w=pg.wait_for_timeout
    ev("location.hash='inicio'");w(400);ok(pg.is_visible('#gCnqV'),'troféu no Início')
    e0=ev('estrelas().e');pg.click('#gCnqV');w(200);ok(pg.is_visible('#ovCnq') and pg.locator('#cqL .cql').count()==18,'painel mostra todas: '+pg.inner_text('#cqN'))
    I=ev('cqIdeias()');
    ok(len(I)>=8 and all(ev('x=>{var p=cqProg(Object.assign({modo:"app"},x));return p&&!p.ok}',x) for x in I),'toda sugestão tem medida e ainda não foi cumprida')
    pg.click('#cqMais');w(150);N=lambda:pg.locator('#cqSugL .cqt b').all_inner_texts();a=N();pg.click('#cqOutras');b2=N();ok(len(a)==3 and not set(a)&set(b2),'sorteia 3 e troca as 3')
    r=ev("""()=>{var ruim=0;for(var i=0;i<300;i++){var a=cqVez.map(x=>x.desc);cqSorteia();var t=cqVez.map(x=>x.nome);if(cqVez.length!==3||new Set(t).size!==3||cqVez.some(x=>a.includes(x.desc)))ruim++}cqPintaNova();return ruim}""");b2=N()
    ok(r==0,'300 sorteios: sempre 3, sem repetir as anteriores nem o título (%d ruins)'%r)
    n=ev("""()=>{var I=cqIdeias();return I.length-new Set(I.map(x=>x.nome)).size}""");ok(n==0,'nenhuma sugestão tem título repetido')
    pg.locator('#cqSugL .btn').first.click();w(300);ok(ev('cqMinhas().length')==1 and b2[0] in pg.inner_text('#cqL') and b2[0] not in N(),'adiciona a sugerida: '+b2[0]);ok(pg.locator('#cqL .cqt .gbar').count()==1,'mostra o andamento')
    pg.click('#cqMao');pg.click('#cqForm .btn');ok('Escreva' in pg.inner_text('#cqErr'),'nome vazio avisa');pg.fill('#cqNome','Expor em uma feira');pg.keyboard.press('Enter');w(300);ok('Expor em uma feira' in pg.inner_text('#cqL') and not pg.is_visible('#cqNova'),'cria a manual com Enter')
    pg.click('[aria-label="Editar Expor em uma feira"]');pg.fill('#cqNome','Expor na feira');pg.fill('#cqDesc','Levar meus desenhos');pg.click('#cqForm .btn');w(200);ok('Expor na feira' in pg.inner_text('#cqL') and ev('cqMinhas().length')==2,'edita o nome')
    pg.click('[aria-label="Consegui: Expor na feira"]');w(200);ok(ev('estrelas().e')==e0+10 and pg.is_visible('#celebra') and ev('cqMinhas().filter(c=>c.feita).length')==1,'marcar libera, comemora e dá 10 estrelas')
    pg.click('#toastU');w(200);ok(ev('estrelas().e')==e0,'desfazer volta');pg.click('[aria-label="Consegui: Expor na feira"]');w(200)
    pg.reload();w(2500);ok(ev('cqMinhas().length')==2 and ev('estrelas().e')==e0+10,'continua depois de reabrir')
    ev("cqCria({nome:'Ler 3 livros',desc:'Ler 3 livros em 2026',modo:'app',tipo:'livros',alvo:3,ano:2026});GAM_T0=0");n=ev("CQ_TIPOS.livros.v({ano:2026})")
    ev("plGrava('leitura-lidos',{itens:(plDocs['leitura-lidos'].itens||[]).concat([{t:'X'}])})");w(2300);ok(n==2 and ev("!!cqMinhas().find(c=>c.tipo==='livros'&&c.alvo===3).feita") and 'Ler 3 livros' in pg.inner_text('#celebra'),'o app libera sozinho ao chegar no alvo')
    pg.click('#gCnqV');w(150);pg.click('[aria-label="Excluir Expor na feira"]');w(200);ok(ev('cqMinhas().length')==2,'exclui');pg.click('#toastU');w(200);ok(ev('cqMinhas().length')==3,'desfaz a exclusão')
    pg.keyboard.press('Escape');ok(not pg.is_visible('#ovCnq'),'Esc fecha');ev("location.hash='investimentos'");w(300);pg.click('#iCnqV');ok(pg.is_visible('#ovCnq'),'troféu também em Investimentos')
    pg.keyboard.press('Escape');ev("location.hash='inicio'");w(400);pg.locator('#gCnqL .cnq').nth(1).scroll_into_view_if_needed();w(200);pg.locator('#gCnqL .cnq').nth(1).hover();w(300);ok(pg.is_visible('#escudo') and len(pg.inner_text('#escudo').split('\n'))>=3,'escudo ao passar o mouse: '+pg.inner_text('#escudo').replace('\n',' | '))
    ev('renderGam()');w(100);ok(pg.is_visible('#escudo'),'redesenho não tira o escudo');pg.mouse.move(5,5);w(100);ok(not pg.is_visible('#escudo'),'some ao tirar o mouse')
    pg.click('#gCnqV');w(200);L=pg.locator('#cqL .cql');n=[i for i in range(L.count()) if 'Colchão' in L.nth(i).inner_text()][0];L.nth(n).scroll_into_view_if_needed();w(200);L.nth(n).locator('.cqnm').click();w(200);ok('reserva de emergência' in pg.inner_text('#escudo'),'escudo no painel')
    pg.keyboard.press('Escape');ok(not pg.is_visible('#escudo') and pg.is_visible('#ovCnq'),'Esc fecha só o escudo');pg.keyboard.press('Escape');ok(not pg.is_visible('#ovCnq'),'depois o painel')
    ok(not er,'v18 conquistas: sem erros de código '+str(er[:3]))
    c.close()

def imovel_menus(b,URL,ok):
    # imóvel quitado, barra das abas e botão direito em cada tela
    c,pg,er=abre(b,URL);ev=pg.evaluate;w=pg.wait_for_timeout
    ev("location.hash='financiamento'");w(400)
    ok(pg.is_disabled('#fAnoP') and pg.inner_text('#fAno')=='2026','financiamento começa em 2026')
    c1=ev("[...document.querySelectorAll('#fKv dt')].slice(0,4).map(e=>getComputedStyle(e).backgroundColor)");ok(c1[0]==c1[2]!=c1[1]==c1[3],'linhas intercaladas')
    ev("db.collection('lancamentos').add({tipo:'saida',descricao:'Parcela teste',valor:980,categoria:'Apartamento',mes:'2027-01',dia:5,status:'pendente',grupo:'financiamento'});db.collection('lancamentos').add({tipo:'saida',descricao:'Condomínio',valor:300,categoria:'Apartamento',mes:'2027-01',dia:6,status:'pendente'})");w(500)
    pend=lambda:ev("docs.filter(d=>doImovel(d)&&!isPago(d)).length");n0=pend();t0=ev('docsTodos.length')
    pg.click('#editCfg');ok(not pg.is_visible('#cQuitD'),'data escondida');pg.check('#cQuit');ok(pg.is_visible('#cQuitD') and str(n0) in pg.inner_text('#cQuitN'),'marcar libera a data: '+pg.inner_text('#cQuitN'))
    pg.fill('#cQuitD','2027-05-01');pg.click('#salvar2');ok(pg.is_visible('#ov2') and not ev('quitado()'),'data futura não vale');pg.fill('#cQuitD','2026-12-20');pg.click('#salvar2');w(600)
    ok(pg.is_visible('#fQuit') and '20 de dezembro de 2026' in pg.inner_text('#fQuitT') and not pg.is_visible('#fCaixa'),'tela de conclusão: '+pg.inner_text('#fQuit').replace('\n',' | '));pg.wait_for_timeout(4500)
    ok(n0>0 and pend()==0 and ev('docsTodos.length')==t0 and ev("docs.some(d=>d.descricao==='Condomínio')"),'cobranças somem do app (%d), nada é apagado e o condomínio fica'%n0)
    ev("(function(){mes='2027-01';location.hash='receitas';route();render();return 1})()");w(300);ok('Parcela teste' not in pg.inner_text('#v-receitas') and 'Condomínio' in pg.inner_text('#v-receitas'),'some de Receitas e despesas')
    ok(ev("JSON.parse(EXP.json()[1]).lancamentos.length" if ev("typeof EXP!=='undefined'") else 'docsTodos.length')==t0,'backup guarda tudo')
    pg.reload();w(2400);ev("location.hash='financiamento'");w(300);ok(pg.is_visible('#fQuit') and pg.is_disabled('#fAnoN') and pend()==0,'continua depois de reabrir, sem anos depois da quitação')
    pg.click('#fQuitV');ok(pg.is_visible('#fCaixa') and not pg.is_visible('#addPagFin'),'ver os pagamentos do ano');pg.click('#fv-all');ok(not pg.is_visible('#fQuit') and 'quitado' in pg.inner_text('#fFaltaN'),'Tudo mostra o histórico')
    pg.click('#editCfg');pg.uncheck('#cQuit');pg.click('#salvar2');w(600);ok(pend()==n0 and not pg.is_visible('#fQuit'),'desmarcar traz as cobranças de volta');pg.click('#fv-ano')
    # abas
    ev("location.hash='planner'");w(300);a=pg.is_visible('.plabas-w .plbarra');ev("[1,2,3,4,5,6,7,8].forEach(i=>plGrava('sub-z'+i,{nome:'Subárea número '+i,func:'lista',criada:9+i,anoBase:2026}))");w(300);ok(not a and pg.is_visible('.plabas-w .plbarra'),'barra só aparece quando as abas não cabem')
    ev("(r=>{r.value=r.max;r.dispatchEvent(new Event('input'))})(document.querySelector('.plabas-w .plbarra'))");w(200);ok(ev("(a=>a.scrollLeft+a.clientWidth>=a.scrollWidth-2)(document.querySelector('.plabas'))"),'a barra leva até a última aba')
    # botão direito
    def M(sel,i=0,**k):
        pg.keyboard.press('Escape');pg.locator(sel).nth(i).scroll_into_view_if_needed();w(300);pg.locator(sel).nth(i).click(button='right',**k);w(120);return [x.replace('\n',' ') for x in pg.locator('.mctx .mctx-i,.mctx .mctx-lbl').all_inner_texts()]
    def pub(n,sel,esp,i=0,**k):
        m=M(sel,i,**k);ok(all(any(e in x for x in m) for e in esp),n+': '+' · '.join(m))
    pub('aba fixa','.plaba[data-k=leitura]',['+ Subárea','Mover para']);pub('aba subárea','.plaba[data-k=sub-vis]',['Renomear','Configurar','Mover para','Excluir'])
    pg.keyboard.press('Escape');ev("plPag='sub-hab';renderPlanner()");pub('hábito','.plhab-n .plhab-i',['Renomear hábito','Mover para baixo','Remover hábito','+ Subárea'])
    pg.get_by_role('menuitem',name='Renomear hábito').click();pg.fill('#txVal','Beber 2 litros');pg.keyboard.press('Enter');w(200);ok(pg.locator('.plhab-i').first.input_value()=='Beber 2 litros','renomeia pelo menu')
    M('.plhab-n .plhab-i');pg.get_by_role('menuitem',name='Mover para baixo').click();w(200);ok(pg.locator('.plhab-i').nth(1).input_value()=='Beber 2 litros','move pelo menu')
    ev("plPag='sub-vis';renderPlanner()");pub('quadro','.plv',['Editar legenda','Trocar imagem','Mover para','Remover'],position={'x':20,'y':20})
    pg.keyboard.press('Escape');ev("plPag='sub-via';renderPlanner()");pub('item da lista','.plchk li',['Marcar','Renomear','Mover','Remover'],1);pub('lista','.plchk .head',['Renomear lista','Excluir lista','Configurar'],position={'x':300,'y':10})
    pg.keyboard.press('Escape');ev("plPag='pixels';renderPlanner()");pub('sentimento','.plleg-i input',['Renomear','Mudar cor','Mover','Remover'])
    pg.keyboard.press('Escape');ev("plPag='leitura';renderPlanner()");pub('livro','.pllista:nth-child(2) .pllivro b',['Marcar como lido','Renomear','autor','Mover','Remover','+ Lista de leitura'])
    for v,sel,esp in (('inicio','#gDes',['Trocar desafio','+ Entrada','+ Saída','Ver conquistas']),('receitas','#v-receitas .card',['+ Entrada','+ Saída','Editar categorias']),('investimentos','#v-investimentos .card',['+ Investimento','+ Meta']),('financiamento','#fCaixa h2',['Editar','+ Registrar pagamento','Dados do contrato']),('organizacao','#oClis',['+ Demanda','+ Novo cliente','+ Evento']),('desejos','#v-desejos .card',['+ Item','+ Lista','Editar a lista'])):
        pg.keyboard.press('Escape');ev("location.hash='%s'"%v);w(300);pub(v,sel,esp)
    pub('aba do topo','#tab-planner',['Abrir','+ Subárea']);pg.keyboard.press('Escape')
    ev("location.hash='receitas'");w(200);M('#v-receitas .card');pg.get_by_role('menuitem',name='+ Entrada').click();w(100);ok(pg.is_visible('#ov') and ev("tipo")=='entrada','+ Entrada abre o lançamento');pg.click('#fDesc');pg.locator('#fDesc').click(button='right');w(100);ok(pg.locator('.mctx').count()==0,'campo em edição usa o menu do sistema');pg.click('#canc')
    ok(not er,'v18 imóvel e menus: sem erros de código '+str(er[:3]))
    c.close()

def listas(b,URL,ok):
    # Entradas e Saídas com a mesma altura; tabela Mês a mês com cor por linha
    c,pg,er=abre(b,URL);ev=pg.evaluate;w=pg.wait_for_timeout
    ev("mes='2026-12';location.hash='receitas'");w(400);ev("for(let i=0;i<14;i++)db.collection('lancamentos').add({tipo:'saida',descricao:'Conta '+i,valor:10+i,categoria:'Outros',mes:mes,dia:3+i,status:'pendente'})");w(800)
    A=ev("['listEnt','listSai'].map(i=>{var e=$(i),c=e.parentNode.getBoundingClientRect();return [c.height,c.bottom-e.nextElementSibling.getBoundingClientRect().bottom,e.scrollHeight>e.clientHeight,e.clientHeight]})");ok(A[0][0]==A[1][0] and abs(A[0][1]-A[1][1])<1 and A[1][2] and A[1][3]<=460,'mesma altura, total embaixo, lista rola')
    ev("$('listSai').scrollTop=200");ev('render()');w(200);ok(ev("$('listSai').scrollTop")==200,'marcar um item não volta a lista para o começo')
    pg.click('text=Por cliente');w(400)
    T=ev("[...document.querySelectorAll('#fatTab tbody tr')].slice(0,3).map(r=>[...new Set([...r.cells].map(c=>getComputedStyle(c).backgroundColor))])");ok(T[0]==T[2]!=T[1] and len(T[0])==1,'uma cor por linha');ok(not pg.locator('#fatN2').count(),'sem texto explicativo');ok(not er,'v18 listas: sem erros de código '+str(er[:3]))
    c.close()

def celular(b,URL,ok):
    # 360 px, com toque: segurar o dedo abre o menu, rolar não; o escudo cabe na tela; Voltar fecha uma coisa de cada vez
    c,pg,er=abre(b,URL,viewport={'width':360,'height':780},has_touch=True,is_mobile=True);ev=pg.evaluate;w=pg.wait_for_timeout;cd=c.new_cdp_session(pg)
    def segura(sel,i=0,mexe=0):
        l=pg.locator(sel).nth(i);l.scroll_into_view_if_needed();w(300);q=l.bounding_box();x,y=q['x']+q['width']/2,q['y']+min(q['height']/2,20)
        cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]});w(100)
        if mexe:cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y-mexe}]})
        w(750);cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});w(300)
        return pg.locator('.mctx .mctx-i').all_inner_texts()
    x=pg.locator('#gCnqL .cnq').first;x.scroll_into_view_if_needed();w(200);x.tap();w(300)
    r=ev("(r=>[r.left,r.right,r.top,r.bottom])($('escudo').getBoundingClientRect())");ok(pg.is_visible('#escudo') and r[0]>=0 and r[1]<=360 and r[2]>=0 and r[3]<=780,'v18 cel: o escudo cabe na tela '+str(r))
    x.tap();w(200);ok(not pg.is_visible('#escudo'),'v18 cel: segundo toque fecha o escudo')
    pg.locator('#gCnqV').tap();w(300);x=pg.locator('#cqL .cql').last;x.scroll_into_view_if_needed();w(300);x.tap();w(300);a=pg.is_visible('#escudo');ev('AurumVoltar()')
    ok(a and not pg.is_visible('#escudo') and pg.is_visible('#ovCnq'),'v18 cel: Voltar fecha só o escudo');ev('AurumVoltar()');ok(not pg.is_visible('#ovCnq'),'v18 cel: Voltar de novo fecha o painel')
    ev("location.hash='planner'");w(400);ev("plPag='sub-via';renderPlanner()");m0=ev("JSON.stringify(plDocs['subc-via'])");I=segura('.plchk li',1)
    ok('Renomear' in I and m0==ev("JSON.stringify(plDocs['subc-via'])"),'v18 cel: segurar abre o menu sem marcar o item '+str(I));pg.get_by_role('menuitem',name='Renomear').tap();w(300);ok(pg.is_visible('#ovTx'),'v18 cel: renomear abre a janela');pg.tap('#cancTx')
    ok(segura('.plchk li',1,60)==[],'v18 cel: rolar a tela não abre o menu');w(300)
    for t in ('inicio','receitas','investimentos','financiamento','planner','organizacao','desejos'):
        ev("t=>{location.hash=t}",t);w(300);l=ev('document.documentElement.scrollWidth');ok(l<=360,'v18 cel: %s cabe em 360 px (%d)'%(t,l))
    ok(not er,'v18 cel: sem erros de código '+str(er[:3]));c.close()

def roda(b,URL,ok0):
    # cada parte abre o próprio navegador limpo; o prefixo mostra de onde veio a falha
    ok=lambda c,m:ok0(c,m if m.startswith('v18') else 'v18: '+m)
    planner(b,URL,ok);conquistas(b,URL,ok);imovel_menus(b,URL,ok);listas(b,URL,ok);celular(b,URL,ok)

if __name__=='__main__':
    import sys,threading,functools,http.server
    from playwright.sync_api import sync_playwright
    D=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'dist-teste')
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*a):pass
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=D));threading.Thread(target=s.serve_forever,daemon=True).start();F=[]
    def ok(c,m):
        print(('✓ ' if c else '✗ ')+m)
        if not c:F.append(m)
    with sync_playwright() as p:
        b=p.chromium.launch();roda(b,'http://127.0.0.1:%d/index.html'%s.server_address[1],ok);b.close()
    print('TUDO CERTO' if not F else str(len(F))+' FALHA(S)');sys.exit(1 if F else 0)
