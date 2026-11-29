/* ---- REPAIR P1 (29 Nov) — ONE list of the services people pay for every month or year. There were three (overpay.js, subread.js,
   autopilot.js), each with its own names — the same Shahid was «Shahid» in the Overpaying check, «Shahid VIP» in People & plans and the
   same again in Autopilot; Apple was «iCloud+» / «Apple»; Gemini was «Google AI Pro» / «Google One» / «Google Gemini». Now every reader
   asks serviceOf() here, so one service has one name everywhere (the names the Overpaying check already showed).
   Kept on purpose: Google One = Gemini, ONE line named «Google Gemini» — the name Autopilot has saved on Ali's phone since 9 Nov (Ali's 9 Nov case: Google bills the Gemini plan as "Google One").
   Order matters: the longest / most specific first ("YouTube Music" before "YouTube", "Apple TV+" before "Apple"). Add freely. */

/** [name, the words that find it] — Attune's 30 countries. */
export const SERVICES = [
  // AI
  ["Google Gemini", /google one|google storage|gemini|google ai (?:pro|ultra|premium|plus)|ai premium|جيميني|جوجل ون/i],
  ["ChatGPT", /chatgpt|openai/i], ["Claude", /claude\.ai|claude (?:pro|max|team)|anthropic/i], ["Copilot", /copilot/i], ["Perplexity", /perplexity/i], ["Midjourney", /midjourney/i],
  // video and music
  ["YouTube Music", /youtube music/i], ["YouTube Premium", /youtube premium|يوتيوب بريميوم/i],
  ["Netflix", /netflix|نتفليكس|نتفلكس|نيتفليكس/i], ["Shahid", /shahid|شاهد\s?(?:vip|في ?اي ?بي|بلس|plus)|اشتراك شاهد|باقة شاهد/i],
  ["OSN+", /\bosn\s?\+|osn plus|\bosn\b/i], ["Watch It", /watch ?it\b|واتش ?ات/i], ["Disney+", /disney\s?\+|disney plus|\bdisney\b/i],
  ["HBO Max", /\bhbo max\b|\bhbo\b|\bmax\b (?:standard|basic|ultimate)/i], ["Prime Video", /prime video/i], ["Amazon Prime", /amazon prime|برايم/i],
  ["StarzPlay", /starz ?play/i], ["TOD", /\btod\b(?= |\.|$)|tod tv/i], ["beIN", /bein (?:connect|sports)/i], ["Yango Play", /yango play/i],
  ["Apple TV+", /apple tv/i], ["Apple Music", /apple music/i], ["Apple One", /apple one|apple arcade/i], ["iCloud+", /icloud/i],
  ["Spotify", /spotify|سبوتيفاي/i], ["Anghami", /anghami|[أإا]نغامي/i], ["Deezer", /deezer/i], ["Crunchyroll", /crunchyroll/i],
  ["Hulu", /\bhulu\b/i], ["Paramount+", /paramount\s?\+/i], ["Peacock", /\bpeacock\b/i], ["Audible", /audible/i], ["Kindle Unlimited", /kindle unlimited/i],
  ["JioHotstar", /hotstar|jiocinema/i], ["ZEE5", /zee5/i], ["SonyLIV", /sony ?liv/i], ["Viu", /\bviu\b/i], ["iQIYI", /iqiyi/i], ["Vidio", /\bvidio\b/i], ["MUBI", /\bmubi\b/i],
  // games
  ["Xbox Game Pass", /game ?pass|xbox/i], ["PlayStation Plus", /playstation plus|ps plus/i], ["Nintendo Switch Online", /nintendo switch online/i], ["Google Play Pass", /play pass/i],
  // work and storage
  ["Microsoft 365", /microsoft\s*\*?\s*365|office 365|m365|email essentials/i], ["Dropbox", /dropbox/i], ["OneDrive", /onedrive/i],
  ["Canva", /canva/i], ["Adobe", /adobe|creative cloud|lightroom|photoshop/i], ["Notion", /\bnotion\b/i], ["Grammarly", /grammarly/i], ["Zoom", /\bzoom (?:pro|workplace|one)\b/i],
  ["Duolingo", /duolingo/i], ["LinkedIn Premium", /linkedin premium|linkedin\s*\*|linkedin corp/i], ["CapCut", /capcut/i], ["GoDaddy", /godaddy/i], ["Namecheap", /namecheap/i],
  // privacy
  ["NordVPN", /nordvpn/i], ["ExpressVPN", /expressvpn/i], ["Surfshark", /surfshark/i], ["Proton", /proton (?:mail|vpn|pass|unlimited)/i], ["1Password", /1password/i], ["Bitwarden", /bitwarden/i],
  // social and the rest
  ["Telegram Premium", /telegram premium/i], ["Snapchat+", /snapchat\s?\+/i], ["X Premium", /\bx premium\b|twitter blue/i], ["Discord Nitro", /discord nitro|\bnitro\b/i],
  ["Strava", /strava/i], ["Calm", /\bcalm (?:premium|subscription)\b/i], ["Headspace", /headspace/i], ["Tinder", /tinder/i], ["Bumble", /bumble/i],
  ["Talabat Pro", /talabat pro/i], ["Uber One", /uber one/i], ["Careem Plus", /careem plus/i],
];
/** Sellers that are often paid ONCE (a domain bought, a one-off plan) — a renewal of theirs is found by the Overpaying check, but a
 *  screenshot or a message of one payment is never assumed to be a subscription (tests/scan/reallike.mjs: a Namecheap PayPal payment). */
export const SOMETIMES_ONCE = new Set(["GoDaddy", "Namecheap"]);
/** The service a text names ("NETFLIX.COM", «اشتراك شاهد», "OFFICE 365") → its one name, or "". */
// REPAIR P5: remembered per text — Follow-ups names every payment of the year each time it opens (4,000 payments × 70 patterns)
const SVC_MEMO = new Map();
export function serviceOf(text) { const t = String(text || ""); const hit = SVC_MEMO.get(t); if (hit !== undefined) return hit;
  let out = ""; for (const [name, re] of SERVICES) if (re.test(t)) { out = name; break; }
  if (SVC_MEMO.size > 20000) SVC_MEMO.clear(); SVC_MEMO.set(t, out); return out; }
/** Any known service in the text? */
export const isService = (text) => !!serviceOf(text);

/** The names the three old lists used → today's one name (or the family it covered: the old «Apple» was all of Apple's services).
 *  For lines saved before 29 Nov (People & plans, Autopilot) and for comparing. */
export const OLD_NAMES = { "Shahid VIP": ["Shahid"], "WATCH IT": ["Watch It"], "STARZPLAY": ["StarzPlay"], "Google One": ["Google Gemini"], "Google AI Pro": ["Google Gemini"],
  "Apple": ["Apple Music", "Apple TV+", "Apple One", "iCloud+"], "Amazon Prime": ["Amazon Prime", "Prime Video"], "YouTube Premium": ["YouTube Premium", "YouTube Music"],
  "Microsoft": ["Microsoft 365", "Xbox Game Pass"], "Max": ["HBO Max"], "Dating app": ["Tinder", "Bumble"] };
/** Are two names the same service (today's name, an old name, or a text that names it)? */
export function sameService(a, b) {
  const one = (x) => { const s = serviceOf(x); return s ? [s] : OLD_NAMES[String(x || "").trim()] || [String(x || "").trim()]; };
  const A = [...one(a), ...(OLD_NAMES[String(a || "").trim()] || [])], B = [...one(b), ...(OLD_NAMES[String(b || "").trim()] || [])];
  return A.some((x) => B.includes(x));
}
