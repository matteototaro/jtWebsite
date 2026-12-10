/* Autostereogrammi (SIRDS) in JavaScript: gira nel browser (anche in un Worker) e in Node.

   È la traduzione fedele di stereo.py, che resta il riferimento: i test
   (tests/test_js.py) controllano che, a parità di depth e texture, i pixel siano
   identici a quelli del Python. Algoritmo simmetrico di Thimbleby, Inglis e Witten
   (1994), "Displaying 3D images: algorithms for single-image random-dot stereograms",
   con la rimozione delle superfici nascoste dello stesso articolo.

   Convenzioni (come in stereo.py): depth è un Float64Array H*W in [0, 1], riga per riga,
   0 = sfondo, 1 = punto più vicino. La texture è un Uint8Array H*W*3 (RGB). */
(function (radice) {
  'use strict';

  // Limiti: gli stessi di stereo.py.
  const MAX_LATO = 3000;
  const MAX_PIXEL = 6000000;
  const MIN_ALTEZZA = 50;
  const E_MIN = 20, E_MAX = 1000;
  const MU_MIN = 0.05, MU_MAX = 0.9;

  class ParametriNonValidi extends Error {}

  // Messaggi nelle due lingue delle pagine: la pagina sceglie con Stereo.lingua = 'it' | 'en'.
  const MESSAGGI = {
    it: {
      interi: () => 'larghezza, altezza ed E devono essere numeri interi',
      mu_finito: () => 'mu deve essere un numero finito',
      e: (e) => `E deve stare tra ${E_MIN} e ${E_MAX} px (ricevuto ${e})`,
      mu: (mu) => `mu deve stare tra ${MU_MIN} e ${MU_MAX} (ricevuto ${mu})`,
      lato: (w, h) => `il lato massimo è ${MAX_LATO} px (ricevuto ${w}x${h})`,
      pixel: (w, h) => `al massimo ${MAX_PIXEL / 1e6} milioni di pixel (ricevuto ${w}x${h} = ${(w * h).toLocaleString('it')})`,
      altezza: () => `l'altezza minima è ${MIN_ALTEZZA} px`,
      larghezza: (e) => `la larghezza deve essere almeno 2 x E = ${2 * e} px`,
    },
    en: {
      interi: () => 'width, height and E must be whole numbers',
      mu_finito: () => 'mu must be a finite number',
      e: (e) => `E must be between ${E_MIN} and ${E_MAX} px (got ${e})`,
      mu: (mu) => `mu must be between ${MU_MIN} and ${MU_MAX} (got ${mu})`,
      lato: (w, h) => `the longest side is ${MAX_LATO} px (got ${w}x${h})`,
      pixel: (w, h) => `at most ${MAX_PIXEL / 1e6} million pixels (got ${w}x${h} = ${(w * h).toLocaleString('en')})`,
      altezza: () => `the minimum height is ${MIN_ALTEZZA} px`,
      larghezza: (e) => `the width must be at least 2 x E = ${2 * e} px`,
    },
  };
  const API_LINGUA = { lingua: 'it' };
  function errore(chiave, ...args) {
    const m = MESSAGGI[API_LINGUA.lingua] || MESSAGGI.it;
    return new ParametriNonValidi(m[chiave](...args));
  }

  function controllaParametri(w, h, e, mu) {
    if (!(Number.isInteger(w) && Number.isInteger(h) && Number.isInteger(e))) throw errore('interi');
    if (!(typeof mu === 'number' && Number.isFinite(mu))) throw errore('mu_finito');
    if (!(E_MIN <= e && e <= E_MAX)) throw errore('e', e);
    if (!(MU_MIN <= mu && mu <= MU_MAX)) throw errore('mu', mu);
    if (w > MAX_LATO || h > MAX_LATO) throw errore('lato', w, h);
    if (w * h > MAX_PIXEL) throw errore('pixel', w, h);
    if (h < MIN_ALTEZZA) throw errore('altezza');
    if (w < 2 * e) throw errore('larghezza', e);
  }

  // np.round arrotonda "al pari" (0.5 -> 0, 1.5 -> 2, 2.5 -> 2): Math.round no. Serve lo stesso.
  function arrotondaAlPari(x) {
    const r = Math.round(x);
    return (Math.abs(x % 1) === 0.5) ? 2 * Math.round(x / 2) : r;
  }

  /* Distanza in pixel tra i due punti dello schermo che mostrano un punto a profondità z:
     s = round(E * (1 - mu*z) / (2 - mu*z)). Stesso ordine delle operazioni di stereo.py,
     così il risultato in virgola mobile è identico bit per bit. */
  function separation(z, e, mu) {
    return arrotondaAlPari((1 - mu * z) * e / (2 - mu * z));
  }

  /* Superfici nascoste: per il punto x a profondità z il raggio verso ciascun occhio sale di
     2*(2 - mu*z)/(mu*E) per pixel. Se la depth in x-t o x+t lo supera, quell'occhio non vede x.
     È il ciclo do/while del paper; stereo.py ne ha una versione vettorizzata equivalente. */
  function visibili(zrow, e, mu, out) {
    const w = zrow.length;
    for (let x = 0; x < w; x++) {
      const z = zrow[x];
      const passo = 2 * (2 - mu * z) / (mu * e);
      let vis = true;
      for (let t = 1; ; t++) {
        const zt = z + passo * t;
        const zl = x - t >= 0 ? zrow[x - t] : 0.0;   // fuori immagine: niente occlude
        const zr = x + t < w ? zrow[x + t] : 0.0;
        if (!(zl < zt && zr < zt)) { vis = false; break; }
        if (!(zt < 1)) break;
      }
      out[x] = vis ? 1 : 0;
    }
    return out;
  }

  /* depth: Float64Array w*h; texture: Uint8Array w*h*3.
     Restituisce un Uint8ClampedArray w*h*4 (RGBA, pronto per ImageData). I puntini guida
     li disegna chi chiama (disegnaPuntini), come fa stereo.py dopo il calcolo. */
  function stereogram(depthIn, texture, w, h, e, mu, opzioni) {
    const o = Object.assign({ incrociata: false, superficiNascoste: true }, opzioni || {});
    controllaParametri(w, h, e, mu);
    if (depthIn.length !== w * h) throw new Error(`depth di ${depthIn.length} valori, attesi ${w * h}`);
    if (texture.length !== w * h * 3) throw new Error(`texture di ${texture.length} valori, attesi ${w * h * 3}`);

    // NaN e infiniti -> sfondo, fuori da [0, 1] -> tagliati (come np.nan_to_num + np.clip)
    const depth = new Float64Array(w * h);
    for (let i = 0; i < depth.length; i++) {
      let z = depthIn[i];
      if (!Number.isFinite(z)) z = 0.0;
      z = z < 0 ? 0.0 : (z > 1 ? 1.0 : z);
      depth[i] = o.incrociata ? 1.0 - z : z;
    }

    const out = new Uint8ClampedArray(w * h * 4);
    const sRow = new Int32Array(w);
    const vis = new Uint8Array(w);
    const same = new Int32Array(w);
    for (let y = 0; y < h; y++) {              // ogni riga è indipendente
      const zrow = depth.subarray(y * w, (y + 1) * w);
      for (let x = 0; x < w; x++) sRow[x] = separation(zrow[x], e, mu);
      if (o.superficiNascoste) visibili(zrow, e, mu, vis);
      for (let x = 0; x < w; x++) same[x] = x;  // same[x] = pixel a destra a cui x è legato (o x stesso)
      for (let x = 0; x < w; x++) {
        const s = sRow[x];
        let left = x - (s >> 1);                // coppia centrata su x: simmetria tra i due occhi
        let right = left + s;
        if (0 <= left && right < w && (!o.superficiNascoste || vis[x])) {
          // segue la catena dei vincoli già presenti mantenendo left < right
          let k = same[left];
          while (k !== left && k !== right) {
            if (k < right) {
              left = k;
              k = same[left];
            } else {
              same[left] = right;
              left = right;
              k = same[left];
              right = k;
            }
          }
          same[left] = right;
        }
      }
      // da destra a sinistra: il pixel legato è già colorato
      const base = y * w;
      for (let x = w - 1; x >= 0; x--) {
        const sx = same[x];
        const d = (base + x) * 4;
        if (sx === x) {
          const t = (base + x) * 3;
          out[d] = texture[t]; out[d + 1] = texture[t + 1]; out[d + 2] = texture[t + 2];
        } else {
          const p = (base + sx) * 4;
          out[d] = out[p]; out[d + 1] = out[p + 1]; out[d + 2] = out[p + 2];
        }
        out[d + 3] = 255;
      }
    }
    return out;
  }

  /* Posizioni dei due puntini guida: distanti quanto la separazione dello sfondo. */
  function puntiniGuida(w, e, mu, incrociata) {
    const s0 = separation(incrociata ? 1.0 : 0.0, e, mu);   // incrociata: lo sfondo è z = 1
    const r = Math.max(4, Math.min(10, Math.floor(s0 / 10)));
    const left = Math.floor(w / 2) - (s0 >> 1);
    return { r, cy: 6 + 2 * r, cx: [left, left + s0] };
  }

  // ---------- forme pronte (stesse formule di stereo.py) ----------
  function formaSfera(w, h) {
    const d = new Float64Array(w * h), raggio = 0.34 * Math.min(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = Math.hypot(x - w / 2, y - h / 2);
        if (r < raggio) {
          const q = r / raggio, v = 1 - q * q;
          d[y * w + x] = Math.sqrt(v < 0 ? 0 : (v > 1 ? 1 : v));
        }
      }
    }
    return d;
  }

  function formaOnde(w, h) {
    const d = new Float64Array(w * h), scala = Math.min(w, h) / 700.0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = Math.hypot(x - w / 2, y - h / 2);
        d[y * w + x] = 0.5 + 0.5 * Math.cos(r / (40.0 * scala)) * Math.exp(-r / (700.0 * scala));
      }
    }
    return d;
  }

  // ---------- texture ----------
  // Generatore casuale con seme (mulberry32): stesso seme = stessa immagine.
  // Non è quello di numpy, quindi a pari seme il rumore è diverso dalla versione Python.
  function generatore(seme) {
    let a = seme >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function texturePuntini(w, h, seme) {
    const rnd = generatore(seme), t = new Uint8Array(w * h * 3);
    for (let i = 0; i < w * h; i++) {
      const v = rnd() > 0.5 ? 255 : 0;
      t[3 * i] = v; t[3 * i + 1] = v; t[3 * i + 2] = v;
    }
    return t;
  }

  const PALETTE = {
    caldo: [[26, 35, 66], [233, 79, 55], [246, 174, 45], [242, 220, 160], [57, 106, 140]],
    freddo: [[10, 30, 50], [30, 120, 140], [120, 200, 190], [240, 240, 220], [90, 60, 130]],
    vita: [[31, 26, 23], [110, 66, 32], [176, 112, 58], [217, 166, 110], [247, 246, 243]],
    notte: [[20, 19, 24], [62, 58, 102], [94, 88, 176], [143, 136, 234], [203, 198, 255]],
    corallo: [[31, 26, 23], [134, 48, 33], [207, 93, 71], [236, 152, 131], [246, 207, 196]],
  };

  /* Rumore a blocchi 2x2 pescato da una palette. */
  function textureColori(w, h, palette, seme) {
    const rnd = generatore(seme), bw = (w + 1) >> 1, bh = (h + 1) >> 1;
    const idx = new Uint8Array(bw * bh);
    for (let i = 0; i < idx.length; i++) idx[i] = Math.floor(rnd() * palette.length);
    const t = new Uint8Array(w * h * 3);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = palette[idx[(y >> 1) * bw + (x >> 1)]], i = 3 * (y * w + x);
        t[i] = c[0]; t[i + 1] = c[1]; t[i + 2] = c[2];
      }
    }
    return t;
  }

  /* Un'immagine di pattern (RGBA pw x ph) ripetuta a mosaico fino a coprire w x h. */
  function textureImmagine(rgba, pw, ph, w, h) {
    const t = new Uint8Array(w * h * 3);
    for (let y = 0; y < h; y++) {
      const py = y % ph;
      for (let x = 0; x < w; x++) {
        const p = 4 * (py * pw + (x % pw)), i = 3 * (y * w + x);
        t[i] = rgba[p]; t[i + 1] = rgba[p + 1]; t[i + 2] = rgba[p + 2];
      }
    }
    return t;
  }

  const API = {
    get lingua() { return API_LINGUA.lingua; },
    set lingua(v) { API_LINGUA.lingua = MESSAGGI[v] ? v : 'it'; },
    MAX_LATO, MAX_PIXEL, MIN_ALTEZZA, E_MIN, E_MAX, MU_MIN, MU_MAX, PALETTE,
    ParametriNonValidi, controllaParametri, separation, visibili, stereogram, puntiniGuida,
    formaSfera, formaOnde, texturePuntini, textureColori, textureImmagine,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;   // Node (test)
  else radice.Stereo = API;                                                     // browser e Worker
})(typeof self !== 'undefined' ? self : this);
