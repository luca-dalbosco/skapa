# SKÅPA (Luca's Fork)

**3D printable models for IKEA SKÅDIS. Now in STEP!!!**

<br/>
<br/>
<p align="center"><img width="300" alt="part animation" src="https://github.com/user-attachments/assets/bc1bfe6e-2d24-4042-95d5-efc531b7d486"></p>

<p align="center"><a href="https://skapa.build">🔗 https://skapa.build</a></p>

<br/>
<br/>

[SKÅPA](https://skapa.build) (or simply, `skapa`) is a tool that generates 3d models compatible with IKEA's [SKÅDIS](https://www.ikea.com/ch/en/cat/skadis-series-37813/) pegboards. [Luca's fork](https://github.com/luca-dalbosco/skapa) of [SKÅPA](https://github.com/nmattia/skapa) by [Nicolas Mattia](https://nmattia.com) adds STEP downloads and a few tweaks, so you can modify a box in your CAD software.

The models can be customized and downloaded, and are meant to be then sliced and 3D printed (see [Printables App page](https://www.printables.com/app/xRvk3ZW-skapa-skapa-skadis-generator)).

SKÅPA is a **passion project**, not a commercial product of any kind! To learn about how it works and how **the original, Nicolas Mattia SKÅPA** was built, read [this](https://nmattia.com/posts/2025-03-24-skapa-intro/).

### The name SKÅPA

The name SKAPA comes from the Swedish word for "create" or "make" (Nicolas was told), reflecting the app's purpose: allowing users to design and generate custom 3D-printable parts and boxes for IKEA SKÅDIS pegboards. 

### Technology

The tool runs as a web app, built with vanilla TypeScript, the [twrl](https://github.com/nmattia/twrl) framework, [Three.js](https://threejs.org) and [Vite](https://vite.dev). Each box is described once and built by two engines: [manifold](https://github.com/elalish/manifold) draws the live preview, and [replicad](https://replicad.xyz) (OpenCascade) builds a CAD solid for the STEP and 3MF downloads. A custom rendering pipeline draws outlines, aiming to look like an orthographic version of an IKEA manual.

## Using SKÅPA

### Print the models

Anyone with a 3D printer can download and print the physical parts.

1. Run the app on your computer (see below),
1. Tweak the model to your liking,
1. Download the 3MF and open it in your favorite slicer, or download the STEP to modify it in your CAD software first,
1. Slice with 0.2mm layer height and no support material.

For more info, see the [Printables page of the original SKÅPA](https://www.printables.com/model/1133217-skapa-parametric-app-for-ikea-skadis-pegboard).

### Build the app

The app uses [Vite](https://vite.dev). You need [Node.js](https://nodejs.org). Get the code from [luca-dalbosco/skapa](https://github.com/luca-dalbosco/skapa), then run:

```
npm ci # once, to install
npm run dev # for development, then open the printed address
npm run build # for production build
```

## Roadmap

This Roadmap is related to Luca's fork, and is not related to the Roadmap that Nicolas has for the original SKÅPA. It's a list of ideas, not a promise.

### Languages

* Translate the page into more languages
* Add a language picker that keeps the first view simple

### Advanced version

The first view stays as simple as it is today. These options would sit one step deeper:

* Wall and bottom thickness
* Corner radius
* Bigger boxes
* Clip depth, for boards of a different thickness
* Free height in mm, not only in levels
* Front opening
* Other ways to mount the box (hooks, T-nuts, rotated boards)
