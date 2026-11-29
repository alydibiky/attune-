// REPAIR P0 — the sentence bank. Every sentence the audits, the walk-through and Ali's own reports showed going wrong, plus the everyday
// ones that must keep working, each with what Attune MUST answer from the standard household below (the household in tests/e2e_v10913bank.py).
// say:  every pattern must be in the answer (amounts written any way: "1,500" / "1500")
// not:  none of these may be in it (the wrong answers seen on 28 Nov)
// does: what must change in the stores (Home box / Chat orders)
// kind: what it is — "mine" (a question about my own data), "do" (an order), "world" (a general question → never answered from my data)
export const BANK = [
  // ---- money questions about my own data (the Chat audit, 28 Nov) ----
  { q: "how much did I spend on the dentist", kind: "mine", say: ["dentist"], not: ["600", "Health"] },
  { q: "how much did I spend on the barber", kind: "mine", say: ["150"], not: ["12,095", "12095"] },
  { q: "how much did we spend this month?", kind: "mine", say: ["11,945|11945|12,095|12095"], not: ["240 EGP on Bills"] },
  { q: "did Ahmed pay me back?", kind: "mine", say: ["Ahmed", "700"], not: ["12,095|12095"] },
  { q: "how much did Omar cost me?", kind: "mine", say: ["420"], not: ["12,095|12095"] },
  { q: "how much money do I have left?", kind: "mine", say: ["12,905|12905"], not: ["You spent"] },   // (25,000 in − 12,095 out; the first bank said 13,055 — a bank mistake)
  { q: "when did I pay the rent?", kind: "mine", say: ["2026-11-01|Nov 1|1 Nov|November 1"], not: [] },
  { q: "when is my next salary?", kind: "mine", say: ["salary"], not: ["You received 25,000"] },
  { q: "how much did I pay for electricity", kind: "mine", say: ["electricity"], not: ["240"] },
  { q: "how much is my netflix?", kind: "mine", say: ["240"], not: [] },
  { q: "how much do I owe in total?", kind: "mine", say: ["Sara", "1,500|1500"], not: ["owe in nothing"] },
  { q: "do I owe anyone?", kind: "mine", say: ["Sara"], not: ["Netflix", "2026-01-10"] },
  { q: "who owes me", kind: "mine", say: ["Laila", "Ahmed"], not: [] },
  { q: "what did I spend on food last week", kind: "mine", say: ["420"], not: [] },   // (last week = 14–20 Nov: lunch with Omar 420; the koshary of the 24th is this week — the first bank said 300: a bank mistake)
  { q: "فلوسي راحت فين الشهر ده", kind: "mine", say: ["9,000|9000|rent|إيجار|ايجار"], not: [] },
  { q: "مين عليه فلوس ليا", kind: "mine", say: ["Laila|ليلى", "Ahmed|أحمد|احمد"], not: [] },
  { q: "صرفت كام على الأكل الشهر ده", kind: "mine", say: ["720"], not: [] },
  { q: "a5er mara ro7t el 7ala2 emta", kind: "mine", say: ["2026-11-14|14"], not: ["2026-11-25", "today"] },
  // ---- my own facts ----
  { q: "is my passport expiring", kind: "mine", say: ["2027-03-03|Mar"], not: [] },
  { q: "when does my car licence expire", kind: "mine", say: ["2026-12-10|Dec"], not: [] },
  { q: "what time is my dentist", kind: "mine", say: ["dentist"], not: [] },
  { q: "what's my car plate", kind: "mine", say: ["123 ABC"], not: [] },
  { q: "what's my wife's shoe size", kind: "mine", say: ["38"], not: [] },
  { q: "do I have anything tomorrow", kind: "mine", say: ["call the bank"], not: [] },
  // ---- general questions: never answered from my spending ----
  { q: "how do I make koshary?", kind: "world", say: [], not: ["You spent", "صرفت"] },
  { q: "what's the best phone under 15000?", kind: "world", say: [], not: ["You spent", "Bills"] },
  { q: "what should I cook tonight", kind: "world", say: [], not: ["You spent"] },
  { q: "how much does netflix cost in egypt?", kind: "world", say: [], not: ["You spent 240"] },
  // ---- orders: they must DO it ----
  { q: "remind me to call mama tomorrow at 5pm", kind: "do", does: { reminder: /call mama/i } },
  { q: "فكرني اشتري عيش بكرة الساعة 9", kind: "do", does: { reminder: /عيش/ } },
  { q: "fakarni bokra el sa3a 7 akalem el bank", kind: "do", does: { reminder: /bank|بنك/i } },
  { q: "uber 85", kind: "do", does: { money: { amount: 85 } } },
  { q: "lunch 150 with omar", kind: "do", does: { money: { amount: 150 } } },
  { q: "dafa3t 200 benzin", kind: "do", does: { money: { amount: 200 } } },
  { q: "دفعت 1200 كهربا", kind: "do", does: { money: { amount: 1200 } } },
  { q: "spent 3,200 at Carrefour", kind: "do", does: { money: { amount: 3200 } } },
  { q: "salary 45000 came today", kind: "do", does: { money: { amount: 45000, type: "income" } } },
  { q: "add milk", kind: "do", does: { list: /milk/i } },
  { q: "buy milk and eggs", kind: "do", does: { list: /milk/i } },
  { q: "lunch with Ahmed 450, he owes me half", kind: "do", does: { money: { amount: 450 }, owed: { person: /Ahmed/i, amount: 225 } } },
  { q: "Ahmed paid me back 225", kind: "do", does: { money: { amount: 225, type: "income" } } },
  { q: "car wash 700 on Tuesday", kind: "do", does: { noRepeat: /car wash/i } },
  { q: "maid 600 every saturday", kind: "do", does: { repeat: { title: /maid/i, every: /week|sat/i } } },
  { q: "cancel the dentist reminder", kind: "do", does: { reminderGone: /dentist/i } },
  { q: "3atet Sara 1500", kind: "do", does: { money: { amount: 1500 } } },
  { q: "my passport expires on 1 March 2027", kind: "do", does: { date: /passport/i } },
];
