# Third-Party Notices

Penolune itself is proprietary (see [LICENSE](LICENSE)). It incorporates or
relies on the third-party open-source components listed below, each of which
remains governed by its **own** license. The proprietary license on Penolune
applies only to the original work by Mohamad Khoja and does not cover, restrict,
or relicense any of these components. Their copyright notices and license terms
are retained as required.

## Bundled dependencies (shipped in the build)

| Component | Purpose | License |
|---|---|---|
| [opentype.js](https://github.com/opentypejs/opentype.js) | Font parsing / glyph outlines (handwriting engine) | MIT |
| [harfbuzzjs](https://github.com/harfbuzz/harfbuzzjs) | Text shaping (Arabic/Latin) via HarfBuzz WASM | MIT / "Old MIT" (HarfBuzz) |
| [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) | MP4 (H.264 + AAC) muxing for video export | MIT |
| [webm-muxer](https://github.com/Vanilagy/webm-muxer) | WebM (VP9 + Opus) muxing for video export | MIT |

## Bundled font

| Component | Purpose | License |
|---|---|---|
| [Cairo](https://github.com/google/fonts/tree/main/ofl/cairo) (`public/fonts/Cairo.ttf`) | Arabic + Latin font for real handwriting and UI text | SIL Open Font License 1.1 (OFL) |

The Cairo font is redistributed under the OFL. Per the OFL, the font may be
bundled and redistributed with software; it must not be sold on its own, and
its OFL license/copyright must be retained.

## Runtime services (not bundled — fetched at runtime)

| Service | Purpose | Notes |
|---|---|---|
| [Iconify API](https://iconify.design/) | On-demand icon search / fetch (200k+ icons) | Each icon set carries its own license; icons are fetched from the Iconify API at runtime and are not redistributed in this repository. |
| Google Fonts (Cairo webfont) | UI font via CSS `@font-face` | Served by Google Fonts; OFL. |
| Microsoft Edge "read aloud" neural TTS | Free neural voiceover | Public endpoint used at runtime; no redistribution. |
| LLM providers (Gemini / OpenAI / Anthropic Claude / DeepSeek) | AI Director script generation | User-supplied API keys; each provider's own terms apply. |

## Development-only dependencies (not shipped)

Vite, Vitest, and happy-dom — all MIT — are used for building and testing only
and are not part of the distributed application.

---

If you believe a component is listed incorrectly or a notice is missing, please
contact the Owner so it can be corrected.
