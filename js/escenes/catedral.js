// Catedral: fotos encadenades i, al segon 20, columnes explorables

const blocCatedral = document.getElementById('bloc-5');
const fotosRelat = gsap.utils.toArray('.foto-relat', blocCatedral);
const capaColumnes = blocCatedral.querySelector('.columnes');
const columnes = gsap.utils.toArray('.columna', blocCatedral);

// ---------- 1. FOTOS DE LA LOCUCIÓ ----------
// En segons de la locució
const ENTRADES_FOTOS = [0, 5, 10, 15];
const INICI_COLUMNES = 20;
const DURADA_FOS = 0.8;
const ZOOM_INICIAL = 1.12;

const animacioCatedral = gsap.timeline({ paused: true, defaults: { ease: 'none' } });

fotosRelat.forEach((foto, k) => {
  const inici = ENTRADES_FOTOS[k];
  const fi = k < fotosRelat.length - 1 ? ENTRADES_FOTOS[k + 1] + DURADA_FOS : INICI_COLUMNES + 1;
  if (k === 0) gsap.set(foto, { opacity: 1 });
  else animacioCatedral.to(foto, { opacity: 1, duration: DURADA_FOS }, inici);
  if (MOVIMENT_REDUIT) return; // sense zoom
  animacioCatedral.fromTo(foto, { scale: ZOOM_INICIAL }, { scale: 1, duration: fi - inici }, inici);
});

animacioCatedral.to(capaColumnes, { autoAlpha: 1, duration: 1 }, INICI_COLUMNES);
// L'animació dura el mateix que la locució
ambDurada(5, (durada) => animacioCatedral.set({}, {}, durada));
animacionsEscena[5] = animacioCatedral;

// ---------- 2. COLUMNES: ALTERNAR LES DUES FOTOS ----------
const TEMPS_FOTO = 3; // s
const DURADA_FOS_COLUMNA = 0.8;

columnes.forEach((columna) => {
  const segonaFoto = columna.querySelectorAll('img')[1];
  let cicle = null;
  let ratoliASobre = false;
  let teFocus = false;

  function actualitzar() {
    const oberta = ratoliASobre || teFocus;
    if (oberta && !cicle) {
      cicle = gsap.timeline({ repeat: -1 })
        .to(segonaFoto, { opacity: 1, duration: DURADA_FOS_COLUMNA }, TEMPS_FOTO)
        .to(segonaFoto, { opacity: 0, duration: DURADA_FOS_COLUMNA }, 2 * TEMPS_FOTO + DURADA_FOS_COLUMNA);
    } else if (!oberta && cicle) {
      cicle.kill();
      cicle = null;
      gsap.to(segonaFoto, { opacity: 0, duration: 0.3 });
    }
  }

  columna.addEventListener('mouseenter', () => { ratoliASobre = true; actualitzar(); });
  columna.addEventListener('mouseleave', () => { ratoliASobre = false; actualitzar(); });
  columna.addEventListener('focus', () => { teFocus = true; actualitzar(); });
  columna.addEventListener('blur', () => { teFocus = false; actualitzar(); });
});
