// Caserna: fotos per arrossegar i ampliar
// Basat en https://codepen.io/mvaneijgen/pen/XJropvp i https://codepen.io/GreenSock/pen/yLGqXzZ
gsap.registerPlugin(Draggable, InertiaPlugin);

const blocCaserna = document.getElementById('bloc-4');
const taula = blocCaserna.querySelector('.taula');
const fotosPila = gsap.utils.toArray('.foto-pila', blocCaserna);

// ---------- PILA DE FOTOS: ARROSSEGAR I AMPLIAR ----------
const ROTACIONS_PILA = [-3, 4, -6, 2]; // graus
const DESPLACAMENTS_PILA = [[-12, 0], [18, -10], [-20, 14], [10, -6]]; // px
const ESCALA_AMPLIADA = 2;
const DURADA_AMPLIAR = 0.5;

fotosPila.forEach((foto, k) => {
  gsap.set(foto, {
    xPercent: -50,
    yPercent: -50,
    x: DESPLACAMENTS_PILA[k][0],
    y: DESPLACAMENTS_PILA[k][1],
    rotation: ROTACIONS_PILA[k],
    zIndex: fotosPila.length - k,
  });
});

let fotoAmpliada = null;

// S'amplia canviant l'amplada (no amb scale) perquè la foto es dibuixi nítida
function ampliar(foto) {
  // si encara està tornant a la pila, es manté l'amplada guardada
  if (!gsap.isTweening(foto) || !foto.ampladaPila) foto.ampladaPila = parseFloat(getComputedStyle(foto).width);
  foto.llocPila = {
    x: gsap.getProperty(foto, 'x'),
    y: gsap.getProperty(foto, 'y'),
    rotation: gsap.getProperty(foto, 'rotation'),
  };
  fotoAmpliada = foto;
  gsap.set(foto, { zIndex: ++Draggable.zIndex });
  gsap.to(foto, {
    x: 0, y: 0, rotation: 0, width: foto.ampladaPila * ESCALA_AMPLIADA,
    duration: DURADA_AMPLIAR, ease: 'power2.out', overwrite: true,
  });
}

function tornarAlLloc(foto) {
  fotoAmpliada = null;
  gsap.to(foto, {
    ...foto.llocPila, width: foto.ampladaPila,
    duration: DURADA_AMPLIAR, ease: 'power2.inOut', overwrite: true,
    onComplete: () => gsap.set(foto, { clearProps: 'width' }), // torna als vw del CSS
  });
}

function canviarAmpliacio(foto) {
  if (fotoAmpliada === foto) {
    tornarAlLloc(foto);
    return;
  }
  if (fotoAmpliada) tornarAlLloc(fotoAmpliada);
  ampliar(foto);
}

Draggable.create(fotosPila, {
  bounds: taula,
  zIndexBoost: true,
  inertia: true,
  throwResistance: 2000,
  onClick() { canviarAmpliacio(this.target); },
  onDragStart() {
    if (fotoAmpliada !== this.target) return;
    fotoAmpliada = null;
    gsap.to(this.target, {
      width: this.target.ampladaPila, rotation: this.target.llocPila.rotation, duration: 0.3,
      onComplete: () => gsap.set(this.target, { clearProps: 'width' }),
    });
  },
});

// Teclat: Intro o espai
fotosPila.forEach((foto) => {
  foto.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    canviarAmpliacio(foto);
  });
});
