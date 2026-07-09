<div align="center">

<svg viewBox="0 0 64 64" width="80" height="80" xmlns="http://www.w3.org/2000/svg">
  <g fill="none" stroke="#1f2933" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
    <rect x="6" y="14" width="44" height="34" rx="5" fill="#ffffff" />
    <path d="M12 31 C 18 22, 26 38, 36 29" stroke="#1f2933" stroke-width="5" />
    <path d="M42 18 L38 24 L45 23 Z" fill="#1f2933" />
    <path d="M42 18 L52 8 C 53.5 6.5, 56 6.5, 57.5 8 C 59 9.5, 59 12, 57.5 13.5 L45 23" fill="#ffffff" />
    <path d="M53.5 12 L56.5 15" />
  </g>
</svg>

# Penolune

**A complete whiteboard-style animation studio that runs entirely in the browser — a VideoScribe alternative**

A hand draws SVG art, text, and images progressively on a white board, with a timeline,
multiple scenes, music, and video export — no server, no external service.

![Whiteboard Animation](https://img.shields.io/badge/whiteboard-animation-4f8cff)
![Vite](https://img.shields.io/badge/Vite-5.x-646cff?logo=vite&logoColor=white)
![Vanilla JS](https://img.shields.io/badge/Vanilla-JS-f7df1e?logo=javascript&logoColor=black)
![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red)

**🌍 English** · [العربية](README.ar.md) · [Türkçe](README.tr.md)

</div>

---

## 📋 Table of Contents

- [Features](#-features)
- [AI Director](#-ai-director)
- [Quick Start](#-quick-start)
- [How to Use](#-how-to-use)
- [Keyboard Shortcuts](#-keyboard-shortcuts)
- [Libraries & Colors](#-libraries--colors)
- [Drawing Hand](#-drawing-hand-)
- [Bidirectional Text](#-bidirectional-text-bidi)
- [Animation Types](#-animation-types)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Technical Notes](#-technical-notes)
- [License](#-license)

---

## ✨ Features

- 🎨 **Built-in art library** — 112 colored drawings that work offline.
- 🌐 **Online library** — 200,000+ icons via Iconify, auto-converted into hand-drawable art.
- ✋ **Realistic drawing hands** — 13 real hands + 4 vector hands with custom colors, plus upload your own.
- 🌍 **Internationalization (i18n)** — Complete multi-language support (English by default, Arabic, and Turkish) with a runtime language switcher that automatically handles text directions (RTL/LTR), titles, default project/scene names, and UI layouts.
- 🔢 **Live Category Counters** — Dynamic count indicators inside the category dropdowns and live results counters above the asset grid for both local library and online search tabs.
- 🔄 **Timed & Animated Flips** — Select between animated card flips (Oscillate) and time-bounded static mirror flips, with custom start/end timings and a "keep flipped" option that preserves the final direction after the animation ends.
- 💬 **Descriptive Tooltips** — Clear, localized hover descriptions on the floating board toolbar buttons to guide users on what each option does.
- 🔤 **Full Arabic support** — right-to-left writing, automatic direction detection, preloaded Cairo font.
- ↔️ **Flip / mirror** — flip any element horizontally or vertically (e.g. make a character face the other way), from the properties panel or a floating toolbar right on the board.
- 🎞️ **Timeline & multiple scenes** — arrange the draw order and control timing per element.
- 📐 **Resolution presets** — 16:9 Full HD (1920×1080, default) and HD, square, and vertical formats.
- 🎵 **Audio** — add music or voice-over synced with the video.
- 🎥 **Export** — **MP4** (H.264 + AAC) or **WebM** video encoded *faster than real time* via WebCodecs (with a real-time MediaRecorder fallback), plus PNG frame and JSON project file.
- 🗂️ **Multiple projects** — a "My Projects" gallery to create, open, rename, duplicate, and delete any number of projects, each auto-saved separately.
- 💾 **Auto-save & backups** — every project is stored in **IndexedDB** (practically unlimited space), with rolling 5-minute snapshots you can roll back to, and can be imported/exported as JSON.
- 🎬 **Two studios** — a **Whiteboard** studio (the hand draws each element) and a **Motion Graphics** studio (elements enter/exit with keyframable animations, no hand).
- 🚫 **Serverless** — runs entirely in the browser, no internet needed after load (except the Cairo font).
- 🤖 **AI Director** — describe your video idea in natural language and the AI generates a complete multi-scene whiteboard video with icons, text, voiceover, and camera zoom — supports Gemini, OpenAI, Claude, DeepSeek, and custom endpoints.

---

## 🤖 AI Director

Penolune includes a built-in **AI Director** that turns a text prompt into a fully animated whiteboard video:

- **Multi-provider support** — Google Gemini, OpenAI ChatGPT, Anthropic Claude, DeepSeek, or any custom OpenAI-compatible endpoint (e.g. Ollama).
- **Smart search** — optionally search the web and summarize books/articles to enrich the video content.
- **4 duration modes** — Shorts/Reels, Simple (up to 2 min), Standard (3–5 min), YouTube Long (8–15 min).
- **Visual-first approach** — the AI prioritizes drawings and icons over text, keeping the whiteboard clean and engaging.
- **Auto voiceover** — generates TTS narration via OpenAI TTS or StreamElements, with browser speech synthesis fallback.
- **Interactive script editor** — preview and edit the generated script (scenes, elements, narration, layouts) before building.
- **4 layout templates** — Split, Comparison, Steps/Flow, and Central Focal — automatically chosen per scene.
- **Camera zoom-on-draw** — the camera automatically zooms into each element as it's being drawn for a professional look.
- **Full RTL support** — works seamlessly with Arabic, English, and Turkish prompts.

---

## 🚀 Quick Start

### Requirements
- [Node.js](https://nodejs.org) (version 18 or newer)

### Install & run
```bash
npm install
npm run dev      # open http://localhost:5173
```

For production:
```bash
npm run build    # outputs the dist/ folder
npm run preview  # preview the production build
```

### Double-click launch (macOS & Windows)
* **macOS**: Double-click `Penolune.command` — it installs dependencies automatically on first run and opens the studio in your browser.
* **Windows**: Double-click `Penolune.bat` — it installs dependencies automatically on first run and opens the studio in your browser.

---

## 🎯 How to Use

1. **Add elements** from the **art library** (right) — click any drawing to place it on the board.
   Or add **text**, a **shape**, or **upload an image/SVG**.
2. **Arrange on the timeline** (bottom): drag elements to reorder the draw sequence, or use ▲▼.
3. **Edit properties** (left): position, size, rotation, color, fill, font, and animation type and timing
   (start delay / draw time / pause / exit).
4. **Move directly on the board**: drag to move, corner handle to scale, top handle to rotate,
   and the floating ⇆ / ⇅ buttons above the element to flip it horizontally or vertically.
5. **Play** with the ▶ button or the **Space** key, and scrub with the slider.
6. **Add audio** from the project panel (music/voice-over).
7. **Export**: 🎥 WebM video, 🖼️ PNG frame, or ⬇️ JSON project file.

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
|---|---|
| Space | Play / Pause |
| Delete / Backspace | Delete selected element |
| Ctrl/Cmd + S | Save |
| Ctrl/Cmd + D | Duplicate element |
| Ctrl/Cmd + Z | Undo |
| Ctrl/Cmd + Shift + Z (or Ctrl + Y) | Redo |
| Ctrl/Cmd + C / V | Copy / paste element (across scenes) |
| Arrow keys | Nudge selected element (Shift = larger step) |
| + / − | Resize selected element |
| Escape | Deselect |

---

## 🎨 Libraries & Colors

- **Built-in library**: 112 colored drawings (work offline).
- **Online library 🌐 (200,000+ icons)**: instant search via the **Iconify API** across 150+ open
  libraries, fetched on demand and auto-converted into hand-drawable art:
  - **🎨 Colored** — emoji and characters (fluent-emoji, twemoji, noto, openmoji, emojione…).
  - **✏️ Line** — icons (tabler, mdi, lucide, ph, solar…) for the whiteboard style.
  - Type any word (cat, doctor, car, heart…) or use the quick-browse categories.
- **SVG upload**: any SVG file you upload is converted into a drawable, colorable element (built-in SVG
  parser supporting path/rect/circle/ellipse/line/polygon and inherited styles).
- **Global color switch**: one button toggles **all shapes** between "🎨 colored" and "✏️ no color"
  (whiteboard style), and each element can also be toggled individually.

---

## ✋ Drawing Hand

- **13 realistic drawing hands** from the web (a hand writing with a pen toward the board — a real
  writing posture) with different styles and skin tones, picked with one click.
- **4 vector hands with custom colors**: freely choose the **skin, pen, sleeve, and cuff** colors.
- **🔎 Hand search**: search thousands of hand icons and pick their color.
- **Upload your own hand**: upload a real hand image, then **click the pen tip** to calibrate it with the draw point.
- Control the hand size — all of it is saved with the project.

---

## 🔤 Bidirectional Text (Bidi)

- **Arabic text is written right-to-left**, and **Latin text left-to-right** — direction is detected
  automatically, and the hand moves in the correct direction.
- The Cairo font is preloaded before drawing so Arabic letters appear connected and clear on the canvas.
- The hand is a professionally shaded vector drawing holding a pen, and the pen tip matches the draw point exactly.

---

## 🎬 Animation Types

- **Hand draw (draw)** — for art and shapes: the hand draws the strokes progressively, then colors appear.
- **Handwriting (write)** — for text: a reveal in the language direction that mimics real writing.
- **Wipe / fade / pop** — for images.
- **Exit**: stay or fade out after the pause.

---

## 🛠️ Tech Stack

| Tool | Role |
|---|---|
| **Vanilla JavaScript (ES Modules)** | All app logic, no frameworks |
| **Vite** | Dev server and build |
| **HTML5 Canvas** | Drawing and rendering engine |
| **MediaRecorder + captureStream** | WebM video export |
| **Iconify API** | Online icon library |
| **Google Fonts (Cairo)** | Arabic font for text |
| **Gemini / OpenAI / Claude / DeepSeek** | AI script generation |
| **StreamElements TTS** | Text-to-speech voiceover |

---

## 📁 Project Structure

```
Penolune/
├── index.html              # Entry point + UI structure
├── src/
│   ├── main.js             # App bootstrap
│   ├── styles.css          # All styles
│   ├── engine/             # Engine (UI-independent)
│   │   ├── project.js      #   Project (scenes + settings)
│   │   ├── scene.js        #   Scene (group of elements)
│   │   ├── element.js      #   Element (art/text/image)
│   │   ├── renderer.js     #   Canvas rendering + hand
│   │   ├── player.js       #   Playback and timeline
│   │   ├── paths.js        #   SVG path measurement
│   │   ├── textPaths.js    #   Text-to-paths (HarfBuzz)
│   │   ├── svgImport.js    #   Uploaded SVG parser
│   │   ├── exporter.js     #   WebM / PNG export
│   │   ├── audio.js        #   Audio management
│   │   ├── db.js           #   IndexedDB storage utility
│   │   └── util.js         #   Helpers
│   ├── ai/                 # AI Director
│   │   ├── prompt.js       #   System prompt & schema
│   │   ├── providers.js    #   LLM API providers
│   │   ├── builder.js      #   Script → Project compiler
│   │   └── layout.js       #   Scene layout engine
│   ├── ui/                 # User interface
│   │   ├── app.js          #   Main coordinator
│   │   ├── topbar.js       #   Top bar (save/export)
│   │   ├── library.js      #   Library panel
│   │   ├── timeline.js     #   Timeline
│   │   ├── transport.js    #   Playback controls
│   │   ├── properties.js   #   Properties panel
│   │   ├── canvasView.js   #   Board interaction
│   │   ├── aiPanel.js      #   AI Director modal
│   │   ├── i18n.js         #   Internationalization (i18n)
│   │   └── components.js   #   Shared UI components
│   └── data/               # Static data
│       ├── library.js      #   Built-in art library
│       ├── online.js       #   Iconify library config
│       ├── hand.js         #   Drawing hands
│       └── names.js        #   Element names
├── Penolune.command        # Double-click launcher (macOS)
└── vite.config.js
```

---

## 📝 Technical Notes

- Export encodes **faster than real time** via WebCodecs (`VideoEncoder`/`AudioEncoder`) — a
  5-minute video finishes in well under a minute, with audio mixed offline so narration and music
  stay in sync. Where WebCodecs isn't available it falls back to a real-time `MediaRecorder` recording
  (WebM only); keep the tab in the foreground in that case.
- Neural voice-over (Microsoft Edge, free, no key) is served by the dev server and by the standalone
  production server (`server/standalone.mjs`); a static deploy can point at either via
  `localStorage.tts_endpoint`.
- Projects are auto-saved in **IndexedDB** (multiple projects + rolling backups) and can be
  exported/imported as JSON.
- No server or internet needed after load for the editor itself — the real-handwriting engine
  (opentype.js + HarfBuzz + the Cairo font) is fully bundled and runs offline. Only the online icon
  library and the AI Director use the network (plus the UI's Cairo webfont from Google Fonts).

---

## 📄 License

**Proprietary — © 2026 Mohamad Khoja. All rights reserved.** This repository is
published for reference only; no permission is granted to use, copy, modify,
distribute, or host it. See [LICENSE](LICENSE). Third-party components remain
under their own licenses — see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
