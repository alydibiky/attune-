/* v10.9.19 C1A (Ali, 4 Dec 2026: "I also want it customized for each country"): the example sentences the app shows — the Home box, the
   empty Home, the first minute, Money's box, Safe to spend, People & plans — use names and amounts from the person's own country.
   In the US "lunch 15, taxi 12" and "Mike owes me 50"; in Germany "Mittagessen 12, Taxi 18" and "Jonas schuldet mir 40"; in Egypt as before
   ("lunch 150, taxi 60", "Ahmed owes me 500"). The words come from the app's language (tr), the names and amounts from the country
   (country.js myCountry). Every example is a sentence the Home box really understands (tests/unit/v10919examples.test.mjs). */
import { tr, getLang } from "./i18n.js";
import { myCountry } from "./country.js";

// name / friend [Latin, Arabic script]; lunch, taxi, owes, loan + a month, salary, a price to watch (AirPods Pro 2)
const P = (name, friend, lunch, taxi, owes, loan, month, salary, price) => ({ name, friend, lunch, taxi, owes, loan, month, salary, price });
export const EXAMPLES = {
  eg: P(["Ahmed", "أحمد"], ["Hassan", "حسن"], 150, 60, 500, 12000, 1000, 25000, 9000),
  sa: P(["Faisal", "فيصل"], ["Khalid", "خالد"], 35, 25, 200, 5000, 500, 9000, 900),
  ae: P(["Saeed", "سعيد"], ["Rashid", "راشد"], 40, 30, 200, 5000, 500, 12000, 900),
  kw: P(["Fahad", "فهد"], ["Bader", "بدر"], 3, 2, 20, 600, 50, 800, 75),
  qa: P(["Hamad", "حمد"], ["Jassim", "جاسم"], 40, 30, 200, 5000, 500, 12000, 900),
  bh: P(["Ali", "علي"], ["Yousif", "يوسف"], 3, 2, 20, 600, 50, 800, 90),
  om: P(["Salim", "سالم"], ["Hamood", "حمود"], 3, 2, 20, 600, 50, 700, 90),
  jo: P(["Omar", "عمر"], ["Zaid", "زيد"], 5, 3, 50, 1200, 100, 600, 180),
  lb: P(["Rami", "رامي"], ["Karim", "كريم"], 900000, 450000, 4500000, 45000000, 4500000, 60000000, 22000000),
  ma: P(["Youssef", "يوسف"], ["Karim", "كريم"], 70, 30, 300, 6000, 500, 7000, 2500),
  dz: P(["Amine", "أمين"], ["Karim", "كريم"], 800, 400, 5000, 100000, 10000, 60000, 45000),
  tn: P(["Sami", "سامي"], ["Mehdi", "مهدي"], 20, 8, 100, 2400, 200, 1500, 900),
  tr: P(["Emre"], ["Burak"], 350, 200, 1000, 30000, 2500, 45000, 9000),
  pk: P(["Bilal", "بلال"], ["Usman", "عثمان"], 800, 500, 5000, 100000, 10000, 120000, 70000),
  in: P(["Rahul"], ["Arjun"], 250, 150, 2000, 50000, 5000, 60000, 22000),
  id: P(["Budi"], ["Agus"], 45000, 30000, 200000, 5000000, 500000, 8000000, 3500000),
  my: P(["Faiz"], ["Hafiz"], 15, 12, 100, 3000, 250, 5000, 1000),
  us: P(["Mike"], ["Jake"], 15, 12, 50, 1200, 100, 4500, 199),
  gb: P(["Tom"], ["James"], 12, 15, 40, 1000, 100, 2800, 179),
  ca: P(["Ryan"], ["Liam"], 18, 15, 60, 1500, 125, 4500, 279),
  de: P(["Jonas"], ["Lukas"], 12, 18, 40, 1000, 100, 3200, 229),
  fr: P(["Lucas"], ["Hugo"], 14, 18, 40, 1000, 100, 2600, 229),
  es: P(["Pablo"], ["Javier"], 12, 15, 40, 1000, 100, 2000, 229),
  it: P(["Marco"], ["Luca"], 12, 18, 40, 1000, 100, 2000, 229),
  pt: P(["João"], ["Tiago"], 10, 12, 40, 1000, 100, 1500, 229),
  nl: P(["Daan"], ["Sem"], 13, 20, 40, 1000, 100, 3200, 229),
  br: P(["Lucas"], ["Pedro"], 40, 25, 100, 3000, 250, 4000, 1500),
  mx: P(["Diego"], ["Luis"], 180, 120, 500, 12000, 1000, 18000, 4500),
  ng: P(["Chidi"], ["Tunde"], 4000, 3000, 20000, 500000, 50000, 400000, 350000),
  za: P(["Sipho"], ["Thabo"], 120, 90, 500, 12000, 1000, 25000, 4500),
};
const ARABIC_SCRIPT = new Set(["ar", "arb", "fa", "ur"]);
/** 12000 → "12,000" (the way the existing examples were written; the Home box reads both) — small amounts stay plain. */
export const exNum = (n) => (n >= 10000 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : String(n));
/** The values for one country (unknown → Egypt, the app's first home), names in the script of the app's language. */
export function exVals(cc = myCountry(), lang = getLang()) {
  const e = EXAMPLES[String(cc || "").toLowerCase()] || EXAMPLES.eg;
  const nm = (x) => (ARABIC_SCRIPT.has(lang) && x[1] ? x[1] : x[0]);
  return { name: nm(e.name), friend: nm(e.friend), a: exNum(e.lunch), b: exNum(e.taxi), n: exNum(e.owes), big: exNum(e.loan), m: exNum(e.month), s: exNum(e.salary), p: exNum(e.price) };
}
// The sentences, in English with placeholders; every language has them (i18n-<id>.js).
export const EX = {
  lunchTaxi: "lunch {a}, taxi {b}",
  lunch: "lunch {a}",
  taxi: "taxi {b}",
  salary: "salary {s}",
  owes: "{name} owes me {n}",
  owesQ: "“{name} owes me {n}”",
  spent: "spent {a} on lunch",
  call: "remind me tomorrow at 9 to call {friend}",
  loan: "{name} owes me {big}, {m} a month",
  watch: "tell me when AirPods Pro 2 are under {p} on Amazon",
  boxHint: "Say anything — «lunch {a}», «{name} owes me {n}»",
  tryLoan: "I couldn't read an amount and who — try: “{name} owes me {big}, {m} a month for a year”",
  tryEither: "I couldn't read that — try: “{name} owes me {big}, {m} a month” or “remind me Sunday at 5 to call the client”",
  plumber: "e.g. {name} the plumber",
  watchEg: "e.g. tell me when {name} messages me",
  watchWho: "Say who, like: tell me when {name} messages me",
  deskHint: "Ask, or tell Attune what happened — «spent {a} on lunch», «remind me tomorrow at 9»…",
  moneyWide: "Write a payment or ask… «lunch {a}, taxi {b}»",
  moneyNarrow: "Write or ask… lunch {a}, taxi {b}",
  moneyEmpty: "Nothing logged yet — write it in the box above: “lunch {a}, taxi {b}”.",
};
/** One example sentence for the person's country, in the app's language: ex("owes") → "Mike owes me 50". */
export const ex = (key, cc, lang) => tr(EX[key] || key, exVals(cc, lang));
