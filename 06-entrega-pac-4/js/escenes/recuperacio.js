// Recuperació: tres comparadors, un per cada terç de la locució
const blocRecuperacio = document.getElementById('bloc-2');
const carril = blocRecuperacio.querySelector('.carril');
const comparadors = gsap.utils.toArray('img-comparison-slider', carril);

// Durades en trams (1 = un terç de la locució)
const DURADA_LLISCAMENT = 0.1;
const INICI_LINIA = 0.04;
const PAUSA_FINAL_TRAM = 0.08;
const AMPLADA_PAS = 59; // vw: comparador (55) + espai (4)

const animacioRecuperacio = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
comparadors.forEach((comparador, k) => {
  const inici = k;
  const fi = k + 1;
  let iniciLinia = inici + INICI_LINIA;
  if (k > 0) {
    animacioRecuperacio.to(carril, {
      x: `${-k * AMPLADA_PAS}vw`,
      duration: DURADA_LLISCAMENT,
      ease: 'power2.inOut',
    }, inici);
    iniciLinia = inici + DURADA_LLISCAMENT;
  }
  const linia = { valor: 0 };
  animacioRecuperacio.to(linia, {
    valor: 100,
    duration: fi - PAUSA_FINAL_TRAM - iniciLinia,
    onUpdate: () => { if (comparador.matches(':defined')) comparador.value = linia.valor; },
  }, iniciLinia);
});
animacioRecuperacio.set({}, {}, comparadors.length);
animacionsEscena[2] = animacioRecuperacio;

customElements.whenDefined('img-comparison-slider').then(() => {
  comparadors.forEach((comparador) => { comparador.value = 0; });
  animacioRecuperacio.progress(escenes[2].progress);
});
