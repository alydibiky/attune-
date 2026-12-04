# Zakah — religious check against trusted sources (4 Dec 2026)

Ali: "make sure the zakah part is right religiously by verifying it against trustable sources".
Checked: the Money zakah engine (`web-src/yusr/index.new.html`: niṣāb, ḥawl, schools, jewellery, debts), the other calculators
(`web-src/zakatcalc.js`: livestock, crops, trade, rikāz, Zakāt al-Fiṭr) and the gold tracker (`web-src/gold.js`).
Sources: Dār al-Iftāʾ al-Miṣriyyah, Islamweb (fatwa centre), Ibn Bāz's site, al-Durar al-Saniyyah, IslamQA, the Permanent Committee
(through Islamweb). Pages were confirmed through search results of those sites (this machine cannot open them directly).

| # | Rule in Attune | What the sources say | Verdict |
|---|---|---|---|
| 1 | Gold niṣāb 85 g | Islamweb 514738 "نصاب الذهب هو 85 جرامًا من عيار 24"; Dār al-Iftāʾ 11653 / 21692: 85 g of **21 k** | ✅ both offered (24 k default, 21 k for Egypt, each source named) |
| 2 | Silver niṣāb 595 g | Islamweb 342751: 85 g gold or 595 g silver | ✅ |
| 3 | Rate 2.5 % (ربع العشر) | Dār al-Iftāʾ 11535 / 18349 | ✅ |
| 4 | Lunar year (ḥawl), by the Hijri calendar | Dār al-Iftāʾ 19862: the ḥawl is lunar; a solar year only if needed, at **2.577 %** (2.5 × 365 ÷ 354) | ✅ lunar used; 2.577 % noted |
| 5 | Paper money: "whichever is lower" (الأحظ للفقراء) option | Islamweb 94761 (the Permanent Committee) | ✅ offered under its own name |
| 6 | Dip below niṣāb mid-year: the year restarts (jumhūr); Ḥanafī: only the two ends count, unless the wealth is gone | Islamweb 391351, 65818 | ✅ |
| 7 | Worn jewellery: no zakah (jumhūr, Dār al-Iftāʾ); Ḥanafī: zakah due; Ibn Bāz / Ibn ʿUthaymīn: due | al-Durar 2134; Dār al-Iftāʾ 22484 (+ fatwa 8848, Dec 2025); Ibn Bāz 6654 | ✅ default off, Ḥanafī turns it on, a note names Ibn Bāz |
| 8 | Debts you owe: three choices — don't deduct (Ibn Bāz, Ibn ʿUthaymīn, al-Shāfiʿī's new view; "الأحوط"), only this year's, all (jumhūr, for cash / trade goods) | Islamweb 124533, 73955; Ibn Bāz 1481; IslamQA 120371 | ✅ nothing chosen for the person |
| 9 | Debt owed to you by someone insolvent / denying: left out now, a note says it is deferred — on collection jumhūr all past years, Mālikīs one year, Abū Ḥanīfa a new year | Islamweb 2861, 348592 | ✅ |
| 10 | Shāfiʿī: gold, silver and cash each on their own (not combined to reach niṣāb) | the schools' known positions | ✅ ("separate" mode) |
| 11 | Camels 5 → shāh … 121+ → per 40 bint labūn / per 50 ḥiqqah | Bukhārī (Anas); Islamweb 31056 (al-Nawawī) | ✅ table checked line by line |
| 12 | Cattle 30 → tabīʿ, 40 → musinnah, then per 30 / 40 | Aḥmad & the Sunan (Muʿādh) | ✅ |
| 13 | Sheep 40–120: 1 · 121–200: 2 · 201–399: 3 · then 1 per 100 | Bukhārī | ✅ |
| 14 | Crops: niṣāb 5 awsuq ≈ 612 kg; 10 % rain-fed, 5 % irrigated; due at harvest, no year | Islamweb / Ibn Bāz 8129: ≈ 612 kg (others ≈ 653 kg); Dār al-Iftāʾ 13476 | ✅ (612 kg = the cautious figure) |
| 15 | Trade goods: market value on the zakah day, gold niṣāb, 2.5 % | Abū Dāwūd; Islamweb 64201 | ✅ |
| 16 | Rikāz (buried treasure): 20 %, no niṣāb, no year | Bukhārī & Muslim | ✅ |
| 17 | Zakāt al-Fiṭr: one ṣāʿ (≈ 2.5–3 kg) of staple food per person, before the Eid prayer | Bukhārī & Muslim; Dār al-Iftāʾ uses ≈ 2.5 kg of wheat for its yearly value (2.04 kg in 1447 H); Ḥanafīs: 1.625 kg wheat | ✅ the person types the amount per person |

## Fixed today
- Three source links shown to people could not be confirmed and were replaced by pages whose wording was confirmed:
  Islamweb 205648 → **365260** (24 k), Ibn Bāz 7766 → **6654** (jewellery), Islamweb 121282 → **2861** (debts on the insolvent).

## Worth knowing (not errors — for Ali to decide)
- **Ibn Bāz gives the gold niṣāb as 20 mithqāl ≈ 92 g** (his site, fatwa 6654); Attune uses 85 g (Islamweb, Dār al-Iftāʾ, most
  calculators). A person who follows Ibn Bāz on this would reach niṣāb a little later.
- **Crops watered half by rain, half by machine: 7.5 %** (the known ruling) — the crops calculator has only rain-fed (10 %) and
  irrigated (5 %). Adding a third choice is a small change (all 20 languages).
- **Zakāt al-Fiṭr in money**: Dār al-Iftāʾ (and the Ḥanafīs) allow its value in cash and publish a minimum each year; the note in
  Attune speaks of food only. A line naming both views could be added.
- The **gold tracker's** own estimate uses the 24 k niṣāb; Money's Zakāt page (where the real figure is) follows the person's
  choice (24 k or 21 k). "Send to Zakāt" moves the gold there.
