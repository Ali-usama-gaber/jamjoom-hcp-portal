# Jamjoom HCP Portal with JAM

**Status: demo / proposal.** This is not a production system and it is not medically approved. Sessions, speakers and product-section text are fictional demo content and are marked as such in the pages. Product names, ranges, pack images and news items are as published on jamjoompharma.com. Colours and typefaces are provisional until Jamjoom supplies brand guidelines.

## The one baseline

There is one version of the portal: **V2**, in `visual-directions/v2/`.

Entry point: `http://localhost:4173/v2/home.html`

All development, fixes, tests and documentation are based on it. The earlier direction studies and comparison pages were retired on 10 December 2026; Auditorium is the selected direction. The folder name `visual-directions` is historical and is kept only so the address does not change.

## What it is

A bilingual (English / Arabic, right-to-left) website for healthcare professionals: Home, Products, Sessions, News, search, and demo accounts. JAM is the portal's guide: Ask (conversation), Explain this page (a spoken walkthrough), connections between content, navigation in a new tab, and voice. The pages are static files written by a build script; a small local server adds two APIs for JAM.

## Run it

Requirements: Python 3.10 or newer. Node.js is needed only to rebuild.

```
pip install -r requirements.txt
copy .env.example .env
python server.py 4173
```

Then open `http://localhost:4173/v2/home.html`.

- `pip install` is needed only for JAM's AI chat. Without it, or without a key, JAM answers from its built-in rules.
- Fill in `.env` with your own keys (see below). Without ElevenLabs values JAM shows text only.
- Restart the server after editing `.env`.
- Add `?as=guest`, `?as=hcp` or `?as=verified` to any address to see a role without signing in, and `&lang=ar` for Arabic.

## Static preview on GitHub Pages

`https://ali-usama-gaber.github.io/jamjoom-hcp-portal/` opens the portal. `index.html` at the repository root and `visual-directions/v2/index.html` are small redirects to `visual-directions/v2/home.html`, which remains the real entry point. They use relative paths, so they work under the repository address.

GitHub Pages serves files only. `server.py` does not run there, so:

- **JAM's AI chat is not connected.** JAM answers from its built-in rules and the catalogue.
- **ElevenLabs voice is not connected.** JAM shows text. If spoken replies are switched on, the page can only use a voice built into the visitor's own browser, which is not the JAM voice.
- Everything that runs in the browser works as it does locally: pages, both languages, search, demo accounts, Ask with rule-based answers, Explain this page, connections, new-tab navigation, tab isolation and persistence.

For the full demo with AI chat and the JAM voice, run it locally as described above.

## Rebuild

```
cd visual-directions/v2
python build.py
```

This writes `catalog.js`, the `.html` pages and the redirect stubs, and (with Node.js present) `content/server-catalog.json` for the server. The built files are committed so the demo runs without a build step. Edit `build.py`, the `.js` / `.css` sources and `content/`, not the generated `.html` files.

## Secrets

- Real keys live only in `.env`, which is ignored by Git. Never commit it.
- `.env.example` lists the variable names with empty placeholders.
- Keys are read by `server.py` and `jam_ai.py` on the server only. They are never sent to the browser, written to a log or returned by a status endpoint.
- If a key has ever been pasted into a chat, a document or a commit, replace it.

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | JAM chat (`POST /api/chat`) |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_API_KEY_2`, … | JAM voice (`POST /api/tts`); later keys are used only when the current one reports its quota is used up |
| `ELEVENLABS_VOICE_ID_EN`, `ELEVENLABS_VOICE_ID_AR` | The two voices |

Optional settings are described in `.env.example`.

## Structure

```
README.md                  this file
index.html                 redirect to visual-directions/v2/home.html (for static hosting)
.nojekyll                  tells GitHub Pages to serve the files as they are
server.py                  local server: static site + /api/chat + /api/tts
jam_ai.py                  JAM chat: guardrails, catalogue grounding, Anthropic call
requirements.txt           Python dependency for the chat API
tests_tts_fallback.py      simulated test of the voice-key fallback (no real key used)
.env.example               configuration names and placeholders
PRODUCT.md                 the original brief (historical)
JAM-VALIDATION-PLAN.md     validation checklist and its current status
research/                  intake register for source material
visual-directions/
  index.html               redirect to v2/home.html
  v2/                      THE PORTAL
    build.py               writes the pages
    *.html                 built pages and redirect stubs
    *.js, *.css            the portal, accounts and JAM
    content/               catalogue data
    img/                   brand, pack, news and demo images
    audit/                 experience audit of 8 December 2026
    ARCHITECTURE.md        how it is built, with dated change notes
    DESIGN.md              visual rules (provisional)
```

## What has and has not been tested

Tested in Chrome on a desktop computer, in English and Arabic, including a 375px emulated width: navigation, accounts, JAM Ask, Explain, connections, new-tab navigation, tab isolation, reload and resume, and queued questions.

**Not tested:** real microphone input, a physical phone, listening to the voice output for quality, Safari, Firefox, screen readers. See `JAM-VALIDATION-PLAN.md`. Nothing here has been validated for production use.

## Before any production use

- Pharmacovigilance: "Report a side effect" was removed for the demo only and must be restored and reviewed.
- Access rules run in the browser, which is not security; a server must enforce them.
- Accounts are kept in the browser; no e-mail is sent.
- All medical and product content needs Jamjoom's approved sources and review.

## Public demo backend on Render (prepared, not deployed)

The pages stay on GitHub Pages; `server.py` can run on Render as an API-only service so the public demo gets the real AI chat and JAM voice.

- `render.yaml` describes the service. It contains variable names only. Every secret (`ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_API_KEY_2` to `_5`, both voice ids, `JAM_DEMO_CODE`) is typed into Render's dashboard and never committed.
- `visual-directions/v2/config.js` is the one place that names the backend address for the public site. It is empty until the service exists.
- Protection on the hosted service: only pages from `JAM_ALLOWED_ORIGINS` may call it; AI chat and voice need the demo access code (`X-Demo-Code`); daily limits for questions and speech characters apply to all visitors together; per-address rate limits as before.
- Visitors get the code once through a link ending in `#code=...`, or type it in the Demo menu. Without it JAM answers from its rules and shows text only. The public site never uses the browser's own voice.
- A hosted service with no `JAM_DEMO_CODE` refuses AI chat, voice and key status (it never runs open). `JAM_TIMEZONE=Asia/Riyadh` sets the time JAM speaks of.
- If the service is asleep, JAM says it is waking up, keeps the question in line and sends it once when the service answers; after about 75 seconds it answers from its rules instead.
- The daily counters are kept in memory, so a restart of the service starts the day again. The free Render plan sleeps when idle; the first request after that can take about a minute.

Tested on one computer as a separate backend (10 Dec 2026). Not yet tested on Render or on the live GitHub Pages site.
