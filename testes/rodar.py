"""Testes do app instalado em modo de teste (Firebase e APIs simulados)."""
import json, threading, http.server, functools, os, sys
from playwright.sync_api import sync_playwright
RAIZ=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST=os.path.join(RAIZ,'dist-teste')
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory=DIST)
class Q(H.func):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8765),functools.partial(Q,directory=DIST));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL='http://127.0.0.1:8765/index.html'
falhas=[]
def money_ok(txt,v):
    return txt.replace('.','').replace('\xa0',' ').find(('%.2f'%v).replace('.',','))>-1
def ok(c,m):
    print(('✓ ' if c else '✗ ')+m)
    if not c: falhas.append(m)

CU_USER={'user':{'id':42,'username':'Shara'}}
CU_TEAM={'teams':[{'id':'9','name':'Agência Cambuí'}]}
CU_TASKS={'tasks':[{'id':'t1','name':'Post Natal','due_date':'1765065600000','status':{'status':'em andamento'},'priority':{'priority':'urgent'},'tags':[],'url':'https://app.clickup.com/t/t1'},
                   {'id':'t2','name':'Carrossel Medclin','due_date':'1765238400000','status':{'status':'em revisão'},'priority':None,'tags':[{'name':'reels'}],'url':'https://app.clickup.com/t/t2'}],'last_page':True}
TR_BOARDS=[{'id':'b1','name':"St. Mary's School",'url':'https://trello.com/b/b1'},{'id':'b2','name':'Arquivo','url':'https://trello.com/b/b2'}]
import datetime
# prazo do cartão sempre 2 dias à frente, ao meio-dia UTC (o teste não "vence" com o passar do tempo)
C1_DUE=(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=2)).replace(hour=12,minute=0,second=0,microsecond=0)
C1_MS=int(C1_DUE.timestamp()*1000)
TR_LISTS=[{'name':'A fazer','cards':[{'id':'c1','name':'Apostila 6º ano','due':C1_DUE.strftime('%Y-%m-%dT%H:%M:%SZ'),'dueComplete':False,'labels':[],'shortUrl':'https://trello.com/c/c1'}]},
          {'name':'Em revisão','cards':[{'id':'c2','name':'Apostila 7º ano','due':'2026-11-30T12:00:00Z','dueComplete':False,'labels':[{'name':'pt_BR'}],'shortUrl':'https://trello.com/c/c2'}]}]
chamadas=[]
def rota(route):
    u=route.request.url;chamadas.append(u)
    if 'api.clickup.com' in u:
        if route.request.headers.get('authorization')!='pk_123456789012345': return route.fulfill(status=401,body='{"err":"Token invalid"}',content_type='application/json')
        body=CU_USER if u.endswith('/user') else CU_TEAM if u.endswith('/team') else CU_TASKS
        return route.fulfill(status=200,body=json.dumps(body),content_type='application/json',headers={'access-control-allow-origin':'*','access-control-allow-headers':'*'})
    if 'api.trello.com' in u:
        body=TR_BOARDS if '/members/me/boards' in u else TR_LISTS
        return route.fulfill(status=200,body=json.dumps(body),content_type='application/json',headers={'access-control-allow-origin':'*'})
    return route.continue_()

with sync_playwright() as p:
    b=p.chromium.launch()
    for vp,nome in [((1280,860),'pc'),((390,844),'cel')]:
        ctx=b.new_context(viewport={'width':vp[0],'height':vp[1]},locale='pt-BR',timezone_id='America/Recife')
        if nome=='cel':ctx.add_init_script("localStorage.setItem('teste-logado','1')")
        ctx.route('https://trello.com/**',lambda r:r.fulfill(status=200,body='ok'))
        pg=ctx.new_page();erros=[];pg.on('pageerror',lambda e:erros.append(str(e)))
        pg.route('https://api.clickup.com/**',rota);pg.route('https://api.trello.com/**',rota)
        pg.add_init_script("window.__TAURI_INTERNALS__=undefined")
        pg.goto(URL);pg.wait_for_timeout(1500)
        if nome=='pc':
            ok(pg.is_visible('#aurumLogin'),'pc: tela de login aparece sem conta')
            pg.screenshot(path=os.path.join(RAIZ,'testes','tela-login.png'))
            pg.click('#lgBtn');pg.wait_for_timeout(1500)
            ok(not pg.is_visible('#aurumLogin'),'pc: entra com Google')
            # restaura o backup
            pg.click('#cfgBtn');pg.click('#cf-exp');pg.set_input_files('#rsArq',os.path.join(RAIZ,'testes','backup-exemplo.json'));pg.wait_for_timeout(500)
            pg.click('#rsOk');pg.click('#rsOk');pg.wait_for_timeout(6000)
            n=pg.evaluate("docs.length");ok(n==15,'pc: backup restaurado no Firebase (%s lançamentos)'%n)
            ok(any(k.startswith('users/u1/lancamentos/') for k in pg.evaluate("Object.keys(window.__fs)")),'pc: dados gravados em users/<conta>/…')
            pg.keyboard.press('Escape')
            # ClickUp
            pg.click('#cfgBtn');pg.click('#cf-int');pg.wait_for_timeout(300)
            pg.fill('#nCuTok','pk_errada');pg.click('#nCuSalva');ok('pk_' in pg.inner_text('#nCuMsg'),'pc: recusa chave do ClickUp malformada')
            pg.fill('#nCuTok','pk_123456789012345');pg.click('#nCuSalva');pg.wait_for_timeout(1500)
            ok('2 demandas' in pg.inner_text('#cuSt'),'pc: lê o ClickUp com a chave pessoal → '+pg.inner_text('#cuSt'))
            ok('pk_123' not in json.dumps(pg.evaluate("window.__fs")),'pc: chave do ClickUp NÃO vai para a nuvem')
            # Trello
            pg.click('.chv details.nova summary')
            ok(not pg.is_visible('#nTrKey') and pg.is_visible('#nTrAut'),'pc: Trello pede só o token (chave do Aurum embutida)')
            with ctx.expect_page() as pop:
                pg.click('#nTrAut')
            pop.value.wait_for_load_state()
            ok('trello.com/1/authorize' in pop.value.url and 'key=cccc' in pop.value.url and 'scope=read' in pop.value.url,'pc: botão abre a autorização do Trello só com leitura')
            pop.value.close()
            pg.fill('#nTrNome','Escola');pg.fill('#nTrTok','b'*64);pg.click('#nTrAdd');pg.wait_for_timeout(1200)
            pg.check('.escq input >> nth=0');pg.wait_for_timeout(800);pg.click('.escq button');pg.wait_for_timeout(3500)
            ok("St. Mary's School" in pg.inner_text('#nTrQuadros'),'pc: quadro escolhido aparece')
            ok('2 cartões' in pg.inner_text('#trSt'),'pc: lê o quadro do Trello → '+pg.inner_text('#trSt'))
            ok('quadros' in json.dumps(pg.evaluate("window.__fs['users/u1/config/trello']")),'pc: escolha de quadros sincroniza (sem chave)')
            ok('b'*64 not in json.dumps(pg.evaluate("window.__fs")),'pc: token do Trello NÃO vai para a nuvem')
            pg.screenshot(path=os.path.join(RAIZ,'testes','tela-integracoes.png'))
            # notificações
            pg.click('#cf-pers');pg.wait_for_timeout(300);pg.fill('#cfHora','07:30');pg.dispatch_event('#cfHora','change');pg.wait_for_timeout(1200)
            pg.wait_for_timeout(800)
            ag=pg.evaluate("JSON.parse(localStorage.getItem('aurum-notif-agenda')||'[]')")
            horas=pg.evaluate("(L)=>L.map(x=>{var d=new Date(x.quando);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')})",ag)
            res=[h for x,h in zip(ag,horas) if x['id'].startswith('resumo-')]
            ok(len(res)>0 and all(h=='07:30' for h in res),'pc: notificações agendadas às 07:30 (%d dias)'%len(res))
            if ag: print('   exemplo:',ag[0]['titulo'],'|',ag[0]['corpo'][:120])
            at=[x for x in ag if x['id'].startswith('atraso-d-tr_c1')]
            ok(len(at)==1 and at[0]['quando']==C1_MS,'pc: atraso agendado no horário exato do prazo do Trello')
            ok(any(x['id'].startswith('atraso-b-') for x in ag),'pc: atraso de boleto agendado para quando o vencimento passa')
            # nova demanda chega → "Nova notificação!" na hora
            pg.keyboard.press('Escape');pg.wait_for_timeout(300)
            pg.evaluate("()=>{window.__notifs=[];AurumNativo.notificarAgora=function(o){window.__notifs.push(o);return Promise.resolve(true)};return true}")
            print('   (espião pronto:',pg.evaluate("()=>Array.isArray(window.__notifs)"),')')
            CU_TASKS['tasks'].append({'id':'t3','name':'Stories Dezembro','due_date':'1765411200000','status':{'status':'a fazer'},'priority':None,'tags':[],'url':'https://app.clickup.com/t/t3'})
            pg.click('#cfgBtn');pg.click('#cf-int');pg.click('#cuAtt');pg.wait_for_timeout(2500);pg.keyboard.press('Escape')
            nt=pg.evaluate("()=>window.__notifs")
            ok(len(nt)==1 and nt[0]['titulo']=='Nova notificação!' and 'Stories Dezembro' in nt[0]['corpo'],'pc: nova demanda gera "Nova notificação!" → '+(nt[0]['corpo'] if nt else 'nada'))
            pg.click('#cfgBtn');pg.click('#cf-int');pg.click('#cuAtt');pg.wait_for_timeout(2000);pg.keyboard.press('Escape')
            ok(len(pg.evaluate("()=>window.__notifs"))==1,'pc: a mesma demanda não notifica de novo')
            pg.keyboard.press('Escape')
            pg.evaluate("location.hash='organizacao'");pg.wait_for_timeout(800)
            t=pg.inner_text('#v-organizacao')
            ok('Post Natal' in t and 'Apostila 6º ano' in t,'pc: demandas do ClickUp e do Trello no Cronograma')
            pg.screenshot(path=os.path.join(RAIZ,'testes','tela-cronograma.png'))
            # cliente novo pelo "+" das abas, com cor e origem no Trello
            pg.click('#oTabs .tabmais');pg.wait_for_selector('#ov5:not([hidden])')
            pg.fill('#clNome','Medclin');pg.fill('#clServ','Posts para redes sociais')
            pg.select_option('#clOrig','trello');pg.wait_for_timeout(200)
            ok(pg.is_visible('#clQuadro'),'pc: origem Trello mostra a escolha do quadro · '+pg.inner_text('#clOrigN')+' · '+str(pg.evaluate('JSON.stringify(trCfg)')))
            pg.click('#clCores .corb:nth-child(6)');pg.click('#salvar5');pg.wait_for_timeout(1500)
            ok(pg.is_hidden('#ov5') and pg.is_visible('#oCli') and 'Medclin' in pg.inner_text('#oCliNome'),'pc: cliente criado pelo + abre a página dele')
            ok(pg.evaluate("getComputedStyle(document.querySelector('#oTabs .stab[aria-pressed=true] .pcor')).backgroundColor")=='rgb(122, 88, 184)','pc: cor do cliente aparece na aba')
            ok(pg.evaluate("trCfg.quadros.some(function(q){return q.clienteId===orgSel})"),'pc: quadro do Trello ligado ao cliente novo')
            ok('Apostila 6º ano' in pg.inner_text('#oBoard'),'pc: cartões do quadro aparecem no quadro do cliente')
            pg.click('#oVoltar');pg.wait_for_timeout(400)
            pg.evaluate("calMes='2026-12';renderCal()")
            mk=pg.evaluate("[].map.call(document.querySelectorAll('#oCal .mk .mkn'),function(x){return x.textContent})")
            ok('Medclin' in mk,'pc: calendário marca demandas com o nome do cliente '+str(mk[:4]))
            pg.evaluate("[].filter.call(document.querySelectorAll('#oCal .mk'),function(x){return x.textContent.indexOf('Medclin')>-1})[0].click()");pg.wait_for_timeout(400)
            ok(pg.is_visible('#oCli') and 'Medclin' in pg.inner_text('#oCliNome'),'pc: tocar no marcador abre o cliente')
            pg.screenshot(path=os.path.join(RAIZ,'testes','tela-cliente.png'))
            # saída nova já paga
            pg.evaluate("irPara('receitas')");pg.wait_for_timeout(500)
            n0=pg.evaluate("docs.filter(function(d){return d.status==='pago'}).length")
            pg.click('#novoSai');pg.fill('#fDesc','Canva Pro');pg.fill('#fVal','34,90');pg.check('#fJaPago');pg.click('#salvar');pg.wait_for_timeout(1500)
            ok(pg.evaluate("docs.filter(function(d){return d.status==='pago'}).length")==n0+1 and pg.evaluate("docs.some(function(d){return d.descricao==='Canva Pro'&&d.status==='pago'&&d.pagoEm})"),'pc: saída marcada "Já está pago" entra como paga')
            ok('paga' in pg.inner_text('#toast'),'pc: aviso de confirmação → '+pg.inner_text('#toast'))
            # salvar configurações confirma e fecha
            pg.click('#cfgBtn');pg.click('#cf-pers');pg.click('#salvar8');pg.wait_for_timeout(1200)
            ok(pg.is_hidden('#ov8') and 'salvas' in pg.inner_text('#toast'),'pc: salvar configurações confirma e fecha')
            pg.click('#cfgBtn');pg.click('#cf-app');pg.wait_for_timeout(300)
            ok(pg.is_visible('#cfApp') and 'Versão' in pg.inner_text('#cfApp') and not pg.is_visible('#cfPers'),'pc: aba Sobre o app com a versão')
            pg.click('#canc8e');pg.wait_for_timeout(300)
            ok(pg.is_hidden('#ov8'),'pc: botão Fechar da aba Sobre o app fecha')
            # sobra do mês conta só o que já entrou
            pg.evaluate("irPara('receitas')");pg.wait_for_timeout(300)
            sc=pg.evaluate("(function(){var c=calc(mes);return [c.sobra,c.recebido,c.gastosPagos,c.sobraPrev,c.renda]})()")
            ip=pg.evaluate("(function(){var c=calc(mes);var pg=function(d){return d.status==='pago'};return c.sai.filter(function(d){return d.categoria==='Investimento'&&pg(d)}).reduce(function(t,d){return t+(d.valor||0)},0)-c.ent.filter(function(d){return d.categoria==='Investimentos'&&pg(d)}).reduce(function(t,d){return t+(d.valor||0)},0)})()")
            ok(abs(sc[0]-(sc[1]-sc[2]-ip))<0.01,'pc: lucro do mês = recebido − gastos pagos − investimento pago '+str(sc))
            # lucro só muda quando clica em Pagar / Receber
            l0=pg.evaluate("calc(mes).sobra")
            pg.click('#novoSai');pg.fill('#fDesc','Teste lucro');pg.fill('#fVal','100,00');pg.wait_for_timeout(100)
            if pg.is_checked('#fJaPago'):pg.uncheck('#fJaPago')
            pg.click('#salvar');pg.wait_for_timeout(1500)
            l1=pg.evaluate("calc(mes).sobra")
            ok(abs(l1-l0)<0.01,'pc: saída ainda não paga NÃO muda o lucro do mês (%s → %s)'%(l0,l1))
            pg.click('#listSai .row:has-text("Teste lucro") .chk');pg.wait_for_timeout(1500)
            l2=pg.evaluate("calc(mes).sobra")
            ok(abs((l1-100)-l2)<0.01,'pc: ao clicar em Pagar o lucro cai 100 (%s → %s)'%(l1,l2))
            ok(money_ok(pg.inner_text('#sobra').replace('\u2212','-'),abs(l2)),'pc: valor em destaque atualiza na hora → '+pg.inner_text('#sobra'))
            ok('Conta só o que já está marcado' in pg.inner_text('#sobraNote'),'pc: lucro do mês explica a conta')
            pg.evaluate("(function(){var m=mes;mes='2031-01';docs.push({id:'tz',mes:'2031-01',tipo:'saida',descricao:'Z',valor:10,categoria:'Outros',status:'pendente',dia:5});renderRec();window.__z=$('sobraNote').innerText;docs.pop();mes=m;renderRec()})()")
            ok('Lucro positivo' not in pg.evaluate("window.__z"),'pc: lucro zerado não aparece como "Lucro positivo"')
            pg.click('#listSai .row:has-text("Teste lucro") .chk');pg.wait_for_timeout(1500)
            ok(abs(pg.evaluate("calc(mes).sobra")-l1)<0.01,'pc: desmarcar o pagamento devolve o lucro')
            r0=pg.evaluate("(function(){var e=docs.filter(function(d){return d.mes===mes&&d.tipo==='entrada'&&d.status!=='pago'&&typeof d.valor==='number'&&d.valor>0&&d.categoria!=='Investimentos'})[0];if(!e)return null;var a=calc(mes).sobra;toggle(e);return [e.id,e.valor,a]})()")
            if r0:
                pg.wait_for_timeout(1500)
                ok(abs(pg.evaluate("calc(mes).sobra")-(r0[2]+r0[1]))<0.01,'pc: ao clicar em Receber o lucro sobe o valor da entrada')
                pg.evaluate("toggle(docs.filter(function(d){return d.id==='%s'})[0])"%r0[0]);pg.wait_for_timeout(1200)
            # painel de lançamento: data num campo só, digitada em números
            pg.click('#novoSai');pg.wait_for_timeout(200)
            ok(pg.is_visible('#fData') and pg.locator('#fDia').count()==0 and pg.locator('#fMes').count()==0,'pc: dia e mês viraram um campo de data só')
            pg.fill('#fDesc','Teste data');pg.fill('#fVal','10,00');pg.locator('#fData').press_sequentially('05032027');
            ok(pg.input_value('#fData')=='05/03/2027','pc: barras da data entram sozinhas → '+pg.input_value('#fData'))
            pg.click('#salvar');pg.wait_for_timeout(1200)
            ok(pg.evaluate("docs.some(function(d){return d.descricao==='Teste data'&&d.mes==='2027-03'&&d.dia===5})"),'pc: data 05/03/2027 salva como dia 5 de março de 2027')
            pg.evaluate("openDlg(docs.filter(function(d){return d.descricao==='Teste data'})[0])");pg.wait_for_timeout(200)
            ok(pg.input_value('#fData')=='05/03/2027','pc: ao editar, a data aparece no mesmo campo')
            pg.fill('#fData','31/02/2027');pg.click('#salvar');pg.wait_for_timeout(300)
            ok('29' in pg.inner_text('#err') or '28' in pg.inner_text('#err'),'pc: data impossível é recusada → '+pg.inner_text('#err'))
            pg.fill('#fData','');pg.locator('#fData').press_sequentially('042027');pg.locator('#fData').blur()
            ok(pg.input_value('#fData')=='04/2027','pc: só mês e ano vira 04/2027')
            pg.click('#salvar');pg.wait_for_timeout(1200)
            ok(pg.evaluate("docs.some(function(d){return d.descricao==='Teste data'&&d.mes==='2027-04'&&d.dia==null})"),'pc: lançamento sem dia certo salvo em abril de 2027')
            pg.evaluate("irPara('receitas');mes=initialMes();render()");pg.wait_for_timeout(200)
            ok(pg.locator('#rv-prev').count()==0 and pg.locator('#recPrev').count()==0 and 'Saldo previsto' not in pg.inner_text('#v-receitas'),'pc: tela "Saldo previsto" removida')
            # sino de avisos: botão no topo, mais novos primeiro, somem depois de 3 dias
            pg.click('#avBtn');pg.wait_for_timeout(500)
            dem=pg.evaluate("avDemSino().map(function(x){return [avKey(x,'d'),x.em]})")
            ok(len(dem)>=2,'pc: sino tem entregas para testar (%d)'%len(dem))
            ks=[k for k,_ in dem]
            pg.evaluate("(function(k){var t=Date.now();avVistos[k[0]]=t-2*3600000;avVistos[k[1]]=t-60000;renderAvisos()})",ks)
            ordem=pg.evaluate("avDemSino().map(function(x){return avKey(x,'d')})")
            ok(ordem.index(ks[1])<ordem.index(ks[0]),'pc: aviso mais novo aparece em cima')
            pos=pg.evaluate("(function(){var b=$('avLer').getBoundingClientRect(),i=document.querySelector('#avDem .avi').getBoundingClientRect();return [b.top,i.top]})()")
            ok(pos[0]<pos[1],'pc: "Marcar todas como lidas" fica acima da lista '+str(pos))
            pg.evaluate("document.querySelector('#ov9 .dlg').scrollTop=5000");pg.wait_for_timeout(200)
            vis=pg.evaluate("(function(){var d=document.querySelector('#ov9 .dlg').getBoundingClientRect(),b=$('avLer').getBoundingClientRect();return b.top>=d.top-1&&b.bottom<=d.bottom})()")
            ok(vis,'pc: botão de marcar como lidas continua no topo ao rolar a lista')
            pg.evaluate("(function(k){avVistos[k]=Date.now()-4*86400000;renderAlert();renderAvisos()})",ks[0])
            ok(ks[0] not in pg.evaluate("avDemSino().map(function(x){return avKey(x,'d')})"),'pc: aviso com mais de 3 dias some sozinho do sino')
            ok('chegou' in pg.inner_text('#avDem'),'pc: cada aviso mostra quando chegou')
            pg.wait_for_timeout(1800)
            ok(isinstance(pg.evaluate("(window.__fs['users/u1/config/avisos']||{}).vistos"),dict),'pc: data de chegada dos avisos sincroniza entre aparelhos')
            if not pg.is_disabled('#avLer'):
                pg.click('#avLer');pg.wait_for_timeout(800)
                ok(pg.is_disabled('#avLer') and 'lidos' in pg.inner_text('#toast'),'pc: marcar todas como lidas confirma com aviso')
            pg.keyboard.press('Escape');pg.wait_for_timeout(200)
            # saldo de 2025 com botão e confirmação
            pg.evaluate("irPara('investimentos')");pg.wait_for_timeout(300)
            pg.fill('#iS0','12.345,67');pg.wait_for_timeout(100)
            ok(not pg.is_disabled('#iS0b'),'pc: botão salvar do saldo de 2025 liga ao digitar')
            pg.click('#iS0b');pg.wait_for_timeout(800)
            ok(pg.evaluate("cinv.saldoInicial")==12345.67 and 'Salvo' in pg.inner_text('#iS0n'),'pc: saldo de 2025 salvo com confirmação → '+pg.inner_text('#iS0n'))
            # integração: aporte ligado a um investimento muda o saldo; editar e excluir corrigem
            pg.click('#addAtivo');pg.fill('#aNome','Caixinha Nubank');pg.fill('#aSaldo','1.000,00');pg.fill('#aData','2026-11-01');pg.click('#salvar3');pg.wait_for_timeout(900)
            pg.evaluate("irPara('receitas')");pg.wait_for_timeout(300)
            pg.click('#novoSai');pg.fill('#fDesc','Caixinha Nubank');pg.fill('#fVal','200,00');pg.select_option('#fCat','Investimento');pg.wait_for_timeout(150)
            ok(pg.is_visible('#fAtv') and pg.evaluate("$('fAtv').selectedOptions[0].text").startswith('Caixinha Nubank'),'pc: aporte sugere o investimento pelo nome')
            pg.check('#fJaPago');pg.click('#salvar');pg.wait_for_timeout(1200)
            sal=lambda: pg.evaluate("saldoAtivo(carteira.filter(function(x){return x.nome==='Caixinha Nubank'})[0])")
            ok(abs(sal()-1200)<0.01,'pc: aporte pago soma no saldo do investimento → '+str(sal()))
            did=pg.evaluate("docs.filter(function(d){return d.descricao==='Caixinha Nubank'&&d.tipo==='saida'})[0].id")
            pg.evaluate("db.doc('lancamentos/"+did+"').update({valor:350});0");pg.wait_for_timeout(700)
            ok(abs(sal()-1350)<0.01,'pc: editar o valor do aporte corrige o saldo → '+str(sal()))
            pg.evaluate("db.doc('lancamentos/"+did+"').delete();0");pg.wait_for_timeout(700)
            ok(abs(sal()-1000)<0.01,'pc: excluir o aporte devolve o saldo → '+str(sal()))
            # investimento líquido só pago
            c0=pg.evaluate("(function(){var c=calc(mes);return [c.invest,c.investPrev]})()")
            pg.evaluate("db.collection('lancamentos').add({tipo:'saida',descricao:'CDB teste',valor:500,categoria:'Investimento',mes:mes,status:'pendente'});0");pg.wait_for_timeout(700)
            c=pg.evaluate("(function(){var c=calc(mes);return [c.invest,c.investPrev]})()")
            ok(abs(c[0]-c0[0])<0.01 and abs(c[1]-c0[1]-500)<0.01,'pc: investimento líquido ignora o que não foi pago '+str(c))
            ok('Lucro do mês' in pg.inner_text('#v-receitas') and 'Sobra' not in pg.inner_text('#v-receitas'),'pc: "Lucro do mês" no lugar de "Sobra"')
            ok(pg.evaluate("document.querySelectorAll('#gRenda .gr').length")>0 and 'Sugestão para os próximos meses' in pg.inner_text('#gLeitura'),'pc: gráfico de gastos x renda com leitura')
            # gasto do apartamento entra no grupo certo
            pg.click('#novoSai');pg.fill('#fDesc','Juros de obra Caixa');pg.select_option('#fCat','Apartamento');pg.wait_for_timeout(150)
            ok(pg.evaluate("$('fGrp').value")=='obra','pc: gasto do apartamento já sugere "Evolução de obra"')
            pg.click('#salvar');pg.wait_for_timeout(500);pg.keyboard.press('Escape')
            # importação sem apagar
            import json as _j,tempfile as _t
            n0=pg.evaluate("docs.length")
            pac={'app':'Aurum','tipo':'pacote','titulo':'Teste','lancamentos':[{'id':'p26-2026-01-e01','tipo':'entrada','descricao':'PE no Campus','valor':620,'categoria':'PE no Campus','mes':'2026-01','dia':30,'status':'pago'},{'id':'p26-2026-01-s01','tipo':'saida','descricao':'Aporte','valor':100,'categoria':'Transferências','mes':'2026-01','dia':5,'status':'pago'}],'configInvest':{'saldoInicial':669.98},'categoriasExtras':{'saida':['Transferências'],'entrada':[]}}
            fp=_t.NamedTemporaryFile('w',suffix='.json',delete=False);_j.dump(pac,fp);fp.close()
            pg.click('#cfgBtn');pg.click('#cf-exp');pg.set_input_files('#pcArq',fp.name);pg.wait_for_timeout(400)
            ok('2 lançamentos' in pg.inner_text('#pcResumo'),'pc: importação mostra o resumo → '+pg.inner_text('#pcResumo')[:80])
            pg.click('#pcOk');pg.wait_for_timeout(1500)
            ok(pg.evaluate("docs.length")==n0+2 and pg.evaluate("cinv.saldoInicial")==669.98 and pg.evaluate("CATS_SAI.indexOf('Transferências')>-1"),'pc: importação soma sem apagar, define saldo e categoria')
            pg.set_input_files('#pcArq',fp.name);pg.wait_for_timeout(300);pg.click('#pcOk');pg.wait_for_timeout(1200)
            ok(pg.evaluate("docs.length")==n0+2,'pc: importar de novo não duplica')
            pac2={'app':'Aurum','tipo':'pacote','titulo':'Custódia','lancamentos':[],'carteira':{'substituir':True,'data':'2026-12-06','itens':[{'id':'nu-a','nome':'Tesouro Selic 2031','tipo':'Tesouro Direto','saldo':203.36},{'id':'nu-b','nome':'KNCR11','tipo':'FIIs','saldo':204.52}]}}
            fp2=_t.NamedTemporaryFile('w',suffix='.json',delete=False);_j.dump(pac2,fp2);fp2.close()
            pg.set_input_files('#pcArq',fp2.name);pg.wait_for_timeout(400)
            ok('Vai substituir' in pg.inner_text('#pcResumo') and pg.inner_text('#pcOk')=='Substituir investimentos','pc: importação mostra quais investimentos serão substituídos')
            pg.click('#pcOk');pg.wait_for_timeout(1500)
            ok(pg.evaluate("carteira.length")==2 and abs(pg.evaluate("carteira.reduce(function(t,x){return t+saldoAtivo(x)},0)")-407.88)<0.01 and pg.evaluate("hist['2026-12']")==407.88,'pc: investimentos substituídos pelo extrato e histórico do mês atualizado')
            pg.click('#canc8b');pg.wait_for_timeout(200)
            # aviso de status aparece de verdade (não fica transparente)
            pg.evaluate("toast('Teste de aviso')");pg.wait_for_timeout(400)
            ok(pg.evaluate("getComputedStyle($('toast')).opacity")=='1','pc: aviso de status visível')
            # Claude: colar o bloco do enxoval nas Integrações
            blo=_j.dumps({'app':'Aurum','tipo':'pacote','lancamentos':[],'desejos':{'listas':[],'itens':[{'id':'enx-%03d'%i,'lista':'enxoval','nome':'Item %d'%i,'ambiente':'Cozinha' if i<4 else 'Quarto','valor':100.0*i,'status':'pendente','ordem':i} for i in range(1,7)]}},ensure_ascii=False)
            pg.click('#cfgBtn');pg.click('#cf-int');pg.wait_for_timeout(200)
            pg.fill('#clTexto','Aqui está:\n```json\n'+blo+'\n```');pg.click('#clLer');pg.wait_for_timeout(300)
            ok('Lista de desejos' in pg.inner_text('#clResumo'),'pc: bloco do Claude conferido → '+pg.inner_text('#clResumo')[:90])
            pg.click('#clOk');pg.wait_for_timeout(2500)
            nItens=pg.evaluate("desItens.length")
            ok(nItens>=6 and 'Pronto' in pg.inner_text('#clResumo'),'pc: itens do enxoval entraram pelo Claude ('+str(nItens)+')')
            pg.click('#canc8c');pg.wait_for_timeout(200)
            pg.evaluate("irPara('desejos')");pg.wait_for_timeout(600)
            tot=pg.evaluate("resumoDes(itensDe('enxoval')).total")
            ok(pg.is_visible('#v-desejos') and money_ok(pg.inner_text('#dTot'),tot) and pg.evaluate("document.querySelectorAll('#dTab .dr:not(.dh)').length")==nItens,'pc: tela da lista com total e tabela')
            ok(pg.evaluate("document.querySelectorAll('#dGr .dgrr').length")>=2 and pg.inner_text('#dDiag').strip()!='','pc: gráfico por ambiente e diagnóstico')
            # edição na tabela
            pg.evaluate("(function(){var i=document.querySelector('#dTab .dr:not(.dh) .dv .dc');i.value='150,00';i.dispatchEvent(new Event('change'))})()");pg.wait_for_timeout(700)
            primeiro=pg.evaluate("itensDe('enxoval')[0]")
            ok(abs(primeiro['valor']-150)<0.01,'pc: editar o valor direto na tabela salva')
            # comprar à vista: vira saída do mês
            n0=pg.evaluate("docs.length")
            pg.click('#dTab .dr:not(.dh) .dst');pg.wait_for_selector('#ovD2:not([hidden])')
            pg.fill('#dcVal','140,00');pg.click('#salvarD2');pg.wait_for_timeout(1000)
            ok(pg.evaluate("docs.length")==n0+1 and pg.evaluate("docs.some(function(d){return d.desejoId==='"+primeiro['id']+"'&&d.categoria==='Enxoval'&&d.status==='pago'&&d.valor===140})"),'pc: compra à vista vira saída paga em Enxoval')
            ok(pg.evaluate("resumoDes(itensDe('enxoval')).com")==140 and pg.evaluate("resumoDes(itensDe('enxoval')).pct")>0,'pc: já comprado e % mobiliado atualizam')
            # trocar para cartão: a saída sai
            pg.click('#dTab .dr:not(.dh) .dst');pg.wait_for_selector('#ovD2:not([hidden])')
            pg.check('input[name="dcForma"][value="cartao"]');pg.select_option('#dcParc','3');pg.wait_for_timeout(100)
            ok('fatura' in pg.inner_text('#dcNota') and not pg.is_visible('#dcLanca'),'pc: no cartão explica que vai para a fatura')
            pg.click('#salvarD2');pg.wait_for_timeout(900)
            ok(pg.evaluate("docs.length")==n0 and pg.evaluate("itensDe('enxoval')[0].compra.parcelas")==3,'pc: compra no cartão não vira saída e guarda as parcelas')
            pg.click('#dTab .dr:not(.dh) .dst');pg.wait_for_selector('#ovD2:not([hidden])');pg.click('#desfazD2');pg.click('#desfazD2');pg.wait_for_timeout(800)
            ok(pg.evaluate("itensDe('enxoval')[0].status")=='pendente','pc: desfazer compra volta para falta comprar')
            # + no fim do ambiente já preenche o ambiente
            pg.evaluate("[].filter.call(document.querySelectorAll('#dTab .dadd'),function(b){return b.textContent.indexOf('Quarto')>-1})[0].click()");pg.wait_for_timeout(200)
            ok(pg.is_visible('#ovD1') and pg.evaluate("$('diAmb').value")=='Quarto','pc: + no fim do ambiente abre item novo já em Quarto')
            pg.fill('#diNome','Abajur');pg.fill('#diVal','80');pg.click('#salvarD1');pg.wait_for_timeout(700)
            ok(pg.evaluate("itensDe('enxoval').some(function(x){return x.nome==='Abajur'&&x.ambiente==='Quarto'})"),'pc: item novo entra no ambiente certo')
            # voltar ao topo
            pg.evaluate("window.scrollTo(0,2000)");pg.wait_for_timeout(400)
            ok(pg.is_visible('#topoBtn'),'pc: botão de voltar ao topo aparece ao rolar')
            pg.click('#topoBtn');pg.wait_for_timeout(900)
            ok(pg.evaluate("window.scrollY")<5,'pc: voltar ao topo leva para o início da tela')
            # nova lista pelo +
            pg.click('#dTabs .tabmais');pg.wait_for_selector('#ovD3:not([hidden])');pg.fill('#dlNome','Setup de trabalho');pg.click('#salvarD3');pg.wait_for_timeout(800)
            ok(pg.evaluate("listaAtual().nome")=='Setup de trabalho' and 'Setup de trabalho' in pg.inner_text('#dTabs'),'pc: nova lista criada pelo +')
            pg.click('#dNovoItem');pg.fill('#diNome','Monitor');pg.fill('#diAmb','Eletrônicos');pg.fill('#diVal','900');pg.click('#salvarD1');pg.wait_for_timeout(800)
            ok(pg.evaluate("itensDe(listaAtual().id).length")==1,'pc: item adicionado na lista nova')
            pg.evaluate("desSel='enxoval';renderDesejos()");pg.wait_for_timeout(200)
            pg.screenshot(path=os.path.join(RAIZ,'testes','tela-desejos.png'),full_page=True)
            # categorias editáveis em Finanças
            pg.evaluate("irPara('receitas')");pg.wait_for_timeout(300)
            pg.click('#catsBtn');pg.wait_for_selector('#ovCat:not([hidden])')
            pg.fill('#catSaiN','Pets');pg.press('#catSaiN','Enter');pg.fill('#catEntN','Aulas');pg.click('#catEntA')
            ren=pg.evaluate("(function(){var r=[].filter.call(document.querySelectorAll('#catSai .catr input'),function(i){return i.value==='Lazer'})[0];if(!r)return false;r.value='Lazer e passeios';r.dispatchEvent(new Event('input'));return true})()")
            nl=pg.evaluate("docs.filter(function(d){return d.tipo==='saida'&&d.categoria==='Lazer'}).length")
            pg.click('#salvarCat');pg.wait_for_timeout(1200)
            ok(pg.evaluate("CATS_SAI.indexOf('Pets')>-1&&CATS_ENT.indexOf('Aulas')>-1"),'pc: categorias novas criadas em Finanças')
            if ren: ok(pg.evaluate("docs.filter(function(d){return d.categoria==='Lazer e passeios'}).length")==nl and pg.evaluate("CATS_SAI.indexOf('Lazer')")==-1,'pc: renomear categoria atualiza os lançamentos ('+str(nl)+')')
            pg.click('#novoSai');pg.select_option('#fCat','__nova');pg.wait_for_selector('#ovCat:not([hidden])')
            pg.fill('#catSaiN','Presentes');pg.click('#salvarCat');pg.wait_for_timeout(900)
            ok(pg.evaluate("$('fCat').value")=='Presentes' and pg.is_visible('#ov'),'pc: nova categoria criada direto do lançamento já fica escolhida')
            pg.click('#cancel') if pg.query_selector('#cancel') else pg.keyboard.press('Escape');pg.wait_for_timeout(200)
            pg.evaluate("closeDlg()");pg.wait_for_timeout(200)
            # sincronizar
            r0=pg.evaluate("globalThis.__redeFs||0");pg.click('#sincBtn');pg.wait_for_timeout(800)
            ok(pg.evaluate("globalThis.__redeFs||0")>=r0+2 and 'Sincronizado' in pg.inner_text('#toast'),'pc: botão sincronizar refaz a conexão e confirma')
            pg.evaluate("globalThis.__fsNega=true");pg.click('#sincBtn');pg.wait_for_timeout(800)
            ok('recusou' in pg.inner_text('#toast'),'pc: sincronizar explica quando o servidor recusa → '+pg.inner_text('#toast')[:60])
            pg.evaluate("globalThis.__fsNega=false");pg.click('#cfgBtn');pg.click('#cf-app');pg.wait_for_timeout(300)
            ok('shara@exemplo.com' in pg.inner_text('#nSinc') and 'id u1' in pg.inner_text('#nSinc'),'pc: Sobre o app mostra conta e id para comparar aparelhos')
            pg.click('#nSincB');pg.wait_for_timeout(900)
            ok('Última conversa com o servidor' in pg.inner_text('#nSinc .st'),'pc: testar sincronização confirma conversa com o servidor')
            pg.click('#canc8e');pg.wait_for_timeout(200)
            fx=pg.evaluate("""(function(){var P=function(){};var orig={open:function(){},send:function(){},abort:function(){},setRequestHeader:function(){},getAllResponseHeaders:function(){},getResponseHeader:function(){}};
              P.prototype={open:function(){return 'troca'},send:function(){return 'troca'},abort:orig.abort,setRequestHeader:orig.setRequestHeader,getAllResponseHeaders:orig.getAllResponseHeaders,getResponseHeader:orig.getResponseHeader};
              var fOrig=function(){},w={fetch:function(){return 'troca'},CapacitorWebFetch:fOrig,CapacitorWebXMLHttpRequest:Object.assign({prototype:P.prototype},orig)};
              window.__desfazTrocaHttp(w);return w.fetch===fOrig&&P.prototype.open===orig.open&&P.prototype.send===orig.send})()""")
            ok(fx,'pc: desfaz a troca de fetch/XHR do Capacitor (Firestore no Android)')
            # um ouvinte que cai volta sozinho
            pg.evaluate("window.__dbg=[];globalThis.__fsQuebra=1;db.collection('lancamentos').onSnapshot(function(s){window.__voltou=s.size||(s.docs&&s.docs.length)||-1},function(e){window.__dbg.push(String(e&&e.code))});0")
            pg.wait_for_timeout(2600)
            pg.wait_for_timeout(2000);ok((pg.evaluate("window.__voltou") or 0)>0,'pc: leitura que cai é religada sozinha '+str(pg.evaluate('[window.__voltou,globalThis.__fsQuebra,window.__dbg]')))
            pg.keyboard.press('Escape')
            # recarrega: continua logado e com dados
            nd=pg.evaluate('docs.length');pg.reload();pg.wait_for_timeout(2500)
            ok(not pg.is_visible('#aurumLogin') and pg.evaluate("docs.length")==nd,'pc: depois de reabrir continua logado e com os dados')
        else:
            pg.wait_for_timeout(1500)
            ok(not pg.is_visible('#aurumLogin'),'cel: já logado abre direto')
            ok(pg.evaluate("document.documentElement.scrollWidth")<=390,'cel: nada vaza para o lado')
            pg.screenshot(path=os.path.join(RAIZ,'testes','tela-celular.png'))
            pg.set_viewport_size({'width':360,'height':740})
            for nome_dlg,abre,ov in [('configurações',"$('cfgBtn').click()",'#ov8'),('cliente',"openCli(null)",'#ov5'),('lançamento',"openDlg(null,false,null,'saida')",'#ov'),('investimento',"openAtivo(null)",'#ov3'),('demanda',"openDem(null,null,'')",'#ov6'),('avisos',"$('avBtn').click()",'#ov9')]:
                pg.evaluate(abre);pg.wait_for_timeout(400)
                larg=pg.evaluate("(function(o){var d=document.querySelector(o+' .dlg');var r=d.getBoundingClientRect();var fora=[].filter.call(d.querySelectorAll('*'),function(e){var q=e.getBoundingClientRect();return q.width&&q.right>window.innerWidth+1}).length;return [Math.round(r.left),Math.round(r.right),fora]})('"+ov+"')")
                ok(larg[0]>=0 and larg[1]<=360 and larg[2]==0,'cel 360: '+nome_dlg+' cabe na tela '+str(larg))
                if nome_dlg in ('configurações','cliente','avisos'):pg.screenshot(path=os.path.join(RAIZ,'testes','tela-cel-'+{'configurações':'config','cliente':'cliente','avisos':'avisos'}[nome_dlg]+'.png'))
                pg.keyboard.press('Escape');pg.wait_for_timeout(250)
                pg.evaluate("[].forEach.call(document.querySelectorAll('.ov'),function(o){o.hidden=true})")
            ok(pg.evaluate("document.documentElement.scrollWidth")<=360,'cel 360: nada vaza para o lado')
            pg.evaluate("irPara('desejos')");pg.wait_for_timeout(500)
            ok(pg.evaluate("document.documentElement.scrollWidth")<=360,'cel 360: lista de desejos cabe na tela')
            pg.screenshot(path=os.path.join(RAIZ,'testes','tela-cel-desejos.png'),full_page=True)
            pg.evaluate("irPara('inicio')");pg.wait_for_timeout(300);pg.evaluate("window.scrollTo(0,3000)");pg.wait_for_timeout(400)
            ok(not pg.is_visible('#topoBtn'),'cel: sem botão de topo na tela de boas-vindas')
        ok(not erros,nome+': sem erros de código '+str(erros[:3]))
        ctx.close()
    b.close()
srv.shutdown()
print('\n'+('TUDO CERTO' if not falhas else str(len(falhas))+' FALHA(S)'));sys.exit(1 if falhas else 0)
