// Abandonament: carrusel en profunditat i sirena
// Adaptat de https://codepen.io/creativeocean/pen/vENbEBE (Tom Miller)
const blocAbandonament = document.getElementById('bloc-3');
const fotosCarrusel = gsap.utils.toArray('.foto-carrusel', blocAbandonament);
const llumSirena = blocAbandonament.querySelector('.llum-sirena');

// Durades en trams (1 tram = el temps d'una foto)
const TRAM_FINAL = 0.5;
const DURADA_ENTRADA = 0.45;
const AVANC_ENTRADA = 0.2;
const INICI_SORTIDA = 0.75;
const DURADA_SORTIDA = 0.6;

const ROTACIONS = [-4, 5, -6, 3, -3]; // graus

const filtre = (llum, color, desenfoc) => `brightness(${llum}) saturate(${color}) blur(${desenfoc}px)`;

const animacioAbandonament = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
fotosCarrusel.forEach((foto, k) => {
  gsap.set(foto, {
    xPercent: -50,
    yPercent: -50,
    x: '70vw',
    z: 250,
    rotation: ROTACIONS[k] + 6,
    filter: filtre(1, 1, 0),
  });
  const iniciEntrada = Math.max(0, k - AVANC_ENTRADA);
  animacioAbandonament
    .to(foto, {
      x: '0vw',
      z: 0,
      rotation: ROTACIONS[k],
      duration: DURADA_ENTRADA,
      ease: 'power2.out',
    }, iniciEntrada)
    .to(foto, {
      x: '-45vw',
      z: -700,
      rotation: ROTACIONS[k] * 1.5,
      filter: filtre(0.35, 0.3, 4),
      duration: DURADA_SORTIDA,
      ease: 'power2.in',
    }, k + INICI_SORTIDA);
});

const nombreFotos = fotosCarrusel.length;
const TRAMS_TOTALS = nombreFotos + TRAM_FINAL;
animacioAbandonament.set({}, {}, TRAMS_TOTALS);

animacionsEscena[3] = animacioAbandonament;

// Llum de la sirena a «Després arriba la guerra»
const INICI_SIRENA = 25.4; // s
const PULS_SIRENA = 1.2; // s
const PULSOS_SIRENA = 5;

// Amb moviment reduït, la llum puja i baixa un sol cop
const PULSOS_LLUM = MOVIMENT_REDUIT ? 1 : PULSOS_SIRENA;
const DURADA_PULS = PULS_SIRENA * PULSOS_SIRENA / PULSOS_LLUM;

// Els segons es passen a trams amb la durada real de la locució
ambDurada(3, (durada) => {
  const segonsATrams = (segons) => segons / durada * TRAMS_TOTALS;
  animacioAbandonament.to(llumSirena, {
    opacity: 1,
    duration: segonsATrams(DURADA_PULS),
    ease: 'sine.inOut',
    repeat: PULSOS_LLUM * 2 - 1,
    yoyo: true,
  }, segonsATrams(INICI_SIRENA));
});

// ---------- SO DE LA SIRENA ----------
// So de Pixabay
const VOLUM_SIRENA = 0.8;
const sirena = new Howl({ src: ['media/audio/3_ABANDONAMENT_SFX_SIRENA.mp3'], html5: true, volume: VOLUM_SIRENA });
sirena.volumBase = sirena.volume();
const DESFASAMENT_SIRENA = 0.25; // s

gsap.ticker.add(() => {
  const locucio = locucions[3];
  const alBloc = blocActual === 3 && !enTransicio;
  if (!alBloc) {
    if (sirena.playing() && !sirena.fadeOut) fondre(sirena);
    return;
  }
  if (locucio.acabada) return;
  const tempsSirena = locucio.seek() - INICI_SIRENA;
  const dinsSirena = tempsSirena >= 0 && tempsSirena < sirena.duration();

  if (locucio.playing() && dinsSirena) {
    if (!sirena.playing()) {
      aturarFade(sirena);
      sirena.volume(sirena.volumBase);
      sirena.seek(tempsSirena);
      sirena.play();
    } else if (Math.abs(sirena.seek() - tempsSirena) > DESFASAMENT_SIRENA) {
      sirena.seek(tempsSirena);
    }
  } else if (pausat || !dinsSirena) {
    if (sirena.playing()) sirena.pause();
  }
});
