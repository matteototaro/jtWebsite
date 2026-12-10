---
title: "Autostereograms"
date: 2026-12-08T20:00:00+01:00
lastmod: 2026-12-08T20:00:00+01:00
draft: false
author: "Matteo Totaro"
authorLink: "https://mtotaro.com/about"
description: "The pictures from L'occhio magico, rebuilt from scratch: a generator that runs in your browser, and how it works."
license: "©2026 Matteo Totaro"

keywords: ["autostereogram", "SIRDS", "magic eye", "stereogram", "javascript", "python"]
tags: ["javascript", "python", "graphics"]

toc: false
linkToMarkdown: false
share:
  enable: false
---

When I was a kid I used to read *L'occhio magico*, the Italian edition of the *Magic Eye* books: pages full of colourful noise that, if you stared at them the right way, suddenly turned into a 3D shape floating in front of the paper. I never knew how they were made.
<!-- Matteo: qui puoi aggiungere un tuo ricordo (quale immagine ti piaceva, chi te lo aveva regalato...). -->

So I built my own generator, and then I went back to the original paper to understand every step.

**[Try it: make your own autostereogram →](/projects/autostereograms/app/)**

It runs entirely in your browser: pick a shape (a sphere, some text, waves, or your own depth map), a texture, and press Generate. Nothing is uploaded anywhere. Below the generator there is the full explanation, with figures, of how it works.

![A random-dot autostereogram of a sphere. Relax your eyes and look through the screen until the two dots at the top become three.](02-sphere.png)

*Try this one: look "through" the screen as if you were staring at something far behind it, until the two dots at the top become three. A sphere should come out of the noise.*

## The idea in one sentence

When you look through the picture, your left eye and your right eye land on two different points of the screen. If those two points have the same colour, your brain fuses them into a single point *behind* the screen, and the closer the two points are, the nearer that point looks. An autostereogram is a picture of random dots where, for every point of the hidden shape, the right pair of pixels has been forced to share a colour. Everything else is noise.

The algorithm I used is the symmetric one from *Displaying 3D images: algorithms for single-image random-dot stereograms* by Thimbleby, Inglis and Witten (IEEE Computer, 1994). A few things I did not expect:

- **The distance from the screen does not matter.** In the formula for how far apart the two pixels must be, it cancels out: only the distance between your eyes counts (about 6.3 cm on average, roughly 240 pixels on a normal screen).
- **There are very few depth levels.** With the usual settings the two pixels of a pair are between 96 and 120 pixels apart, and since that is a whole number, the picture can only show 25 different depths.
- **Some points must be left alone.** Next to the edge of a near object, a bit of the background is visible to one eye only. If you tie those pixels together anyway you get ghostly echoes of the shape, so the algorithm follows the line of sight from each point to each eye and skips the points that are hidden.

The [explanation on the generator page](/projects/autostereograms/app/#theory) goes through all of this step by step, with diagrams.

## From Python to the browser

I first wrote it in Python, as a small app that runs on my PC. To put it on this site, which is just static pages, I translated it to JavaScript so it runs in the visitor's browser, in a background worker. It also got about ten times faster: a 1200×700 picture takes around 0.2 seconds instead of 2.

I wanted to be sure the translation was exact, so the tests feed the same depth map and the same noise to both versions and compare the results pixel by pixel. They match. The detail that mattered most was a funny one: numpy rounds 120.5 to 120 ("round half to even"), while JavaScript's `Math.round` gives 121. With an odd eye distance that single rounding changes thousands of pixels. The only remaining difference is in the ready-made shapes: the browser's `Math.hypot` can disagree with numpy in the last decimal digit, which very rarely moves a pixel by one step of depth. You cannot see it.

To check that a stereogram is actually right without staring at it, the tests do what the brain does: for every pixel they search for the pair distance where the colours match best, and rebuild the depth map from the picture alone. For the sphere, the rebuilt depth has a correlation of 0.995 with the original.

<!-- Matteo: quando il repository GitHub esiste, aggiungi qui il link al codice. -->

## Sources

- H. W. Thimbleby, S. Inglis, I. H. Witten (1994), *Displaying 3D images: algorithms for single-image random-dot stereograms*, IEEE Computer 27(10), 38–48. [DOI](https://doi.org/10.1109/2.318576) · [free copy](https://hdl.handle.net/10289/47)
- B. Julesz (1960), *Binocular depth perception of computer-generated patterns*, Bell System Technical Journal 39(5). [DOI](https://doi.org/10.1002/j.1538-7305.1960.tb03954.x)
- C. W. Tyler, M. B. Clarke (1990), *Autostereogram*, Proc. SPIE 1256. [DOI](https://doi.org/10.1117/12.19904)
- N. A. Dodgson (2004), *Variation and extrema of human interpupillary distance*, Proc. SPIE 5291. [DOI](https://doi.org/10.1117/12.529999)
- N.E. Thing Enterprises (1993), *Magic Eye: A New Way of Looking at the World*. [magiceye.com](https://www.magiceye.com/). In Italian: *L'occhio magico. Illusioni a 3 dimensioni*, Pan Libri, 1994, the one I grew up with.
