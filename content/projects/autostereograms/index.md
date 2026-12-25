---
title: "Autostereograms"
date: 2026-12-08T20:00:00+01:00
lastmod: 2026-12-13T12:00:00+01:00
draft: false
author: "Matteo Totaro"
authorLink: "https://mtotaro.com/about"
description: "The pictures from L'occhio magico, rebuilt from scratch: a generator that runs in your browser, and how it works."
license: "©2026 Matteo Totaro"

keywords: ["autostereogram", "SIRDS", "magic eye", "stereogram", "javascript"]
tags: ["javascript", "graphics"]

toc: false
lightgallery: true
autoGallery: false
featuredImagePreview: "/images/projects/autostereograms_cover.svg"
cover: "/images/projects/autostereograms_cover.svg"
linkToMarkdown: false
share:
  enable: false
---

When I was a kid I used to read *L'occhio magico*, the Italian edition of the *Magic Eye* books: pages full of colourful noise that, if you stared at them the right way, suddenly turned into a 3D shape floating in front of the paper. I never knew how they were made.
<!-- Matteo: qui puoi aggiungere un tuo ricordo (quale immagine ti piaceva, chi te lo aveva regalato...). -->

Now I know, and I have a generator of my own.

**[Make your own autostereogram →](/projects/autostereograms/app/)**

> **Made with the help of Claude.** The code, the figures, the explanation and this post were written together with Claude, Anthropic's AI assistant.

Pick a shape (a sphere, some text, waves, or your own depth map), pick a texture and press Generate. When you like the result, download it as a PNG. Everything happens in your browser: nothing is uploaded anywhere.

![A random-dot autostereogram of a sphere](02-sphere.png "A sphere is hidden in here.")

*To see it, look through the screen, as if you were staring at something far behind it, until the two dots at the top become three. Then wait: a sphere should come out of the noise.*

## How it works

Your eyes are a few centimetres apart, so each one sees the world from a slightly different place. Your brain compares the two views and gets depth out of the difference.

An autostereogram plays with that. When you look *through* the picture, your left eye and your right eye land on two different points of it. If those two points have the same colour, your brain takes them for a single point that sits behind the screen. The closer together they are, the nearer that point looks.

So the recipe is: for every point of the hidden shape, work out which two pixels your eyes would land on, and give them the same colour. Everything else is random noise.

The method comes from a 1994 paper by Thimbleby, Inglis and Witten. Three things I did not expect:

- **It doesn't matter how far you sit from the screen.** The distance cancels out of the formula. What counts is the distance between your eyes, about 6.3 cm on average.
- **There are only a few levels of depth.** With the usual settings the two matching pixels are between 96 and 120 pixels apart. They can only be a whole number of pixels apart, so the picture has 25 depths and no more.
- **Some points must be left alone.** Next to the edge of a near object, a bit of background is visible to one eye only. If you match those pixels anyway, ghostly echoes of the shape appear around it.

The [full explanation](/projects/autostereograms/app/#theory), with formulas and diagrams, is below the generator.

## Checking it without staring

I can't judge every picture by crossing my eyes at it, so there is a test that does what the brain does. For each pixel it looks for the distance at which the colours match best, and from that it rebuilds the hidden shape using the picture alone. For the sphere, the rebuilt shape and the original one have a correlation of 0.995, where 1 would be a perfect match.

Here is one more to try. This time it is not a sphere:

![A random-dot autostereogram with a hidden text](01-cover.png "Can you read it?")

<!-- Matteo: quando il repository GitHub esiste, aggiungi qui il link al codice. -->

## Sources

- H. W. Thimbleby, S. Inglis, I. H. Witten (1994), *Displaying 3D images: algorithms for single-image random-dot stereograms*, IEEE Computer 27(10), 38–48. [DOI](https://doi.org/10.1109/2.318576) · [free copy](https://hdl.handle.net/10289/47)
- B. Julesz (1960), *Binocular depth perception of computer-generated patterns*, Bell System Technical Journal 39(5). [DOI](https://doi.org/10.1002/j.1538-7305.1960.tb03954.x)
- C. W. Tyler, M. B. Clarke (1990), *Autostereogram*, Proc. SPIE 1256. [DOI](https://doi.org/10.1117/12.19904)
- N. A. Dodgson (2004), *Variation and extrema of human interpupillary distance*, Proc. SPIE 5291. [DOI](https://doi.org/10.1117/12.529999)
- N.E. Thing Enterprises (1993), *Magic Eye: A New Way of Looking at the World*. [magiceye.com](https://www.magiceye.com/). In Italian: *L'occhio magico. Illusioni a 3 dimensioni*, Pan Libri, 1994, the one I grew up with.
