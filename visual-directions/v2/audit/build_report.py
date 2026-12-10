# Builds audit/index.html from the findings below and the screenshots in audit/shots.
import io, html, os
HERE = os.path.dirname(os.path.abspath(__file__))
e = html.escape
# id, severity, area, finding, recommended fix, status, screenshot
F = [
 ('A-01', 'High', 'JAM', 'Any question containing a word that begins with "s" or the word "health" (for example "show me sessions", "scientific resources") was answered with "Men’s Health holds 2 products". A loose keyword list for that range matched almost everything.', 'Match the range by its name and one specific keyword only.', 'Fixed and re-tested', '29-jam-chat'),
 ('A-02', 'Medium', 'JAM', 'JAM had no answer for "what is live now".', 'Add a live-now answer that lists sessions on air and says that no stream is connected.', 'Fixed and re-tested', '29-jam-chat'),
 ('A-03', 'Medium', 'JAM · Arabic', 'Arabic questions were not recognised when the keyword carried the article (الجلسات, المراجع, العيون).', 'Accept the article and one-letter prefixes before Arabic keywords.', 'Fixed and re-tested. "الأخبار" (news) is still not recognised: see B-09', ''),
 ('A-04', 'Medium', 'Sessions', 'A session that is on air showed a countdown at 00:00:00:00 and a "Join when live" button.', 'Show a separate on-air state with no countdown, and say that no stream is connected.', 'Fixed and re-tested', '11-webinar-live'),
 ('A-05', 'Medium', 'Phone · both languages', 'On phone-width list cards the "Verified HCPs" lock tag covered the card’s type label.', 'Move the tag to the bottom edge of the card on phones.', 'Fixed and re-tested', '26-m-ar-resources'),
 ('A-06', 'Medium', 'Account', 'In the Saved list the live-session cover was too small for its date, time and note, which overlapped.', 'Show the date only on small covers.', 'Fixed and re-tested', '18-account-saved'),
 ('A-07', 'Low', 'Phone', 'In the Saved list on a phone the remove button covered the end of the card title.', 'Reserve space for the button.', 'Fixed and re-tested', '35-m-account'),
 ('A-08', 'Low', 'Home', 'Long range names were cut ("Central Nervous System Ran…").', 'Let the name wrap to a second line.', 'Fixed and re-tested', '03-home-verified'),
 ('A-09', 'Low', 'Review switch', 'Opening pages with ?as=verified wrote "recently viewed" entries into the demonstration account.', 'The ?as= switch now only reads.', 'Fixed and re-tested', ''),
 ('A-10', 'Medium', 'Demo data', 'Sessions and resources were too few to judge the listing pages (3 live, 4 recorded, 5 resources) and no session was ever on air.', 'Expanded to 6 live or upcoming (one always on air), 8 recorded and 12 resources, each tied to a real therapeutic range and labelled as a sample.', 'Done', '10-sessions-hcp'),

 ('B-01', 'Critical', 'Content', 'Every product page has seven empty sections (description, indications, dosage, contraindications, warnings, adverse reactions, storage) and no prescribing information, for all 186 products.', 'Jamjoom supplies approved product text and documents, per market. Nothing can be written without them.', 'Open · Data Required from Jamjoom', '05-product-verified'),
 ('B-02', 'Critical', 'Content', 'No real session, recording, speaker, article, document or video exists. All 26 are labelled samples.', 'Jamjoom supplies the first real programme: titles, dates, speakers, recordings, documents, and which products each may sit beside.', 'Open · Data Required from Jamjoom', '09-sessions-guest'),
 ('B-03', 'High', 'Permissions', 'The access policy is my provisional choice (products and news public; sessions for registered users; resources for verified HCPs). It is checked in the browser only, which is not security.', 'Jamjoom confirms the policy and the verification evidence. The server must enforce it in the next phase.', 'Open · decision and backend', '14-resource-gate-hcp'),
 ('B-04', 'High', 'Images', '76 of 186 products have no official pack image, 5 retrieved images are withheld because they show a different product, and 3 of 15 announcements have no image. These show a labelled gap.', 'Jamjoom supplies the missing and corrected images.', 'Open · Data Required from Jamjoom', '31-product-noimage'),
 ('B-05', 'Medium', 'Actions', 'These controls are placeholders: Approved prescribing information, Open (approved materials), Download approved PDF, Add to calendar, Join, Medical enquiry, Report a side effect, Privacy notice, Terms of use, Cookies. Registration is stored on this device only.', 'Build each with the backend, once Jamjoom supplies the documents, channels and legal text.', 'Open · next phase', '15-resource-verified'),
 ('B-06', 'Medium', 'Arabic', 'Product names and announcement headlines appear in English on Arabic pages, because jamjoompharma.com publishes them in English only. Arabic range names are my translation.', 'Jamjoom supplies approved Arabic names and headlines, and confirms the range names.', 'Open · Data Required from Jamjoom', '22-ar-product'),
 ('B-07', 'Medium', 'Roles', 'The administrator sees exactly what a verified HCP sees. No management screen exists, by instruction.', 'Decide the administrator’s scope before the backend is designed.', 'Open · decision', '20-account-admin'),
 ('B-08', 'Medium', 'Content', 'Respiratory Health lists no products on jamjoompharma.com, so its page is almost empty.', 'Hide the range until it has products, or supply them.', 'Open · decision', '08-topic-empty'),
 ('B-09', 'Medium', 'JAM', 'JAM matches requests by rules. Phrasing outside those rules falls back to a name search or "I could not find that". Arabic keyword coverage is partial ("الأخبار" is not recognised). No AI model is connected.', 'Replace the rule matcher with the server-side model described in ARCHITECTURE.md section 7.', 'Open · next phase', ''),
 ('B-10', 'Medium', 'JAM', 'The confirm-e-mail and reset-password pages have no page walkthrough. The other 16 pages do.', 'Add a two-step walkthrough to each.', 'Open', ''),
 ('B-11', 'Medium', 'JAM', 'The journey was re-run to completion (14 steps, five pages, completion stored). The position of the spotlight on each step could not be re-checked by eye in this round, because the test browser was in the background.', 'Walk the journey and one page walkthrough yourself and report any step that points at the wrong place.', 'Needs your check', '28-jam-walkthrough'),
 ('B-12', 'Low', 'Layout', 'The "Related" sections put each kind of item on its own row, so a row often holds a single card and the page looks sparse on a wide screen.', 'Merge the kinds into one row when there are fewer than three items each.', 'Open', '11-webinar-live'),
 ('B-13', 'Low', 'Phone', 'The account tabs scroll sideways on a phone and nothing shows that more tabs exist. Saved products sit in two columns and leave one card alone on the last row.', 'Add a fade at the edge of the tab row; let the last card span the row.', 'Open', '35-m-account'),
 ('B-14', 'Low', 'Demo accounts', 'The demonstration accounts have no profession, specialty, country or workplace.', 'Left empty on purpose: any value would be invented. Fill them on the Profile tab to test the form.', 'By design', '17-account-verified'),
 ('B-15', 'Low', 'Review switch', 'The ?as= switch is lost when you follow a link.', 'Use the Demo marker to switch roles; it keeps the role across pages.', 'By design', ''),
 ('B-16', 'Low', 'Browser', 'Chromium sometimes logs "Transition was aborted… Page already revealed" in the console. Nothing visible happens.', 'Remove cross-page transitions or guard them when the backend routing is built.', 'Open', ''),
]
SHOTS = [
 ('Guest', [('01-signin', 'Sign-in page with the demonstration accounts'), ('02-home-guest', 'Home as a guest'), ('09-sessions-guest', 'Sessions as a guest: every card is locked'), ('06-product-guest', 'Product page as a guest'), ('07-topics', 'Therapeutic areas'), ('08-topic-empty', 'A range with no products'), ('16-newsroom', 'News'), ('30-news-noimage', 'Announcement with no official image')]),
 ('Registered HCP', [('10-sessions-hcp', 'Sessions: open to registered users'), ('11-webinar-live', 'A session on air'), ('13-resources-hcp', 'Resources: locked until verified'), ('14-resource-gate-hcp', 'The gate on a resource page'), ('19-account-recent-hcp', 'Recently viewed'), ('34-account-verification-hcp', 'Verification request'), ('29-jam-chat', 'JAM answering a question')]),
 ('Verified HCP', [('03-home-verified', 'Home, ordered for the account'), ('04-products', 'Products'), ('05-product-verified', 'Product page'), ('31-product-noimage', 'Product with a withheld image'), ('12-session-recorded', 'Recorded session'), ('15-resource-verified', 'Resource page'), ('17-account-verified', 'Account overview'), ('18-account-saved', 'Saved items'), ('33-account-prefs', 'Preferences'), ('32-search', 'Search'), ('28-jam-walkthrough', 'Ask JAM: page walkthrough')]),
 ('Administrator', [('20-account-admin', 'Account overview')]),
 ('Arabic', [('21-ar-home', 'Home'), ('22-ar-product', 'Product page')]),
 ('Phone width (390 px)', [('23-m-home', 'Home'), ('24-m-sessions', 'Sessions'), ('25-m-product', 'Product'), ('37-m-webinar', 'Live session'), ('38-m-resources-hcp', 'Resources, registered'), ('35-m-account', 'Saved items'), ('27-m-signin', 'Sign in'), ('26-m-ar-resources', 'Arabic resources, guest'), ('36-m-ar-home', 'Arabic home')]),
]
have = set(f[:-4] for f in os.listdir(os.path.join(HERE, 'shots')))
missing = [s for _, l in SHOTS for s, _ in l if s not in have] + [f[6] for f in F if f[6] and f[6] not in have]
assert not missing, missing
order = ['Critical', 'High', 'Medium', 'Low']
count = lambda pred: {s: sum(1 for f in F if f[1] == s and pred(f)) for s in order}
fixed, open_ = count(lambda f: f[0][0] == 'A'), count(lambda f: f[0][0] == 'B')
def rows(prefix):
    out = ''
    for f in sorted([f for f in F if f[0][0] == prefix], key=lambda f: order.index(f[1])):
        shot = f'<a href="shots/{f[6]}.jpg">{e(f[6])}</a>' if f[6] else ''
        out += f'<tr><td class="id">{f[0]}</td><td><span class="sev s-{f[1].lower()}">{f[1]}</span></td><td>{e(f[2])}</td><td>{e(f[3])}</td><td>{e(f[4])}</td><td>{e(f[5])}</td><td>{shot}</td></tr>'
    return out
head = '<tr><th>ID</th><th>Severity</th><th>Area</th><th>Finding</th><th>Recommended fix</th><th>Status</th><th>Screenshot</th></tr>'
gal = ''.join(f'<h3>{e(t)}</h3><div class="gal">' + ''.join(f'<figure class="{"ph" if "-m-" in s else ""}"><a href="shots/{s}.jpg"><img src="shots/{s}.jpg" alt="{e(c)}" loading="lazy"></a><figcaption>{e(c)}</figcaption></figure>' for s, c in l) + '</div>' for t, l in SHOTS)
tally = lambda d: ' · '.join(f'{d[s]} {s.lower()}' for s in order if d[s])
doc = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Experience audit · Jamjoom HCP Portal prototype</title><link rel="stylesheet" href="../tokens.css">
<style>
body {{ margin: 0; background: var(--c-room); color: var(--c-ink); font: 400 15px/1.55 var(--f-ui), system-ui, sans-serif; }}
main {{ max-width: 1180px; margin: 0 auto; padding: 32px 20px 80px; }}
h1 {{ font-size: 30px; line-height: 1.15; margin: 0 0 6px; }} h2 {{ font-size: 21px; margin: 40px 0 10px; }} h3 {{ font-size: 15px; margin: 26px 0 10px; }}
p {{ margin: 0 0 10px; max-width: 78ch; }} .sub {{ color: var(--c-ink-2); }} a {{ color: var(--c-brand); }}
.cards {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; margin: 18px 0; }}
.card {{ background: #fff; border-radius: 14px; padding: 16px 18px; box-shadow: 0 0 0 1px var(--c-rule); }} .card b {{ display: block; font-size: 13px; color: var(--c-ink-2); font-weight: 600; margin-bottom: 4px; }}
.tw {{ overflow-x: auto; background: #fff; border-radius: 14px; box-shadow: 0 0 0 1px var(--c-rule); }}
table {{ border-collapse: collapse; width: 100%; min-width: 900px; font-size: 13.5px; }} th, td {{ text-align: left; vertical-align: top; padding: 10px 12px; border-bottom: 1px solid var(--c-rule); }}
th {{ font-size: 12px; color: var(--c-ink-2); background: var(--c-well); white-space: nowrap; }} tr:last-child td {{ border-bottom: 0; }} td.id {{ white-space: nowrap; font-weight: 600; }}
.sev {{ display: inline-block; padding: 2px 9px; border-radius: 99px; font-size: 12px; font-weight: 700; white-space: nowrap; }}
.s-critical {{ background: #A4161A; color: #fff; }} .s-high {{ background: #FDE3D3; color: #8A2E00; }} .s-medium {{ background: #FFF1C9; color: #6B4E00; }} .s-low {{ background: #E8EDFB; color: #00259A; }}
ul {{ margin: 0 0 10px; padding-left: 20px; max-width: 80ch; }} li {{ margin: 3px 0; }} code {{ font: 500 13px ui-monospace, Consolas, monospace; background: #fff; padding: 1px 6px; border-radius: 5px; box-shadow: 0 0 0 1px var(--c-rule); }}
.gal {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 14px; align-items: start; }}
figure {{ margin: 0; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 1px var(--c-rule); }} figure img {{ display: block; width: 100%; height: 300px; object-fit: cover; object-position: top; }}
figure.ph img {{ height: 420px; }} figcaption {{ padding: 8px 12px; font-size: 13px; color: var(--c-ink-2); }}
</style></head><body><main>
<p class="sub"><a href="../home.html">Back to the portal</a> · Jamjoom HCP Portal prototype</p>
<h1>Experience audit</h1>
<p class="sub">8 December 2026. A walkthrough of the demonstration environment as a guest, a registered HCP, a verified HCP and an administrator, in English and Arabic, at 1440 px and 390 px.</p>
<div class="cards">
<div class="card"><b>Fixed in this round</b>{len([f for f in F if f[0][0] == 'A'])} findings: {tally(fixed)}</div>
<div class="card"><b>Still open</b>{len([f for f in F if f[0][0] == 'B'])} findings: {tally(open_)}</div>
<div class="card"><b>What blocks a real launch</b>Content and decisions from Jamjoom (B-01 to B-04), then the backend. The pages, navigation and permissions behaved as designed.</div>
</div>

<h2>Round 2: client demo changes (8 December 2026)</h2>
<p>The portal was reworked as a client demonstration after the audit below. The findings table and the screenshots further down describe the earlier build; the screenshots have not been retaken.</p>
<ul>
<li><b>JAM is docked beside the page</b> at 1280 px and wider (372 px, full height; the page narrows, nothing is covered). Below that it is a sheet opened from the launcher. One panel, two modes: <b>Ask</b> (conversation, text, voice controls, history) and <b>Explain this page</b> (step list, then a walkthrough with spotlight, stroke, Next, Back, Pause and Exit). Sign-in and account-creation pages are not docked.</li>
<li><b>Navigation:</b> Home, Products, Sessions, News. Therapeutic areas live inside Products as the filter and as the header of a filtered list. Scientific Resources is removed: page, cards, links, search results and saved bucket. Old addresses (topic, topics, resource, resources, news, article) redirect.</li>
<li><b>Sessions:</b> 6 live or upcoming and 8 recorded, each with a generated cover, a fictional speaker with a generated portrait, description, date, time, status and duration, and a complete detail page (agenda or chapters, takeaways, speaker, related). Speakers are labelled "Fictional demo profile".</li>
<li><b>Sign-in page</b> redesigned; demo accounts are in a collapsed "Demo access" section.</li>
<li><b>Home hero</b> redesigned around JAM, with an animated SVG illustration. Variation A "Hub" was chosen in Round 3 and the comparison switch was removed.</li>
<li><b>Round 3:</b> content-aware Explain this page (ends in Ask), ElevenLabs voice through a server endpoint (not yet connected: no key configured, so untested against the live service), two chat-header buttons removed, Products filter shows products only (all 11 areas checked), and an image on every card (form illustrations and abstract news covers where none was published).</li>
<li><b>News</b> opens in place on the News page with the full published text of all 15 announcements, taken from jamjoompharma.com. No separate article page.</li>
<li><b>Save</b> is one component: a round control at the top end corner of every card, a labelled control beside the title on detail pages.</li>
<li><b>Quick replies</b> in JAM scroll sideways on their own (wheel, arrows, arrow keys, touch) and never move the conversation.</li>
<li><b>Product pages</b> are fully laid out. Their section text is generic sample wording derived from the published name (form, strength); no indication, dose or effect is invented, and it is marked "Demo content".</li>
</ul>
<p><b>Tested in the browser this round:</b> at 1440 px docked, signed in as the verified demo account and as a guest: Home (both illustrations), Sessions, a live session (gated as guest), a recording (Save, demo player, Explain walkthrough with Next, Back, Pause, Exit), a product, News (open, newer or older, browser Back), redirects from news.html and topic.html, Saved in the account (removing an item), the sign-in page and its demo access, four JAM questions (live now, a product, a session search, a medical question that is refused), and quick-reply scrolling. At 375 px: Home, the JAM sheet with both tabs, Sessions in Arabic. In Arabic at 1440 px: Home with both illustrations, the panel on the left, quick replies.</p>
<p><b>Not retested this round:</b> every page as every role (the 104-load pass below was not repeated), the registered and administrator roles, the first-visit journey beyond its first step, sign-up, verification and password reset, voice input, real phones, Safari, Firefox and screen readers.</p>
<p><b>What is fictional:</b> sessions, speakers, portraits, session covers and product section text. Products, pack images and news are as published by Jamjoom Pharma. JAM answers by rules; no AI model is connected. The hero illustration's three modules (AI Learning, Clinical Scenarios, Knowledge Progress) are a concept illustration, not features of the portal.</p>

<h2>Earlier audit: what was checked, and how</h2>
<ul>
<li><b>Every page as every role.</b> 26 addresses (all 18 pages, with detail pages for a product, sessions, resources and announcements, two missing-page cases and an unapproved record) were loaded as guest, registered, verified and administrator: 104 loads. Each was checked for sideways overflow, broken images, empty cards, dead links, stray "undefined" text, the number of locked cards and the gate.</li>
<li><b>Phone width and Arabic.</b> The same 26 addresses at 375 px as a verified HCP, at 375 px in Arabic as a guest, and at 1440 px in Arabic as a verified HCP. 10 Arabic pages were scanned for text left in English.</li>
<li><b>Flows, by hand in the browser.</b> Sign-in through the form with each demonstration account, role switch from the Demo marker, demo reset, save and unsave, session registration, profile edit, follow an area, notification choice, language switch, the first-visit journey to its end, and 20 JAM questions in English and Arabic.</li>
<li><b>Screenshots.</b> 38 captures made with headless Microsoft Edge. Phone captures are a 390 px frame.</li>
</ul>
<p><b>Result of the automated pass:</b> no sideways overflow, no broken image, no empty card and no dead link on any of the loads. The browser console showed one message only, described in B-16. Permissions matched the provisional policy for all four roles. The unapproved sample record never appeared.</p>

<h2>Not checked</h2>
<ul><li>Real phones, Safari, Firefox, screen readers and a full keyboard-only pass.</li><li>Voice input with a physical microphone.</li><li>The change-password form (the demonstration accounts share a fixed test password; create your own account to test it).</li><li>Spotlight positions during the journey, see B-11.</li></ul>

<h2>Fixed in this round</h2>
<div class="tw"><table>{head}{rows('A')}</table></div>

<h2>Still open</h2>
<div class="tw"><table>{head}{rows('B')}</table></div>

<h2>How to test it yourself</h2>
<ul>
<li>Open <a href="../signin.html">the sign-in page</a>. The demonstration accounts and the shared test password are listed there; each has a Sign in button.</li>
<li>The <b>Demo</b> marker in the bottom corner of every page switches role without signing in again, replays the first-visit journey and resets the demo.</li>
<li>The registered account and the guest start as first-time visitors, so the journey starts on Home. The verified account and the administrator start as returning visitors with saved items.</li>
<li><b>Reset the demo</b> removes every account you created and all saved data in this browser, then restores the starting state.</li>
</ul>

<h2>Screenshots</h2>
<p class="sub">Select an image to open it at full size.</p>
{gal}
</main></body></html>'''
io.open(os.path.join(HERE, 'index.html'), 'w', encoding='utf-8', newline='\n').write(doc)
print('report:', len(F), 'findings,', sum(len(l) for _, l in SHOTS), 'screenshots')
