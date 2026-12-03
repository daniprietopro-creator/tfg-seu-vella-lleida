gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const blocs = gsap.utils.toArray('.bloc');
const DURADA_CANVI = 1;
const VOLUM_AMBIENT = 0.35; // 0 = silenci, 1 = volum original
const DURADA_FADE = 1.5; // segons que triguen els fades (canvi de bloc i botó de so)

// L'oïda percep el volum de manera logarítmica: si baixa en línia recta, gairebé no es nota
// fins al final i sembla un tall. Aquestes corbes fan que el canvi se senti progressiu.
const CORBA_FADE_OUT = 'power2.out'; // baixa de pressa al principi i suau al final
const CORBA_FADE_IN = 'power2.in'; // puja suau al principi i de pressa al final
let blocActiu = 0;
let enTransicio = false;

// ---------------------------------------------------------------------------
// SO
// ---------------------------------------------------------------------------
// Cada bloc té una llista de pistes: la locució i, quan hi sigui, el so ambient.
// html5: true fa que el so funcioni també obrint la web amb doble clic.
const locucions = [];
const pistes = blocs.map((bloc, i) => {
  const llista = [];
  if (bloc.dataset.locucio) {
    locucions[i] = new Howl({ src: [bloc.dataset.locucio], html5: true });
    llista.push(locucions[i]);
  }
  if (bloc.dataset.ambient) {
    llista.push(new Howl({ src: [bloc.dataset.ambient], html5: true, loop: true, volume: VOLUM_AMBIENT }));
  }
  return llista;
});

// El navegador no deixa sonar res fins que l'usuari ha clicat a la pàgina
let iniciat = false;
let blocSonant = null;

// Cada pista recorda el seu volum per recuperar-lo després d'un fade out
pistes.flat().forEach((pista) => { pista.volumBase = pista.volume(); });

// Anul·la el fade out d'una pista, si en té un en marxa
function aturarFade(pista) {
  if (pista.fadeOut) pista.fadeOut.kill();
  pista.fadeOut = null;
}

// Fade out d'una pista amb GSAP i, en acabar, l'atura i li torna el volum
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

function aturarSo() {
  if (blocSonant !== null) pistes[blocSonant].forEach(fondre);
  blocSonant = null;
  posarPausa(false);
  amagarSeguent();
}

function sonarBloc(i) {
  if (!iniciat || i === blocSonant) return;
  aturarSo();
  blocSonant = i;
  pistes[i].forEach((pista) => {
    aturarFade(pista); // si tornes al bloc mentre s'apagava, torna a sonar bé
    pista.stop();
    pista.volume(pista.volumBase);
    pista.idSo = pista.play();
  });
}

// ---------------------------------------------------------------------------
// PAUSA I REPRESA
// ---------------------------------------------------------------------------
// La pausa atura les pistes que sonen i el vídeo del bloc; la represa les continua
// des del mateix punt. Canviar de bloc treu la pausa.
const btnPausa = document.getElementById('btn-pausa');
let pausat = false;
let pistesPausades = [];

function posarPausa(estat) {
  pausat = estat;
  btnPausa.textContent = pausat ? 'Reprèn' : 'Pausa';
}

btnPausa.addEventListener('click', () => {
  if (blocSonant === null) return;
  const video = blocs[blocSonant].querySelector('.video-fons');
  if (!pausat) {
    pistesPausades = pistes[blocSonant].filter((pista) => pista.playing());
    pistesPausades.forEach((pista) => pista.pause());
    if (video) video.pause();
    posarPausa(true);
  } else {
    pistesPausades.forEach((pista) => pista.play(pista.idSo));
    pistesPausades = [];
    if (video) video.play().catch(() => {});
    posarPausa(false);
  }
});

// ---------------------------------------------------------------------------
// FINAL D'ESCENA
// ---------------------------------------------------------------------------
// Quan s'acaba la locució, apareix un botó amb el nom de la capa següent.
// L'ambient continua sonant fins que l'usuari canvia de bloc.
const botonsSeguent = blocs.map((bloc, i) => {
  if (!locucions[i] || !blocs[i + 1]) return null;
  const nom = blocs[i + 1].querySelector('h1, h2').textContent.replace(/^\d+\.\s*/, '');
  const boto = document.createElement('button');
  boto.type = 'button';
  boto.className = 'btn-seguent';
  boto.textContent = nom;
  boto.setAttribute('aria-label', `Capa següent: ${nom}`);
  boto.hidden = true;
  boto.addEventListener('click', () => anarA(i + 1));
  bloc.appendChild(boto);
  locucions[i].on('end', () => { if (blocSonant === i) boto.hidden = false; });
  return boto;
});

function amagarSeguent() {
  botonsSeguent.forEach((boto) => { if (boto) boto.hidden = true; });
}

// ---------------------------------------------------------------------------
// SUBTÍTOLS
// ---------------------------------------------------------------------------
// Cada bloc carrega el seu fitxer WebVTT. Adaptat de llegirVTT del prototip (web_previa).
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
let subtitolsActius = true; // els subtítols surten per defecte

function mostrarSubtitol(text) {
  const visible = subtitolsActius && Boolean(text);
  if (text === textActual && subtitols.hidden === !visible) return;
  textActual = text;
  subtitols.textContent = text;
  subtitols.hidden = !visible;
}

// Botó per mostrar o amagar els subtítols
const btnSubtitols = document.getElementById('btn-subtitols');
btnSubtitols.addEventListener('click', () => {
  subtitolsActius = !subtitolsActius;
  btnSubtitols.textContent = subtitolsActius ? 'Amaga els subtítols' : 'Mostra els subtítols';
});

// Botó per silenciar o activar tot el so (locucions i ambients).
// GSAP anima el volum general de Howler: fade out en silenciar i fade in en activar.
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
  btnSo.textContent = silenciat ? 'Activa el so' : 'Silencia el so';
});

// A cada fotograma es mostra el subtítol que correspon al temps de la locució.
// En pausa, el subtítol del moment es queda a la pantalla.
gsap.ticker.add(() => {
  const locucio = blocSonant !== null ? locucions[blocSonant] : null;
  let text = '';
  if (locucio && (locucio.playing() || (pausat && pistesPausades.includes(locucio)))) {
    const t = locucio.seek();
    const cue = cues[blocSonant].find((c) => t >= c.inici && t < c.fi);
    if (cue) text = cue.text;
  }
  mostrarSubtitol(text);
});

// ---------------------------------------------------------------------------
// NAVEGACIÓ
// ---------------------------------------------------------------------------
// Desplaçament animat fins a un bloc. Si n'hi ha un en marxa, el nou el substitueix.
// El so del bloc comença en arribar, per no sentir els blocs que es travessen.
function anarA(i) {
  const desti = gsap.utils.clamp(0, blocs.length - 1, i);
  iniciat = true;
  enTransicio = true;
  if (desti !== blocSonant) aturarSo();
  gsap.to(window, {
    scrollTo: { y: blocs[desti], autoKill: false },
    duration: DURADA_CANVI,
    ease: 'power2.inOut',
    overwrite: true,
    onComplete: () => {
      enTransicio = false;
      sonarBloc(desti);
    },
  });
}

document.getElementById('btn-comencar').addEventListener('click', () => anarA(1)); // 1 = Avui
document.getElementById('btn-amunt').addEventListener('click', () => anarA(blocActiu - 1));
document.getElementById('btn-avall').addEventListener('click', () => anarA(blocActiu + 1));

// Un botó per a cada bloc, amb el mateix número que el seu títol
const llistaPunts = document.querySelector('.punts');

const punts = blocs.map((bloc, i) => {
  const li = document.createElement('li');
  const boto = document.createElement('button');
  boto.type = 'button';
  boto.textContent = i;
  boto.setAttribute('aria-label', `Anar a ${bloc.querySelector('h1, h2').textContent}`);
  boto.addEventListener('click', () => anarA(i));
  li.appendChild(boto);
  llistaPunts.appendChild(li);
  return boto;
});

// Cada vídeo de fons només es reprodueix quan el seu bloc és l'actiu
function activarBloc(i) {
  blocActiu = i;
  punts.forEach((boto, j) => boto.setAttribute('aria-current', j === i));
  blocs.forEach((bloc, j) => {
    const video = bloc.querySelector('.video-fons');
    if (!video) return;
    if (j === i) video.play().catch(() => {});
    else video.pause();
  });
  if (!enTransicio) sonarBloc(i);
}

// El bloc actiu és el que travessa el centre de la pantalla
blocs.forEach((bloc, i) => {
  ScrollTrigger.create({
    trigger: bloc,
    start: 'top center',
    end: 'bottom center',
    onToggle: (self) => { if (self.isActive) activarBloc(i); },
  });
});

activarBloc(0);

// ---------------------------------------------------------------------------
// SECCIÓ FINAL
// ---------------------------------------------------------------------------
// Formulari de prova: no envia res, només confirma que s'ha rebut l'adreça
document.getElementById('form-butlleti').addEventListener('submit', (e) => {
  e.preventDefault();
  document.getElementById('missatge-butlleti').textContent = 'Gràcies! (Formulari de prova: no s\'ha enviat cap dada.)';
});
