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
def ok(c,m):
    print(('✓ ' if c else '✗ ')+m)
    if not c: falhas.append(m)

CU_USER={'user':{'id':42,'username':'Shara'}}
CU_TEAM={'teams':[{'id':'9','name':'Agência Cambuí'}]}
CU_TASKS={'tasks':[{'id':'t1','name':'Post Natal','due_date':'1765065600000','status':{'status':'em andamento'},'priority':{'priority':'urgent'},'tags':[],'url':'https://app.clickup.com/t/t1'},
                   {'id':'t2','name':'Carrossel Medclin','due_date':'1765238400000','status':{'status':'em revisão'},'priority':None,'tags':[{'name':'reels'}],'url':'https://app.clickup.com/t/t2'}],'last_page':True}
TR_BOARDS=[{'id':'b1','name':"St. Mary's School",'url':'https://trello.com/b/b1'},{'id':'b2','name':'Arquivo','url':'https://trello.com/b/b2'}]
TR_LISTS=[{'name':'A fazer','cards':[{'id':'c1','name':'Apostila 6º ano','due':'2026-12-07T12:00:00Z','dueComplete':False,'labels':[],'shortUrl':'https://trello.com/c/c1'}]},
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
            ok(len(at)==1 and at[0]['quando']==1796644800000,'pc: atraso agendado no horário exato do prazo do Trello')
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
            # recarrega: continua logado e com dados
            pg.reload();pg.wait_for_timeout(2500)
            ok(not pg.is_visible('#aurumLogin') and pg.evaluate("docs.length")==15,'pc: depois de reabrir continua logado e com os dados')
        else:
            pg.wait_for_timeout(1500)
            ok(not pg.is_visible('#aurumLogin'),'cel: já logado abre direto')
            ok(pg.evaluate("document.documentElement.scrollWidth")<=390,'cel: nada vaza para o lado')
            pg.screenshot(path=os.path.join(RAIZ,'testes','tela-celular.png'))
        ok(not erros,nome+': sem erros de código '+str(erros[:3]))
        ctx.close()
    b.close()
srv.shutdown()
print('\n'+('TUDO CERTO' if not falhas else str(len(falhas))+' FALHA(S)'));sys.exit(1 if falhas else 0)
