// tests/bank/sentences.mjs → bank.json (a RegExp becomes {re, fl}; lists stay lists)
const { BANK } = await import("./sentences.mjs");
const fix = (v) => v instanceof RegExp ? { re: v.source, fl: v.flags } : Array.isArray(v) ? v.map(fix) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)])) : v;
console.log(JSON.stringify(BANK.map(fix), null, 1));
