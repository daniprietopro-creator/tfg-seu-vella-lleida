// Nucli de la web: so, navegació, autoscroll i vídeo d'Avui. La resta d'escenes són a js/escenes/.

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
// En recarregar, sempre es comença a la pantalla inicial
history.scrollRestoration = 'manual';

// Preferència del sistema: es treuen els moviments decoratius
const MOVIMENT_REDUIT = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const blocs = gsap.utils.toArray('.bloc');
const DURADA_CANVI = 1.8; // s
const VOLUM_AMBIENT = 0.35;
const DURADA_FADE = 1.5; // s

// Amb corba, perquè un fade lineal sona com un tall
const CORBA_FADE_OUT = 'power2.out';
const CORBA_FADE_IN = 'power2.in';
let blocActual = 0;
let enTransicio = false; // true mentre es passa d'un bloc a un altre
let fiTransicio = 0; // moment (ms) en què ha acabat l'última transició

// ---------- SO ----------
// Si dos blocs tenen el mateix ambient, comparteixen la pista i no es talla
const locucions = [];
const ambients = {};
const pistes = blocs.map((bloc, i) => {
  const llista = [];
  if (bloc.dataset.locucio) {
    locucions[i] = new Howl({ src: [bloc.dataset.locucio], html5: true });
    llista.push(locucions[i]);
  }
  const fitxer = bloc.dataset.ambient;
  if (fitxer) {
    ambients[fitxer] ??= new Howl({ src: [fitxer], html5: true, loop: true, volume: VOLUM_AMBIENT });
    llista.push(ambients[fitxer]);
  }
  return llista;
});

// Executa fes(durada) quan ja se sap quant dura la locució del bloc i
function ambDurada(i, fes) {
  const locucio = locucions[i];
  if (locucio.state() === 'loaded') fes(locucio.duration());
  else locucio.once('load', () => fes(locucio.duration()));
}

// So de Pixabay
const VOLUM_WHOOSH = 0.7;
const whoosh = new Howl({ src: ['media/audio/SFX_TRANSICIO_WHOOSH.mp3'], html5: true, volume: VOLUM_WHOOSH });

// El navegador no deixa sonar res fins al primer clic
let iniciat = false;

pistes.flat().forEach((pista) => { pista.volumBase = pista.volume(); });

function aturarFade(pista) {
  if (pista.fadeOut) pista.fadeOut.kill();
  pista.fadeOut = null;
}

function fondre(pista) {
  aturarFade(pista);
  if (!pista.playing()) {
    pista.stop();
    return;
  }
  const volum = { valor: pista.volume() };
  pista.fadeOut = gsap.to(volum, {
    valor: 0,
    duration: DURADA_FADE,
    ease: CORBA_FADE_OUT,
    onUpdate: () => pista.volume(volum.valor),
    onComplete: () => {
      pista.fadeOut = null;
      pista.stop();
      pista.volume(pista.volumBase);
    },
  });
}

function aturarSo(i, desti) {
  pistes[i].filter((pista) => desti === i || !pistes[desti].includes(pista)).forEach(fondre);
  posarPausa(false);
  amagarSeguent();
}

function sonarBloc(i) {
  if (!iniciat) return;
  pistes[i].forEach((pista) => {
    if (pista !== locucions[i] && pista.playing() && !pista.fadeOut) return;
    aturarFade(pista);
    pista.stop();
    pista.volume(pista.volumBase);
    if (pista === locucions[i]) pista.acabada = false;
    pista.idSo = pista.play();
  });
}

// ---------- PAUSA DE LA VEU ----------
const btnPausa = document.getElementById('btn-pausa');
let pausat = false;
let modeManual = false; // true quan l'usuari fa scroll pel seu compte

function actualitzarBotoPausa() {
  btnPausa.setAttribute('aria-pressed', pausat);
}

function posarPausa(estat) {
  pausat = estat;
  actualitzarBotoPausa();
}

btnPausa.addEventListener('click', () => {
  const locucio = locucions[blocActual];
  if (!locucio || enTransicio) return;
  if (!pausat) {
    if (!locucio.playing()) return;
    locucio.pause();
    posarPausa(true);
  } else {
    locucio.play(locucio.idSo);
    posarPausa(false);
  }
});

// ---------- FINAL D'ESCENA ----------
const botonsSeguent = blocs.map((bloc, i) => {
  if (!locucions[i] || !blocs[i + 1]) return null;
  const nom = blocs[i + 1].querySelector('h1, h2').textContent;
  const boto = document.createElement('button');
  boto.type = 'button';
  boto.className = 'btn-principal btn-seguent';
  boto.textContent = nom;
  const fletxa = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon icon-tabler icons-tabler-outline icon-tabler-chevron-down icona" aria-hidden="true"><path stroke="none" d="M0 0h24v24H0z" fill="none" /><path d="M6 9l6 6l6 -6" /></svg>';
  boto.insertAdjacentHTML('afterbegin', fletxa);
  boto.insertAdjacentHTML('beforeend', fletxa);
  boto.setAttribute('aria-label', `Capa següent: ${nom}`);
  boto.hidden = true;
  boto.addEventListener('click', () => anarA(i + 1));
  bloc.appendChild(boto);
  locucions[i].on('end', () => { if (blocActual === i && !enTransicio) boto.hidden = false; });
  return boto;
});

function amagarSeguent() {
  botonsSeguent.forEach((boto) => { if (boto) boto.hidden = true; });
}

// ---------- SUBTÍTOLS ----------
function llegirVTT(text) {
  const segons = (s) => s.split(':').reverse().reduce((acc, v, i) => acc + parseFloat(v) * 60 ** i, 0);
  return text.replace(/\r/g, '').split('\n\n').map((bloc) => {
    const linies = bloc.split('\n');
    const i = linies.findIndex((l) => l.includes('-->'));
    if (i < 0) return null;
    const [inici, fi] = linies[i].split('-->').map((t) => segons(t.trim().split(' ')[0]));
    return { inici, fi, text: linies.slice(i + 1).join('\n') };
  }).filter(Boolean);
}

const subtitols = document.querySelector('.subtitols');
const cues = blocs.map(() => []);

blocs.forEach((bloc, i) => {
  if (!bloc.dataset.subtitols) return;
  fetch(bloc.dataset.subtitols)
    .then((resposta) => resposta.text())
    .then((text) => { cues[i] = llegirVTT(text); })
    .catch(() => console.warn(`No s'han pogut carregar els subtítols: ${bloc.dataset.subtitols}`));
});

let textActual = '';
let subtitolsActius = true;

function mostrarSubtitol(text) {
  const visible = subtitolsActius && Boolean(text);
  if (text === textActual && subtitols.hidden === !visible) return;
  textActual = text;
  subtitols.textContent = text;
  subtitols.hidden = !visible;
}

const btnSubtitols = document.getElementById('btn-subtitols');
btnSubtitols.addEventListener('click', () => {
  subtitolsActius = !subtitolsActius;
  btnSubtitols.setAttribute('aria-pressed', subtitolsActius);
});

const btnSo = document.getElementById('btn-so');
const volumGeneral = { valor: 1 };
let silenciat = false;
btnSo.addEventListener('click', () => {
  silenciat = !silenciat;
  gsap.to(volumGeneral, {
    valor: silenciat ? 0 : 1,
    duration: DURADA_FADE,
    ease: silenciat ? CORBA_FADE_OUT : CORBA_FADE_IN,
    overwrite: true,
    onUpdate: () => Howler.volume(volumGeneral.valor),
  });
  btnSo.setAttribute('aria-pressed', silenciat);
});

gsap.ticker.add(() => {
  const locucio = locucions[blocActual];
  let text = '';
  if (locucio && !enTransicio && (locucio.playing() || pausat)) {
    const t = locucio.seek();
    const cue = cues[blocActual].find((c) => t >= c.inici && t < c.fi);
    if (cue) text = cue.text;
  }
  mostrarSubtitol(text);
});

// ---------- NAVEGACIÓ ----------
// Única funció que canvia de bloc
function anarA(i) {
  const desti = gsap.utils.clamp(0, blocs.length - 1, i);
  const reiniciaSo = desti !== blocActual || Boolean(escenes[desti]);
  if (reiniciaSo) aturarSo(blocActual, desti);
  if (desti !== blocActual) {
    whoosh.stop();
    whoosh.play();
  }
  blocActual = desti;
  iniciat = true;
  enTransicio = true;
  modeManual = false;
  retorn = null;
  marcarPunt(desti);
  logotipFix.classList.toggle('visible', desti !== 0);
  barraControls.classList.toggle('visible', desti !== 0);
  blocs.forEach((bloc) => bloc.querySelector('.video-fons')?.pause());
  mostrarIntertitol(desti);
  const y = escenes[desti] ? escenes[desti].start : blocs[desti];
  gsap.to(window, {
    scrollTo: { y, autoKill: false },
    duration: DURADA_CANVI,
    // amb moviment reduït, salta de cop; la veu comença al mateix moment
    ease: MOVIMENT_REDUIT ? () => 1 : 'power2.inOut',
    overwrite: true,
    onComplete: () => {
      enTransicio = false;
      fiTransicio = performance.now();
      if (reiniciaSo) sonarBloc(desti);
    },
  });
}

// ---------- INTERTÍTOLS ----------
// Títol i període de cada escena
const DURADA_FOS_ENTRADA = 1; // s
const DURADA_FOS_SORTIDA = 2;
const PAUSA_INTERTITOL = 4;
const PAUSA_PERIODE = 5;
let animacioIntertitol = null;

function mostrarIntertitol(desti) {
  animacioIntertitol?.kill();
  gsap.set('.bloc[data-locucio] h2, .periode', { opacity: 0 });
  const titol = blocs[desti].dataset.locucio && blocs[desti].querySelector('h2');
  if (!titol) return;
  animacioIntertitol = gsap.timeline({ delay: DURADA_CANVI })
    .fromTo(titol, { opacity: 0 }, { opacity: 1, duration: DURADA_FOS_ENTRADA, ease: 'power2.out' })
    .to(titol, { opacity: 0, duration: DURADA_FOS_SORTIDA, ease: 'power2.in' }, `+=${PAUSA_INTERTITOL}`);
  const periode = blocs[desti].querySelector('.periode');
  if (!periode) return;
  animacioIntertitol
    .fromTo(periode, { opacity: 0 }, { opacity: 1, duration: DURADA_FOS_ENTRADA, ease: 'power2.out' })
    .to(periode, { opacity: 0, duration: DURADA_FOS_SORTIDA, ease: 'power2.in' }, `+=${PAUSA_PERIODE}`);
}

document.getElementById('btn-comencar').addEventListener('click', () => anarA(1)); // 1 = Avui
const logotipFix = document.querySelector('.logotip-fix');
logotipFix.addEventListener('click', () => anarA(0));
const barraControls = document.querySelector('.controls');
const btnAmunt = document.getElementById('btn-amunt');
const btnAvall = document.getElementById('btn-avall');
btnAmunt.addEventListener('click', () => anarA(blocActual - 1));
btnAvall.addEventListener('click', () => anarA(blocActual + 1));

const punts = [...document.querySelectorAll('.punts button')];
punts.forEach((boto, i) => boto.addEventListener('click', () => anarA(i)));

function marcarPunt(i) {
  punts.forEach((boto, j) => boto.setAttribute('aria-current', j === i));
  btnAmunt.disabled = i === 0;
  btnAvall.disabled = i === blocs.length - 1;
}
marcarPunt(0);

// ---------- MUR ENTRE BLOCS ----------
// Paral·laxi: comença sota la pantalla i acaba a sobre mentre la pàgina passa d'un bloc a l'altre
// Va més de pressa en entrar i en sortir, perquè tapi de seguida la unió dels blocs
const CORBA_MUR = (p) => 0.3 * p + 0.7 * (256 * (p - 0.5) ** 9 + 0.5);

function crearMur(bloc, i) {
  const mur = document.createElement('img');
  mur.className = 'mur';
  mur.src = 'media/img/PEDRA_ENTRE_BLOCS.webp';
  mur.alt = '';
  bloc.before(mur);
  gsap.set(mur, { scaleX: i % 2 ? 1 : -1 }); // girat en blocs alterns
  gsap.fromTo(mur, { yPercent: 0 }, {
    yPercent: -100,
    ease: CORBA_MUR,
    scrollTrigger: { trigger: bloc, start: 'top bottom', end: 'top top', scrub: true },
  });
}

// ---------- ESCENES FIXADES ----------
// Adaptat de https://codepen.io/GreenSock/pen/MYyBrZw
const RECORREGUT_ESCENA = '+=200%';
const escenes = []; // ScrollTrigger de cada escena
// Línia de temps de cada escena (dura tota la locució)
const animacionsEscena = [];

blocs.forEach((bloc, i) => {
  if (i > 0 && !MOVIMENT_REDUIT) crearMur(bloc, i);
  if (bloc.dataset.locucio) {
    escenes[i] = ScrollTrigger.create({
      trigger: bloc,
      start: 'top top',
      end: RECORREGUT_ESCENA,
      pin: true,
      onUpdate: (self) => {
        if (animacionsEscena[i] && !segueixLaVeu(i)) animacionsEscena[i].progress(self.progress);
      },
    });
  }
});

// ---------- AUTOSCROLL ----------
// La pàgina segueix el temps de la veu

function posicioEscena(i, temps) {
  const escena = escenes[i];
  const durada = locucions[i].duration();
  const progres = durada ? gsap.utils.clamp(0, 1, temps / durada) : 0;
  return escena.start + progres * (escena.end - escena.start);
}

const ESPERA_MODE_MANUAL = 2000; // ms
const DURADA_RETORN = 1.2; // s
const CORBA_RETORN = gsap.parseEase('power2.inOut');
let ultimGest = 0;
let retorn = null; // { t0, y0 } mentre la pàgina torna on és la veu

gsap.ticker.add(() => {
  if (enTransicio || !escenes[blocActual]) return;
  const locucio = locucions[blocActual];
  if (!locucio.playing()) return;
  const desti = posicioEscena(blocActual, locucio.seek());
  if (!modeManual) {
    window.scrollTo(0, desti);
    return;
  }
  if (performance.now() - ultimGest < ESPERA_MODE_MANUAL) return;
  const y = window.scrollY;
  if (!retorn) {
    if (desti < y - 1) return;
    retorn = { t0: performance.now(), y0: y };
  }
  const p = Math.min(1, (performance.now() - retorn.t0) / (DURADA_RETORN * 1000));
  window.scrollTo(0, retorn.y0 + (desti - retorn.y0) * CORBA_RETORN(p));
  if (p === 1) {
    retorn = null;
    modeManual = false;
  }
});

// L'animació segueix la veu i no la pàgina, que es mouria a salts
function segueixLaVeu(i) {
  const locucio = locucions[i];
  return i === blocActual && !enTransicio && !modeManual && (locucio.playing() || pausat);
}

gsap.ticker.add(() => {
  const i = blocActual;
  const animacio = animacionsEscena[i];
  if (!animacio || !segueixLaVeu(i) || !locucions[i].duration()) return;
  animacio.progress(gsap.utils.clamp(0, 1, locucions[i].seek() / locucions[i].duration()));
});

locucions.forEach((locucio, i) => {
  if (!escenes[i]) return;
  locucio.on('end', () => {
    if (blocActual !== i || enTransicio) return;
    locucio.acabada = true;
    if (!modeManual) window.scrollTo(0, escenes[i].end);
  });
});

// ---------- MODE MANUAL ----------
// Quan l'usuari fa scroll, la veu continua; en parar 2 s, la pàgina hi torna

function tempsDeLaPosicio(i, y) {
  const escena = escenes[i];
  const progres = gsap.utils.clamp(0, 1, (y - escena.start) / (escena.end - escena.start));
  return progres * locucions[i].duration();
}

function entrarModeManual() {
  if (enTransicio || !iniciat) return;
  modeManual = true;
  ultimGest = performance.now();
  retorn = null;
}

// Adaptat de https://codepen.io/GreenSock/pen/XWzRraJ
ScrollTrigger.observe({
  target: window,
  type: 'wheel,touch',
  tolerance: 0,
  debounce: false,
  onChangeY: entrarModeManual,
});

// Teclat
const TECLES_AVALL = ['ArrowDown', 'PageDown', 'End', ' '];
const TECLES_AMUNT = ['ArrowUp', 'PageUp', 'Home'];
window.addEventListener('keydown', (e) => {
  if (!TECLES_AVALL.includes(e.key) && !TECLES_AMUNT.includes(e.key)) return;
  if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === ' ' && e.target.tagName === 'BUTTON') return;
  const direccio = TECLES_AMUNT.includes(e.key) || (e.key === ' ' && e.shiftKey) ? -1 : 1;
  if (gestAlLimit(direccio)) {
    e.preventDefault();
    return;
  }
  entrarModeManual();
});

document.addEventListener('pointerdown', (e) => {
  if (e.target === document.documentElement) entrarModeManual();
});

// ---------- LÍMITS DE L'SCROLL ----------
// Per canviar de bloc cal un botó, perquè ningú se salti una escena sense voler
const ESPERA_DESPRES_TRANSICIO = 600; // ms, per la inèrcia del trackpad

function limitsBloc(i) {
  if (escenes[i]) return [escenes[i].start, escenes[i].end];
  // blocs sense escena: només es mouen si són més alts que la pantalla (secció final)
  const y = blocs[i].getBoundingClientRect().top + window.scrollY;
  return [y, y + Math.max(0, blocs[i].offsetHeight - window.innerHeight)];
}

function gestAlLimit(direccio) {
  if (enTransicio || performance.now() - fiTransicio < ESPERA_DESPRES_TRANSICIO) return true;
  const [minim, maxim] = limitsBloc(blocActual);
  const y = window.scrollY;
  if (direccio > 0 && y >= maxim - 1) {
    const locucio = locucions[blocActual];
    if (locucio && locucio.acabada && blocs[blocActual + 1]) anarA(blocActual + 1);
    return true;
  }
  return direccio < 0 && y <= minim + 1;
}

window.addEventListener('wheel', (e) => {
  if (e.deltaY !== 0 && gestAlLimit(Math.sign(e.deltaY))) e.preventDefault();
}, { passive: false });

function mantenirDinsDelBloc() {
  if (enTransicio) return;
  const [minim, maxim] = limitsBloc(blocActual);
  const y = window.scrollY;
  if (y < minim - 1 || y > maxim + 1) window.scrollTo(0, gsap.utils.clamp(minim, maxim, y));
}
window.addEventListener('scroll', mantenirDinsDelBloc);
gsap.ticker.add(mantenirDinsDelBloc);

// ---------- CANVI DE MIDA DE LA FINESTRA ----------
// ScrollTrigger espera que la pàgina s'aturi per tornar a mesurar, i amb l'autoscroll no s'atura mai
function ajustarMida() {
  if (enTransicio) {
    gsap.delayedCall(0.1, ajustarMida);
    return;
  }
  // es guarda el punt de l'escena on som i, amb les mides noves, s'hi torna
  const progres = escenes[blocActual]?.progress ?? 0;
  ScrollTrigger.refresh();
  const [minim, maxim] = limitsBloc(blocActual);
  window.scrollTo(0, minim + progres * (maxim - minim));
}
window.addEventListener('resize', ajustarMida);

// ---------- VÍDEO D'AVUI ----------
const DESFASAMENT_MAXIM = 0.25; // s

gsap.ticker.add(() => {
  const i = blocActual;
  if (enTransicio || !escenes[i]) return;
  const video = blocs[i].querySelector('.video-fons');
  const locucio = locucions[i];
  if (!video || !video.duration || !locucio.duration()) return;

  video.playbackRate = 1;
  const sona = locucio.playing() && !modeManual && !enTransicio;
  const alFinal = window.scrollY >= escenes[i].end - 2;

  if (sona) {
    const temps = Math.min(locucio.seek(), video.duration);
    if (video.paused) video.play().catch(() => {});
    if (Math.abs(video.currentTime - temps) > DESFASAMENT_MAXIM) video.currentTime = temps;
  } else if (alFinal && !pausat && !enTransicio && (!modeManual || locucio.acabada)) {
    if (video.paused) video.play().catch(() => {});
  } else {
    if (!video.paused) video.pause();
    if (alFinal && video.currentTime >= locucio.duration()) return;
    const temps = Math.min(tempsDeLaPosicio(i, window.scrollY), video.duration);
    if (!video.seeking && Math.abs(video.currentTime - temps) > 0.04) video.currentTime = temps;
  }
});

// ---------- SECCIÓ FINAL ----------
document.getElementById('btn-torna').addEventListener('click', () => anarA(0));

// ---------- CRÈDITS ----------
// Adaptat de https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog
const credits = document.getElementById('credits');
document.getElementById('btn-credits').addEventListener('click', () => {
  credits.showModal();
  credits.scrollTop = 0;
});
document.getElementById('btn-tancar').addEventListener('click', () => credits.close());
// Un clic a fora també la tanca
credits.addEventListener('click', (e) => {
  if (e.target === credits) credits.close();
});
// L'scroll i les tecles de la finestra no arriben a la pàgina
['wheel', 'touchstart', 'touchmove', 'keydown'].forEach((gest) => {
  credits.addEventListener(gest, (e) => e.stopPropagation(), { passive: true });
});

// ---------- BUTLLETÍ ----------
// Formulari de prova: no tenim accés al butlletí oficial del Turó
document.getElementById('form-butlleti').addEventListener('submit', (e) => {
  e.preventDefault();
  document.getElementById('missatge-butlleti').textContent = 'Gràcies! (Formulari de prova: no s\'ha enviat cap dada.)';
});
