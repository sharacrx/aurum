"""Testes da caça aos bugs (depois da v1.7.0). Rodam dentro do rodar.py, no computador e no celular com toque."""
import json, datetime
P='users/u1/'
def dados():
    m=(datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(hours=3)).strftime('%Y-%m')
    L=lambda **k:dict({'status':'pendente','fixo':False,'mes':m,'dia':28},**k)
    return m,{
        P+'config/perfil':{'nome':'Teste','uf':'PE','cidadeNome':'Recife'},
        P+'clientes/c1':{'nome':'Padaria Sol','cor':'#1f6f8b'},P+'clientes/c2':{'nome':'Studio Lua','cor':'#a63d75'},P+'clientes/c3':{'nome':'Zeta','cor':'#4b4b20'},
        P+'lancamentos/l1':L(tipo='saida',descricao='Ração',valor=80,categoria='Pets'),
        P+'lancamentos/l2':L(tipo='entrada',descricao='Pagamento Padaria Sol',valor=2000,categoria='Freela',status='pago',pagoEm=m+'-01'),
        P+'lancamentos/l3':L(tipo='saida',descricao='Sofá',valor=900,categoria='Enxoval',status='pago',pagoEm=m+'-01',desejoId='d1',lista='enxoval'),
        P+'demandas/u1':{'clienteId':'c1','titulo':'Cartaz','prioridade':'urgente','tags':['Urgente','Site'],'status':'a_fazer','prazo':'','detalhes':''},
        P+'desejos/d1':{'lista':'enxoval','nome':'Luminária','ambiente':'','valor':50,'status':'pendente','ordem':1},
        P+'eventos/e1':{'t':'Aniversário','data':'2024-05-10','rep':'ano','imp':False},
    }
def abre(b,URL,cel,fs,extra=''):
    c=b.new_context(viewport={'width':360,'height':740} if cel else {'width':1280,'height':800},locale='pt-BR',timezone_id='America/Recife',has_touch=cel,is_mobile=cel)
    c.add_init_script("localStorage.setItem('teste-logado','1');if(!localStorage.getItem('teste-firestore'))localStorage.setItem('teste-firestore',%s);%s"%(json.dumps(json.dumps(fs)),extra))
    pg=c.new_page();pg.erros=[];pg.on('pageerror',lambda e:pg.erros.append(str(e)))
    pg.add_init_script("window.__TAURI_INTERNALS__=undefined");pg.goto(URL);pg.wait_for_timeout(1500);return c,pg
FORA="""()=>{var W=innerWidth;return [].filter.call(document.querySelectorAll('body *'),function(e){
  if(e.closest('svg'))return false;var r=e.getBoundingClientRect();if(!r.width||r.right<=W+1)return false;
  for(var p=e.parentElement;p&&p!==document.body;p=p.parentElement)if(getComputedStyle(p).overflowX!=='visible')return false;return true}).length}"""

def computador(b,URL,ok):
    m,fs=dados();c,pg=abre(b,URL,False,fs);E=pg.evaluate;D=lambda k:E("k=>window.__fs['users/u1/'+k]",k);W=pg.wait_for_timeout
    ok(E("[parseVal('1.500'),parseVal('1.234.567'),parseVal('1.500,50'),parseVal('1.5'),parseVal('0.500')]")==[1500,1234567,1500.5,1.5,0.5],'bugs: "1.500" é mil e quinhentos, não um e cinquenta')
    ok(E("money(-0.0000001)")==E("money(0)") and '-' not in E("num2(-0.001)") and E("money(-1)").startswith('−'),'bugs: resto de conta não aparece como "−R$ 0,00"')
    r=E("['122026','12/20/26','011226','01/12/26','01122026','12/2026'].map(function(t){var x=lerData(t,'2026-01');return x.erro||x.mes+' '+x.dia})")
    ok(r==['2026-12 null','2026-12 null','2026-12 1','2026-12 1','2026-12 1','2026-12 null'],'bugs: data com 6 números vale como mês/ano ou dia/mês/ano curto '+str(r))
    E("irPara('receitas');openDlg(docs.filter(function(d){return d.id==='l1'})[0])")
    ok(pg.input_value('#fCat')=='Pets','bugs: editar um lançamento de categoria fora da lista mantém a categoria')
    pg.fill('#fDesc','Ração nova');pg.click('#fData');pg.keyboard.press('Control+A');pg.keyboard.type('011226');pg.keyboard.press('Tab');dt=pg.input_value('#fData')
    pg.click('#salvar');W(400)
    x=D('lancamentos/l1');ok(dt=='01/12/2026' and x['categoria']=='Pets' and x['descricao']=='Ração nova' and x['mes']=='2026-12' and x['dia']==1,'bugs: e salva com a categoria e a data certas '+str([dt,x['categoria'],x['mes'],x['dia']]))
    E("openDlg(null,false,null,'saida')");pg.fill('#fDesc','Quase pronto');E("openCats('saida')");W(150);pg.keyboard.press('Escape');W(150)
    ok(not pg.is_visible('#ovCat') and pg.is_visible('#ov') and pg.input_value('#fDesc')=='Quase pronto','bugs: Esc fecha só a janela de cima, sem perder o que foi preenchido')
    pg.keyboard.press('Escape');W(150);ok(not pg.is_visible('#ov'),'bugs: outro Esc fecha a de baixo')
    for ab in ['ov','ov2','ov3','ov4','ov5','ov6','ov7','ov8','ov9','ov10','ovCat','ovEv','ovFm','ovD1','ovD2','ovD3']:
        E("i=>{$(i).hidden=false}",ab);pg.keyboard.press('Escape')
        if E("i=>!$(i).hidden",ab): ok(False,'bugs: Esc não fechou '+ab)
    # demandas
    E("irPara('organizacao');orgSel='busca';openDem(null,orgSel)");ok(pg.input_value('#dmCli')=='c1','bugs: nova demanda fora da aba de um cliente já vem com um cliente escolhido');E("closeDem();orgSel='home';renderOrg()")
    E("menuDem(demandas[0]).itens.filter(function(i){return i.t==='Tirar urgência'})[0].fn()");W(300);x=D('demandas/u1')
    ok(x['prioridade']=='normal' and x['tags']==['Site'] and not E("ehUrgente(allDem()[0])" if E("typeof ehUrgente==='function'") else "false"),'bugs: "Tirar urgência" também tira a etiqueta Urgente '+str(x['tags']))
    a=E("fatCliente(clientes.filter(function(c){return c.id==='c1'})[0],'%s').rec"%m[:4]);E("db.doc('clientes/c1').update({nome:'Pagamento'})");W(300)
    ok(a==2000 and E("fatCliente(clientes.filter(function(c){return c.id==='c1'})[0],'%s').rec"%m[:4])==2000,'bugs: trocar o nome do cliente não zera o faturamento dele')
    E("orgSel='c2';renderOrg()");pg.keyboard.press('p');W(400);ok(E("orgSel")=='home' and pg.is_visible('#oMuralQ .nota-tx'),'bugs: atalho P com a aba de um cliente aberta mostra a nota nova');pg.keyboard.press('Escape');W(300)
    ok(E("[evDoDia('2030-05-10').length,evDoDia('%s-05-10').length,evDoDia('2031-05-10').length]"%m[:4])==[1,1,1],'bugs: eventos aparecem em qualquer ano do calendário')
    # lista de desejos
    E("irPara('desejos');desSel='enxoval';desFiltro={status:'',grupo:'Sem ambiente'};renderDesejos();openItem(null)");ok(pg.input_value('#diAmb')=='','bugs: item novo com o filtro "Sem ambiente" fica mesmo sem ambiente')
    pg.fill('#diNome','Tapete');E("$('formD1').requestSubmit();$('salvarD1').click()");W(400)
    ok(E("desItens.filter(function(x){return x.nome==='Tapete'}).length")==1,'bugs: clicar duas vezes em Salvar cria um item só')
    pg.focus('#dTab button');E("db.collection('desejos').add({lista:'enxoval',nome:'Vindo do celular',ambiente:'',valor:1,status:'pendente',ordem:9})");W(400)
    ok(E("$('dTab').innerText.indexOf('Vindo do celular')>-1||[].some.call(document.querySelectorAll('#dTab input'),function(i){return i.value==='Vindo do celular'})"),'bugs: item criado em outro aparelho aparece mesmo com um botão da lista selecionado')
    E("duplicaLanc(docs.filter(function(d){return d.id==='l3'})[0])");W(300);x=E("docs.filter(function(d){return d.descricao==='Sofá'&&d.id!=='l3'})[0]")
    ok(x and 'desejoId' not in x and 'lista' not in x,'bugs: duplicar uma compra não liga a cópia ao item da lista de desejos')
    # perfil e avisos
    E("perfil={};salvaPerfil({texto:'normal'})");W(300);x=D('config/perfil');ok(x.get('nome')=='Teste' and x.get('texto')=='normal','bugs: salvar uma preferência não apaga nome e cidade '+str(x))
    r=E("""()=>{var b=[avVistos,cuDem,trDem,avCarregado],t=function(i,q){return {id:i,cu:true,src:'Trello',_q:q,titulo:i,status:'a_fazer'}};
      avVistos={};cuDem=[];trDem=[t('a','q1')];avCarregado=false;avNovasSino();var antes=Object.keys(avVistos).length;avCarregado=true;
      var p=avNovasSino().length;trDem=trDem.concat([t('b','q1')]);var n=avNovasSino().map(function(x){return x.d.id});
      trDem=trDem.concat([t('c','q2'),t('d','q2')]);var q=avNovasSino().map(function(x){return x.d.id});clearTimeout(avSalvaTm);avVistos=b[0];cuDem=b[1];trDem=b[2];avCarregado=b[3];return [antes,p,n,q]}""")
    ok(r==[0,0,['b'],['b']],'bugs: ligar um quadro novo do Trello não enche o sino com cartões antigos '+str(r))
    # virada do dia
    r=E("""()=>{var a=diaAberto,b=mes,c=calMes,atual=nowMes();diaAberto='2025-12-31';mes='2025-12';calMes='2025-03';confereDia();var r=[mes===atual,calMes,diaAberto===isoHoje()];mes=b;calMes=c;render();return r}""")
    ok(r==[True,'2025-03',True],'bugs: app aberto na virada do mês passa sozinho para o mês novo '+str(r))
    # índices: um que falha não derruba os outros
    r=E("""async()=>{var n=window.AurumNativo,b0=n&&n.bcb,c0=carteira,i0=indices,ped=[],nativo=n||(window.AurumNativo={});
      nativo.bcb=function(s,a,f){ped.push([s,a]);return s===433?Promise.reject(new Error('404')):Promise.resolve([{data:'01/12/2026',valor:'0.05'}])};
      carteira=[{id:'z',nome:'CDB',saldo:100,data:'2026-12-20',rende:{tipo:'cdi',taxa:100}}];preparaIndices({ipca:{'2026-10-01':0.4}});
      var certo=await atualizaIndices(true),g=JSON.parse(JSON.stringify(window.__fs['users/u1/config/indices']||{}));
      nativo.bcb=b0;carteira=c0;return [certo,g.faltou,g.ipca,!!(g.cdi&&g.cdi['2026-12-01']),ped.sort(function(x,y){return x[0]-y[0]}).map(function(x){return x[1]})]}""")
    ok(r[:4]==[True,['ipca'],{'2026-10-01':0.4},True] and r[4]==['10/12/2026','10/12/2026','01/09/2026','01/09/2026'],'bugs: se um índice do Banco Central falha, os outros atualizam e o antigo fica guardado '+str(r))
    ok('carregando' not in pg.text_content('#oFontesT'),'bugs: sem chave do ClickUp/Trello a tela não fica em "carregando…" para sempre: '+pg.text_content('#oFontesT'))
    ok(not pg.erros,'bugs pc: sem erros de código '+str(pg.erros[:3]));c.close()

def celular(b,URL,ok):
    m,fs=dados();c,pg=abre(b,URL,True,fs,"window.AURUM_ATALHO='aurum://nova-demanda';");E=pg.evaluate;W=pg.wait_for_timeout
    ok(pg.is_visible('#ov6') and not pg.is_visible('#ov5') and pg.input_value('#dmCli')=='c1','bugs cel: atalho "Nova demanda" com o app fechado abre a demanda')
    # botão Voltar do Android
    E("closeDem();$('avBtn').click()");W(200);n0=E("Object.keys(avLidos).length+avLidoAte");r=E("AurumVoltar()");ok(r and not pg.is_visible('#ov9') and E("Object.keys(avLidos).length+avLidoAte")==n0,'bugs cel: Voltar em Avisos só fecha, não marca tudo como lido')
    E("abreCfg(null)");W(200);E("AurumVoltar()");ok(not pg.is_visible('#ov8'),'bugs cel: Voltar fecha Configurações')
    E("abreMenuCtx(10,10,[{t:'Editar',fn:function(){}}],'x')");E("AurumVoltar()");ok(E("!menuCtxEl") and E("AurumVoltar()")==False,'bugs cel: Voltar fecha o menu de opções e depois não tem mais nada para fechar')
    cdp=c.new_cdp_session(pg)
    def t(tipo,x,y):cdp.send('Input.dispatchTouchEvent',{'type':tipo,'touchPoints':[] if tipo=='touchEnd' else [{'x':x,'y':y}]})
    def meio(s,i=0):return E("([s,i])=>{var r=document.querySelectorAll(s)[i].getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}",[s,i])
    # segurar um lançamento, fechar o menu e tocar de novo
    E("irPara('receitas');$('listSai').scrollIntoView({block:'center'})");W(400)
    x,y=meio('#listSai .row .desc');t('touchStart',x,y);W(700);t('touchEnd',x,y);W(250);ab=pg.is_visible('.mctx');E("fechaMenuCtx()");W(500)
    pg.tap('#listSai .row .desc');W(300);ok(ab and pg.is_visible('#ov'),'bugs cel: depois do menu de segurar, o toque seguinte funciona de primeira');E("closeDlg()")
    # arrastar as páginas do Planner e as abas de clientes com o dedo
    def arrasta(s,i,j):
        (x,y),(x2,y2)=meio(s,i),meio(s,j);t('touchStart',x,y);W(650)
        for k in range(1,11):t('touchMove',x+(x2+18-x)*k/10,y+(y2-y)*k/10);W(25)
        t('touchEnd',x2,y2);W(400)
    E("irPara('planner')");W(400);L="[].map.call(document.querySelectorAll('.plaba'),function(b){return b.dataset.k})"
    a=E(L);arrasta('.plaba',0,1);d=E(L);ok(d[:2]==[a[1],a[0]] and E("plOrdem()")==d,'bugs cel: segurar e arrastar muda a ordem das páginas do Planner '+str(d))
    E("irPara('organizacao')");W(400);L="[].map.call(document.querySelectorAll('#oTabs .tabcli'),function(b){return b.innerText.trim()})"
    a=E(L);arrasta('#oTabs .tabcli',0,1);d=E(L);ok(d[:2]==[a[1],a[0]],'bugs cel: segurar e arrastar muda a ordem dos clientes '+str(d))
    ok(E("(function(){var v=document.querySelector('#oMuralQ .vazio');return !v||v.getBoundingClientRect().width>200})()"),'bugs cel: aviso do mural vazio usa a largura toda')
    # texto grande e maior em 360 px
    for tx in ['normal','grande','maior']:
        E("t=>{perfil=Object.assign({},perfil,{texto:t});aplicaPrefs()}",tx);R={}
        for v in ['inicio','receitas','investimentos','financiamento','organizacao','planner','desejos']:
            E("v=>irPara(v)",v);W(120);n=E(FORA)
            if n:R[v]=n
        for modo in ['iVMes','iVAno']:
            E("k=>{irPara('investimentos');$(k).click()}",modo);W(80);n=E(FORA)
            if n:R[modo]=n
        E("$('iVTudo').click()");ok(not R,'bugs cel 360: texto "%s" cabe na tela em todas as áreas %s'%(tx,R or ''))
    ok(not pg.erros,'bugs cel: sem erros de código '+str(pg.erros[:3]));c.close()

def tema(b,URL,ok):
    # "Igual ao sistema" num aparelho escuro precisa ter as mesmas cores do tema Escuro, em todas as telas
    c=b.new_context(viewport={'width':1200,'height':800},locale='pt-BR',timezone_id='America/Recife',color_scheme='dark');pg=c.new_page();pg.goto(URL);pg.wait_for_function("typeof VIEWS!=='undefined'&&typeof route==='function'")
    CORES='''t=>{var r=document.documentElement;if(t)r.dataset.theme=t;else delete r.dataset.theme;var o={};VIEWS.forEach(v=>{document.body.dataset.view=v;['--bg','--card','--ink','--area','--area-soft','--area-pop','--bar'].forEach(k=>o[v+k]=getComputedStyle(document.body).getPropertyValue(k))});
      ['--g','--g-soft','--g-tit'].forEach(k=>o[k]=getComputedStyle(document.getElementById('v-inicio')).getPropertyValue(k));return o}'''
    a=pg.evaluate(CORES,None);e=pg.evaluate(CORES,'dark');l=pg.evaluate(CORES,'light')
    ok(a==e and a!=l,'bugs tema: escuro do sistema tem as cores do tema Escuro '+str([k for k in a if a[k]!=e[k]][:4]))
    BOLA='''t=>{document.documentElement.dataset.theme=t;return ['inicio','investimentos'].map(v=>{document.body.dataset.view=v;var d=document.createElement('div');d.innerHTML='<span class="cnq ok"><i class="cnqi"></i></span><span class="escudo"><svg class="esc-f"><path/></svg></span>';document.body.appendChild(d);
      var o=[getComputedStyle(d.querySelector('.cnqi')).backgroundColor,getComputedStyle(d.querySelector('path')).fill].join();d.remove();return o})}'''
    x=pg.evaluate(BOLA,'light');y=pg.evaluate(BOLA,'dark');ok(x==y and x[0]!=x[1],'bugs tema: bolinhas e escudos das conquistas iguais no claro e no escuro '+str(y));c.close()

def roda(b,URL,ok):
    computador(b,URL,ok);celular(b,URL,ok);tema(b,URL,ok)

if __name__=='__main__':
    # só estes testes: python3 testes/bugs.py (depois de npm run ... --teste)
    import os,sys,threading,functools,http.server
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
