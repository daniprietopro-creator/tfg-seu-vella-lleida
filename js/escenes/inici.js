// Pantalla inicial: paral·laxi amb l'scroll i el ratolí
// Basat en https://codepen.io/GreenSock/pen/OJyPmgX i https://gsap.com/docs/v3/GSAP/gsap.quickTo()

const blocInici = document.getElementById('bloc-0');
const capes = gsap.utils.toArray('.capa', blocInici);

// ---------- 1. PARAL·LAXI AMB L'SCROLL ----------
if (MOVIMENT_REDUIT) {
  // Sense paral·laxi i amb el cel aturat
  const videoCel = blocInici.querySelector('video');
  videoCel.autoplay = false;
  videoCel.pause();
}

const paralaxiInici = gsap.timeline({
  scrollTrigger: {
    trigger: blocInici,
    start: 'top top',
    end: 'bottom top',
    scrub: true,
    invalidateOnRefresh: true,
  },
});

capes.forEach((capa) => {
  if (MOVIMENT_REDUIT) return;
  const depth = Number(capa.dataset.depth);
  paralaxiInici.to(capa, { y: () => (1 - depth) * blocInici.offsetHeight, ease: 'none' }, 0);
});

// ---------- 2. PARAL·LAXI AMB EL RATOLÍ ----------
const DESPLACAMENT_MAXIM = 25; // px

const moviments = capes.map((capa) => {
  const imatge = capa.firstElementChild;
  return {
    depth: Number(capa.dataset.depth),
    xTo: gsap.quickTo(imatge, 'x', { duration: 0.6, ease: 'power3' }),
    yTo: gsap.quickTo(imatge, 'y', { duration: 0.6, ease: 'power3' }),
  };
});

window.addEventListener('mousemove', (e) => {
  if (MOVIMENT_REDUIT) return;
  // de -1 a 1
  const dx = (e.clientX / window.innerWidth) * 2 - 1;
  const dy = (e.clientY / window.innerHeight) * 2 - 1;
  moviments.forEach(({ depth, xTo, yTo }) => {
    xTo(-dx * DESPLACAMENT_MAXIM * depth);
    yTo(-dy * DESPLACAMENT_MAXIM * depth);
  });
});
