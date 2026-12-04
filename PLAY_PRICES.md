# Play Console prices (Ali's picks, 4 Dec 2026: P4 "low entry, grow first" + L2 "no lifetime")

Copy these into **Play Console → Monetize → Products → Subscriptions → each plan → Prices** (Edit prices → by country). The app shows
the same numbers (`web-src/billing.js` REGION_PRICES); on a phone Google Play shows its own local price, so the two must match.
A country not listed here gets the US price converted by Play.

- **No lifetime product**: do not create `attune_pro_lifetime` (or leave it inactive). The app never offers it (`LIFETIME_UNTIL = ""`).
- **Free trial**: 7 days on both plans (the app's own trial is also 7 days).
- **Raising prices later**: in Play, a new price applies to new buyers; keep existing subscribers on their price ("legacy price") so no one
  gets a surprise.
- **Business system** (`attune_business_system`, one-time): unchanged, EGP 14,999 in Egypt, $299.99 elsewhere (local money).

| Country | Currency | Monthly (`attune_pro_monthly`) | Yearly (`attune_pro_yearly`) | Yearly saves |
|---|---|---:|---:|---:|
| United States | USD | 5.99 | 44.99 | 37% |
| Canada | CAD | 7.99 | 59.99 | 37% |
| United Kingdom | GBP | 4.99 | 34.99 | 42% |
| Germany | EUR | 5.49 | 39.99 | 39% |
| France | EUR | 5.49 | 39.99 | 39% |
| Spain | EUR | 5.49 | 39.99 | 39% |
| Italy | EUR | 5.49 | 39.99 | 39% |
| Portugal | EUR | 5.49 | 39.99 | 39% |
| Netherlands | EUR | 5.49 | 39.99 | 39% |
| Saudi Arabia | SAR | 19.99 | 149.99 | 37% |
| United Arab Emirates | AED | 19.99 | 149.99 | 37% |
| Qatar | QAR | 19.99 | 149.99 | 37% |
| Kuwait | KWD | 1.99 | 13.99 | 41% |
| Bahrain | BHD | 1.99 | 14.99 | 37% |
| Oman | OMR | 1.99 | 14.99 | 37% |
| Türkiye | TRY | 119.99 | 899.99 | 37% |
| Malaysia | MYR | 12.99 | 89.99 | 42% |
| Brazil | BRL | 15.99 | 119.99 | 37% |
| Mexico | MXN | 54.99 | 399.99 | 39% |
| South Africa | ZAR | 49.99 | 379.99 | 37% |
| Jordan | JOD | 1.99 | 14.99 | 37% |
| Lebanon | USD | 2.99 | 21.99 | 39% |
| Egypt | EGP | 69 | 499 | 40% |
| India | INR | 119 | 799 | 44% |
| Pakistan | PKR | 379 | 2,599 | 43% |
| Indonesia | IDR | 22,900 | 159,000 | 42% |
| Nigeria | NGN | 1,999 | 13,999 | 42% |
| Morocco | MAD | 13.99 | 99.99 | 40% |
| Algeria | DZD | 189 | 1,199 | 47% |
| Tunisia | TND | 3.99 | 27.99 | 42% |
