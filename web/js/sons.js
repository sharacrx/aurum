/* Aurum · Sons do app, criados na hora (Web Audio), sem arquivos de áudio.
   som("notif")     nova notificação · Marimba
   som("salvar")    aviso de salvo    · Pop
   som("pago")      pagar ou receber  · Moedinha
   som("concluir")  item concluído    · Tique
   som("conquista") conquista e marco · Fanfarra curta
   som("atencao")   atraso ou erro    · Dois toques graves
   Liga/desliga e volume ficam em Configurações › Acessibilidade (perfil.semSom e perfil.somVol). */
var somCtx=null,somMestre=null,somUltimo=0;
window.__sons=[]; /* registro do que tocou (usado nos testes) */
function somLigado(){return !(typeof perfil!=="undefined"&&perfil&&perfil.semSom)}
function somVolume(){var v=typeof perfil!=="undefined"&&perfil&&perfil.somVol;return typeof v==="number"&&v>=0&&v<=100?v:70}
function somAudio(){
  if(!somCtx){var C=window.AudioContext||window.webkitAudioContext;if(!C)return null;somCtx=new C();somMestre=somCtx.createGain();somMestre.connect(somCtx.destination)}
  if(somCtx.state==="suspended")somCtx.resume().catch(function(){});
  somMestre.gain.value=Math.pow(somVolume()/100,1.5);return somCtx;
}
/* uma nota: f frequência, t início (s), d duração, tipo de onda, v volume, a ataque, h harmônicos [multiplicador,volume], para = glissando, lp = filtro */
function somNota(ac,o){
  var t0=ac.currentTime+.03+(o.t||0),d=o.d||.4,v=o.v||.2,at=o.a||.006;
  (o.h||[[1,1]]).forEach(function(hh){
    var m=hh[0],os=ac.createOscillator(),g=ac.createGain(),s=g;os.type=o.tipo||"sine";os.frequency.setValueAtTime(o.f*m,t0);
    if(o.para)os.frequency.exponentialRampToValueAtTime(o.para*m,t0+(o.dp||d*.6));
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v*hh[1],t0+at);g.gain.exponentialRampToValueAtTime(.0008,t0+d*(m>1?.6:1));
    if(o.lp){var fl=ac.createBiquadFilter();fl.type="lowpass";fl.frequency.value=o.lp;g.connect(fl);s=fl}
    os.connect(g);s.connect(somMestre);os.start(t0);os.stop(t0+d+.05);
  });
}
var SOM_MARIMBA=[[1,1],[4,.25]];
var SONS={
  notif:function(ac){[[784,0],[1046.5,.13]].forEach(function(n){somNota(ac,{f:n[0],t:n[1],d:.5,v:.26,h:SOM_MARIMBA,a:.003})})},
  salvar:function(ac){somNota(ac,{f:300,para:900,dp:.05,d:.09,v:.3,lp:2500})},
  pago:function(ac){somNota(ac,{f:987.8,d:.08,v:.1,tipo:"square",lp:3500});somNota(ac,{f:1318.5,t:.075,d:.45,v:.1,tipo:"square",lp:3500})},
  concluir:function(ac){somNota(ac,{f:1200,d:.06,v:.14,a:.002});somNota(ac,{f:1800,t:.05,d:.12,v:.12,a:.002})},
  conquista:function(ac){[[523.3,0],[659.3,.1],[784,.2]].forEach(function(n){somNota(ac,{f:n[0],t:n[1],d:.18,v:.12,tipo:"triangle"})});
    [523.3,659.3,784,1046.5].forEach(function(f){somNota(ac,{f:f,t:.32,d:.9,v:.08,tipo:"triangle"})})},
  atencao:function(ac){[0,.18].forEach(function(t){somNota(ac,{f:440,t:t,d:.18,v:.16,tipo:"triangle",lp:1800})})}
};
function som(nome,forcar){
  if(!SONS[nome]||(!forcar&&!somLigado()))return;
  somUltimo=Date.now();window.__sons.push(nome);
  try{var ac=somAudio();if(ac)SONS[nome](ac)}catch(e){}
}
/* som do aviso de salvo: não toca se um som próprio da ação (pagar, concluir…) acabou de tocar */
function somDoToast(erro){if(Date.now()-somUltimo<1500)return;som(erro?"atencao":"salvar")}
