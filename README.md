# The Electromagnetic Spectrum in 3D

An interactive 3D visualization of the electromagnetic spectrum. Tune from
radio waves (100 km) to gamma rays (1 fm) and watch the wave in 3D, next to
models of real things at the same scale. Only light that people can see is
shown in color — everything else is grey.

Built with React, Vite, Tailwind CSS and Three.js. The production build is a
single self-contained HTML file that needs no network connection.

## Running it in VS Code

### 1. Prerequisites

- **Node.js 20 or newer** — check with `node -v` in a terminal. If you don't
  have it, download it from <https://nodejs.org> (the LTS version is fine).
- **VS Code** — <https://code.visualstudio.com>
- Optional: the extensions listed in `.vscode/extensions.json` (VS Code will
  offer to install them when you open the folder).

### 2. Open the project

In VS Code: **File → Open Folder…** and select this project folder.

### 3. Install dependencies

Open the integrated terminal with **Terminal → New Terminal**
(`Ctrl` + `` ` `` on Windows/Linux, `Cmd` + `` ` `` on macOS), then run:

```bash
npm install
```

### 4. Start the development server

Either of these works:

**Option A — terminal:**

```bash
npm run dev
```

Then open <http://localhost:5173> in your browser.

**Option B — one click (recommended):**

Press `F5` or go to **Run and Debug → Vite: dev + Chrome**. This starts the
dev server and opens Chrome with the debugger attached. The task and launch
configurations live in `.vscode/tasks.json` and `.vscode/launch.json`.

### 5. Build for production

```bash
npm run build     # writes dist/index.html
npm run preview   # serves the production build locally
```

The whole app is inlined into `dist/index.html` (~1 MB), so you can open that
file directly or host it anywhere static.

Other useful commands:

```bash
npx tsc --noEmit  # type-check without building
```

## Controls

| Action | How |
| --- | --- |
| Tune the wavelength | Drag the dial, scroll, pinch, use arrow keys, or type a value (e.g. `98.5 MHz`, `12 keV`) |
| Explore visible light | The magnified rainbow strip opens when you reach it |
| Look around the wave | Drag the 3D scene |
| Show/hide fields | Toggle the electric (black) and magnetic (white) fields |
| Circular polarization | Toggle to twist the wave into a helix |
| Jump to real examples | Click a band name or a "Tune to" entry |

The URL updates as you tune (e.g. `#589nm`), so any wavelength can be shared
as a link.

## Project structure

```
src/
  lib/
    physics.ts   units, parsing, conversions
    bands.ts     the seven bands and their example wavelengths
    tone.ts      how each wavelength looks (grey, or a color if visible)
    tuner.ts     the current wavelength and how it moves
  scene/
    stage.ts     the 3D stage: lighting, scale bar, model placement
    wave.ts      the electric/magnetic field rods
    orbit.ts     drag-to-orbit and scroll/pinch-to-tune input
    kit.ts       tools for modelling plaster maquettes in code
    specimens/   the 18 models, from Everest to a proton
  components/    React UI: dial, readouts, notes, band title
.vscode/         VS Code tasks, launch config and extension suggestions
```

## How it works

- The page color follows the wavelength. Outside the visible range it is a
  neutral grey (pale at the low-energy end, near black at the high-energy
  end); inside it, the whole page takes on that wavelength's color.
- The drawn wavelength only shrinks by about half across the dial, because a
  true 10²⁰ range can't be drawn. The models are scaled to match exactly, so
  size comparisons stay correct.
- The wave's motion is slowed enormously so you can see it move; the page
  shows by how much (hidden on phones to save space).

## Troubleshooting

- **Port already in use:** run `npm run dev -- --port 3000` instead.
- **`node_modules` missing or stale:** delete the folder and run
  `npm install` again.
- **No 3D on screen:** the browser needs WebGL. The dial, notes and readouts
  still work without it, and the page shows a message saying so.
- **Slow on an old machine:** the models build lazily as you tune, so the
  first visit may take a moment while they appear.
