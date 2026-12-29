// Orígens: columna d'imatges, llanterna i pols
// Llanterna basada en https://codepen.io/tomhodgins/pen/oBWMvv i
// https://css-tricks.com/updating-a-css-variable-with-javascript/
const blocOrigens = document.getElementById('bloc-6');
const escenaOrigens = blocOrigens.querySelector('.origens');
const columnaOrigens = blocOrigens.querySelector('.columna-origens');
const llanterna = blocOrigens.querySelector('.llanterna');

// ---------- LLANTERNA: segueix el ratolí ----------
document.addEventListener('mousemove', (e) => {
  llanterna.style.setProperty('--x', `${e.clientX}px`);
  llanterna.style.setProperty('--y', `${e.clientY}px`);
});

// ---------- COLUMNA D'IMATGES I FINAL ----------
const nombreImatges = columnaOrigens.children.length;
const PAS_IMATGE = 72; // vh: imatge (70) + espai (2)
const MARGE_SUPERIOR = 15; // vh
const CURSOR_FINAL = 50.2; // «Puja al turó»
const DURADA_LLUM = 1.5; // s

const animacioOrigens = gsap.timeline({ paused: true, defaults: { ease: 'none' } });

// La columna puja a velocitat constant fins a l'última foto
animacioOrigens.to(columnaOrigens, {
  top: `${MARGE_SUPERIOR - (nombreImatges - 1) * PAS_IMATGE}vh`,
  duration: CURSOR_FINAL,
}, 0);

animacioOrigens.set(escenaOrigens, { cursor: 'auto' }, CURSOR_FINAL);
// La foscor s'esvaeix i l'última foto es veu sencera
animacioOrigens.to(llanterna, { opacity: 0, duration: DURADA_LLUM }, CURSOR_FINAL);

// L'animació dura el mateix que la locució
ambDurada(6, (durada) => animacioOrigens.set({}, {}, durada));
animacionsEscena[6] = animacioOrigens;

// ---------- POLS FLOTANT ----------
if (!MOVIMENT_REDUIT) particlesJS('pols-origens', {
  particles: {
    number: { value: 25 },
    color: { value: '#ffffff' },
    shape: { type: 'circle' },
    opacity: { value: 1, random: true, anim: { enable: true, speed: 3, opacity_min: 0, sync: false } },
    size: { value: 2, random: true, anim: { enable: true, speed: 5, size_min: 1, sync: false } },
    line_linked: { enable: false },
    move: { enable: true, speed: 2, direction: 'none', random: true, straight: false, out_mode: 'out' },
  },
  interactivity: {
    events: { onhover: { enable: false }, onclick: { enable: false }, resize: true },
  },
  retina_detect: true,
});
