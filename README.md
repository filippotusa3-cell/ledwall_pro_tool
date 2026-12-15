# Ledwall Pro Tools

One web app (PWA, works offline) for ledwall calculations and customer technical sheets.

**Open it:** https://filippotusa3-cell.github.io/ledwall_pro_tool/

## What it does
- **Flat / Curved / Circle** – rigid or flexible ledwalls, concave/convex arcs or 360° circles: chord, radius, niche depth with 10 cm safe area, hinge angle (1° steps), heights for ground-stacked, raised-base or flown walls.
- **Multi-face & Rigging** – several ledwalls (side by side, L, U, ring, horizontal ceiling): brackets, cables, total weight, required capacity (+20%) and minimum hanging points (max 90 kg per point).
- **Technical sheet** – the customer "Ledwall technical specifications" PDF (power, structure, recess opening, rigging page), or the **"Pixel map for video content production"** sheet: ideal video resolution from ledwall size and pitch, delivery deadline, and a downloadable PNG pixel map at the exact resolution (module grid numbered column.row).
- **Settings** – weight per m², brackets, cables, safety margin, max load per point, W/m², sockets, tolerances. Saved on your device.

## Languages
- **Interface:** Italian / English (switch top right; it starts in English unless your browser is Italian).
- **Customer documents** (email texts and technical sheet): IT · EN · ES · FR · DE – choose with the language buttons above the email / sheet buttons.

## Save the sheet as PDF
Technical sheet → *Print / Save PDF* → choose "Save as PDF", A4, margins "None", enable "Background graphics".

## Files
- `index.html` – page layout
- `app.js` – calculations and drawings
- `i18n.js` – all texts (interface + customer documents). To change a wording, edit it here.
- `style.css` – styles
- `sw.js`, `manifest.json` – offline app
- `img/` – logos and structure photos used in the sheet

## Light version (curve calculator only)
For people who only need the flat / curved / circle calculator: **https://filippotusa3-cell.github.io/ledwall_pro_tool/?lite**
(also reachable from https://filippotusa3-cell.github.io/Curve-Calculator/). Same engine and settings as the full tool, without multi-face and technical sheets.
