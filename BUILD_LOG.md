### Sydney Rail Shift — Living Build Log & Case Study

## Overview

This document is the living engineering and design changelog for **Sydney Rail Shift**, a browser-based 3D Sydney rail and light rail cab simulator. Every future feature, bug fix, or design iteration appends a concise reverse-chronological bullet entry under **Recent Updates** and adds a row to the **Commit Timeline** so the full engineering story stays ready for case study and notebook tracking.

- **Repository:** https://github.com/klaklaaa/syd-train-sim
- **Live Deployment (GitHub Pages):** https://klaklaaa.github.io/syd-train-sim/

---

## Recent Updates

- **2026-12-08 (`268e629`)** — Extended **M1 Metro Northwest & Bankstown Line** past Sydenham to its full terminus at **Bankstown** (`Tallawong → Bankstown`, **31 stops**, **65.8 km**) following user domain testing: appended all 10 converted Southwest Metro surface stations (**Marrickville, Dulwich Hill, Hurlstone Park, Canterbury, Campsie, Belmore, Lakemba, Wiley Park, Punchbowl, Bankstown**) with glass Platform Screen Doors in `sydneyRailData.json`, and extended M1 on `<NetworkMapModal />` to link cleanly with **L1 Light Rail** at a double-ring **Dulwich Hill** interchange.
- **2026-12-08 (`2cd365e`)** — Added the interactive **Sydney Rail Network Schematic Map** (`NetworkMapModal.jsx`) accessible from both the **"Choose Your Shift Today"** header (directly left of the Light/Dark Mode toggle) and the in-cab HUD (`Map` button with a live orange train position beacon). Renders a zoomable/pannable Transport for NSW-style 45-degree SVG diagram across all 5 interconnected lines (**T4** `#005AA3`, **T8** `#00954C`, **L1** `#E4022D`, **BMT** `#F99D1C`, **M1** `#168388`) driven by `sydneyRailData.json`, featuring dashed underground tunnel casings vs. solid surface/viaduct segments, double-ring interchange pills (`Central`, `Town Hall`, `Martin Place`, `Redfern`, `Sydenham`, `Wolli Creek`, `Chatswood`), line filter pills, a clickable Station Inspector card with **`Drive This Line →`** CTA, and full Light/Dark Mode parity.
- **2026-12-06 (`732eb06`)** — Redesigned **M1 Sydney Metro** for authentic **GoA4 Driverless Automation & OCC Remote Supervision** (prompted by user domain testing): removed the onboard driver cab desk in favour of an unobstructed panoramic front passenger window (`MetroPassengerFront3D.jsx` with stainless handrail, flanking Metro teal seats, overhead PID strip, and hinged concealed emergency hatch), added 100% autonomous GoA4 driving/boarding, and built the theme-aware **Sydney Metro OCC Remote Supervision Tablet Console** (`MetroOccConsole.jsx`) with 3 interactive fault workflows (**PSD Obstruction / Flag & Cycle Doors**, **Trackside 40 km/h Restricted Speed Zone**, and **Concealed Emergency Manual Override Docking**).
- **2026-12-06 (`f08c661`)** — Added the **M1 Metro North West & Bankstown Line** (Sydney Metro `#168388`) with all 21 real stations (**Tallawong → Sydenham**), the **Alstom Metropolis (6-Car Driverless Metro Set)** 3D showcase model with its signature panoramic front window, unobstructed panoramic front cab gameplay featuring **GoA4 ATO Auto-Drive (`ATO Go`)**, **Manual Override**, animated glass **Platform Screen Doors (PSDs)** synchronized with train doors (`PSD Locked · CBTC Clear`), and M1-specific `<DriverOnboarding />` procedures.
- **2026-12-06 (`4a46454`)** — Lifted Light / Dark Mode into a global `ThemeContext` (`localStorage`-persisted) delivering cohesive Light and Dark UI parity across the Shift Select screen, `<DriverOnboarding />` briefing modal, in-cab HUD pills, Route Progress Tracker drawer, Shift Complete summary modal, and floating 3D cab callout tooltips (plus a mid-shift theme toggle in the cab HUD), while keeping outside-the-windshield 3D world lighting physically driven by `sydneyRailData.json` (dark sodium-lit tunnels vs. bright daylight surface/viaducts).
- **2026-12-06 (`1d78a90`)** — Refined the **"Choose Your Shift Today"** landing screen based on user playtesting feedback: removed the 4 non-interactive header network pills and the `ROUTE TERMINATION OPTION` block, and added a landing-page-only **Light / Dark Mode** toggle (`localStorage`-persisted, defaulting to crisp daylight TfNSW Light Mode with bright studio lighting on the 3D train showcase turntable while keeping the 3D cab driving view untouched).
- **2026-12-06 (`88ee590`)** — Fixed the 3-second passenger boarding countdown to use consistent `Date.now()` wall-clock timing (eliminating software-WebGL FPS drift) and added a post-door-close Guard Two-Bell cooldown so stray key repeats never overwrite the *"GUARD TWO-BELL (Ding-Ding)! Doors locked — Right-Away"* confirmation.
- **2026-12-06 (`af3482b`)** — Shipped Phase 2 refinements:
  - **Interactive 3D Train Showcase (`TrainShowcase3D.jsx`):** Added a drag-to-orbit Roblox-style 3D turntable right inside the Shift Select rolling stock panel with distinct 3D models for the Tangara (T Set), Waratah (B Set), Millennium (M Set), OSCAR (H Set), Mariyung (D Set), and articulated CAF Urbos 3 tram, plus a smooth camera zoom transition into the front windshield on *"Enter 3D Cab"*.
  - **Driver's Briefing & 3D Cab Callouts (`DriverOnboarding.jsx`):** Added a skippable 4-step visual briefing overlay (reopenable via `?` Help) and toggleable floating 3D callout tags (`W/S`, `L/R`, `Space`, `H`, `B`) over the 3D cab levers and buttons; raised the 3D DDU display so all 4 telemetry rows clear the console lip cleanly.
  - **Guard Two-Bell Station State Machine (`CabSimulator.jsx`):** Rebuilt station boarding as a deterministic state machine (`approaching` → `boarding` 3s → `ready_to_close` → `bell_cleared`) with traction interlock, immediate *ding-ding* clearance on door close, and clickable 3D bell testing.
  - **Heavy Rail / Light Rail Web Audio Overhaul (`trainAudio.js`):** Replaced basic tones with a stepped Tangara GTO chopper multi-harmonic whine (`200 → 400 → 800 Hz`) + `55–110 Hz` motor rumble, speed-scaled steel wheel-on-rail joint clacks (`ba-dum... ba-dum`), compressed-air brake hiss, brake-shoe friction rumble, pneumatic air-release *psshhh*, dual-chime Sydney Trains air horn (`311 Hz + 370 Hz` with feedback delay reverb), and metallic `1200 Hz + 1600 Hz` Guard Two-Bell.
- **2026-12-06 (`9570826`)** — Configured automated GitHub Pages deployment (`.github/workflows/deploy.yml`) and relative Vite asset paths (`base: './'`) for cross-device mobile/tablet/desktop access.
- **2026-12-06 (`6820ab8`)** — Initial MVP build of **Sydney Rail Shift**: verified Transport for NSW dataset (`src/data/sydneyRailData.json`), 3D-backed *"Choose Your Shift Today"* menu, Roblox-inspired 3D Tangara cab interior with clickable 3D levers/gauges/DDU screen, procedural 3D track world (tunnels, viaducts, suburban corridors, street tramway, block signals, speed boards, `8-Car Stop` platforms), collapsible Route Progress Tracker, and procedural Web Audio foundation.

---

## Project Vision & Target Audience

**Sydney Rail Shift** is a custom-built, 3D Roblox-inspired Sydney rail simulator crafted for a **Tangara / Sydney Trains enthusiast**. Instead of flat 2D web buttons or generic arcade tracks, it puts the player directly behind a chunky, tactile 3D cab desk with authentic Transport for NSW routes, real inter-station distances, NSW left-hand running platform sides (`Left` vs. `Right`), genuine tunnel-to-surface transitions, and real Sydney rail operational procedures (30-second Vigilance deadman's check, door traction interlocks, and the Guard Two-Bell departure signal).

---

## Tech Stack & Design System

- **Frontend Framework & Bundler:** Vite 8 + React 19 (JSX)
- **3D Rendering Engine:** Three.js + React Three Fiber (`@react-three/fiber`) + `@react-three/drei` (`OrbitControls`, `Html` 3D callouts) using chunky low-to-mid poly geometry, `MeshStandardMaterial` PBR lighting, soft directional shadows, warm cab console glow, and subtle camera sway / track-joint vibration.
- **Styling & Design System:** Custom Vanilla CSS (`src/index.css`) built around official Transport for NSW palette accents — Sydney Trains Orange (`#F97316`), T4 Azure Blue (`#005AA3`), T8 Green (`#00954C`), Light Rail Red (`#BE1622`), Metro Teal (`#009B77`), and NSW TrainLink Intercity Purple (`#6B21A8`) & Gold (`#F99D1C`) — paired with `Inter` and `JetBrains Mono` typography and minimal diegetic HUD pills.
- **Procedural Audio:** Pure Web Audio API synthesizer (`src/audio/trainAudio.js`) with zero external MP3/WAV dependencies.
- **Network Dataset:** Verified Transport for NSW JSON dataset (`src/data/sydneyRailData.json`) powering shift selection, rolling stock physics, 3D environment transitions, speed limits, and platform door sides.

---

## Lines, Rolling Stock & Key Iterations

### Authentic Fleet & Route Roster (`src/data/sydneyRailData.json`)

| Line | Route | Primary Consist | Alternate Consist | Stops | Key Environments |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **T4** *(Hero Shift)* | Bondi Junction → Hurstville *(+ optional Cronulla / Waterfall extensions)* | **Tangara (T Set)** (`1988–1995` GTO Chopper) | OSCAR (H Set) | 19 base (31 Cronulla / 29 Waterfall) | Eastern Suburbs underground tunnel (Bondi Jct–Redfern), Rushcutters/Woolloomooloo & Wolli Creek viaducts, surface Illawarra corridor |
| **T8** | Central → Macarthur via Airport Link | **Waratah Series 2 (B Set)** | Millennium (M Set) | 25 | 10 km Airport Link underground tunnel (Central–Wolli Creek), surface East Hills & Main South, Georges River viaduct |
| **L1** | Central Grand Concourse → Dulwich Hill | **CAF Urbos 3** (Articulated Light Rail) | — | 23 | Street-running Haymarket (`20 km/h`), dedicated goods corridor, Pyrmont & Glebe tunnels, Wentworth Park & Glebe brick viaducts |
| **BMT** | Central → Parramatta → Penrith → Katoomba | **Mariyung (D Set)** | OSCAR (H Set) | 14 | `115 km/h` Main Western plains, Nepean River viaduct, Glenbrook tunnel, Blue Mountains ridge (`1,017 m ASL`) |
| **M1** | Tallawong → Chatswood → Central → Sydenham → Bankstown | **Alstom Metropolis (6-Car Metro)** | — | 31 | North West Skytrain viaduct, twin bored tunnels, Sydney Harbour crossing, converted Southwest Metro corridor (Sydenham–Bankstown) + glass Platform Screen Doors |

### Key Engineering & UX Iterations

1. **Interactive 3D Tangara Cab (`CabInterior3D.jsx`):** Clickable/draggable 3D Master Power/Brake T-bar controller (`EMG`, `FULL`, `SVC`, `COAST`, `P1–P4`), recessed analog speedometer & brake pipe pressure gauges with rotating 3D needles, glowing 3D DDU screen (fixed for React 19 StrictMode `CanvasTexture` lifecycle), raised illuminated Left/Right door switches, clickable Guard Two-Bell dome, yellow 3D Vigilance mushroom button, and red Two-Tone Horn lever.
2. **3D Train Showcase Turntable (`TrainShowcase3D.jsx`):** Embedded live 3D rolling stock preview with drag-to-orbit controls and smooth cab-entry camera zoom transition.
3. **Driver Onboarding & Callouts (`DriverOnboarding.jsx`):** Skippable 4-step cab briefing modal + `?` Help toggle + toggleable 3D control callout tags (`Labels`).
4. **Guard Two-Bell State Machine & Heavy Rail Audio (`CabSimulator.jsx`, `trainAudio.js`):** Deterministic station boarding loop with wall-clock 3-second boarding timer, immediate *ding-ding* departure clearance, traction interlock, stepped GTO chopper harmonics, speed-scaled rail-joint rhythm, and pneumatic air brakes.
5. **M1 Sydney Metro Panoramic ATO Cab & Glass PSDs (`CabInterior3D.jsx`, `TrackWorld3D.jsx`):** Unobstructed panoramic front windshield, GoA4 ATO Auto-Drive (`G`) + Manual Override (`M`), and animated translucent glass Platform Screen Doors synchronized with train doors (`PSD Locked · CBTC Clear`).

---

## Commit Timeline

| Commit | Date | Milestone |
| :--- | :--- | :--- |
| `6820ab8` | 2026-12-06 | Initial MVP: TfNSW rail dataset (`T4`, `T8`, `L1`, `BMT`), Shift Select menu, Roblox-style 3D R3F Tangara cab & track world, Route Tracker, and Web Audio foundation |
| `9570826` | 2026-12-06 | GitHub Pages automated deployment workflow (`.github/workflows/deploy.yml`) and relative Vite base path |
| `af3482b` | 2026-12-06 | Phase 2: Interactive 3D Train Showcase turntable, `<DriverOnboarding />` & 3D cab callouts, Guard Two-Bell state machine, and heavy/light rail Web Audio overhaul |
| `88ee590` | 2026-12-06 | Fix wall-clock `Date.now()` boarding timer alignment and post-door-close Guard Bell cooldown |
| `fc30662` | 2026-12-06 | Create living `BUILD_LOG.md` changelog for case study tracking |
| `1d78a90` | 2026-12-06 | Playtesting UX cleanup (remove header mode pills & route termination options) + landing-only Light/Dark Mode toggle & studio 3D showcase lighting |
| `4a46454` | 2026-12-06 | Global `ThemeContext` Light/Dark UI parity across Driver Onboarding, cab HUD pills, Route Tracker, Shift Complete modal, and 3D tooltips while preserving realistic 3D tunnel/daylight world lighting |
| `f08c661` | 2026-12-06 | Add M1 Sydney Metro (Tallawong–Sydenham, 21 stops), 3D Alstom Metropolis showcase, panoramic GoA4 ATO / Manual Override cab, and animated glass Platform Screen Doors |
| `732eb06` | 2026-12-06 | Redesign M1 as authentic GoA4 Driverless panoramic front passenger window (no driver cab desk) + Sydney Metro OCC Remote Supervision tablet & interactive fault response |
| `2cd365e` | 2026-12-08 | Add interactive Sydney Rail Network Schematic Map (`NetworkMapModal.jsx`) with 5-line TfNSW diagram, line filters, station inspector, `Drive This Line` CTA, and mid-shift live train beacon |
| `268e629` | 2026-12-08 | Extend M1 Metro Northwest & Bankstown Line past Sydenham to Bankstown (31 stops, 65.8 km) across dataset, Shift Select, 3D gameplay, and Network Map (with Dulwich Hill L1 interchange) |
