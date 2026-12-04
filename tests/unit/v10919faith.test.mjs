// v10.9.19 (Ali, 4 Dec 2026: "customized for each country — zakat should be closed in non-majority-Muslim countries unless opened in
// settings"). faith.js decides; Money's tab bar (panesFor) and card follow it; the person's own switch always wins.
import { faithOn, faithDefault, setFaith, MUSLIM_MAJORITY } from "../../web-src/faith.js";
import { COUNTRIES } from "../../web-src/country.js";
import fs from "fs";
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const mem = (o = {}) => ({ getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); } });
ok([...MUSLIM_MAJORITY].every((c) => /^[a-z]{2}$/.test(c)) && MUSLIM_MAJORITY.size >= 30, "one world list of Muslim-majority countries (" + MUSLIM_MAJORITY.size + ")");
ok(!/new Set\(\["eg", "sa"/.test(fs.readFileSync(new URL("../../web-src/fit.js", import.meta.url), "utf8")), "Fit & Food uses the same list (no copy of its own)");
for (const c of ["eg", "sa", "ae", "tr", "pk", "id", "my", "ma", "dz", "tn", "jo", "lb", "kw", "qa", "bh", "om"]) ok(faithDefault("zakat", c), c + ": Zakāt on by default");
for (const c of ["us", "gb", "de", "fr", "es", "it", "pt", "nl", "ca", "br", "mx", "za", "in"]) ok(!faithDefault("zakat", c), c + ": Zakāt off by default");
ok(faithOn("zakat", mem({ "attune:country": "de" }), "de") === false, "Germany, nothing chosen → off");
ok(faithOn("zakat", mem({ "attune:faith:zakat": "1" }), "de") === true, "Germany, switched on in Settings → on (the person's choice wins)");
ok(faithOn("zakat", mem({ "attune:faith:zakat": "0" }), "eg") === false, "Egypt, switched off → off");
ok(faithOn("zakat", mem({}), "eg") === true, "Egypt, nothing chosen → on");
const st = mem(); setFaith("zakat", true, st); ok(st.getItem("attune:faith:zakat") === "1", "setFaith stores the choice");
const src = (f) => fs.readFileSync(new URL("../../web-src/" + f, import.meta.url), "utf8");
ok(/const z = faithOn\("zakat"\)[\s\S]{0,200}p\[0\] !== "zakat"/.test(src("money-pages-ui.jsx")), "Money's tab bar drops Zakāt when it is off");
ok(src("money-calm-ui.jsx").includes('if (!faithOn("zakat")) return null;'), "Money's Zakāt card is hidden when it is off");
ok(src("yourday-ui.jsx").includes('testid="set-zakat"'), "Settings has the Zakāt switch");
for (const f of fs.readdirSync(new URL("../../web-src/", import.meta.url)).filter((f) => /^i18n-[a-z]+\.js$/.test(f))) {
  const t = fs.readFileSync(new URL("../../web-src/" + f, import.meta.url), "utf8");
  ok(["Zakāt in Money", "The Zakāt page and card in Money. On where most people are Muslim.", "The Zakāt page and card in Money. Off in your country unless you turn it on."].every((k) => t.includes(JSON.stringify(k) + ":")), f + " has the Zakāt switch lines");
}
if (fails) { console.log(fails + " FAILED"); process.exit(1); } else console.log("ALL PASSED");
