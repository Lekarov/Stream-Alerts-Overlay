/* ══════════════════════════════════════════════════════
   🩸 BLOOD ALERTS — Diablo Edition | JS FINAL v2
   Nouveautés :
   ✦ Résolution 1080p / 1440p
   ✦ Vignette réglable (0 = invisible)
   ✦ Taille username réglable
   ✦ Outline texte réglable
   ✦ Fond global réglable
   ✦ 4 animations d'entrée illustration
   ✦ 3 animations de sortie
   ✦ Vitesse & quantité particules réglables
   ✦ Volume individuel par catégorie
   ✦ Boutons test audio
   ✦ Hype Train (démarrage + niveaux)
   ✦ File d'attente avec sécurité max
   ══════════════════════════════════════════════════════ */
'use strict';

// ── État ─────────────────────────────────────────────
let fieldData  = {};
const queue    = [];
let isPlaying  = false;
let audioCtx   = null;
let pTimer     = null;

const fd      = k  => fieldData[k];
const rand    = (a,b) => Math.random()*(b-a)+a;
const randInt = (a,b) => Math.floor(rand(a,b+1));
const pick    = arr  => arr[randInt(0,arr.length-1)];
const clamp   = (v,lo,hi) => Math.min(Math.max(v,lo),hi);
const R = document.documentElement;
const setVar = (k,v) => R.style.setProperty(k,v);

// ══════════════════════════════════════════════════════
// ── SETTINGS ─────────────────────────────────────────
// ══════════════════════════════════════════════════════
function applySettings() {
  // Résolution
  const is1440 = fd('resolution') === '2560x1440';
  const scale  = is1440 ? 1.333 : 1;
  setVar('--scale',  scale);
  setVar('--res-w',  is1440 ? '2560px' : '1920px');
  setVar('--res-h',  is1440 ? '1440px' : '1080px');

  // Vignette (0–100 → 0.0–0.88)
  const vigInt = clamp((parseInt(fd('vignetteIntensity')) ?? 60), 0, 100) / 100;
  setVar('--vignette-mid',  vigInt * 0.82);
  setVar('--vignette-edge', vigInt * 1.0);

  // Taille username
  const unSz = parseInt(fd('usernameSize')) || 82;
  setVar('--username-size', unSz + 'px');

  // Outline texte
  const outW = parseInt(fd('textOutlineWidth')) || 0;
  const outC = fd('textOutlineColor') || '#000000';
  setVar('--outline-width', outW + 'px');
  setVar('--outline-color', outC);

  // Fond global derrière les alertes
  const bgC   = fd('bgOverlayColor')   || '#000000';
  const bgOp  = clamp((parseInt(fd('bgOverlayOpacity')) || 0), 0, 100) / 100;
  const wrap  = document.getElementById('alert-wrapper');
  if (wrap) wrap.style.background = bgOp > 0
    ? `rgba(${hexToRgb(bgC)},${bgOp})`
    : 'transparent';
}

function hexToRgb(hex) {
  if (!hex||hex.length<7) return '0,0,0';
  return `${parseInt(hex.slice(1,3),16)},${parseInt(hex.slice(3,5),16)},${parseInt(hex.slice(5,7),16)}`;
}

// ══════════════════════════════════════════════════════
// ── AUDIO ENGINE ─────────────────────────────────────
// ══════════════════════════════════════════════════════
function getACtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
  if (audioCtx.state==='suspended') audioCtx.resume();
  return audioCtx;
}
function impulse(ctx,dur=1.2) {
  const n=ctx.createConvolver(), buf=ctx.createBuffer(2,ctx.sampleRate*dur,ctx.sampleRate);
  for(let c=0;c<2;c++){const ch=buf.getChannelData(c);for(let i=0;i<ch.length;i++)ch[i]=(Math.random()*2-1)*Math.pow(1-i/ch.length,2.5);}
  n.buffer=buf; return n;
}
function oscN(ctx,dest,freq,type,t0,dur,vol=0.4) {
  const o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type;o.frequency.value=freq;
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+0.05);g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  o.connect(g);g.connect(dest);o.start(t0);o.stop(t0+dur+0.1);
}
function noiseN(ctx,dest,t0,dur,vol=0.3) {
  const buf=ctx.createBuffer(1,ctx.sampleRate*dur,ctx.sampleRate),ch=buf.getChannelData(0);
  for(let i=0;i<ch.length;i++)ch[i]=Math.random()*2-1;
  const src=ctx.createBufferSource(),g=ctx.createGain();
  src.buffer=buf;g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  src.connect(g);g.connect(dest);src.start(t0);src.stop(t0+dur+0.05);
}

// Volume par catégorie × volume global
function catVol(key) {
  const catMap = {
    follow:'volFollow', sub_t1:'volSub', sub_t2:'volSub', sub_t3:'volSub', sub_prime:'volSub',
    resub:'volSub', gift:'volGift', giftbomb:'volGift',
    bits_sm:'volBits', bits_md:'volBits', bits_lg:'volBits',
    don_sm:'volDon', don_md:'volDon', don_lg:'volDon',
    raid:'volRaid', host:'volRaid', hype_start:'volHype', hype_level:'volHype',
  };
  const catField = catMap[key] || 'volFollow';
  const cat  = clamp((parseInt(fd(catField))    ?? 70) / 100, 0, 1);
  const glob = clamp((parseInt(fd('soundVolume'))??70) / 100, 0, 1);
  return cat * glob;
}

const SOUNDS = {
  follow:    (ctx,vol)=>{const rev=impulse(ctx,1.2),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;[[523.25,'sine'],[659.25,'sine'],[783.99,'sine'],[1046.5,'sine']].forEach(([f,tp],i)=>{oscN(ctx,m,f,tp,t+i*.13,.8,.5);oscN(ctx,m,f*2,'sine',t+i*.13+.05,.4,.14);});},
  sub_t1:    (ctx,vol)=>{const rev=impulse(ctx,1.8),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;[[233.08,'sawtooth'],[293.66,'sawtooth'],[349.23,'sawtooth']].forEach(([f,tp])=>{oscN(ctx,m,f,tp,t,1.8,.25);oscN(ctx,m,f*2,'sine',t,1.8,.1);});[[523.25,'square'],[659.25,'square'],[783.99,'square'],[1046.5,'square']].forEach(([f,tp],i)=>oscN(ctx,m,f,tp,t+.1+i*.15,.5,.35));},
  sub_t2:    (ctx,vol)=>{const rev=impulse(ctx,2.0),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;[[174.61,'sawtooth'],[220,'sawtooth'],[261.63,'sawtooth']].forEach(([f])=>oscN(ctx,m,f,'sawtooth',t,2.2,.28));[[523.25,'square'],[698.46,'square'],[880,'square'],[1046.5,'square'],[1318.51,'square']].forEach(([f],i)=>oscN(ctx,m,f,'square',t+.05+i*.12,.6,.3));noiseN(ctx,m,t,.08,.4);},
  sub_t3:    (ctx,vol)=>{const rev=impulse(ctx,2.5),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;[0,.08,.15].forEach(dt=>noiseN(ctx,m,t+dt,.08,.55));[[87.31,'sawtooth'],[110,'sawtooth'],[130.81,'sawtooth']].forEach(([f])=>oscN(ctx,m,f,'sawtooth',t,2.5,.3));[[523.25,'square'],[659.25,'square'],[783.99,'square'],[1046.5,'square'],[1318.51,'square'],[1567.98,'square']].forEach(([f],i)=>oscN(ctx,m,f,'square',t+.1+i*.1,1.0,.28));[2093,2637,3136].forEach((f,i)=>oscN(ctx,m,f,'sine',t+.8+i*.1,.8,.12));},
  sub_prime: (ctx,vol)=>{const rev=impulse(ctx,1.5),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;[659.25,830.61,987.77,1318.51,1661.22].forEach((f,i)=>{oscN(ctx,m,f,'sine',t+i*.1,.7,.35);oscN(ctx,m,f*1.5,'sine',t+i*.1+.05,.4,.12);});},
  gift:      (ctx,vol)=>{const rev=impulse(ctx,1.2),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;noiseN(ctx,m,t,.06,.4);[[523.25,'square'],[698.46,'square'],[880,'square'],[1046.5,'square']].forEach(([f],i)=>oscN(ctx,m,f,'square',t+.05+i*.1,.5,.32));},
  giftbomb:  (ctx,vol)=>{const rev=impulse(ctx,2.2),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;[0,.08,.15].forEach(dt=>noiseN(ctx,m,t+dt,.08,.5));[[87.31,'sawtooth'],[130.81,'sawtooth']].forEach(([f])=>oscN(ctx,m,f,'sawtooth',t,2.0,.28));[[523.25,'square'],[659.25,'square'],[783.99,'square'],[1046.5,'square'],[1318.51,'square'],[1567.98,'square'],[2093,'square']].forEach(([f],i)=>oscN(ctx,m,f,'square',t+.12+i*.09,.9,.25));},
  bits_sm:   (ctx,vol)=>{const m=ctx.createGain();m.gain.value=vol;m.connect(ctx.destination);const t=ctx.currentTime;[1046.5,1318.51,1567.98].forEach((f,i)=>oscN(ctx,m,f,'sine',t+i*.08,.4,.4));},
  bits_md:   (ctx,vol)=>{const rev=impulse(ctx,1.0),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;noiseN(ctx,m,t,.05,.3);[783.99,987.77,1174.66,1396.91,1567.98].forEach((f,i)=>oscN(ctx,m,f,'sine',t+i*.07,.5,.38));},
  bits_lg:   (ctx,vol)=>{const rev=impulse(ctx,1.8),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;[0,.06,.12].forEach(dt=>noiseN(ctx,m,t+dt,.07,.45));[[261.63,'sawtooth'],[329.63,'sawtooth'],[392,'sawtooth']].forEach(([f])=>oscN(ctx,m,f,'sawtooth',t,1.8,.2));[523.25,659.25,783.99,1046.5,1318.51,1567.98].forEach((f,i)=>oscN(ctx,m,f,'sine',t+.1+i*.08,.8,.35));},
  don_sm:    (ctx,vol)=>{const m=ctx.createGain();m.gain.value=vol;m.connect(ctx.destination);const t=ctx.currentTime;[1318.51,1046.5,1318.51].forEach((f,i)=>oscN(ctx,m,f,'triangle',t+i*.05,.3,.45));},
  don_md:    (ctx,vol)=>{const rev=impulse(ctx,1.2),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;noiseN(ctx,m,t,.05,.35);[659.25,830.61,1046.5,1318.51,1567.98].forEach((f,i)=>oscN(ctx,m,f,'triangle',t+i*.09,.6,.4));},
  don_lg:    (ctx,vol)=>{const rev=impulse(ctx,2.0),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;[0,.05,.1,.15].forEach(dt=>noiseN(ctx,m,t+dt,.07,.5));[[130.81,'sawtooth'],[164.81,'sawtooth'],[196,'sawtooth']].forEach(([f])=>oscN(ctx,m,f,'sawtooth',t,2.2,.22));[523.25,659.25,783.99,1046.5,1318.51,1567.98,2093].forEach((f,i)=>oscN(ctx,m,f,'triangle',t+.15+i*.08,1.0,.3));},
  raid:      (ctx,vol)=>{const rev=impulse(ctx,2.5),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;[0,.25,.45,.6,.7].forEach(dt=>{noiseN(ctx,m,t+dt,.12,.55);oscN(ctx,m,80,'sine',t+dt,.2,.6);});[[174.61,'sawtooth'],[220,'sawtooth'],[261.63,'sawtooth']].forEach(([f])=>oscN(ctx,m,f,'sawtooth',t+.75,2.0,.3));oscN(ctx,m,349.23,'square',t+.75,1.5,.25);},
  host:      (ctx,vol)=>{const rev=impulse(ctx,1.0),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;[523.25,659.25,783.99,880].forEach((f,i)=>oscN(ctx,m,f,'sine',t+i*.12,.6,.3));},
  hype:      (ctx,vol)=>{const rev=impulse(ctx,1.6),m=ctx.createGain();m.gain.value=vol;m.connect(rev);rev.connect(ctx.destination);const t=ctx.currentTime;noiseN(ctx,m,t,.1,.5);const sw=ctx.createOscillator(),sg=ctx.createGain();sw.type='sawtooth';sw.frequency.setValueAtTime(200,t);sw.frequency.exponentialRampToValueAtTime(900,t+.6);sg.gain.setValueAtTime(.4,t);sg.gain.exponentialRampToValueAtTime(.001,t+.8);sw.connect(sg);sg.connect(m);sw.start(t);sw.stop(t+.9);[523.25,659.25,880,1046.5,1318.51,1567.98].forEach((f,i)=>oscN(ctx,m,f,'square',t+.5+i*.09,.7,.28));}
};

function playSound(key) {
  try {
    const ctx = getACtx();
    const vol = catVol(key);
    if (vol > 0 && SOUNDS[key]) SOUNDS[key](ctx, vol);
  } catch(e) { console.warn('Audio:', e); }
}

// ══════════════════════════════════════════════════════
// ── MESSAGES ─────────────────────────────────────────
// ══════════════════════════════════════════════════════
const MSG = {
  follow:     ["{n} a rejoint l'armée des damnés !",    "{n} a rallié les forces des ténèbres !",       "Un nouveau serviteur s'élève : {n} !"],
  sub_t1:     ["{n} a signé un pacte de sang !",         "{n} s'est lié pour l'éternité !",              "Le sang de {n} scelle le contrat !"],
  sub_t2:     ["{n} forge un pacte de fer et de sang !", "{n} a prouvé sa loyauté absolue !",            "L'âme de {n} appartient aux ténèbres !"],
  sub_t3:     ["{n} a prêté serment éternel aux enfers !","{n} est devenu un champion des damnés !",    "Le pacte le plus puissant lie {n} à jamais !"],
  sub_prime:  ["{n} a signé avec le sang d'Amazon !",    "{n} scelle un pacte Prime !",                  "Prime ouvre les portes à {n} !"],
  resub:      ["{n} honore son pacte depuis {months} mois !", "{n} reste fidèle depuis {months} mois !", "{months} mois de loyauté indéfectible pour {n} !"],
  gift:       ["{giver} offre un pacte à {n} !",         "{giver} enrôle {n} de force !",               "Par la grâce de {giver}, {n} rejoint les rangs !"],
  giftbomb:   ["{giver} déchaîne {count} pactes de sang !", "{giver} enrôle {count} âmes d'un coup !", "L'armée grandit : {count} pactes signés par {giver} !"],
  bits_sm:    ["{n} offre {amount} fragments d'âme !",   "{n} contribue {amount} éclats de cristal !",  "De {n} : {amount} âmes pour la cause !"],
  bits_md:    ["{n} invoque {amount} fragments d'âme !", "{n} déverse {amount} éclats de puissance !",  "{amount} fragments d'âme de la part de {n} !"],
  bits_lg:    ["{n} sacrifie {amount} âmes aux enfers !", "{n} éclate {amount} cristaux d'âme !",       "COLOSSAL : {amount} âmes données par {n} !"],
  don_sm:     ["{n} sacrifie {amount}€ à la cause !",    "{n} offre {amount}€ en tribut !",              "Don de {n} : {amount}€ pour les damnés !"],
  don_md:     ["{n} verse {amount}€ dans le chaudron !",  "{n} brûle {amount}€ en offrande !",          "Seigneur {n} offre {amount}€ aux ténèbres !"],
  don_lg:     ["{n} sacrifie {amount}€ ! Les enfers tremblent !", "DÉMONIAQUE ! {n} offre {amount}€ !", "{amount}€ ! {n} vient de secouer les enfers !"],
  raid:       ["{n} débarque avec {count} guerriers !",   "RAID ! {n} et ses {count} légionnaires !",   "{n} mène l'assaut avec {count} âmes !"],
  host:       ["{n} envoie ses légions !",                "{n} ouvre les portes de son royaume !",       "L'armée de {n} débarque ici !"],
  hype_start: ["Le Hype Train démarre ! Montez à bord !", "HYPE ! Le train vient de partir !",           "ATTENTION ! Le Hype Train est en route !"],
  hype_level: ["NIVEAU {level} ! Le Hype Train accélère !", "On monte ! Hype Train niveau {level} !",   "INCROYABLE ! Niveau {level} atteint !"],
};

function buildMsg(type, data) {
  const v=MSG[type]||['{n} déclenche quelque chose !'];
  return pick(v)
    .replace(/{n}/g,     data.name  ||'Quelqu\'un')
    .replace(/{giver}/g, data.giver ||'Quelqu\'un')
    .replace(/{amount}/g,data.amount||'0')
    .replace(/{months}/g,data.months||'1')
    .replace(/{count}/g, data.count ||'1')
    .replace(/{level}/g, data.level ||'?');
}

// ══════════════════════════════════════════════════════
// ── SVG ILLUSTRATIONS ────────────────────────────────
// ══════════════════════════════════════════════════════
function darken(hex,a){if(!hex||!hex.startsWith('#'))return hex;const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);return`#${Math.max(0,Math.round(r*(1-a))).toString(16).padStart(2,'0')}${Math.max(0,Math.round(g*(1-a))).toString(16).padStart(2,'0')}${Math.max(0,Math.round(b*(1-a))).toString(16).padStart(2,'0')}`;}

const SVG = {
  potion: c=>`<svg viewBox="0 0 200 280" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c}"/><stop offset="100%" stop-color="${darken(c,.5)}"/></linearGradient><filter id="pglow"><feGaussianBlur stdDeviation="8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><ellipse cx="100" cy="215" rx="68" ry="12" fill="${c}" opacity=".25" filter="url(#pglow)"/><path d="M60 95 C42 115 28 210 32 235 Q100 258 168 235 C172 210 158 115 140 95 Z" fill="url(#pg)" stroke="${c}" stroke-width="2"/><path d="M72 92 L68 52 Q100 38 132 52 L128 92 Z" fill="${c}" stroke="${darken(c,.3)}" stroke-width="1.5"/><rect x="74" y="30" width="52" height="26" rx="10" fill="#7a4a20" stroke="#5a3010" stroke-width="1.5"/><rect x="78" y="34" width="44" height="18" rx="7" fill="#9a6030"/><ellipse cx="75" cy="178" rx="12" ry="30" fill="rgba(255,255,255,.22)" transform="rotate(-10 75 178)"/><rect x="88" y="150" width="10" height="30" rx="2" fill="rgba(255,255,255,.55)"/><rect x="76" y="162" width="34" height="10" rx="2" fill="rgba(255,255,255,.55)"/></svg>`,
  gem: (c,label)=>`<svg viewBox="0 0 220 240" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="rgba(255,255,255,.8)"/><stop offset="40%" stop-color="${c}"/><stop offset="100%" stop-color="${darken(c,.4)}"/></linearGradient><filter id="gglow"><feGaussianBlur stdDeviation="12"/></filter></defs><polygon points="110,20 195,80 195,170 110,230 25,170 25,80" fill="${c}" opacity=".3" filter="url(#gglow)"/><polygon points="110,20 195,80 195,170 110,230 25,170 25,80" fill="url(#gg)" stroke="${c}" stroke-width="2"/><polygon points="110,20 195,80 110,82 25,80" fill="rgba(255,255,255,.35)"/><polygon points="110,82 195,80 195,170 110,230" fill="${c}" opacity=".7"/><polygon points="110,82 25,80 25,170 110,230" fill="${darken(c,.2)}" opacity=".8"/><polygon points="110,20 145,80 110,82 75,80" fill="rgba(255,255,255,.6)"/><ellipse cx="80" cy="65" rx="18" ry="8" fill="rgba(255,255,255,.4)" transform="rotate(-15 80 65)"/></svg>`,
  chest: ()=>`<svg viewBox="0 0 260 220" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#cc7700"/><stop offset="100%" stop-color="#7a4400"/></linearGradient><filter id="cglow"><feGaussianBlur stdDeviation="8"/></filter></defs><ellipse cx="130" cy="200" rx="90" ry="14" fill="#ffaa00" opacity=".2" filter="url(#cglow)"/><path d="M20 105 Q20 60 130 60 Q240 60 240 105 L240 120 Q130 80 20 120 Z" fill="url(#cg)" stroke="#ffcc44" stroke-width="2"/><rect x="20" y="118" width="220" height="78" rx="8" fill="url(#cg)" stroke="#ffcc44" stroke-width="2"/><path d="M20 110 Q130 72 240 110 L240 120 Q130 82 20 120 Z" fill="#ffcc44"/><rect x="20" y="148" width="220" height="18" fill="#ffcc44"/><rect x="112" y="152" width="36" height="28" rx="5" fill="#996600" stroke="#ffcc44" stroke-width="1.5"/><path d="M118 152 Q118 138 130 138 Q142 138 142 152" fill="none" stroke="#ffcc44" stroke-width="3"/><circle cx="130" cy="165" r="5" fill="#ffdd44"/><ellipse cx="80" cy="110" rx="14" ry="8" fill="#ffdd44" transform="rotate(-20 80 110)"/><ellipse cx="55" cy="92" rx="12" ry="7" fill="#ffcc00" transform="rotate(-35 55 92)"/><ellipse cx="175" cy="100" rx="13" ry="7" fill="#ffdd44" transform="rotate(20 175 100)"/><ellipse cx="130" cy="80" rx="15" ry="9" fill="#ffee66"/></svg>`,
  shard: c=>`<svg viewBox="0 0 200 260" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="rgba(255,255,255,.9)"/><stop offset="50%" stop-color="${c}"/><stop offset="100%" stop-color="${darken(c,.4)}"/></linearGradient><filter id="sglow"><feGaussianBlur stdDeviation="12"/></filter></defs><polygon points="100,10 140,60 160,130 130,200 100,250 70,200 40,130 60,60" fill="${c}" opacity=".35" filter="url(#sglow)"/><polygon points="100,10 140,60 160,130 130,200 100,250 70,200 40,130 60,60" fill="url(#sg)" stroke="${c}" stroke-width="1.5"/><polygon points="100,10 140,60 100,100 60,60" fill="rgba(255,255,255,.4)"/><polygon points="100,100 140,60 160,130 130,200" fill="${c}" opacity=".6"/><polygon points="100,100 60,60 40,130 70,200" fill="${darken(c,.2)}" opacity=".7"/><ellipse cx="80" cy="55" rx="15" ry="8" fill="rgba(255,255,255,.5)" transform="rotate(-20 80 55)"/><circle cx="100" cy="130" r="18" fill="${c}" opacity=".4" filter="url(#sglow)"/><circle cx="100" cy="130" r="8" fill="rgba(255,255,255,.7)"/></svg>`,
  coins: c=>`<svg viewBox="0 0 260 220" xmlns="http://www.w3.org/2000/svg"><defs><filter id="cg2"><feGaussianBlur stdDeviation="8"/></filter></defs><ellipse cx="130" cy="200" rx="80" ry="12" fill="${c}" opacity=".3" filter="url(#cg2)"/><ellipse cx="90" cy="143" rx="35" ry="12" fill="${c}"/><ellipse cx="90" cy="119" rx="35" ry="12" fill="${darken(c,.15)}"/><ellipse cx="170" cy="136" rx="35" ry="12" fill="${c}"/><ellipse cx="170" cy="112" rx="35" ry="12" fill="${darken(c,.15)}"/><ellipse cx="130" cy="154" rx="40" ry="14" fill="${c}"/><ellipse cx="130" cy="140" rx="40" ry="14" fill="${darken(c,.15)}"/><ellipse cx="130" cy="126" rx="40" ry="14" fill="${c}"/><ellipse cx="130" cy="112" rx="40" ry="14" fill="${darken(c,.15)}"/><ellipse cx="130" cy="98" rx="40" ry="14" fill="${c}"/><ellipse cx="130" cy="84" rx="40" ry="14" fill="${darken(c,.1)}"/><ellipse cx="118" cy="82" rx="14" ry="5" fill="rgba(255,255,255,.45)"/><ellipse cx="55" cy="75" rx="20" ry="7" fill="${c}" transform="rotate(-30 55 75)"/><ellipse cx="205" cy="65" rx="18" ry="6" fill="${c}" transform="rotate(25 205 65)"/><ellipse cx="165" cy="45" rx="16" ry="5.5" fill="${c}" transform="rotate(-15 165 45)"/><text x="130" y="89" text-anchor="middle" font-size="18" fill="rgba(80,40,0,.8)" font-weight="bold">€</text></svg>`,
  swords: ()=>`<svg viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="sw1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="50%" stop-color="#cccccc"/><stop offset="100%" stop-color="#888"/></linearGradient><filter id="sfire"><feGaussianBlur stdDeviation="6"/></filter></defs><ellipse cx="140" cy="140" rx="32" ry="32" fill="#ff4400" opacity=".5" filter="url(#sfire)"/><ellipse cx="140" cy="140" rx="16" ry="16" fill="#ffcc00" opacity=".6" filter="url(#sfire)"/><g transform="rotate(45 140 140)"><rect x="128" y="20" width="24" height="220" rx="2" fill="url(#sw1)"/><rect x="100" y="155" width="80" height="16" rx="4" fill="#cc8800" stroke="#ffcc44" stroke-width="1"/><rect x="130" y="171" width="20" height="60" rx="3" fill="#8B4513"/><circle cx="140" cy="237" r="12" fill="#cc8800" stroke="#ffcc44" stroke-width="1"/><rect x="128" y="20" width="4" height="200" rx="1" fill="rgba(255,255,255,.6)"/><polygon points="128,20 140,5 152,20" fill="url(#sw1)"/></g><g transform="rotate(-45 140 140)"><rect x="128" y="20" width="24" height="220" rx="2" fill="url(#sw1)"/><rect x="100" y="155" width="80" height="16" rx="4" fill="#cc8800" stroke="#ffcc44" stroke-width="1"/><rect x="130" y="171" width="20" height="60" rx="3" fill="#8B4513"/><circle cx="140" cy="237" r="12" fill="#cc8800" stroke="#ffcc44" stroke-width="1"/><rect x="148" y="20" width="4" height="200" rx="1" fill="rgba(255,255,255,.6)"/><polygon points="128,20 140,5 152,20" fill="url(#sw1)"/></g></svg>`,
  banner: c=>`<svg viewBox="0 0 220 260" xmlns="http://www.w3.org/2000/svg"><defs><filter id="bglow2"><feGaussianBlur stdDeviation="8"/></filter></defs><rect x="100" y="10" width="10" height="240" rx="5" fill="#8B4513"/><polygon points="110,30 200,70 110,130" fill="${c}" stroke="${darken(c,.2)}" stroke-width="2"/><polygon points="110,30 200,70 110,130" fill="${c}" opacity=".3" filter="url(#bglow2)"/><polygon points="112,33 194,70 112,126" fill="rgba(255,255,255,.2)"/><text x="155" y="92" text-anchor="middle" font-size="40" fill="rgba(255,255,255,.8)">⚔</text></svg>`,
  hype: (lv=1)=>{const rays=[0,45,90,135,180,225,270,315].map(a=>`<line x1="120" y1="120" x2="${(120+95*Math.cos(a*Math.PI/180)).toFixed(1)}" y2="${(120+95*Math.sin(a*Math.PI/180)).toFixed(1)}" stroke="#ffcc00" stroke-width="1.5" opacity=".3"/>`).join('');return`<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="htg" cx="50%" cy="50%"><stop offset="0%" stop-color="#ffffff"/><stop offset="30%" stop-color="#ffcc00"/><stop offset="70%" stop-color="#ff8800"/><stop offset="100%" stop-color="#ff4400"/></radialGradient><filter id="htglow"><feGaussianBlur stdDeviation="10"/></filter></defs><circle cx="120" cy="120" r="115" fill="none" stroke="#ff4400" stroke-width="1.5" opacity=".25"/><circle cx="120" cy="120" r="100" fill="none" stroke="#ff8800" stroke-width="1" opacity=".35"/><circle cx="120" cy="120" r="85" fill="none" stroke="#ffcc00" stroke-width="1" opacity=".45"/>${rays}<circle cx="120" cy="120" r="78" fill="#ff8800" opacity=".4" filter="url(#htglow)"/><circle cx="120" cy="120" r="62" fill="url(#htg)"/><circle cx="120" cy="120" r="42" fill="rgba(255,255,255,.18)"/><text x="120" y="108" text-anchor="middle" font-size="18" font-family="'Cinzel',serif" fill="rgba(60,30,0,.9)" font-weight="700" letter-spacing=".1em">NIVEAU</text><text x="120" y="152" text-anchor="middle" font-size="54" font-family="'Cinzel',serif" fill="rgba(40,20,0,.95)" font-weight="900">${lv}</text></svg>`;},
};

// ══════════════════════════════════════════════════════
// ── ALERT CONFIG ─────────────────────────────────────
// ══════════════════════════════════════════════════════
function getConfig(type) {
  const C = {
    follow:     {label:'NOUVEAU SUIVEUR',   color:'#ff0055',bgInner:'rgba(200,0,60,.4)',  particles:['♥','♥','♡'],pColors:['#ff0055','#ff69b4','#ff0000','#ff88bb','#fff'],illo:'potion', sound:'follow',  tier:null,    intensity:1,shake:false},
    sub_t1:     {label:'ABONNEMENT',        color:'#9900ff',bgInner:'rgba(100,0,200,.4)', particles:['★','✦','◆'], pColors:['#9900ff','#cc44ff','#fff','#aa00ff'],         illo:'gem_t1',  sound:'sub_t1', tier:'TIER 1',intensity:1,shake:false},
    sub_t2:     {label:'ABONNEMENT',        color:'#ffaa00',bgInner:'rgba(180,100,0,.4)',particles:['★','✦','◈'],  pColors:['#ffaa00','#ffdd44','#fff','#ffcc00'],         illo:'gem_t2',  sound:'sub_t2', tier:'TIER 2',intensity:2,shake:false},
    sub_t3:     {label:'ABONNEMENT',        color:'#ffffff',bgInner:'rgba(200,150,0,.35)',particles:['★','✦','♦'], pColors:['#ff0000','#ff8800','#ffff00','#00ff88','#0088ff','#8800ff','#fff'],illo:'gem_t3',sound:'sub_t3',tier:'TIER 3 ⚡',intensity:3,shake:true},
    sub_prime:  {label:'ABONNEMENT',        color:'#00ccff',bgInner:'rgba(0,120,200,.4)', particles:['★','✦','◆'], pColors:['#00ccff','#44ddff','#fff','#0088ff'],         illo:'gem_prime',sound:'sub_prime',tier:'PRIME',intensity:1,shake:false},
    resub:      {label:'RÉABONNEMENT',      color:'#9900ff',bgInner:'rgba(100,0,200,.35)',particles:['★','✦'],     pColors:['#9900ff','#cc44ff','#fff'],                   illo:'gem_t1',  sound:'sub_t1', tier:null,    intensity:1,shake:false},
    gift:       {label:'DON D\'ABON.',      color:'#ff8800',bgInner:'rgba(180,80,0,.4)',  particles:['⭐','★','◈'], pColors:['#ff8800','#ffcc00','#fff','#ffaa00'],         illo:'chest',   sound:'gift',   tier:'CADEAU',intensity:2,shake:false},
    giftbomb:   {label:'BOMBE DE DONS',     color:'#ff8800',bgInner:'rgba(200,80,0,.5)',  particles:['⭐','★','◆'], pColors:['#ff8800','#ffcc00','#fff','#ff0055','#9900ff'],illo:'chest',  sound:'giftbomb',tier:null,   intensity:3,shake:true},
    bits_sm:    {label:'BITS',              color:'#4488ff',bgInner:'rgba(0,60,180,.35)', particles:['◆','✦'],     pColors:['#4488ff','#88ccff','#fff'],                   illo:'shard_sm',sound:'bits_sm',tier:null,    intensity:1,shake:false},
    bits_md:    {label:'BITS',              color:'#aa00ff',bgInner:'rgba(100,0,200,.4)', particles:['◆','✦','★'], pColors:['#aa00ff','#dd44ff','#fff'],                   illo:'shard_md',sound:'bits_md',tier:null,    intensity:2,shake:false},
    bits_lg:    {label:'BITS',              color:'#ffffff',bgInner:'rgba(150,0,200,.4)', particles:['◆','✦','⭐'], pColors:['#f00','#f80','#ff0','#0f8','#08f','#80f'],    illo:'shard_lg',sound:'bits_lg',tier:null,    intensity:3,shake:true},
    don_sm:     {label:'DONATION',          color:'#00cc44',bgInner:'rgba(0,140,40,.35)', particles:['◆','✦'],     pColors:['#00cc44','#44ff88','#fff'],                   illo:'coins_sm',sound:'don_sm', tier:null,    intensity:1,shake:false},
    don_md:     {label:'DONATION',          color:'#ffaa00',bgInner:'rgba(180,100,0,.4)',particles:['⭐','◆'],     pColors:['#ffaa00','#ffdd44','#fff'],                   illo:'coins_md',sound:'don_md', tier:null,    intensity:2,shake:false},
    don_lg:     {label:'DONATION',          color:'#ffffff',bgInner:'rgba(200,150,0,.4)', particles:['⭐','★','◆'], pColors:['#ffaa00','#ff0055','#08f','#fff','#ffdd44'],  illo:'coins_lg',sound:'don_lg', tier:'VIP',   intensity:3,shake:true},
    raid:       {label:'RAID',              color:'#ff4400',bgInner:'rgba(200,50,0,.5)',  particles:['⚔','✦','★'], pColors:['#ff4400','#ff8800','#ffcc00','#f00'],         illo:'swords',  sound:'raid',   tier:null,    intensity:3,shake:true},
    host:       {label:'HOST',              color:'#0088ff',bgInner:'rgba(0,80,180,.4)',  particles:['⭐','✦'],     pColors:['#0088ff','#44ccff','#fff'],                   illo:'banner',  sound:'host',   tier:null,    intensity:1,shake:false},
    hype_start: {label:'HYPE TRAIN',        color:'#ff8800',bgInner:'rgba(200,80,0,.5)',  particles:['⚡','★','✦'], pColors:['#ff8800','#ffcc00','#ff4400','#fff'],         illo:'hype_1',  sound:'hype',   tier:'DÉMARRAGE',intensity:2,shake:false},
    hype_level: {label:'HYPE TRAIN',        color:'#ffcc00',bgInner:'rgba(200,130,0,.5)', particles:['⚡','★','⭐'], pColors:['#ff0000','#ff8800','#ffff00','#fff'],         illo:'hype_lv', sound:'hype',   tier:null,    intensity:3,shake:true},
  };
  return C[type]||C['follow'];
}

function getIllo(key,cfg,data) {
  if(key==='potion')    return SVG.potion(cfg.color);
  if(key==='gem_t1')    return SVG.gem('#9900ff');
  if(key==='gem_t2')    return SVG.gem('#ffaa00');
  if(key==='gem_t3')    return SVG.gem('#ffffff');
  if(key==='gem_prime') return SVG.gem('#00ccff');
  if(key==='chest')     return SVG.chest();
  if(key==='shard_sm')  return SVG.shard('#4488ff');
  if(key==='shard_md')  return SVG.shard('#aa00ff');
  if(key==='shard_lg')  return SVG.shard('#ffffff');
  if(key==='coins_sm')  return SVG.coins('#00cc44');
  if(key==='coins_md')  return SVG.coins('#ffaa00');
  if(key==='coins_lg')  return SVG.coins('#ffdd00');
  if(key==='swords')    return SVG.swords();
  if(key==='banner')    return SVG.banner(cfg.color);
  if(key==='hype_1')    return SVG.hype(1);
  if(key==='hype_lv')   return SVG.hype(data.level||2);
  return SVG.potion(cfg.color);
}

// ══════════════════════════════════════════════════════
// ── PARTICLES ────────────────────────────────────────
// ══════════════════════════════════════════════════════
function spawnParticle(container, cfg, burst=false) {
  const el = document.createElement('div');
  el.className = burst ? 'ap burst' : 'ap';
  const sym   = pick(cfg.pSymbols||['✦']);
  const color = pick(cfg.pColors);
  const size  = rand(cfg.minSz||18, cfg.maxSz||52);
  const dur   = rand(cfg.minDur||1.2, cfg.maxDur||3.5);
  const dx    = burst ? rand(-500,500) : rand(-80,80);
  const dy    = burst ? rand(-500,-60) : -rand(200,700);
  const rot   = rand(0,720);
  const sc    = rand(0,0.25);

  el.textContent = sym;
  el.style.cssText = `
    font-size:${size}px;color:${color};line-height:1;
    text-shadow:0 0 ${Math.round(size*.6)}px ${color};
    --ap-x:${dx}px;--ap-y:${dy}px;--ap-rot:${rot}deg;--ap-sc:${sc};
    animation-duration:${dur}s;animation-delay:${rand(0,0.25)}s;
    ${burst
      ? `left:calc(50% + ${rand(-400,400)}px);top:calc(50% + ${rand(-300,300)}px);`
      : `left:${rand(0,1920)}px;top:${rand(-60,1080)}px;`}
  `;
  container.appendChild(el);
  el.addEventListener('animationend',()=>{try{el.remove();}catch(e){}});
}

function startParticles(cfg, intensity) {
  clearInterval(pTimer);
  const pc   = document.getElementById('alert-particles');

  // Speed & qty from fieldData
  const speedMap = {slow:2.2,normal:1.0,fast:0.5};
  const qtyMap   = {low:0.35,normal:1.0,high:2.0,extreme:4.0};
  const sMult    = speedMap[fd('particleSpeed')||'normal']||1.0;
  const qMult    = qtyMap[fd('particleQty')||'normal']||1.0;
  const adjInt   = (intensity||1) * qMult;

  const pCfg = {
    ...cfg, pSymbols:cfg.particles,
    minSz:18, maxSz:55,
    minDur:1.4*sMult, maxDur:4.0*sMult,
  };

  // Burst initial
  const bCount = Math.round(20 * adjInt);
  for(let i=0;i<bCount;i++) setTimeout(()=>spawnParticle(pc,pCfg,true), rand(0,500));

  // Continuous
  const interval  = Math.max(60, 380/adjInt);
  const perTick   = adjInt>=6?8:adjInt>=3?5:adjInt>=2?3:2;
  pTimer = setInterval(()=>{ for(let i=0;i<perTick;i++) spawnParticle(pc,pCfg); }, interval);
}

function stopParticles() { clearInterval(pTimer); pTimer=null; }

// ══════════════════════════════════════════════════════
// ── SCREEN FX ────────────────────────────────────────
// ══════════════════════════════════════════════════════
function flashScreen(color) {
  let fl=document.getElementById('screen-flash');
  if(!fl){fl=document.createElement('div');fl.id='screen-flash';document.body.appendChild(fl);}
  fl.style.setProperty('--flash-color',color);
  fl.classList.remove('flash'); void fl.offsetWidth; fl.classList.add('flash');
  setTimeout(()=>fl.classList.remove('flash'),500);
}
function shakeScreen() {
  const w=document.getElementById('alert-wrapper'); if(!w)return;
  w.classList.remove('shaking'); void w.offsetWidth; w.classList.add('shaking');
  setTimeout(()=>w.classList.remove('shaking'),750);
}

// ══════════════════════════════════════════════════════
// ── BUILD ALERT ──────────────────────────────────────
// ══════════════════════════════════════════════════════
function buildAlert(data) {
  const cfg   = getConfig(data.type);
  const stage = document.getElementById('alert-stage');
  const bg    = document.getElementById('alert-bg');
  const isRainbow = cfg.intensity >= 3;
  setVar('--alert-color', cfg.color);

  // Illustration entry animation
  const entryMap = {slam:'illoEntry', fromLeft:'illoFromLeft', fromSky:'illoFromSky', fromGround:'illoFromGround'};
  const entryAnim = entryMap[fd('illoEntryAnim')||'slam']||'illoEntry';
  const loopAnim  = isRainbow ? 'illoRainbow' : 'illoPulse';
  const loopDur   = isRainbow ? '3s' : '2s';
  const loopTF    = isRainbow ? 'linear' : 'ease-in-out';

  // Corner SVG
  const csq = c=>`<svg viewBox="0 0 80 80" width="80" height="80" xmlns="http://www.w3.org/2000/svg"><polyline points="76,4 4,4 4,76" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="square"/><polyline points="76,10 10,10 10,76" fill="none" stroke="${c}" stroke-width="1" stroke-linecap="square" opacity=".5"/><circle cx="4" cy="4" r="6" fill="#0a0005" stroke="${c}" stroke-width="1.5"/><circle cx="4" cy="4" r="3" fill="${c}" opacity=".8"/><polygon points="74,4 76,2 78,4 76,6" fill="${c}"/><polygon points="4,74 2,76 4,78 6,76" fill="${c}"/></svg>`;

  let tierHTML   = data.tier ? `<div class="alert-tier">${data.tier}</div>` : cfg.tier ? `<div class="alert-tier">${cfg.tier}</div>` : '';
  let detailHTML = '';
  if(data.months && parseInt(data.months)>0) detailHTML=`<div class="alert-detail">⚔ ${data.months} mois de loyauté ⚔</div>`;
  else if(data.amount&&data.type.startsWith('bits'))  detailHTML=`<div class="alert-detail">${data.amount} Bits</div>`;
  else if(data.amount&&data.type.startsWith('don'))   detailHTML=`<div class="alert-detail">${data.amount} €</div>`;
  else if(data.count&&data.type.startsWith('gift'))   detailHTML=`<div class="alert-detail">${data.count} abonnements</div>`;
  else if(data.count&&data.type==='raid')              detailHTML=`<div class="alert-detail">${data.count} guerriers</div>`;
  else if(data.level&&data.type.startsWith('hype'))   detailHTML=`<div class="alert-detail">⚡ Niveau ${data.level} ⚡</div>`;

  stage.innerHTML = `
    <div class="alert-corners">
      <div class="alert-corner-svg tl">${csq(cfg.color)}</div>
      <div class="alert-corner-svg tr">${csq(cfg.color)}</div>
      <div class="alert-corner-svg bl">${csq(cfg.color)}</div>
      <div class="alert-corner-svg br">${csq(cfg.color)}</div>
    </div>
    <div class="alert-illo" id="illo-el">${getIllo(cfg.illo,cfg,data)}</div>
    <div class="alert-frame-h"></div>
    <div class="alert-label">${cfg.label}</div>
    ${tierHTML}
    <div class="alert-username ${isRainbow?'rainbow-text':''}">${data.name||'Quelqu\'un'}</div>
    <div class="alert-message">${buildMsg(data.type,data)}</div>
    ${detailHTML}
    <div class="alert-frame-h bottom"></div>
  `;

  // Apply entry animation via inline style (avoids CSS class conflicts)
  const illoEl = document.getElementById('illo-el');
  if(illoEl) {
    illoEl.style.animation=`${entryAnim} .5s cubic-bezier(.34,1.56,.64,1) forwards, ${loopAnim} ${loopDur} ${loopTF} .5s infinite`;
  }

  bg.style.setProperty('--alert-bg-inner', cfg.bgInner);
  bg.classList.add('active');
  return cfg;
}

// ══════════════════════════════════════════════════════
// ── QUEUE ────────────────────────────────────────────
// ══════════════════════════════════════════════════════
function queueAlert(data) {
  const max = parseInt(fd('queueMax')) || 999;
  if(queue.length >= max) return; // sécurité (par défaut 999 = illimité)
  queue.push(data);
  if(!isPlaying) processQueue();
}

function processQueue() {
  if(queue.length===0){isPlaying=false;return;}
  isPlaying=true;
  const data=queue.shift();
  playAlert(data).then(()=>setTimeout(processQueue,600));
}

function playAlert(data) {
  return new Promise(resolve=>{
    const duration = (parseInt(fd('alertDuration'))||15)*1000;
    const stage    = document.getElementById('alert-stage');
    stage.style.opacity='1'; stage.className='';
    const cfg = buildAlert(data);
    flashScreen(cfg.color);
    if(cfg.shake) setTimeout(shakeScreen, 80);
    startParticles(cfg, cfg.intensity);
    setTimeout(()=>playSound(data.soundKey||data.type), 100);

    // Exit
    setTimeout(()=>{
      stopParticles();
      const exitType = fd('exitAnim')||'blast';
      const exitAnims = {blast:'alertExit',flyUp:'alertFlyUp',shatter:'alertShatter'};
      const exitDurs  = {blast:'0.7s',flyUp:'0.8s',shatter:'0.9s'};
      const eAnim = exitAnims[exitType]||'alertExit';
      const eDur  = exitDurs[exitType]||'0.7s';
      stage.style.animation = `${eAnim} ${eDur} ease forwards`;
      document.getElementById('alert-bg').classList.remove('active');
      setTimeout(()=>{
        stage.innerHTML=''; stage.className=''; stage.style.cssText='opacity:0';
        resolve();
      }, parseInt(eDur)*1000+100);
    }, duration - 900);
  });
}

// ══════════════════════════════════════════════════════
// ── SE LISTENERS ─────────────────────────────────────
// ══════════════════════════════════════════════════════
window.addEventListener('onWidgetLoad', function(obj) {
  fieldData = obj?.detail?.fieldData || {};
  applySettings();
});

window.addEventListener('onEventReceived', function(obj) {
  if(!obj?.detail) return;
  const {listener,event} = obj.detail;
  if(!event) return;

  // ── Test audio via boutons FIELDS ──
  if(listener==='widget-button') {
    const f = event.field||event.value||'';
    const testMap = {testSoundFollow:'follow',testSoundSub:'sub_t1',testSoundGift:'gift',testSoundBits:'bits_md',testSoundDon:'don_md',testSoundRaid:'raid',testSoundHype:'hype'};
    if(testMap[f]) { playSound(testMap[f]); return; }
  }

  // ── Follow ──
  if(listener==='follower-latest' && fd('enableFollow')!==false)
    queueAlert({type:'follow',name:event.name,soundKey:'follow'});

  // ── Sub ──
  else if(listener==='subscriber-latest' && fd('enableSub')!==false) {
    const tierN = parseInt(event.tier)||1000;
    const tierS = tierN>=3000?'t3':tierN>=2000?'t2':'t1';
    const isPrime = event.isPrime||(event.subPlan||'').toLowerCase()==='prime';
    if(event.bulkGifted) return;
    if(event.gifted) {
      if(fd('enableGift')!==false)
        queueAlert({type:'gift',name:event.name,giver:event.sender||'Quelqu\'un',soundKey:'gift'});
    } else if(event.type==='resub'||parseInt(event.months||0)>1) {
      const sk=isPrime?'sub_prime':'sub_'+tierS;
      queueAlert({type:'resub',name:event.name,months:event.months||event.streak,tier:isPrime?'PRIME':`TIER ${tierS.slice(1)}`,soundKey:sk});
    } else {
      const sk=isPrime?'sub_prime':'sub_'+tierS;
      queueAlert({type:sk,name:event.name,soundKey:sk});
    }
  }

  // ── Gift bomb ──
  else if(listener==='communityGiftPurchase-latest' && fd('enableGift')!==false)
    queueAlert({type:'giftbomb',name:event.name,giver:event.name,count:event.amount||event.gifted_count,soundKey:'giftbomb'});

  // ── Bits ──
  else if(listener==='cheer-latest' && fd('enableBits')!==false) {
    const amt=parseInt(event.amount)||0;
    const thMd=parseInt(fd('bitsThresholdMd'))||100, thLg=parseInt(fd('bitsThresholdLg'))||1000;
    const tier=amt>=thLg?'lg':amt>=thMd?'md':'sm';
    queueAlert({type:'bits_'+tier,name:event.name,amount:event.amount,soundKey:'bits_'+tier});
  }

  // ── Donation ──
  else if(listener==='tip-latest' && fd('enableDonation')!==false) {
    const amt=parseFloat(event.amount)||0;
    const thMd=parseFloat(fd('donThresholdMd'))||5, thLg=parseFloat(fd('donThresholdLg'))||20;
    const tier=amt>=thLg?'lg':amt>=thMd?'md':'sm';
    queueAlert({type:'don_'+tier,name:event.name,amount:amt.toFixed(2),soundKey:'don_'+tier});
  }

  // ── Raid ──
  else if(listener==='raid-latest' && fd('enableRaid')!==false)
    queueAlert({type:'raid',name:event.name,count:event.raiders||event.amount,soundKey:'raid'});

  // ── Host ──
  else if(listener==='host-latest' && fd('enableHost')!==false)
    queueAlert({type:'host',name:event.name,count:event.viewers,soundKey:'host'});

  // ── Hype Train ──
  else if(listener==='hype-train-started' && fd('enableHype')!==false)
    queueAlert({type:'hype_start',name:'Hype Train',level:1,soundKey:'hype'});

  else if(listener==='hype-train-level-up' && fd('enableHype')!==false)
    queueAlert({type:'hype_level',name:'Hype Train',level:event.level||event.progression?.level||'?',soundKey:'hype'});

  // ── Test SE (bouton "Émuler" dans l'éditeur) ──
  else if(listener==='event:test') {
    const tl=event?.listener||'follower-latest';
    if(tl.includes('follow'))    queueAlert({type:'follow',    name:'ShadowDancer', soundKey:'follow'});
    if(tl.includes('subscrib'))  queueAlert({type:'sub_t1',    name:'DarkStalker',  soundKey:'sub_t1'});
    if(tl.includes('cheer'))     queueAlert({type:'bits_md',   name:'TestViewer',  amount:'250', soundKey:'bits_md'});
    if(tl.includes('tip'))       queueAlert({type:'don_md',    name:'TestViewer',  amount:'10.00',soundKey:'don_md'});
    if(tl.includes('raid'))      queueAlert({type:'raid',      name:'ClanDiablo',  count:'312', soundKey:'raid'});
    if(tl.includes('hype'))      queueAlert({type:'hype_level',name:'Hype Train',  level:3, soundKey:'hype'});
  }
});
