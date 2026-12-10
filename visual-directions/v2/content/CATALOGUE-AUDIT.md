# Catalogue data-quality audit

Date: 2026-12-07. Scope: content/products.json (186 records) and img/products/ (110 files). Report only: nothing in products.json or img/products/ was changed.

## Counts

| Check | Result |
| --- | --- |
| Records | 186 |
| Identical ids | 0 |
| Identical source URLs | 0 |
| Names identical after normalising case, whitespace and punctuation | 0 |
| **Exact duplicate groups** | **0** |
| Near-duplicate groups (same brand + strength/pack, different spelling, or look-alike names) | 7, all classed "distinct listing on the official site" |
| Brand-level page listed alongside its own pack-level pages | 11 groups, all classed "distinct listing on the official site" |
| Records with image_source | 110 |
| Image files in img/products/ | 110 |
| Records with image_source but no file | 0 |
| Files with no record / no image_source (orphans) | 0 |
| Invalid image files | 0 (all 110 are real PNG by signature, extension matches, all open and verify) |
| Groups of byte-identical files shared by more than one product | 8 groups (16 files) |
| image_source not on https://www.jamjoompharma.com/wp-content/uploads/ | 0 of 110 |
| Image vs name: **match** | **93** |
| Image vs name: **family image** | **16** |
| Image vs name: **mismatch** | **1** |
| Image vs name: **unreadable** | **0** |

Items that most need a decision: the one mismatch (p2486) and the four family images that show a different variant or form from the one named (p885, p2955, p2889, p2874). See section 3.

## 1. Duplicate records

Method: compared ids; source URLs (case-insensitive, trailing slash ignored); names reduced to lower-case letters and digits only; then read all 186 names side by side for same brand + same strength with different spelling.

### 1a. Exact duplicates

None. Every id, every source URL and every normalised name is unique.

### 1b. Near-duplicates

All are classed **distinct listing on the official site**: each record has its own product page and its own post id (the 19 pages in groups N1, N3 to N7 and B9, B10 were re-fetched on 2026-12-07; each returned HTTP 200 with the matching post id and title). Whether Jamjoom intends them as separate products is a question for Jamjoom; nothing here should be deleted on the strength of this audit.

**N1. Same brand, same pack size, different wording.** Both pages exist on the site with different post ids and different pack photographs. p585 image shows an Optiflox 5 ml carton, i.e. the same size named by p2900.

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p585 | Optiflox Eye Drops | ophthalmic-solutions | https://www.jamjoompharma.com/product/optiflox-eye-drops/ | yes |
| p2900 | Optiflox 5 Ml | ophthalmic-solutions | https://www.jamjoompharma.com/product/optiflox-5-ml/ | yes |

**N2. Same brand, same pack size, different wording.** Both name Tymer 5 ml. Neither has a pack image.

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p2867 | Tymer /Gatifloxacin 0.5% Eye Drops (5Ml Pack) [Gatifloxacin Sesquihydrate] | ophthalmic-solutions | https://www.jamjoompharma.com/product/tymer-gatifloxacin-0-5-eye-drops-5ml-pack-gatifloxacin-sesquihydrate/ | no |
| p2953 | Tymer 5Ml | ophthalmic-solutions | https://www.jamjoompharma.com/product/tymer-5ml/ | no |

**N3. Same brand, same strength, different wording.** Both name Relaxon Forte 500. p2591 adds a second name ("Sunaxal") and a pack count. Only p2610 has an image.

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p2610 | Relaxon Forte 500 | pain-inflammation | https://www.jamjoompharma.com/product/relaxon-forte-500/ | yes |
| p2591 | Sunaxal / Relaxon Forte 500Mg 30S Tabs | pain-inflammation | https://www.jamjoompharma.com/product/sunaxal-relaxon-forte-500mg-30s-tabs/ | no |

**N4. Same brand, overlapping listing.** Both use the identical image file (Xolamol 5 ml bottle). p2874 name says "Ud".

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p586 | Xolamol Eye Drops | ophthalmic-solutions | https://www.jamjoompharma.com/product/xolamol-eye-drops/ | yes |
| p2874 | Xolamol Ud 5Ml-Tp | ophthalmic-solutions | https://www.jamjoompharma.com/product/xolamol-ud-5ml-tp/ | yes |

**N5. Same brand, overlapping listing.** p588 is the general Hyfresh eye-drops page; p2889 and p2938 are specific packs and share one image file.

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p588 | Hyfresh Eye Drops | ophthalmic-solutions | https://www.jamjoompharma.com/product/hyfresh-eye-drops/ | yes |
| p2889 | Hyfresh 10Ml | ophthalmic-solutions | https://www.jamjoompharma.com/product/hyfresh-10ml/ | yes |
| p2938 | Hyfresh 0.3% Gel Unit Dose | ophthalmic-solutions | https://www.jamjoompharma.com/product/hyfresh-0-3-gel-unit-dose/ | yes |

**N6. Same brand, overlapping listing.** Three Brimo listings; names differ in strength / suffix ("0.15%", "5Ml-Tp", "-P"). p2347 and p2955 share one image file.

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p2347 | Brimo (Brimonidine 0.15% Oph. Sol.) | ophthalmic-solutions | https://www.jamjoompharma.com/product/brimo-brimonidine-0-15-oph-sol/ | yes |
| p2349 | Brimo Ophthalmic Solution 5Ml-Tp | ophthalmic-solutions | https://www.jamjoompharma.com/product/brimo-ophthalmic-solution-5ml-tp/ | yes |
| p2955 | Brimo-P Optha Solution  5Ml | ophthalmic-solutions | https://www.jamjoompharma.com/product/brimo-p-optha-solution-5ml/ | yes |

**N7. Look-alike names (one letter apart).** "Fixtears" vs "Mixtears", otherwise identical wording. Cannot tell from the data whether these are two brands or a spelling variant. Neither has an image.

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p2351 | Fixtears Opthalmic Solution 10Ml | ophthalmic-solutions | https://www.jamjoompharma.com/product/fixtears-opthalmic-solution-10ml/ | no |
| p2865 | Mixtears Opthalmic Solution 10Ml | ophthalmic-solutions | https://www.jamjoompharma.com/product/mixtears-opthalmic-solution-10ml/ | no |

### 1c. Brand-level page alongside pack-level pages

The site lists an older, general brand page (low post id) and newer pack- or strength-specific pages (post ids from 2300 up) for the same brand. Classed **distinct listing on the official site (different pack/strength)**. Not duplicates, but a portal that lists all of them shows the brand twice. Groups N4 and N5 above follow the same pattern.

**B1**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p879 | Azi-Once (Azithromycin) | antibiotics | https://www.jamjoompharma.com/product/azi-once-azithromycin/ | yes |
| p2673 | Azi-Once Capsule 250Mg | antibiotics | https://www.jamjoompharma.com/product/azi-once-capsule-250mg/ | no |
| p2679 | Azi-Once Suspension 15 Ml | antibiotics | https://www.jamjoompharma.com/product/azi-once-suspension-15-ml/ | yes |
| p2684 | Azi-Once Suspension 22.5 Ml | antibiotics | https://www.jamjoompharma.com/product/azi-once-suspension-22-5-ml/ | yes |
| p2674 | Azi-Once Suspension 30 Ml | antibiotics | https://www.jamjoompharma.com/product/azi-once-suspension-30-ml/ | yes |

**B2**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p883 | Ciproxen (Ciprofloxacin) | antibiotics | https://www.jamjoompharma.com/product/ciproxen-ciprofloxacin/ | yes |
| p2705 | Ciproxen Tablet 250Mg | antibiotics | https://www.jamjoompharma.com/product/ciproxen-tablet-250mg/ | no |
| p2689 | Ciproxen Tablet 500Mg | antibiotics | https://www.jamjoompharma.com/product/ciproxen-tablet-500mg/ | yes |
| p2694 | Ciproxen Tablet 750Mg | antibiotics | https://www.jamjoompharma.com/product/ciproxen-tablet-750mg/ | yes |

**B3**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p885 | Fusibact Ointment & Cream | antibiotics | https://www.jamjoompharma.com/product/fusibact-ointment-cream/ | yes |
| p2328 | Fusibact Cream 15G | dermatology-products | https://www.jamjoompharma.com/product/fusibact-cream-15g/ | yes |
| p2329 | Fusibact Ointment 15G | dermatology-products | https://www.jamjoompharma.com/product/fusibact-ointment-15g/ | yes |
| p2341 | Fusibact Ointment 30G | dermatology-products | https://www.jamjoompharma.com/product/fusibact-ointment-30g/ | yes |
| p2327 | Fusibact B Cream 15G | dermatology-products | https://www.jamjoompharma.com/product/fusibact-b-cream-15g/ | yes |
| p2340 | Fusibact  – B – Cream 30Gm | dermatology-products | https://www.jamjoompharma.com/product/fusibact-b-cream-30gm/ | yes |

**B4**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p873 | Amvasc (Amlodipine Besylate) | cardiovascular-health | https://www.jamjoompharma.com/product/amvasc-amlodipine-besylate/ | yes |
| p2493 | Amvasc Capsul 10Mg | cardiovascular-health | https://www.jamjoompharma.com/product/amvasc-capsul-10mg/ | no |
| p2494 | Amvasc Capsul 2.5Mg | cardiovascular-health | https://www.jamjoompharma.com/product/amvasc-capsul-2-5mg/ | no |
| p2495 | Amvasc Capsul 5Mg | cardiovascular-health | https://www.jamjoompharma.com/product/amvasc-capsul-5mg/ | no |

**B5**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p906 | Lavie (Levetiracetam) | central-nervous-system-range | https://www.jamjoompharma.com/product/lavie-levetiracetam/ | no |
| p2782 | Lavie 1000 Mg Fc Tablets 30’S | central-nervous-system-range | https://www.jamjoompharma.com/product/lavie-1000-mg-fc-tablets-30s/ | yes |
| p2787 | Lavie 500 Mg Fc Tablets 30’S | central-nervous-system-range | https://www.jamjoompharma.com/product/lavie-500-mg-fc-tablets-30s/ | yes |
| p2777 | Lavie Oral Solution 100 Mg/Ml-Tp 150Ml | central-nervous-system-range | https://www.jamjoompharma.com/product/lavie-oral-solution-100-mg-ml-tp-150ml/ | yes |

**B6**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p904 | Gabex (Pregabalin) | central-nervous-system-range | https://www.jamjoompharma.com/product/gabex-pregabalin/ | no |
| p2776 | Gabex 75 Mg Caps 30’S Tp | central-nervous-system-range | https://www.jamjoompharma.com/product/gabex-75-mg-caps-30s-tp/ | no |

**B7**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p905 | Setapro (Escitalopram) | central-nervous-system-range | https://www.jamjoompharma.com/product/setapro-escitalopram/ | no |
| p2800 | Setapro 10Mg 30S Tablets-Tp | central-nervous-system-range | https://www.jamjoompharma.com/product/setapro-10mg-30s-tablets-tp/ | no |
| p2801 | Setapro 20Mg 30S Tablets-Tp | central-nervous-system-range | https://www.jamjoompharma.com/product/setapro-20mg-30s-tablets-tp/ | no |

**B8**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p867 | Elica Cream & Ointment | dermatology-products | https://www.jamjoompharma.com/product/elica-cream-ointment/ | yes |
| p2323 | Elica Cream | dermatology-products | https://www.jamjoompharma.com/product/elica-cream/ | yes |
| p2325 | Elica Ointment | dermatology-products | https://www.jamjoompharma.com/product/elica-ointment/ | yes |

**B9**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p548 | Aciloc (Omeprazole) | gastrointestinal-health | https://www.jamjoompharma.com/product/aciloc/ | yes |
| p2631 | Aciloc™ 10 mg / 20 mg / 40 mg hard gastro-resistant capsules | gastrointestinal-health | https://www.jamjoompharma.com/product/aciloc-10-mg-20-mg-40-mg-hard-gastro-resistant-capsules/ | yes |

**B10**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p888 | Dompy (Domperidone) | gastrointestinal-health | https://www.jamjoompharma.com/product/dompy-domperidone/ | yes |
| p2643 | DompyTM 10 mg Film-coated tablets/Susp. | gastrointestinal-health | https://www.jamjoompharma.com/product/dompytm-10-mg-film-coated-tablets-susp/ | yes |

**B11**

| id | Name | Area | Source URL | Image |
| --- | --- | --- | --- | --- |
| p891 | Voltic (Diclofenac Sodium) | pain-inflammation | https://www.jamjoompharma.com/product/voltic-diclofenac-sodium/ | yes |
| p2592 | Voltic D | pain-inflammation | https://www.jamjoompharma.com/product/voltic-d/ | yes |
| p2593 | Voltic Injection | pain-inflammation | https://www.jamjoompharma.com/product/voltic-injection/ | yes |
| p2594 | Voltic Tab 50Mg | pain-inflammation | https://www.jamjoompharma.com/product/voltic-tab-50mg/ | yes |

Note on B3: p885 is filed under antibiotics while the five pack-level Fusibact records are under dermatology-products.

Not grouped: p895 "Dapagliflozin" is a page titled with a substance name only, with no brand and no image; it was not paired with any brand record because the data does not link them.

## 2. Image files

- 110 records carry image_source; 110 files exist; the two sets match one to one by id. No record has two files.
- No orphan files. No record without image_source has a file.
- All 110 files have a PNG signature and a .png extension, open and pass a decoder integrity check. Smallest file is 67,395 bytes. No .jpg files are present.
- The 76 records without image_source are the ones listed in PACK-IMAGES.md (count agrees: 186 - 110 = 76).

### Byte-identical files shared by more than one product

8 groups. In every group the two records also carry the same image_source URL, so the sharing comes from the official site, which reuses one photograph on two listing cards. That is legitimate as a source fact, but it means one of the two listings (sometimes both) shows a pack that is not exactly the one named; see the verdict column and section 3.

| Files | Products | image_source (same for both) | Verdict |
| --- | --- | --- | --- |
| p2327.png, p2340.png | p2327 Fusibact B Cream 15G; p2340 Fusibact  – B – Cream 30Gm | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Fusibact-B-Cream-15g-1-min-600x600.png | p2327: match; p2340: family image |
| p2329.png, p2341.png | p2329 Fusibact Ointment 15G; p2341 Fusibact Ointment 30G | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Fusibact-Ointment-15g-2-min-600x600.png | p2329: match; p2341: family image |
| p2347.png, p2955.png | p2347 Brimo (Brimonidine 0.15% Oph. Sol.); p2955 Brimo-P Optha Solution  5Ml | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Brimo-P-Optha-Solution-1-600x600.png | p2347: family image; p2955: family image |
| p2357.png, p2358.png | p2357 Vildus 50 Mg Tablets 30’S; p2358 Vildus 50 Mg Tablets 60’S | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Vildus-50-Mg-1-min-600x600.png | p2357: match; p2358: family image |
| p2498.png, p2499.png | p2498 Astatin 20 Mg Tablets; p2499 Astatin 40 Mg Tablets | https://www.jamjoompharma.com/wp-content/uploads/2025/10/astatingroup-600x600.png | p2498: family image; p2499: family image |
| p2500.png, p2515.png | p2500 Selecta 2.5Mg; p2515 Selecta Plus | https://www.jamjoompharma.com/wp-content/uploads/2025/10/selectagroup-1-600x600.png | p2500: family image; p2515: family image |
| p2874.png, p586.png | p2874 Xolamol Ud 5Ml-Tp; p586 Xolamol Eye Drops | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Xolamol-1-600x600.png | p2874: family image; p586: match |
| p2889.png, p2938.png | p2889 Hyfresh 10Ml; p2938 Hyfresh 0.3% Gel Unit Dose | https://www.jamjoompharma.com/wp-content/uploads/2025/10/hyfresh-gel.-1-600x600.png | p2889: family image; p2938: match |

## 3. Image-to-product match

Method: every image was opened and looked at, and the brand, strength, form and pack size printed on the pack were compared with the record name. The 8 byte-identical pairs were looked at once per pair (102 distinct images cover all 110 files). For 18 records (17 distinct images) the brand name on the carton is visible in Arabic only; these were read in Arabic and are marked in the notes. No description, indication or dosage text was copied.

Definitions:

- **match**: brand on pack agrees with the name, and nothing printed on the pack contradicts a strength, form or pack size stated in the name. Where the name states no strength, a range shot of that brand counts as a match.
- **family image**: brand agrees, but the pack shown differs from the name in variant, strength, form or pack size, or is a multi-pack range shot / partial range used for a record that names one specific item or several items.
- **mismatch**: the brand printed on the pack is not the brand in the name.
- **unreadable**: brand cannot be read. None.

### 3a. Mismatch (1)

| id | Name | What the pack shows | image_source |
| --- | --- | --- | --- |
| p2486 | Vittoria 10/160Mg 28’S Fc Tab-Tp | Pack is branded **Co-Amvasc** 10/160 mg (Amlodipine / Valsartan), 28 film-coated tablets. The name "Vittoria" does not appear anywhere on the pack shown. Strength agrees with the record; brand does not. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Vittoria.10-160mg.-4-600x600.png |

For comparison, the sibling records p2488 (Vittoria 5/160) and p2491 (Vittoria HCT) show packs printed "Vittoria", and p2487 shows "Vittoria" in Arabic. The Co-Amvasc image is what the official listing card for this product serves; it was not substituted locally.

### 3b. Family image (16)

| id | Name | Kind | What the pack shows | image_source |
| --- | --- | --- | --- | --- |
| p885 | Fusibact Ointment & Cream | different variant | Fusibact **B** Cream 15 g (single carton). Record is "Fusibact Ointment & Cream"; the pack shown is the Fusibact B line, and no ointment is shown. | https://www.jamjoompharma.com/wp-content/uploads/2025/01/fusibact-b-15gcream.png |
| p2955 | Brimo-P Optha Solution  5Ml | different variant | "Brimo" 5 ml carton and bottle printed 0.2% (French/Portuguese-language export pack). No "-P" appears on the pack. Same file as p2347. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Brimo-P-Optha-Solution-1-600x600.png |
| p2889 | Hyfresh 10Ml | different variant | "Hyfresh Gel" 0.3%, carton of single-dose containers plus sachet. Record is "Hyfresh 10Ml"; no 10 ml bottle is shown. Same file as p2938. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/hyfresh-gel.-1-600x600.png |
| p2874 | Xolamol Ud 5Ml-Tp | different form | Xolamol 5 ml carton and multi-dose dropper bottle. Record says "Ud" (unit dose); no unit-dose containers are shown. Same file as p586. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Xolamol-1-600x600.png |
| p2347 | Brimo (Brimonidine 0.15% Oph. Sol.) | different strength | "Brimo" 5 ml carton and bottle printed 0.2%. Record name says 0.15%. Same file as p2955. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Brimo-P-Optha-Solution-1-600x600.png |
| p2340 | Fusibact  – B – Cream 30Gm | different pack size | Fusibact B cream carton (Arabic face) marked 15 g. Record is the 30 g pack. Same file as p2327. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Fusibact-B-Cream-15g-1-min-600x600.png |
| p2341 | Fusibact Ointment 30G | different pack size | Fusibact Ointment carton marked 15 g. Record is the 30 g pack. Same file as p2329. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Fusibact-Ointment-15g-2-min-600x600.png |
| p2358 | Vildus 50 Mg Tablets 60’S | different pack size | Vildus 50 mg carton marked 30 tablets, with blister. Record is the 60-tablet pack. Same file as p2357. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Vildus-50-Mg-1-min-600x600.png |
| p2498 | Astatin 20 Mg Tablets | range shot | Three Astatin cartons together: 40 mg, 20 mg, 10 mg. Includes the named 20 mg strength. Same file as p2499. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/astatingroup-600x600.png |
| p2499 | Astatin 40 Mg Tablets | range shot | Three Astatin cartons together: 40 mg, 20 mg, 10 mg. Includes the named 40 mg strength. Same file as p2498. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/astatingroup-600x600.png |
| p2500 | Selecta 2.5Mg | range shot | Four cartons together: Selecta 2.5 mg, 5 mg, 10 mg and Selecta Plus 5 mg/12.5 mg. Includes the named 2.5 mg strength. Same file as p2515. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/selectagroup-1-600x600.png |
| p2515 | Selecta Plus | range shot | Four cartons together: Selecta 2.5 mg, 5 mg, 10 mg and Selecta Plus 5 mg/12.5 mg. Includes Selecta Plus. Same file as p2500. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/selectagroup-1-600x600.png |
| p867 | Elica Cream & Ointment | partial range | Elica Cream 30 grams carton only. Record is "Elica Cream & Ointment"; no ointment shown. | https://www.jamjoompharma.com/wp-content/uploads/2025/01/elica30gcream.png |
| p2631 | Aciloc™ 10 mg / 20 mg / 40 mg hard gastro-resistant capsules | partial range | Aciloc 20 (20 mg), 14 capsules, carton and blister. Record covers 10 mg / 20 mg / 40 mg; only 20 mg shown. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/aciloc20mg.-1-600x600.png |
| p2643 | DompyTM 10 mg Film-coated tablets/Susp. | partial range | Dompy Oral Suspension 200 ml, carton and bottle. Record covers tablets and suspension; only the suspension is shown. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/Dompy.-1-600x600.png |
| p2638 | MEVA™ 135 mg/200 mg Film-coated tablets | partial range | Meva carton (30 film-coated tablets) with blister printed 135 mg. Record covers 135 mg / 200 mg; only 135 mg shown. | https://www.jamjoompharma.com/wp-content/uploads/2025/10/meva-1-600x600.png |

Order of concern: "different variant" and "different form" (p885, p2955, p2889, p2874) show a product that is not the one named and are closest to a mismatch; "different strength" and "different pack size" (p2347, p2340, p2341, p2358) show the right product in another strength or size; "range shot" and "partial range" (the remaining 8) are ordinary family photographs.

### 3c. Full list (110)

| id | Name | Verdict | Note |
| --- | --- | --- | --- |
| p879 | Azi-Once (Azithromycin) | match | Range shot of three cartons (30 ml, 22.5 ml, 15 ml); record names no size. |
| p2679 | Azi-Once Suspension 15 Ml | match |  |
| p2684 | Azi-Once Suspension 22.5 Ml | match |  |
| p2674 | Azi-Once Suspension 30 Ml | match |  |
| p883 | Ciproxen (Ciprofloxacin) | match | Range shot of three cartons (750 mg, 500 mg, 250 mg); record names no strength. |
| p2689 | Ciproxen Tablet 500Mg | match |  |
| p2694 | Ciproxen Tablet 750Mg | match |  |
| p885 | Fusibact Ointment & Cream | family image | different variant: Fusibact **B** Cream 15 g (single carton). Record is "Fusibact Ointment & Cream"; the pack shown is the Fusibact B line, and no ointment is shown. |
| p2699 | Maxim 5 Tablets | match |  |
| p2706 | Oselta 75Mg 10 Capsules-Tp | match |  |
| p873 | Amvasc (Amlodipine Besylate) | match | Range shot of three cartons (10 mg, 5 mg, 2.5 mg); record names no strength. |
| p2521 | Arena Plus 150 / 12.5 Tab 30’S | match | Carton shows Arabic face; blister prints "Arena Plus 150/12.5 mg" in English. |
| p2474 | Arena Plus 300 / 12.5 Tab 30’S | match |  |
| p2497 | Astatin 10 Mg Tablets | match |  |
| p2498 | Astatin 20 Mg Tablets | family image | range shot: Three Astatin cartons together: 40 mg, 20 mg, 10 mg. Includes the named 20 mg strength. Same file as p2499. |
| p2499 | Astatin 40 Mg Tablets | family image | range shot: Three Astatin cartons together: 40 mg, 20 mg, 10 mg. Includes the named 40 mg strength. Same file as p2498. |
| p2476 | Olneda 20/10 Tablets 30’S | match |  |
| p2477 | Olneda 20/5 Tablets 30’S | match |  |
| p2478 | Olneda 40/10 Tablets 30’S | match |  |
| p2512 | Pexapan 5 Mg F.C Tablets 60’S | match |  |
| p2513 | Selecta 10 Mg | match |  |
| p2500 | Selecta 2.5Mg | family image | range shot: Four cartons together: Selecta 2.5 mg, 5 mg, 10 mg and Selecta Plus 5 mg/12.5 mg. Includes the named 2.5 mg strength. Same file as p2515. |
| p2501 | Selecta 5 Mg | match |  |
| p2515 | Selecta Plus | family image | range shot: Four cartons together: Selecta 2.5 mg, 5 mg, 10 mg and Selecta Plus 5 mg/12.5 mg. Includes Selecta Plus. Same file as p2500. |
| p2516 | Simva 40Mg Tablets | match |  |
| p2486 | Vittoria 10/160Mg 28’S Fc Tab-Tp | mismatch | Pack is branded **Co-Amvasc** 10/160 mg (Amlodipine / Valsartan), 28 film-coated tablets. The name "Vittoria" does not appear anywhere on the pack shown. Strength agrees with the record; brand does not. |
| p2487 | Vittoria 10/320Mg 28’S Fc Tab-Tp | match | Arabic face of carton only: brand reads Vittoria in Arabic, strength 10/320 mg. |
| p2488 | Vittoria 5/160Mg 28’S Fc Tab-Tp | match |  |
| p2491 | Vittoria-Hct 5/160/12.5 -28’S Tp | match |  |
| p2782 | Lavie 1000 Mg Fc Tablets 30’S | match |  |
| p2787 | Lavie 500 Mg Fc Tablets 30’S | match | Carton shows Arabic face; blister prints "Lavie 500mg" in English. |
| p2777 | Lavie Oral Solution 100 Mg/Ml-Tp 150Ml | match |  |
| p2819 | Memaxia 10Mg Film Coated 30’S Tab. | match |  |
| p2793 | Sequit 200 Mg Fc Tablets | match |  |
| p2804 | Sumarex 100Mg  6’S Tab | match |  |
| p2809 | Sumarex 50Mg 2’S Tab | match |  |
| p901 | Co Q10 | match | Range shot of three Co-Q10 cartons; record names no strength. |
| p897 | JP Omega-3 | match |  |
| p899 | JP Vitamin D3 | match |  |
| p2307 | Acnezoyl 5% Gel 30G-Tp | match | Arabic face of carton only: brand reads Acnezoyl 5% in Arabic, gel, 30 g. |
| p2315 | Acretin C 30Gm Gel | match | Arabic face of carton only: brand reads Acretin C in Arabic, gel, 30 g. |
| p2319 | Acretin Cream .025% 30 G | match | Arabic face of carton only: brand reads Acretin 0.025% in Arabic, cream, 30 g. |
| p864 | Acretin Cream .05% 30 G | match | Arabic face of carton only: brand reads Acretin 0.05% in Arabic, cream, 30 g. |
| p2320 | Betazol Cream 30 G | match | Arabic face of carton only: brand reads Betazol in Arabic, cream, 30 g. |
| p2321 | Duracan Capsule | match |  |
| p2323 | Elica Cream | match | Arabic face of carton only: brand reads Elica in Arabic, cream, 30 g. |
| p867 | Elica Cream & Ointment | family image | partial range: Elica Cream 30 grams carton only. Record is "Elica Cream & Ointment"; no ointment shown. |
| p2325 | Elica Ointment | match |  |
| p2326 | Elica Salicylic Acid Ointment 30Gm | match | Arabic face of carton only: brand is written as one word, "Elicasal", ointment, 30 g. Record name spells it out as "Elica Salicylic Acid". Treated as the same product; spelling of the brand differs. |
| p2324 | Elica- M Cream | match | Arabic face of carton only: brand reads Elica-M in Arabic, cream, 30 g. |
| p2340 | Fusibact  – B – Cream 30Gm | family image | different pack size: Fusibact B cream carton (Arabic face) marked 15 g. Record is the 30 g pack. Same file as p2327. |
| p2327 | Fusibact B Cream 15G | match | Arabic face of carton only: brand reads Fusibact B in Arabic, cream, 15 g. Same file as p2340. |
| p2328 | Fusibact Cream 15G | match | Arabic face of carton only: brand reads Fusibact in Arabic, cream, 15 g. |
| p2329 | Fusibact Ointment 15G | match | Same file as p2341. |
| p2341 | Fusibact Ointment 30G | family image | different pack size: Fusibact Ointment carton marked 15 g. Record is the 30 g pack. Same file as p2329. |
| p2330 | Hi-Quin 2% Cream | match | Arabic face of carton only: brand reads Hi-Quin 2% in Arabic, cream. |
| p2331 | Hi-Quin 4% Cream | match | Arabic face of carton only: brand reads Hi-Quin 4% in Arabic, cream. |
| p2333 | Lamifen 14 Tablets | match |  |
| p2334 | Lamifen 7 Tablets | match |  |
| p2335 | Lamifen Cream 15 G | match | Arabic face of carton only: brand reads Lamifen in Arabic, cream, 15 g. |
| p2316 | Levozal Syrup 100Ml-Tp | match |  |
| p2337 | Lican Cream 1% 30G | match | Arabic face of carton; brand reads Lican in Arabic, cream 1%, 30 g; "Lican" in Latin on side panel. |
| p2338 | Salibet Ointment 30 G | match | Arabic face of carton only: brand reads Salibet in Arabic, ointment, 30 g. |
| p2339 | Surecure 0.1% Topical Gel | match | Arabic face of carton; brand reads Surecure in Arabic, gel; "SureCure" in Latin on side panel. |
| p2353 | Dapazin 10 Mg Tablets | match |  |
| p2354 | Dapazin 5 Mg Tablets | match |  |
| p2357 | Vildus 50 Mg Tablets 30’S | match | Same file as p2358. |
| p2358 | Vildus 50 Mg Tablets 60’S | family image | different pack size: Vildus 50 mg carton marked 30 tablets, with blister. Record is the 60-tablet pack. Same file as p2357. |
| p548 | Aciloc (Omeprazole) | match | Two cartons (Aciloc 20 and Aciloc 40); record names no strength. |
| p2631 | Aciloc™ 10 mg / 20 mg / 40 mg hard gastro-resistant capsules | family image | partial range: Aciloc 20 (20 mg), 14 capsules, carton and blister. Record covers 10 mg / 20 mg / 40 mg; only 20 mg shown. |
| p888 | Dompy (Domperidone) | match | Single small carton, 30 tablets; brand legible. |
| p2643 | DompyTM 10 mg Film-coated tablets/Susp. | family image | partial range: Dompy Oral Suspension 200 ml, carton and bottle. Record covers tablets and suspension; only the suspension is shown. |
| p2652 | Fixit 150Mg 14 Cap | match |  |
| p2657 | Fixit 150Mg 28 Cap | match |  |
| p2663 | Fixit 300Mg 14 Cap | match |  |
| p2638 | MEVA™ 135 mg/200 mg Film-coated tablets | family image | partial range: Meva carton (30 film-coated tablets) with blister printed 135 mg. Record covers 135 mg / 200 mg; only 135 mg shown. |
| p2841 | Erecta Tablet 100 Mg | match |  |
| p2345 | Arox 0.5% W/V Ophthalmic Solution | match |  |
| p2347 | Brimo (Brimonidine 0.15% Oph. Sol.) | family image | different strength: "Brimo" 5 ml carton and bottle printed 0.2%. Record name says 0.15%. Same file as p2955. |
| p2349 | Brimo Ophthalmic Solution 5Ml-Tp | match | Pack prints 0.2%, 5 ml; record names no strength. |
| p2955 | Brimo-P Optha Solution  5Ml | family image | different variant: "Brimo" 5 ml carton and bottle printed 0.2% (French/Portuguese-language export pack). No "-P" appears on the pack. Same file as p2347. |
| p2932 | Brofix Opthalmic Solution | match |  |
| p2879 | Croma Ophthalmic Solution | match |  |
| p2885 | Fluca Opththalmic | match |  |
| p2938 | Hyfresh 0.3% Gel Unit Dose | match | Same file as p2889. |
| p2889 | Hyfresh 10Ml | family image | different variant: "Hyfresh Gel" 0.3%, carton of single-dose containers plus sachet. Record is "Hyfresh 10Ml"; no 10 ml bottle is shown. Same file as p2938. |
| p588 | Hyfresh Eye Drops | match | Low-resolution image; brand "HyFresh" legible on carton and bottle. |
| p2352 | Lotrell 0.5% Oph Suspension | match |  |
| p2916 | Loxtra Oph. Suspension 5 Ml | match |  |
| p2941 | Olopat Ophthalmic Solution | match |  |
| p2946 | Olopat Optha Ud .04Ml X 30’S Tp | match |  |
| p2921 | Opticin 5 Ml | match | Carton shows Arabic face (5 ml); bottle prints "Opticin" in English. |
| p2894 | Optidex-T 5 Ml | match | Carton shows Arabic face (5 ml); bottle prints "Optidex T" in English. |
| p2900 | Optiflox 5 Ml | match | Carton shows Arabic face (5 ml); bottle prints "Optiflox" in English. |
| p585 | Optiflox Eye Drops | match |  |
| p2905 | Optifresh 10 Ml | match |  |
| p2927 | Optilone 0.1% Ophthalmic | match |  |
| p2911 | Optipred 1% | match |  |
| p2869 | Uni Fresh 30 Ud Eye Drops-Tp | match |  |
| p586 | Xolamol Eye Drops | match | Same file as p2874. |
| p2874 | Xolamol Ud 5Ml-Tp | family image | different form: Xolamol 5 ml carton and multi-dose dropper bottle. Record says "Ud" (unit dose); no unit-dose containers are shown. Same file as p586. |
| p2596 | Alendro 70Mg Tablets | match |  |
| p2590 | Fast-Flam 50Mg Tablets | match |  |
| p2595 | Relaxon Capsules | match |  |
| p2610 | Relaxon Forte 500 | match |  |
| p2588 | Toricox 90Mg F.C. Tab.30S | match |  |
| p891 | Voltic (Diclofenac Sodium) | match | Single carton marked 25 mg; record names no strength. |
| p2592 | Voltic D | match |  |
| p2593 | Voltic Injection | match |  |
| p2594 | Voltic Tab 50Mg | match |  |

## 4. image_source

All 110 non-empty image_source values begin with https://www.jamjoompharma.com/wp-content/uploads/. The other 76 are empty strings. All 186 source values begin with https://www.jamjoompharma.com/product/. 102 distinct image URLs serve the 110 records (the 8 shared pairs in section 2).

The image URLs were checked as strings only; they were not re-downloaded to compare against the local files.
