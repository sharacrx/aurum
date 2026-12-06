"""Gera todos os ícones do Aurum a partir do desenho da estrela (fundo #42373e).
Uso: python3 scripts/gerar-icones.py   (precisa de playwright e pillow)"""
import os,glob
from playwright.sync_api import sync_playwright
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FUNDO="#42373e";CREME="#fbf1e8"
ESTRELA='<polygon points="130.0,46.0 162.9,92.7 217.5,109.6 183.3,155.3 184.1,212.4 130.0,194.0 75.9,212.4 76.7,155.3 42.5,109.6 97.1,92.7" fill="{c}" stroke="{c}" stroke-width="22" stroke-linejoin="round"/>'
BRILHO='<path d="M92 104 Q102 92 116 96" fill="none" stroke="#fff6c9" stroke-width="7" stroke-linecap="round" opacity=".85"/>'
def svg(fundo=None,forma="quadrado",escala=.82,cor="#f6c945",brilho=True):
    clip={'quadrado':'<rect width="260" height="260" rx="58"/>','cheio':'<rect width="260" height="260"/>','circulo':'<circle cx="130" cy="130" r="130"/>'}[forma]
    bg=f'<rect width="260" height="260" fill="{fundo}"/>' if fundo else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 260"><defs><clipPath id="c">{clip}</clipPath></defs><g clip-path="url(#c)">{bg}<g transform="translate(130 136) scale({escala}) translate(-130 -130)">{ESTRELA.format(c=cor)}{BRILHO if brilho else ""}</g></g></svg>'
def png(pg,s,tam,saida,w=None,h=None,fundo_pag="transparent"):
    w=w or tam;h=h or tam
    pg.set_viewport_size({'width':w,'height':h})
    pg.set_content(f'<html><body style="margin:0;background:{fundo_pag};display:grid;place-items:center;width:{w}px;height:{h}px;overflow:hidden"><div style="width:{tam}px;height:{tam}px">{s.replace("<svg ",f"<svg width=\"{tam}\" height=\"{tam}\" ")}</div></body></html>')
    os.makedirs(os.path.dirname(saida),exist_ok=True)
    pg.screenshot(path=saida,omit_background=fundo_pag=="transparent")
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page()
    png(pg,svg(FUNDO,"quadrado"),1024,f"{R}/icones/aurum-1024.png")          # Windows (o Tauri gera os outros tamanhos)
    png(pg,svg(FUNDO,"cheio"),1024,f"{R}/icones/aurum-1024-cheio.png")       # lojas/miniaturas
    res=f"{R}/android/app/src/main/res"
    D={'mdpi':1,'hdpi':1.5,'xhdpi':2,'xxhdpi':3,'xxxhdpi':4}
    for d,k in D.items():
        png(pg,svg(None,"cheio",escala=.5),int(108*k),f"{res}/mipmap-{d}/ic_launcher_foreground.png")   # ícone adaptável: só a estrela
        png(pg,svg(FUNDO,"quadrado"),int(48*k),f"{res}/mipmap-{d}/ic_launcher.png")
        png(pg,svg(FUNDO,"circulo"),int(48*k),f"{res}/mipmap-{d}/ic_launcher_round.png")
        png(pg,svg(None,"cheio",escala=1,cor="#ffffff",brilho=False),int(24*k),f"{res}/drawable-{d}/ic_stat_aurum.png")  # notificação: silhueta branca
    for f in glob.glob(f"{res}/drawable*/splash.png"):
        w,h=Image.open(f).size;t=int(min(w,h)*.32)
        png(pg,svg(None,"cheio",escala=1),t,f,w=w,h=h,fundo_pag=CREME)
    b.close()
open(f"{res}/values/ic_launcher_background.xml","w").write(f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{FUNDO.upper()}</color>\n</resources>\n')
print("ícones gerados")
