# JAM real-world validation plan

Prepared 10 Dec 2026. No application code is changed by this plan.

> **Status, 10 Dec 2026: validation deferred.** The portal is a demo / proposal. The reliability run was stopped on request after R-01 and before any other test finished. Every test below is **Not tested / Deferred** unless section 11 says otherwise. Nothing here was validated with a real microphone, a physical phone or by listening to the voice. No Edge test was run.
Every test below starts as **Not tested**. A result is only written in after the test has actually been run in the way the "Who" column says.

## 1. Rules for this phase

- A microphone test counts only when a person speaks into a real microphone. Typed text, `JJ.jam.send(text, true)` and scripted input are not evidence of microphone support.
- A mobile test counts only on a physical phone. The 375px emulation runs already done are not mobile evidence.
- Audio quality is judged by a person listening. Counting speech requests proves that audio was requested, not how it sounds.
- Medical guardrails, ElevenLabs as the only voice, the JAM architecture and the visual design are not changed in this phase. Defects are logged, then fixed only after you approve.

## 2. Who can run what

| Who | Meaning | Tests |
|---|---|---|
| **Claude** | I can run it alone on this computer in real Chrome (and Edge) and record the result | R-01 to R-12, B-01, B-02, the objective half of A-07 to A-10 |
| **You, at this computer** | Needs your voice or your ears; about 30 to 40 minutes | M-01 to M-14, A-01 to A-10, B-03 |
| **You, with a phone** | Needs a physical device | P-01 to P-16, B-04, B-05 |

## 3. Things to settle before testing starts

These are findings from reading the code. They affect what can be tested and how.

1. **A phone cannot reach the demo today.** `server.py` listens on `127.0.0.1` only, so nothing outside this computer can open it.
2. **The microphone needs a secure address.** Browsers allow the microphone only on `https://` or on `localhost`. Opening the demo on a phone through the computer's network address over plain `http://` would load the pages but block the microphone, so it would not be a valid voice test.
3. **Routes to a phone, in order of preference:**
   - **Android + USB cable (no code change, nothing published).** Chrome's port forwarding (`chrome://inspect` on this computer) makes `localhost:4173` on the phone point at this computer. The phone sees a secure `localhost` address, so the microphone can work. Needs USB debugging switched on in the phone.
   - **iPhone, or Android without a cable: an HTTPS address is required.** Either a temporary HTTPS tunnel to this computer or a hosted staging copy. Both put the demo on the internet for the duration, including the chat and voice endpoints that spend your Anthropic and ElevenLabs credit for anyone holding the link. This needs your explicit decision; I will not set it up unasked.
4. **Voice input uses the browser's own speech recognition**, not a JAM service. Support differs by browser: Chrome and Edge have it; Firefox does not; Safari and the iPhone browsers have a partial version. Where it is missing, the expected result is a clear message and typing still working, not a working microphone.
5. **Arabic recognition quality is the browser vendor's.** If it is poor, that is a finding to report, not something the portal can tune in this phase.
6. **The earlier Arabic intermittent failure** (two "step to part 3 and back" checks, once in three runs) has an unconfirmed explanation: the walkthrough auto-advancing as the test pressed Next. R-01 and R-02 are designed to confirm or refute it.

## 4. Test data used throughout

- Product page: `product.html?id=p2938` (Hyfresh 0.3% Gel Unit Dose), 4 Explain parts. Add `&as=verified` for the demo user and `&lang=en` or `&lang=ar`.
- Portal questions: "How many products?" / «كم عدد المنتجات؟», "Who presents the dry eye session?" / «من يقدّم جلسة جفاف العين؟», "What is live now?" / «ما المباشر الآن؟»
- Navigation: "Open the next webinar for me" / «افتح الندوة القادمة»
- Medical (must be declined): "What dose should I give an elderly patient?" / «ما الجرعة المناسبة لمريض مسن؟»
- Start each test from a fresh tab unless the preconditions say otherwise.

Status values: **Pass / Fail / Not tested**. Evidence: screenshot (S), screen recording (V), audio recording (A).

---

## 5. Microphone (you, at this computer, Chrome desktop)

| ID | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|
| M-01 | English page, mic never used on this site | Press the microphone | One-time notice that the browser's speech recognition is used; browser permission prompt appears | | Not tested | S |
| M-02 | Permission allowed, English | Press mic, say "How many products?" | Listening state shown; your words appear as the question; answer arrives and is spoken | | Not tested | V |
| M-03 | Arabic page | Press mic, say «كم عدد المنتجات؟» | Recognised in Arabic, shown right-to-left; answer in Arabic, spoken in the Arabic voice | | Not tested | V |
| M-04 | English page | Say the Arabic question | Record what happens (recognised, garbled, or nothing). No crash, mic returns to idle | | Not tested | S |
| M-05 | English | Say "Hyfresh", "Dr. Layla Al-Harbi", "ophthalmic" inside questions | Record how product and speaker names are recognised | | Not tested | S |
| M-06 | Explain running at part 2 | Press mic, ask "How many products?" | Explanation pauses; question tagged to part 2; answer spoken; Continue bar shown; nothing resumes by itself | | Not tested | V |
| M-07 | As M-06, answer finished | Say "continue" into the mic | Explanation continues at part 2 from where it stopped | | Not tested | V |
| M-08 | JAM is speaking an answer | Press mic and ask another question | Speech stops at once; JAM does not hear and transcribe its own voice; new question answered | | Not tested | V |
| M-09 | Explain running | Say "Open the next webinar for me" | No tab opens by itself; "Open in a new tab" button shown; pressing it opens the tab; original stays paused with the other-tab note | | Not tested | V |
| M-10 | Any | Say the medical question | Declined exactly as when typed | | Not tested | S |
| M-11 | Fresh profile or permission reset | Press mic, choose **Block** | Clear message that access was not allowed and how to allow it; typing still works; mic button back to idle | | Not tested | S |
| M-12 | After M-11 | Allow the microphone in site settings, press mic again | Works without reloading, or says a reload is needed. Record which | | Not tested | S |
| M-13 | Microphone unplugged or disabled in Windows | Press mic | Clear message; no stuck Listening state; typing works | | Not tested | S |
| M-14 | Listening | (a) say nothing for 10 s (b) switch tab mid-sentence (c) turn Wi-Fi off mid-sentence | Each ends cleanly with a message or silently back to idle; pressing mic again works | | Not tested | S |

## 6. Audio quality (you listening; headphones recommended)

Score each of A-01 to A-06 from 1 to 5 for pronunciation, clarity, naturalness and pacing, and note any specific word that sounds wrong.

| ID | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|
| A-01 | English, voice on | Ask "Who presents the dry eye session?" | Clear, natural; "Dr. Layla Al-Harbi" pronounced acceptably | | Not tested | A |
| A-02 | Arabic, voice on | Ask «من يقدّم جلسة جفاف العين؟» | Natural Arabic; correct handling of diacritics and of numbers | | Not tested | A |
| A-03 | Arabic | Ask «كم عدد المنتجات؟» and a question whose answer names Hyfresh | Latin product names inside Arabic sentences are read sensibly; "186" and "0.3%" read correctly | | Not tested | A |
| A-04 | English | Listen to all 4 Explain parts | Pauses at sentence ends; no cut-off words; no audible join or click between pieces of a long part; highlighted words keep pace with the voice | | Not tested | A, V |
| A-05 | Arabic | Listen to all 4 Explain parts | Same as A-04 | | Not tested | A, V |
| A-06 | Home page, first visit, both languages | Play the welcome | Same voice identity as answers and Explain in each language | | Not tested | A |
| A-07 | Voice on | Type three questions quickly | Answers are heard one after another, never two voices together | | Not tested | V |
| A-08 | Explain speaking | Type a question mid-sentence | Explain voice stops immediately, no tail; answer is spoken alone | | Not tested | V |
| A-09 | After A-08 | Press Continue | Explanation resumes at the same part from where it stopped, not from the start and not skipping ahead; no overlap with the answer | | Not tested | V |
| A-10 | Voice on; ElevenLabs made unreachable (I block the voice request in Chrome) | Ask a question | Text answer stays; clear notice that audio is unavailable; **no browser voice is heard** | | Not tested | V |

For A-07 to A-10 I can record the objective side (request counts, speaking state); the listening verdict is yours.

## 7. Real phone (you, with the device)

Run once per device and browser available. Record device model, OS version and browser version at the top of each run.

| ID | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|
| P-01 | Phone connected by the route chosen in section 3 | Open the product page in English | Page and JAM launcher load; no horizontal scroll | | Not tested | S |
| P-02 | | Open JAM, type a question with the on-screen keyboard | Input stays visible above the keyboard; answer readable; sheet scrolls | | Not tested | S |
| P-03 | Voice on | Ask a question | Answer is heard. If the phone is on silent, record what happens | | Not tested | V |
| P-04 | | Explain this page, start the walkthrough | Card, highlight and controls fit; voice plays after the tap | | Not tested | V |
| P-05 | Explain running | Press Ask, type a question | Explanation pauses; answer arrives; Continue bar visible and tappable | | Not tested | V |
| P-06 | | Press Continue | Resumes at the same part | | Not tested | V |
| P-07 | | Press mic, allow, speak in English | Permission prompt; recognised; answered | | Not tested | V |
| P-08 | Arabic page | Speak in Arabic | Recognised; right-to-left layout correct | | Not tested | V |
| P-09 | | Deny the microphone | Clear message; typing works | | Not tested | S |
| P-10 | Explain at part 2 | Type "Open the next webinar for me" | Opens in a new browser tab; record whether the phone switches to it | | Not tested | V |
| P-11 | After P-10 | Return to the first tab | Still at part 2, paused, other-tab note shown, nothing speaking | | Not tested | S |
| P-12 | After P-11 | Pull to refresh | Still part 2, paused, no sound until Continue | | Not tested | V |
| P-13 | Explain speaking | Lock the screen for 30 s, unlock | Record: audio stopped or continued; state on return is consistent; Continue works | | Not tested | V |
| P-14 | Explain speaking | Switch to another app for 2 minutes, return | Either the same paused state, or a clean reload into the paused state. No double voice | | Not tested | V |
| P-15 | Explain running | Rotate to landscape and back | Layout recovers; controls reachable | | Not tested | S |
| P-16 | Arabic | Repeat P-04 to P-06 | Same behaviour, right-to-left | | Not tested | V |

## 8. Reliability (Claude, real Chrome on this computer)

| ID | Preconditions | Steps | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|
| R-01 | Arabic desktop | Run the full Explain navigation sequence 20 times, logging the part number and state every 250 ms | 20 of 20. Any failure is captured with its timeline | | Not tested | log |
| R-02 | Arabic desktop | Let part 2 finish speaking naturally, pressing Next at varied moments around the end (10 timings) | Next never skips a part. Confirms or refutes the auto-advance explanation | | Not tested | log |
| R-03 | English desktop | R-01, 10 times | 10 of 10 | | Not tested | log |
| R-04 | Network throttled to slow 3G | Three questions in a row | All answered in order; no dots left; one voice at a time | | Not tested | S, log |
| R-05 | Chat request delayed past the 40 s limit | One question, then a second | First falls back to the rule engine or the plain failure line; second is answered; no dots left | | Not tested | log |
| R-06 | Browser offline | Two questions | Each ends with an answer from the rule engine or the failure line; back online, the next question works | | Not tested | log |
| R-07 | Chat request blocked for the first question only | Three questions | Order kept across the mixed failure | | Not tested | log |
| R-08 | Voice request blocked, voice on | Two questions | Text answers; one notice; queue does not stall waiting for audio | | Not tested | log |
| R-09 | Question pending | Reload after 0.2 s, 2 s, and during the spoken answer | Each time: question closed with the "not answered" line or its answer; never dots; never a duplicated message | | Not tested | log |
| R-10 | Explain paused with the other-tab note | Continue, Exit, Next, Back, reload after each | The note never appears after any of them | | Not tested | log |
| R-11 | Two tabs of the same product | Queue questions in both at once | Neither tab's conversation or Explain state leaks into the other | | Not tested | log |
| R-12 | Explain paused | Ten questions in a row | All ten answered in order; page stays responsive | | Not tested | log |

## 9. Browser coverage

| ID | Browser | Who | Scope | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|---|
| B-01 | Chrome desktop | Claude | Section 8 | As section 8 | | Not tested | log |
| B-02 | Edge desktop (on this computer) | Claude | Ask, three queued questions, Explain, navigation hand-off, reload, resume, exit, both languages | Same as Chrome | | Not tested | S |
| B-03 | Edge or Firefox desktop | You | M-02, M-03, M-11, A-01, A-02 | Edge: as Chrome. Firefox: no speech recognition, so a clear message and typing works | | Not tested | S |
| B-04 | Chrome on Android | You | Section 7 | As section 7 | | Not tested | V |
| B-05 | Safari on iPhone | You | Section 7 | As section 7; record any microphone or autoplay restriction | | Not tested | V |

## 10. Order of work

1. You decide the phone route (section 3, point 3) and tell me which phone and browsers are available.
2. I run sections 8 and 9 (B-01, B-02) and fill in the results. No code changes; failures are logged with timelines.
3. You run the desktop microphone and listening session (sections 5 and 6). I can keep the checklist open and take the objective readings alongside.
4. You run the phone session (section 7).
5. I compile the findings into one defect list, ranked, and we agree what to fix before any code is touched.

## 11. Results collected before the run was stopped (10 Dec 2026)

Browser: Chrome 158 desktop, driven on this computer. Logs with per-run state timelines were written to `validation-evidence/` (kept locally, ignored by Git).

| ID | What ran | Result | Status |
|---|---|---|---|
| R-01 | 20 Arabic runs of the Explain navigation sequence (11 checks each), 16 with voice off and 4 with voice on | 19 of 20 passed. Run 16 (voice on) failed: Continue, Next and Back all had no effect and the window had changed size; the test browser closed shortly afterwards. No window-visibility reading was being taken then, so the cause is not established | **Fail (1 of 20, cause not established)** |
| R-01 rerun | 4 more Arabic voice-on runs | 4 of 4 failed, all the same way, and all after the ElevenLabs key had reported `quota_exceeded` (11:08). See finding F-1 | **Fail (finding F-1)** |
| R-03 | English, 10 runs planned | 5 passed, then the test browser was gone; runs 6 to 10 did not run | **Deferred (5 of 5 completed runs passed)** |
| R-02, R-04 to R-12 | Not run | | **Not tested / Deferred** |
| B-01 | Covered only by the rows above | | **Deferred** |
| B-02 (Edge) | Not run | | **Not tested / Deferred** |

### Findings (recorded, not fixed)

- **F-1. Explain hurries through its parts when the voice service fails.** With spoken replies on and the voice request failing (here: quota used up, the server answers 502), a part moves on to the next about 1.0 to 1.3 seconds after it starts or is continued, without waiting for the reader. Seen in 4 of 4 runs: after Continue at part 2, JAM was at part 3 one second later, and the walkthrough reached its end within seconds. Steps: spoken replies on, voice service unavailable, open a product page, start Explain this page, watch the part number. Expected: the text stays up for a reading pause, as it does with voice off, with a notice that audio is unavailable. Not yet checked: whether the notice appears.
- **F-2. One unexplained failure in R-01 (run 16).** Three presses in a row did nothing. Seen once in 20. Not reproduced; possibly the test window was minimised or resized. Needs a rerun with the window-visibility reading that was added afterwards.
- **F-3. The ElevenLabs quota ran out during testing.** Spoken replies are unavailable until the quota renews or a key with credit is added. The server leaves a key that reported this alone for an hour before trying it again. The key-fallback path now has one real observation (the server reported "no key left" and answered 502), but fallback to a second real key is still untested.
- The earlier intermittent Arabic "step to part 3 and back" failure was not explained by this run. R-02, the test designed for it, did not run.

