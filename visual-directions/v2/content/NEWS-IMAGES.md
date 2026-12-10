# News images: what was retrieved and what was not

Checked on 2026-12-07 against jamjoompharma.com. content/news.json lists 15 announcements. For each, the article page was fetched and its declared featured image (the `og:image` meta tag, which for every article equals the WordPress featured image at original upload size, confirmed through the site's own wp-json media endpoint) was read. No article page contains any other content image in its HTML (only header/footer logos and icons).

Result: **12 images saved, 3 articles without an article image.** Every saved file was downloaded from https://www.jamjoompharma.com/wp-content/uploads/, verified by file signature as a real JPEG/PNG and opened successfully, then looked at once. Source address of every image: `image_source` in content/news.json.

## Saved (12)

| id | Date | Title | File | Format, size | What it shows | Source URL |
| --- | --- | --- | --- | --- | --- | --- |
| n3237 | 2026-10-29 | Jamjoom Pharma and Mubadala Bio’s Bioventure Healthcare Partner to Expand Patient Access to Ustekinumab in the UAE | img/news/n3237.jpg | JPEG, 1600x1066, 334416 bytes | signing ceremony photo, two signatories at a Mubadala Bio desk with both company logos | https://www.jamjoompharma.com/wp-content/uploads/2026/10/WhatsApp-Image-2026-10-29-at-10.40.30-AM.jpeg |
| n3227 | 2026-09-13 | Jamjoom Pharma Deepens Decades-Long Ophthalmology Leadership with Exclusive Nordic Pharma Partnership Across MEA | img/news/n3227.jpg | JPEG, 759x506, 69007 bytes | Jamjoom Pharma and Nordic Pharma logos side by side (partnership lock-up, specific to this article) | https://www.jamjoompharma.com/wp-content/uploads/2026/09/jamjoom-nordic.jpg |
| n3182 | 2026-04-22 | Manufacturing agreement announced between Jamjoom Pharma and Viatris Arabia Limited LLC | img/news/n3182.png | PNG, 1280x720, 1516006 bytes | press-release visual: "Manufacturing Agreement between Jamjoom Pharma and Viatris Arabia Limited" over Riyadh skyline | https://www.jamjoompharma.com/wp-content/uploads/2026/04/Press-release-visual-Jamjoom-Partnership.png |
| n3163 | 2026-04-21 | “Jamjoom Pharma” and “Caritas Egypt” launch a strategic partnership to enhance eye health and support presidential health initiatives | img/news/n3163.jpg | JPEG, 1280x855, 128802 bytes | group photo in front of Jamjoom Pharma and Caritas Egypt banners | https://www.jamjoompharma.com/wp-content/uploads/2026/04/WhatsApp-Image-2026-04-21-at-4.54.09-PM.jpeg |
| n3169 | 2026-03-26 | Jamjoom Pharma and Magrabi Health Group Sign an MoU to Enhance Ophthalmology Services in Saudi Arabia | img/news/n3169.jpg | JPEG, 1280x809, 102514 bytes | group photo at signing table with Jamjoom Pharma and Magrabi Health branding | https://www.jamjoompharma.com/wp-content/uploads/2026/03/WhatsApp-Image-2026-04-23-at-1.42.58-PM.jpeg |
| n3176 | 2026-01-26 | Jamjoom Pharma Egypt signs cooperation protocol with Research Institute of Ophthalmology | img/news/n3176.jpg | JPEG, 2048x1365, 778879 bytes | panel on stage at RIO 2026 conference with Jamjoom Pharma logo on screen | https://www.jamjoompharma.com/wp-content/uploads/2026/04/RIO-2.jpg.jpeg |
| n3091 | 2025-10-29 | Iraq’s Ministry of Health and Jamjoom Pharma Sign a Cooperation Protocol to launch ‘Ishraqa’ Glaucoma Awareness Campaign | img/news/n3091.jpg | JPEG, 1280x852, 267353 bytes | signing ceremony with Iraqi Ministry of Health backdrop and flags | https://www.jamjoompharma.com/wp-content/uploads/2026/01/Pic-1.jpg |
| n3111 | 2025-10-27 | Lifera and Jamjoom Pharma Launch Strategic Joint Venture  to Power Saudi Arabia’s Biopharma Future | img/news/n3111.jpg | JPEG, 1280x720, 92136 bytes | group photo on stage under Lifera and Jamjoom Pharma logos | https://www.jamjoompharma.com/wp-content/uploads/2026/01/WhatsApp-Image-2025-10-29-at-12.29.41_509e94c7.jpg |
| n3103 | 2025-09-25 | Jamjoom Pharma and Iraqi Dermatology Society Sign MoU to Transform Skin Health Awareness | img/news/n3103.jpg | JPEG, 1400x1050, 141983 bytes | group photo at MoU signing ceremony with Iraqi Society of Dermatologists and Venereologists backdrop | https://www.jamjoompharma.com/wp-content/uploads/2026/01/Iraq-PRL-.jpg |
| n146 | 2025-09-15 | Jamjoom Pharma Strikes Strategic Deal with Bio-Thera for securing Cosentyx® Biosimilar in MENA | img/news/n146.jpg | JPEG, 740x644, 65837 bytes | illustrative stock photo (close-up of gold connector pins); not an event photo | https://www.jamjoompharma.com/wp-content/uploads/2024/11/Addendum-Announcement-min.jpg |
| n151 | 2025-07-30 | New Agreement Brings Breakthrough Dyslipidemia Treatment  to Saudi Arabia and MEA | img/news/n151.jpg | JPEG, 740x644, 40685 bytes | illustrative stock photo (microscope close-up); not an event photo | https://www.jamjoompharma.com/wp-content/uploads/2024/11/Jamjoom-Pharmaceuticals-Factory-Co.-Announces-min.jpg |
| n137 | 2025-07-07 | More Than Skin Deep: A New Partnership to Ease the Hidden Burden of Eczema in the UAE | img/news/n137.jpg | JPEG, 740x644, 41475 bytes | Saudi flag and Jamjoom Pharma flag (older logo) against sky; illustrative, not an event photo | https://www.jamjoompharma.com/wp-content/uploads/2024/11/Jamjoom-Pharmaceuticals-min.jpg |

### Notes on saved images

- n146, n151 and n137: the official featured image is an illustrative stock-style photograph, not a photo of the event. Each is unique to its article on the site (not a shared default), so it was saved, but it carries no article-specific content. n137 shows the older Jamjoom Pharma logo on the flag. Decide whether the portal should show these.
- n3227: the official featured image is a two-logo lock-up (Jamjoom Pharma + Nordic Pharma) made for this article, not the generic company logo, so it was saved. It is small (759x506); no larger version is published.
- Sizes are the originals as uploaded to the site; no larger rendition exists.

## No article image (3)

These records have no `image_source` field. The portal must show no image (or a labelled gap) for them, never a substitute.

| id | Date | Title | Reason | Article |
| --- | --- | --- | --- | --- |
| n3193 | 2026-04-27 | Jamjoom Pharma Signs Agreement to Acquire Pharmaceutical Manufacturing Facility in Saudi Arabia from Pfizer | The only image the article page declares (og:image, same as its WordPress featured image) is the site-wide logo https://www.jamjoompharma.com/wp-content/uploads/2026/01/New-logo.webp, which is the featured image of 4 different posts; treated as generic default, not an article image. No other content image is present in the article HTML. | https://www.jamjoompharma.com/jamjoom-pharma-signs-agreement-to-acquire-pharmaceutical-manufacturing-facility-in-saudi-arabia-from-pfizer/ |
| n3158 | 2026-04-23 | Jamjoom Pharma’s Financial Results in Q1/2026 | The only image the article page declares (og:image, same as its WordPress featured image) is the site-wide logo https://www.jamjoompharma.com/wp-content/uploads/2026/01/New-logo.webp, which is the featured image of 4 different posts; treated as generic default, not an article image. No other content image is present in the article HTML. | https://www.jamjoompharma.com/jamjoom-pharmas-financial-results-in-q1-2026/ |
| n3129 | 2025-10-01 | Jamjoom Pharma Unveils New Brand Identity to Accelerate Regional and Global Growth | The only image the article page declares (og:image, same as its WordPress featured image) is the site-wide logo https://www.jamjoompharma.com/wp-content/uploads/2026/01/New-logo.webp, which is the featured image of 4 different posts; treated as generic default, not an article image. No other content image is present in the article HTML. | https://www.jamjoompharma.com/jamjoom-pharma-unveils-new-brand-identity-to-accelerate-regional-and-global-growth/ |

Note on n3129 (new brand identity announcement): the logo is topically related to that article, but it is the same shared default file used for three other posts, so it was treated the same way and not saved.
