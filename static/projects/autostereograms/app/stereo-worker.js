/* Calcolo dello stereogramma fuori dal thread della pagina, che così resta reattiva.
   Riceve depth (o il nome di una forma pronta) e la scelta della texture, risponde con i
   pixel RGBA. Tutto avviene nel browser: niente viene inviato a un server. */
'use strict';
importScripts('stereo.js');

self.onmessage = (ev) => {
  const p = ev.data;
  if (p.lingua) Stereo.lingua = p.lingua;
  try {
    const t0 = performance.now();
    let depth;
    if (p.forma === 'sfera') depth = Stereo.formaSfera(p.w, p.h);
    else if (p.forma === 'onde') depth = Stereo.formaOnde(p.w, p.h);
    else depth = p.depth;                                   // testo o depth map: preparata dalla pagina

    let texture;
    if (p.texture === 'puntini') texture = Stereo.texturePuntini(p.w, p.h, p.seme);
    else if (p.texture === 'colori') {
      const pal = Stereo.PALETTE[p.palette];
      if (!pal) throw new Error(`palette "${p.palette}"?`);
      texture = Stereo.textureColori(p.w, p.h, pal, p.seme);
    } else texture = Stereo.textureImmagine(p.pattern.rgba, p.pattern.pw, p.pattern.ph, p.w, p.h);

    const rgba = Stereo.stereogram(depth, texture, p.w, p.h, p.e, p.mu,
      { incrociata: p.incrociata, superficiNascoste: p.nascoste });
    self.postMessage({ id: p.id, rgba, ms: performance.now() - t0 }, [rgba.buffer]);
  } catch (e) {
    self.postMessage({ id: p.id, errore: e.message || String(e) });
  }
};
