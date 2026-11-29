// ===================================================================
// COMPLETE INDEX.JS – All custom emoji IDs integrated
// ===================================================================
const { Telegraf } = require("telegraf");
const http = require("http");
const axios = require("axios");
const winston = require("winston");
const { v4: uuidv4 } = require("uuid");
const { initializeApp, getApps, getApp } = require("firebase/app");
const {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  addDoc,
  increment,
  limit,
  orderBy,
  runTransaction,
  getCountFromServer,
} = require("firebase/firestore");

// --------------------------------------------
// Hardcoded Firebase config
// --------------------------------------------
const FIREBASE_CONFIG = {
  projectId: "calcium-medium-1zp2g",
  appId: "1:374499579980:web:80f5c836132daf07fd7ce9",
  apiKey: "AIzaSyBLNq9vnIB_K5YJhWnaGiSy6KXOzXto_mk",
  authDomain: "calcium-medium-1zp2g.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-zipcommand-dcf7d63e-5a0c-4d64-a816-171a8e31d0cc",
  storageBucket: "calcium-medium-1zp2g.firebasestorage.app",
  messagingSenderId: "374499579980",
  measurementId: "",
  oAuthClientId: "374499579980-inme5kn6dd31f4r8cfe9nir7m5et8qej.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

const firebaseApp = !getApps().length ? initializeApp(FIREBASE_CONFIG) : getApp();
const _db = getFirestore(firebaseApp, FIREBASE_CONFIG.firestoreDatabaseId || '(default)');

// --------------------------------------------
// Logger
// --------------------------------------------
const logger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.printf(
      ({ timestamp, level, message }) =>
        `${timestamp} - ${level.toUpperCase()} - ${message}`,
    ),
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: "bot_debug.log" }),
  ],
});

// --------------------------------------------
// Constants
// --------------------------------------------
// ------------------------------------------------------------------
// HARDCODED SECRETS / CONFIGURATION
// Replace each placeholder with your own NEW credential before running.
// Do not share this file after adding real secrets.
// ------------------------------------------------------------------
const BOT_TOKEN = "8755046352:AAGhonFRoGmEMv0H0RAzFv3OuHR_QVSd3PI";
const TIKUR_PAY_API_KEY = "sk_live_aa550127ef8a43b75634920a1f530fc1"; // not present in the original uploaded source
const G2BULK_API_KEY = "g2b_c27320850ac72e700bb1f38f4932d531dd3fd1d5b1f4c4ce8a270b53420ac05e";
const QAMIFY_API_KEY = "qamify_118f043842b281ef9aff681d472799d1e83e6b8d548df469";
const VERIFY_ET_API_KEY = '"'; // copied from the original uploaded source

if (!BOT_TOKEN.trim()) {
  throw new Error("BOT_TOKEN is missing from the hardcoded configuration.");
}
const G2BULK_BASE_URL = "https://api.g2bulk.com/v1";

const QAMIFY_BASE_URL = "https://api.qamify.site/v1";
// Gemini Plus is looked up in the Qamify catalogue by name (no hardcoded ID).
const GEMINI_PRODUCT_ALIASES = ["gemini ai plus", "gemini plus", "google ai plus"];
const geminiPriceKey = (productId) => `gemini_plus_${String(productId)}`; // admin price-override key (one per plan)
const CAPCUT_PRODUCT_ID = 19;

// ---- PUBG Mobile (G2Bulk) ----
// The game is auto-detected from the G2Bulk /games list (name or code containing "pubg").
// If it ever picks the wrong entry, put the exact G2Bulk game code here.
const PUBG_GAME_CODE_OVERRIDE = "";
const PUBG_CATEGORIES = [
  { key: "uc", label: "UC", icon: "{emoji:PUBG_UC}" },
  { key: "wow", label: "WOW Coin", icon: "{emoji:PUBG_WOW}" },
  { key: "prime", label: "Prime", icon: "{emoji:PUBG}" },
  { key: "primeplus", label: "Prime Plus", icon: "{emoji:PUBG}" },
  { key: "elite", label: "Elite Pass", icon: "{emoji:PUBG_ELITE}" },
  { key: "packs", label: "Packs", icon: "{emoji:PUBG_PACKS}" },
  { key: "others", label: "Others", icon: "{emoji:PUBG}" },
];

// ---- Claude API (Qamify) ----
// Every Qamify catalogue product whose name contains these words is loaded (you have two).
const CLAUDE_PRODUCT_ALIASES = ["claude api"];
const CLAUDE_FALLBACK_ALIASES = ["claude", "anthropic"]; // only used if nothing matches "claude api"

// ---- Buy Again ----
const BUY_AGAIN_TTL_MS = 24 * 60 * 60 * 1000; // a "Buy Again" button works for 24 hours
const buyAgainSnapshots = new Map(); // orderId -> snapshot (also saved on the order in Firestore)
const BUY_AGAIN_FIELDS = [
  "flow_type", "game_code", "game_name", "telegram_game_code", "telegram_kind", "service_name",
  "selected_pkg_id", "qamify_product_id", "qamify_key", "package_name", "package_display_name",
  "api_price", "charged_price", "markup", "game_markup", "telegram_markup", "_premium_months",
  "player_id", "nickname", "server_id", "server_name", "charname", "product_link",
];
const QAMIFY_EXTRA_PRODUCTS = {
  nordvpn: { label: "NordVPN", product_id: null, emoji_key: "NORDVPN", aliases: ["nordvpn", "nord vpn"] },
  notion: { label: "Notion", product_id: "6298811268933367054", emoji_key: "NOTION", aliases: ["notion"] },
  amazon_prime: { label: "Amazon Prime", product_id: null, emoji_key: "AMAZON_PRIME", aliases: ["amazon prime", "prime video"], multi: true }, // 2 Qamify products
  spotify: { label: "Spotify", product_id: null, emoji_key: "SPOTIFY", aliases: ["spotify", "spotify premium", "spotify premium 1 month"], fixed_price: 850 },
  // Looked up in the Qamify catalogue by name (no hardcoded ID). Add CANVA / LINKEDIN / ADOBE
  // custom emoji IDs to CUSTOM_EMOJIS later if you want a premium emoji on these.
  canva: { label: "Canva", product_id: null, emoji_key: "CANVA", aliases: ["canva"], multi: true }, // 2 Qamify products
  linkedin: { label: "LinkedIn", product_id: null, emoji_key: "LINKEDIN", aliases: ["linkedin"] },
  adobe: { label: "Adobe", product_id: null, emoji_key: "ADOBE", aliases: ["adobe"] },
  // Custom emojis added in CUSTOM_EMOJIS.
  duolingo: { label: "Super Duolingo", product_id: null, emoji_key: "DUOLINGO", aliases: ["duolingo"], multi: true },
  muse: { label: "Muse AI", product_id: null, emoji_key: "MUSE", aliases: ["muse"], multi: true },
  chatgpt: { label: "ChatGPT", product_id: null, emoji_key: "CHATGPT", aliases: ["chatgpt", "chat gpt"], multi: true },
  grok: { label: "Grok", product_id: null, emoji_key: "GROK", aliases: ["grok"], multi: true },
};

// ---- Qamify stock helpers: stock 0 => red button, and the user never reaches payment ----
// Returns: a number (real stock), Infinity (unlimited / ∞), or null (API gives no stock info).
// Unlimited is NEVER out of stock. Providers mark it in different ways: "∞", "unlimited", -1, or a flag.
function qamifyStock(p) {
  if (!p || typeof p !== "object") return null;
  const UNLIM = /[∞♾]|unlimit|infinit|no\s*limit/i;
  const STOCKY = /stock|unlimit|infinit|inventor|availab/i;
  // 1) any stock-like field that says unlimited (flag, text, or nested object)
  for (const [k, val] of Object.entries(p)) {
    if (!STOCKY.test(k) || val === null || val === undefined) continue;
    if (/unlimit|infinit/i.test(k) && (val === true || val === 1 || /^(true|yes|1)$/i.test(String(val)))) return Infinity;
    if (typeof val === "string" && UNLIM.test(val)) return Infinity;
    if (typeof val === "object") { try { if (UNLIM.test(JSON.stringify(val))) return Infinity; } catch (_) {} }
  }
  // 2) numeric stock
  let v = p.stock ?? p.stock_count ?? p.available_stock;
  if (v && typeof v === "object") v = v.count ?? v.value ?? v.available ?? v.quantity ?? null;
  const inStockFlag = p.in_stock === true || p.is_in_stock === true || p.available === true || p.is_available === true;
  if (v === undefined || v === null || v === "") return inStockFlag ? Infinity : null;
  const n = Number(v);
  if (Number.isNaN(n)) return inStockFlag ? Infinity : null;
  if (n === Infinity || n < 0) return Infinity; // -1 is the usual "unlimited" marker
  if (n === 0 && inStockFlag) return Infinity;   // API says "in stock" while showing 0 => unlimited
  return n;
}
// " · 12 left" suffix for package buttons ("" when the API gives no stock number).
function stockTag(p) {
  const n = qamifyStock(p);
  if (n === null) return "";
  return n === Infinity ? " · ∞" : ` · ${Math.max(0, Math.floor(n))} left`;
}
// Text for product pages: "∞", "12" or "N/A".
function stockLabel(p) {
  const n = qamifyStock(p);
  return n === null ? "N/A" : n === Infinity ? "∞" : String(Math.max(0, Math.floor(n)));
}
function isOutOfStock(p) { const n = qamifyStock(p); return n !== null && n !== Infinity && n <= 0; }
// Buy Now button, or a red "Out of Stock" button that does nothing. Also remembers the state for the order guard.
function buyNowButton(session, product, callback) {
  const out = isOutOfStock(product);
  session.data.out_of_stock = out;
  return out
    ? { text: `{emoji:CANCEL} Out of Stock`, callback_data: "out_of_stock", style: "danger" }
    : { text: `{emoji:PAY} Buy Now`, callback_data: callback, style: "primary" };
}
const REFERRAL_MIN_PURCHASE = 0; // valid new invite earns immediately; legacy pending invites earn on their first purchase
const PENDING_PAYMENT_TIMEOUT_MS = 10 * 60 * 1000; // Automatically delete unpaid pending orders after 10 minutes
const PAYMENT_MAX_AGE_MS = 15 * 60 * 1000; // Payments older than 15 minutes are rejected

const ADMIN_USERNAME = "@yab3021";
const ADMIN_CHAT_ID = [8453713398, 7303627375];
const UPDATES_CHANNEL = "";
// Public links shown by the main-menu navigation buttons. Replace these placeholders.
const BOT_LOGS_LINK = "https://t.me/yabtopupp_group";
const CHANNEL_LINK = "https://t.me/YABTOPUPP_SERVICE";
const TUTORIAL_LINK = "https://youtu.be/36qfcPWRfzg?si=JNTCrkfRc0BBN0uC";
const TELEBIRR_PHONE = "0973669620"; // updated
const MIN_DEPOSIT_BIRR = 50;
const VERIFY_ET_BASE_URL = "https://verify.et";
const TIKUR_PAY_BASE_URL = "https://tikurpays.et/api/checkout";

async function createTikurPayCheckout(amount, description) {
  if (!TIKUR_PAY_API_KEY || TIKUR_PAY_API_KEY.includes("PASTE_YOUR_")) throw new Error("Set TIKUR_PAY_API_KEY in the HARDCODED SECRETS section at the top of this file.");
  const response = await axios.post(`${TIKUR_PAY_BASE_URL}/create`, {
    amount: Number(amount), currency: "ETB", description: String(description || "Tikur Pay order"),
    expiresInMinutes: 15
  }, { headers: { "Content-Type": "application/json", "x-api-key": TIKUR_PAY_API_KEY }, timeout: 30000, validateStatus: () => true });
  const body = response.data || {};
  if (response.status < 200 || response.status >= 300 || body.success !== true) {
    throw new Error(body.message || body.error || `Tikur Pay checkout creation failed (HTTP ${response.status}).`);
  }
  const checkoutUrl = body.checkout_url || body.direct_checkout_url || body.checkoutUrl;
  const paymentNumber = body.payment_number || body.paymentNumber;
  if (!checkoutUrl || !paymentNumber) throw new Error("Tikur Pay did not return checkout_url and payment_number.");
  return { checkoutUrl, paymentNumber, expiresAt: body.expires_at || null, raw: body };
}

async function verifyTikurPayTransfer(paymentNumber, transactionLink, bank = "") {
  if (!TIKUR_PAY_API_KEY || TIKUR_PAY_API_KEY.includes("PASTE_YOUR_")) throw new Error("Set TIKUR_PAY_API_KEY in the HARDCODED SECRETS section at the top of this file.");
  const payload = { paymentNumber: String(paymentNumber), transactionLink: String(transactionLink) };
  if (bank) payload.bank = bank;
  const response = await axios.post(`${TIKUR_PAY_BASE_URL}/verify`, payload, {
    headers: { "Content-Type": "application/json" }, timeout: 45000, validateStatus: () => true
  });
  const body = response.data || {};
  if (response.status < 200 || response.status >= 300 || body.success !== true) {
    throw new Error(body.message || body.error || `Tikur Pay receipt verification failed (HTTP ${response.status}).`);
  }
  return body;
}

async function getTikurPayCheckoutStatus(paymentNumber) {
  if (!TIKUR_PAY_API_KEY || TIKUR_PAY_API_KEY.includes("PASTE_YOUR_")) throw new Error("Set TIKUR_PAY_API_KEY in the HARDCODED SECRETS section at the top of this file.");
  const response = await axios.get(`${TIKUR_PAY_BASE_URL}/status/${encodeURIComponent(String(paymentNumber))}`, {
    headers: { Accept: "application/json", "x-api-key": TIKUR_PAY_API_KEY }, timeout: 30000, validateStatus: () => true
  });
  const body = response.data || {};
  if (response.status < 200 || response.status >= 300) {
    throw new Error(body.message || body.error || `Tikur Pay status request failed (HTTP ${response.status}).`);
  }
  return body;
}

function normalizeTikurPayStatus(body) {
  const raw = body?.status ?? body?.data?.status ?? body?.payment?.status ?? body?.result?.status ?? "unknown";
  const status = String(raw).trim().toLowerCase();
  if (["yes", "completed", "complete", "success", "successful", "paid", "verified"].includes(status)) return "completed";
  if (["failed", "rejected", "expired", "cancelled", "canceled", "declined"].includes(status)) return "rejected";
  return "pending";
}

const EXPECTED_RECEIVER_NAME = "Yabsira Yosef Mulu"; // updated
const CACHE_TTL = 600;
const PROOF_CHANNEL_ID = -1004316159848;
const REPORT_CHANNEL_ID = PROOF_CHANNEL_ID;
const EXCHANGE_RATE = 193.0;

// Helper to normalise a name: uppercase, trim, collapse spaces
function normaliseName(str) {
  return (str || "").toUpperCase().trim().replace(/\s+/g, " ");
}

// ----- Custom emoji IDs (your provided list) -----
const CUSTOM_EMOJIS = {
  PROFILE: "5258011929993026890",
  USER: "5258011929993026890",              // user label uses the existing profile custom emoji
  WALLET: "5447453226498552490",
  ADMIN: "5260730055880876557",
  CONFIRM: "5834516100120842812",
  CANCEL: "5260342697075416641",
  SUCCESS: "5206607081334906820", // same as confirm
  GEMINI: "5841561302480199095",
  NORDVPN: "6339277750716605871",
  NOTION: "6298811268933367054",
  AMAZON_PRIME: "6084483883942811660",
  SPOTIFY: "5931768393223901245",
  STARS: "6028338546736107668",
  DEPOSIT: "5258514780469075716",
  SUPPORT: "5258337316715373336",
  SHOP: "5447319442562251569",
  PAY: "5348191451341668809",
  ORDERS: "5447421246172069841",
  WARNING: "5447381715293074599",
  BACK: "5445365692004071819",
  PREMIUM: "5875180111744995604",
  REFERRAL: "5298769378630706477",
  CBE: "5961054379350955385",             // CBE custom emoji
  TELEBIRR: "5960632377339285724",
  TIKTOK: "5474131686440584294",
  REDEEM: "5418010521309815154",
  TELEGRAM: "5866355487255039002",         // replaced
  CAPCUT: "5474521476197536994",           // new
  FREE_FIRE: "5872968405451020096",        // new
  GAME: "5884479287171485878",              // product label custom emoji
  PENDING_PAYMENT: "5386367538735104399",  // new
  STATUS: "5947131761824632502",           // new
  GEMINI_DESC: "5278711610775457808",      // new
  FF_DIAMONDS: "5427168083074628963",      // Free Fire Diamonds custom emoji
  MONEY: "5409048419211682843",            // new
  CALENDAR: "5039534051816375152",         // new
  FF_LEVELUP: "5445355530111437729",       // new
  FF_MEMBERSHIP: "6048398234441750217",    // new
  BOT_LOGS: "5251662946127336150",
  PUBG: "5807693556910919020",             // PUBG Mobile
  PUBG_UC: "5807674302572532072",          // PUBG UC
  PUBG_ELITE: "5217822164362739968",       // Elite Pass (crown)
  PUBG_PACKS: "5440539497383087970",       // Packs (medal)
  PUBG_WOW: "5377336227533969892",         // WOW Coin (same ID the Yab bot uses)
  CLAUDE: "6174520215376763867",           // Claude API
  GIFT_POP: "5426875157715105521",         // gift popping (success screen)
  GIFT_RED: "5429319019876331381",         // red gift (success screen)
  BTN_MAIN: "6010362983320916413",         // Main button (home +)
  STATS: "5231200819986047254",
  PEOPLE: "4942888689131848546",
  PENDING: "5787458385431498531",
  LINK: "5271604874419647061",
  REWARDS: "54632740477771000031",
  USER_ADD: "5465493682574604098",
  FRIEND_BONUS: "5463256910851546817",
  SETTINGS: "5409141130375755581",
  RULES: "5769530457498590958",
  BTN_BUY_AGAIN: "6005843436479975944",    // Buy same again button (repeat)
  CANVA: "6084698331659901613",            // Canva
  LINKEDIN: "5046590854882395167",         // LinkedIn
  ADOBE: "5377466085870156737",            // Adobe
  DUOLINGO: "5796371348808799072",         // Super Duolingo
  MUSE: "5891219692881714411",             // Muse AI
  CHATGPT: "5787389958012538929",           // ChatGPT (verify this ID)
  GROK: "6179337489350663129",             // Grok
  CHANNEL: "5458603970916270333",
  START_HAND: "5472055112702629499",
  START_CART: "5447319442562251569",
  START_DOWN: "5231102735817918643",
  BRAND_Y: "6034838163694817707",
  BRAND_A: "6035155544598122286",
  BRAND_B: "6034966561742130141",
  BRAND_T: "6035129113369382057",
  BRAND_O: "6035094538882648655",
  BRAND_P: "6035317104087928229",
  BRAND_U: "6034857521112419666",
};

// Base emoji characters (used as fallback in text)
const EMOJI_BASE = {
  PROFILE: "👤",
  WALLET: "👛",
  ADMIN: "⚙️",
  CONFIRM: "✅",
  STATUS: "📌",
  CANCEL: "❌",
  SUCCESS: "✅",
  GEMINI: "🤖",
  NORDVPN: "🛡️",
  NOTION: "📝",
  AMAZON_PRIME: "▶️",
  SPOTIFY: "🎵",
  STARS: "⭐",
  DEPOSIT: "📥",
  SUPPORT: "🎧",
  SHOP: "🛍️",
  PAY: "💳",
  ORDERS: "🛒",
  WARNING: "⚠️",
  BACK: "🔙",
  PREMIUM: "💎",
  REFERRAL: "🤝",
  CBE: "🏦",
  TELEBIRR: "💸",
  TIKTOK: "🎵",
  REDEEM: "🎁",
  TELEGRAM: "📱",
  GAME: "🎮",
  MONEY: "💰",           // new
  REWARDS: "🎁",         // fallback because screenshot's REWARDS ID is out of Telegram's 64-bit range
  USER: "👤",
  CALENDAR: "📅",        // new
  HOME: "🏠",
  START_HAND: "👋",
  START_CART: "🛒",
  START_DOWN: "👇",
  STAR: "⭐",
  SUPPORT: "🎧",
  WALLET: "👛",
  SUCCESS: "✅",
  FAIL: "❌",
  INFO: "ℹ️",
  WARNING: "⚠️",
  USER: "👤",
  CALENDAR: "📅",
  MONEY: "💰",
  BAN: "🚫",
  UNBAN: "✅",
  TOGGLE: "🔄",
  SETTINGS: "⚙️",
  MEGAPHONE: "📢",
  ADD: "➕",
  LIST: "📋",
  DELETE: "🗑️",
  CLOCK: "⏱️",
  MAIL: "✉️",
  SEARCH: "🔍",
  VIDEO: "🎬",
  CAPCUT: "🎬",          // new
  FREE_FIRE: "🔥",       // new
  PENDING_PAYMENT: "⏳", // new
  STATUS: "📊",          // new
  GEMINI_DESC: "📝",     // new
  FF_DIAMONDS: "💎",     // new
  FF_LEVELUP: "⬆️",      // new
  FF_MEMBERSHIP: "👑",   // new
  BOT_LOGS: "📋",
  CHANNEL: "📢",
  PUBG: "🎯",            // new (add a custom emoji ID in CUSTOM_EMOJIS to make it a premium emoji)
  CLAUDE: "🧠",          // new
  GIFT_POP: "🎉",
  GIFT_RED: "🎁",
  BTN_MAIN: "🏠",
  BTN_BUY_AGAIN: "🔁",
  PUBG_UC: "🪙",
  PUBG_ELITE: "🏆",
  PUBG_PACKS: "🥇",
  PUBG_WOW: "🚨",
};

// Helper to get base emoji for a given key
function getBaseEmoji(key) {
  // Return the explicit placeholder instead of a Unicode fallback. This is
  // important when two custom emojis share the same Unicode fallback (for
  // The placeholder keeps
  // the exact custom emoji ID tied to its intended key.
  return getCustomEmojiId(key) ? `{emoji:${key}}` : "";
}

// PUBG products use the PUBG UC custom emoji (5807674302572532072); everything else keeps the generic GAME emoji.
// Returns the product's OWN emoji key, or "NONE" (renders blank) when it has none.
function productEmojiKey(...names) {
  const t = names.map(n => String(n || "").toLowerCase()).join(" | ");
  const table = [
    [/pubg/, "PUBG_UC"], [/free\s*fire/, "FREE_FIRE"], [/claude/, "CLAUDE"], [/gemini/, "GEMINI"],
    [/capcut/, "CAPCUT"], [/nord\s*vpn/, "NORDVPN"], [/notion/, "NOTION"], [/amazon|prime video/, "AMAZON_PRIME"],
    [/spotify/, "SPOTIFY"], [/canva/, "CANVA"], [/linkedin/, "LINKEDIN"], [/adobe/, "ADOBE"],
    [/duolingo/, "DUOLINGO"], [/muse/, "MUSE"], [/chatgpt|chat\s*gpt/, "CHATGPT"], [/grok/, "GROK"],
    [/tiktok/, "TIKTOK"], [/telegram\s*stars|\bstars\b/, "STARS"], [/premium/, "PREMIUM"],
  ];
  for (const [re, key] of table) if (re.test(t)) return key;
  return "NONE";
}

// Helper to get custom emoji ID for a given key (returns null if not mapped)
function getCustomEmojiId(key) {
  const id = CUSTOM_EMOJIS[key];
  return isValidCustomEmojiId(id) ? String(id) : null;
}

// Telegram custom_emoji_id values must be valid 64-bit identifiers. One ID
// copied from the reference screenshot (REWARDS) is 20 digits and exceeds the
// signed 64-bit range, so never send it to Telegram as an entity/button icon.
function isValidCustomEmojiId(value) {
  const id = String(value ?? "");
  if (!/^\d{1,19}$/.test(id)) return false;
  try { return BigInt(id) > 0n && BigInt(id) <= 9223372036854775807n; }
  catch (_) { return false; }
}

// Convert emoji placeholders/known Unicode emoji in keyboard buttons to
// Telegram's native icon_custom_emoji_id field. This makes the emoji
// appear as a Premium/custom emoji on the button itself (Bot API 9.4+).
function processKeyboardCustomEmojis(markup) {
  if (!markup || typeof markup !== "object") return markup;

  const known = Object.entries(EMOJI_BASE)
    .filter(([key, emoji]) => getCustomEmojiId(key) && emoji)
    .sort((a, b) => b[1].length - a[1].length);

  const processButton = (button) => {
    if (!button || typeof button !== "object") return button;
    const out = { ...button };
    let text = String(out.text ?? "");
    let customId = isValidCustomEmojiId(out.icon_custom_emoji_id) ? String(out.icon_custom_emoji_id) : null;
    if (!customId) delete out.icon_custom_emoji_id;

    // Broadcast messages can arrive here with Telegram custom-emoji HTML
    // already embedded in the button text. That HTML is valid for message
    // text, but NOT for an inline button label, so Telegram would display
    // the raw <tg-emoji ...> tag. Convert it to the button's native
    // icon_custom_emoji_id field instead.
    text = text.replace(/<tg-emoji\s+emoji-id=["'](\d+)["'][^>]*>([\s\S]*?)<\/tg-emoji>/gi, (full, id) => {
      if (!customId && isValidCustomEmojiId(id)) customId = String(id);
      return "";
    });

    text = text.replace(/\{emoji:([A-Z_]+)\}/gi, (full, key) => {
      if (!customId) customId = getCustomEmojiId(key) || null;
      return "";
    });

    // Match each literal Unicode emoji to its own custom ID first.
    for (const [key, emoji] of known) {
      if (text.includes(emoji)) {
        if (!customId) customId = getCustomEmojiId(key);
        text = text.split(emoji).join("");
      }
    }

    // Keep normal Unicode emojis. Telegram inline buttons support regular emoji
    // natively; only mapped/custom emojis are converted to icon_custom_emoji_id.
    text = text.replace(/^[\s]+|[\s]+$/g, "");
    out.text = text;
    // Consistent button colors: wallet/confirm green, cancel/back red;
    // product/service buttons use Telegram's blue primary style.
    const label = text.trim().toLowerCase();
    const cb = String(out.callback_data || "");
    if (out.style !== "danger" && (cb.startsWith("svc_") || cb.startsWith("shop_") || cb.startsWith("pkg_") ||
        cb.startsWith("ff_sub:") || cb.endsWith("_buy"))) {
      out.style = "primary";
    }
    if (label === "wallet" || label.startsWith("wallet ") || out.callback_data === "menu_wallet") {
      out.style = "success";
    } else if (label.includes("cancel") || label === "back" || label.startsWith("back ")) {
      out.style = "danger";
    } else if (label.includes("confirm")) {
      out.style = "success";
    }
    if (customId) out.icon_custom_emoji_id = String(customId);
    return out;
  };

  const result = { ...markup };
  if (Array.isArray(result.inline_keyboard)) {
    result.inline_keyboard = result.inline_keyboard.map(row =>
      Array.isArray(row) ? row.map(processButton) : row
    );
  }
  if (Array.isArray(result.keyboard)) {
    result.keyboard = result.keyboard.map(row =>
      Array.isArray(row) ? row.map(processButton) : row
    );
  }
  return result;
}

// We'll use a function to wrap emoji text with custom emoji entities.
// In the send functions, we'll parse the text and add entities.

// --------------------------------------------
// Fixed selling prices (ETB)
// Firestore overrides take precedence over these defaults.
// --------------------------------------------
const FIXED_STARS_PRICES = {
  50: 250, 100: 400, 250: 900, 350: 1300, 500: 1700,
  750: 2550, 1000: 3500, 1500: 4800, 2500: 7900,
};
const FIXED_FF_DIAMOND_PRICES = {
  "110": 210, "231": 400, "583": 1000, "1188": 1900, "2420": 3850,
};
const FIXED_FF_LEVELUP_PRICES = {
  "Level 6": 80, "Level 10": 115, "Level 15": 120,
  "Level 20": 125, "Level 25": 130, "Level 30": 175,
};
const FIXED_FF_MEMBERSHIP_PRICES = {
  "Weekly": 550, "Monthly": 2400, "Booyah Pass": 750,
};
function getFixedStarsPrice(name) {
  const parsed = parse_telegram_name(name);
  return parsed && parsed[0] === "stars" ? (FIXED_STARS_PRICES[parsed[1]] ?? null) : null;
}
function getFixedFFPrice(category, cleanedName) {
  const n = String(cleanedName || "").trim();
  if (category === "diamonds") return FIXED_FF_DIAMOND_PRICES[n] ?? null;
  if (category === "levelup") {
    const m = n.match(/level\s*(\d+)/i);
    return m ? (FIXED_FF_LEVELUP_PRICES[`Level ${m[1]}`] ?? null) : null;
  }
  if (category === "membership") {
    const l = n.toLowerCase();
    if (l === "weekly") return FIXED_FF_MEMBERSHIP_PRICES.Weekly;
    if (l === "monthly") return FIXED_FF_MEMBERSHIP_PRICES.Monthly;
    if (l.includes("booyah")) return FIXED_FF_MEMBERSHIP_PRICES["Booyah Pass"];
  }
  return null;
}

// --------------------------------------------
// Payment Methods (UPDATED)
// --------------------------------------------
const PAYMENT_METHODS = {
  tikur_pay: { label: "Tikur Pay Secure Checkout", verify: true },
  telebirr: { label: "Telebirr", account: "0973669620", name: "Yabsira Yosef Mulu", verify: true },
  cbe: { label: "CBE", account: "1000773797734", name: "Yabsira Yosef Mulu", verify: true },
};

const DEPOSIT_METHODS = ['telebirr', 'cbe'];
const ORDER_PAYMENT_METHODS = ['tikur_pay'];

// Virtual 1‑month Premium
const PREMIUM_1MONTH = {
  id: 'premium_1month',
  name: '1 Month Premium',
  display_name: '1 Month Premium',
  price: 800,
  is_virtual: true,
};

// Fixed Telegram Premium selling prices.
// 1 month is manual/admin; 3, 6 and 12 months are delivered automatically by G2Bulk.
const TELEGRAM_PREMIUM_PRICES = {
  1: 800,
  3: 2900,
  6: 3900,
  12: 6300,
};

// --------------------------------------------
// Helper functions (unchanged)
// --------------------------------------------
// ===================================================================
// PRODUCT CONTROL: admin price + on/off switch for every product
// ===================================================================
const PC_SERVICES = [
  { key: "freefire", label: "Free Fire", icon: "{emoji:FREE_FIRE}" },
  { key: "pubg", label: "PUBG Mobile", icon: "{emoji:PUBG}" },
  { key: "tg_stars", label: "Telegram Stars", icon: "{emoji:STARS}" },
  { key: "tg_premium", label: "Telegram Premium", icon: "{emoji:PREMIUM}" },
  { key: "gemini", label: "Gemini Plus", icon: "{emoji:GEMINI}" },
  { key: "claude", label: "Claude API", icon: "{emoji:CLAUDE}" },
  { key: "capcut", label: "CapCut Pro", icon: "{emoji:CAPCUT}" },
  { key: "amazon_prime", label: "Amazon Prime", icon: "{emoji:AMAZON_PRIME}" },
  { key: "nordvpn", label: "NordVPN", icon: "{emoji:NORDVPN}" },
  { key: "notion", label: "Notion", icon: "{emoji:NOTION}" },
  { key: "spotify", label: "Spotify", icon: "{emoji:SPOTIFY}" },
  { key: "canva", label: "Canva", icon: "{emoji:CANVA}" },
  { key: "linkedin", label: "LinkedIn", icon: "{emoji:LINKEDIN}" },
  { key: "adobe", label: "Adobe", icon: "{emoji:ADOBE}" },
  { key: "duolingo", label: "Super Duolingo", icon: "{emoji:DUOLINGO}" },
  { key: "muse", label: "Muse AI", icon: "{emoji:MUSE}" },
  { key: "chatgpt", label: "ChatGPT", icon: "{emoji:CHATGPT}" },
  { key: "grok", label: "Grok", icon: "{emoji:GROK}" },
  { key: "tiktok", label: "TikTok Coin", icon: "{emoji:TIKTOK}" },
];
// Services that sell exactly one product: the item switch and the service switch are the same switch.
const PC_SINGLE_SERVICES = new Set(["amazon_prime", "nordvpn", "notion", "spotify", "linkedin", "adobe"]);

let disabledProducts = new Set(); // keys switched off by the admin (loaded from Firestore)
function isProductDisabled(key) { return disabledProducts.has(String(key)); }
function isServiceDisabled(svc) { return disabledProducts.has(`svc:${svc}`); }

// Which service a shop callback belongs to (null = not a product button).
function serviceForCallback(data) {
  const d = String(data || "");
  if (d === "svc_telegram_stars") return "tg_stars";
  if (d === "svc_telegram_premium") return "tg_premium";
  if (d === "shop_tiktok") return "tiktok";
  if (d === "shop_gemini" || d === "gemini_buy" || d.startsWith("gemini_plan:")) return "gemini";
  if (d === "shop_capcut" || d === "capcut_buy" || d.startsWith("capcut_plan:")) return "capcut";
  if (d === "shop_freefire" || d.startsWith("ff_sub:")) return "freefire";
  if (d === "shop_pubg" || d.startsWith("pubg_sub:")) return "pubg";
  if (d === "shop_claude" || d === "claude_buy" || d.startsWith("claude_plan:")) return "claude";
  if (d.startsWith("shop_qamify:") || d.startsWith("qamify_buy:") || d.startsWith("qamify_plan:")) return d.split(":")[1];
  return null;
}

function filterShopKeyboard(kb) {
  const rows = [];
  for (const row of kb.inline_keyboard) {
    const kept = row.filter(btn => {
      const svc = serviceForCallback(btn.callback_data);
      return !(svc && isServiceDisabled(svc));
    });
    if (kept.length) rows.push(kept);
  }
  return { ...kb, inline_keyboard: rows };
}
function get_shop_keyboard() { return filterShopKeyboard(_get_shop_keyboard_raw()); }
function get_telegram_shop_keyboard() { return filterShopKeyboard(_get_telegram_shop_keyboard_raw()); }

// "450", "1,200", "1.5k", "450 ETB" -> number, otherwise null
function parsePriceInput(text) {
  const clean = String(text || "").trim().toLowerCase().replace(/,/g, "").replace(/etb|birr/g, "").trim();
  const m = clean.match(/^(\d+(?:\.\d+)?)(k)?$/);
  if (!m) return null;
  const v = parseFloat(m[1]) * (m[2] ? 1000 : 1);
  if (!Number.isFinite(v) || v < 0 || v > 10000000) return null;
  return Math.round(v * 100) / 100;
}

function api_price_to_birr(api_price, markup_amount = 0.0, is_telegram = false) {
  return is_telegram ? api_price * 1.0 + markup_amount : api_price * EXCHANGE_RATE + markup_amount;
}

function parse_amount(s) {
  if (!s || typeof s !== "string") return null;
  const clean = s.trim().toLowerCase().replace(/,/g, "");
  if (clean.endsWith("k")) {
    const val = parseFloat(clean.slice(0, -1));
    return isNaN(val) ? null : Math.floor(val * 1000);
  }
  if (clean.endsWith("m")) {
    const val = parseFloat(clean.slice(0, -1));
    return isNaN(val) ? null : Math.floor(val * 1000000);
  }
  if (clean.endsWith("b")) {
    const val = parseFloat(clean.slice(0, -1));
    return isNaN(val) ? null : Math.floor(val * 1000000000);
  }
  const val = parseFloat(clean);
  return isNaN(val) ? null : Math.floor(val);
}

function parse_telegram_name(name) {
  if (!name || typeof name !== "string") return null;
  const s = name.toLowerCase().trim();
  const starsMatch = s.match(/(\S+)\s*stars?/);
  if (starsMatch) {
    const amount = parse_amount(starsMatch[1]);
    if (amount !== null) return ["stars", amount];
  }
  const premiumMatch = s.match(/(\S+)\s*(?:months?|month|year|yr)\s*premium/);
  if (premiumMatch) {
    let amount = parse_amount(premiumMatch[1]);
    if (amount !== null) {
      if (s.includes("year") || s.includes("yr")) amount *= 12;
      return ["premium", amount];
    }
  }
  return null;
}

function format_telegram_display(name, birr_price) {
  const parsed = parse_telegram_name(name);
  if (parsed) {
    const [type, amount] = parsed;
    if (type === "stars") return `${amount} stars - ${Math.floor(birr_price)}ETB`;
    if (type === "premium") return `${amount} Months - ${Math.floor(birr_price)}ETB`;
  }
  return `${name} - ${Math.floor(birr_price)}ETB`;
}

function get_clean_telegram_name(name) {
  const parsed = parse_telegram_name(name);
  if (parsed) {
    const [type, amount] = parsed;
    if (type === "stars") return `${amount} stars`;
    if (type === "premium") return `${amount} Months`;
  }
  return name;
}

function clean_freefire_package_name(rawName) {
  if (!rawName) return 'Package';
  let cleaned = String(rawName);
  cleaned = cleaned.replace(/\s*[-–]\s*[\d.]+(\s*\$)?/gi, '');
  cleaned = cleaned.replace(/\s*\([\d.]+\s*\$\)/gi, '');
  cleaned = cleaned.trim();

  const lower = cleaned.toLowerCase();
  if (lower.includes('diamond') || /^\d+[km]?$/i.test(cleaned)) {
    const numMatch = cleaned.match(/([\d.]+\s*[km]?)/i);
    if (numMatch) return numMatch[1].replace(/\s+/g, '').toUpperCase();
    return cleaned.replace(/\s*diamonds?/ig, '').trim();
  }
  const levelMatch = lower.match(/level\s*(\d+)/);
  if (levelMatch) return `Level ${levelMatch[1]}`;
  if (lower.includes('weekly membership')) return 'Weekly';
  if (lower.includes('monthly membership')) return 'Monthly';
  if (lower.includes('membership')) {
    const durationMatch = lower.match(/(\d+)\s*(week|month|year|day)/);
    if (durationMatch) {
      const num = durationMatch[1];
      const unit = durationMatch[2];
      let displayUnit = unit.charAt(0).toUpperCase() + unit.slice(1);
      if (parseInt(num) > 1) displayUnit += 's';
      return `${num} ${displayUnit}`;
    }
    return 'Membership';
  }
  const anyNum = cleaned.match(/([\d.]+\s*[km]?)/i);
  if (anyNum && !lower.includes('level') && !lower.includes('pass') && !lower.includes('booyah')) {
    return anyNum[1].replace(/\s+/g, '').toUpperCase();
  }
  return cleaned;
}

function numeric_package_value(name) {
  if (!name) return Number.POSITIVE_INFINITY;
  const match = String(name).replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*([kmb])?/i);
  if (!match) return Number.POSITIVE_INFINITY;
  const value = parseFloat(match[1]);
  const suffix = (match[2] || '').toLowerCase();
  return value * (suffix === 'k' ? 1000 : suffix === 'm' ? 1000000 : suffix === 'b' ? 1000000000 : 1);
}

function sort_telegram_packages(packages) {
  return [...packages].sort((a, b) => {
    const aName = a.display_name || a.name || a.title || a.catalogue_name || '';
    const bName = b.display_name || b.name || b.title || b.catalogue_name || '';
    const av = numeric_package_value(aName);
    const bv = numeric_package_value(bName);
    if (av !== bv) return av - bv;
    const ap = parseFloat(a._override_price ?? a.unit_price ?? a.price ?? a.amount ?? 0);
    const bp = parseFloat(b._override_price ?? b.unit_price ?? b.price ?? b.amount ?? 0);
    return ap - bp;
  });
}

function format_deposit_id(dep_id) {
  const num = parseInt(dep_id, 10);
  return `EX${num + 100}`;
}

function format_withdrawal_id(wth_id) {
  const str = String(wth_id);
  if (str.startsWith("WTH-")) return str;
  if (/^\d+$/.test(str)) return `EX${parseInt(str, 10) + 200}`;
  return str;
}

function parse_formatted_id(formatted, type) {
  if (!formatted) return null;
  const match = formatted.trim().toUpperCase().match(/^EX(\d+)$/);
  if (!match) return null;
  const num = parseInt(match[1], 10);
  if (type === "deposit") return String(num - 100);
  if (type === "withdrawal") return String(num - 200);
  if (num >= 101 && num <= 199) return String(num - 100);
  if (num >= 201 && num <= 299) return String(num - 200);
  return null;
}

// --------------------------------------------
// Inline keyboards (updated with custom emoji base characters)
// --------------------------------------------
function get_main_keyboard() {
  return {
    inline_keyboard: [
      [
        { text: `${getBaseEmoji('SHOP')} Shop`.trim(), callback_data: "menu_shop", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('PROFILE')} My Profile`.trim(), callback_data: "menu_profile" },
        { text: `${getBaseEmoji('ORDERS')} My Orders`.trim(), callback_data: "menu_orders" },
      ],
      [
        { text: `${getBaseEmoji('SUPPORT')} Support`.trim(), callback_data: "menu_support", style: "primary" },
        { text: `${getBaseEmoji('PENDING_PAYMENT')} Pending Payment`.trim(), callback_data: "menu_pending_payments", style: "primary" },
      ],
      [
        { text: "Watch tutorial", url: TUTORIAL_LINK, style: "primary", icon_custom_emoji_id: "5775981206319402773" },
        { text: "Refer & Earn", callback_data: "profile_referral", style: "success", icon_custom_emoji_id: "5298769378630706477" },
      ],
      [
        { text: "Bot Logs", url: BOT_LOGS_LINK, icon_custom_emoji_id: "5251662946127336150" },
      ],
      [
        { text: "Channel", url: CHANNEL_LINK, style: "primary", icon_custom_emoji_id: "5458603970916270333" },
      ],
    ],
  };
}

function get_profile_keyboard() {
  return {
    inline_keyboard: [
      [
        { text: `${getBaseEmoji('BACK')} Back to Main`, callback_data: "back_to_main" },
      ],
    ],
  };
}

function _get_shop_keyboard_raw() {
  return {
    inline_keyboard: [
      [
        { text: `${getBaseEmoji('STARS')} Telegram Stars`, callback_data: "svc_telegram_stars", style: "primary" },
        { text: `${getBaseEmoji('PREMIUM')} Telegram Premium`, callback_data: "svc_telegram_premium", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('TIKTOK')} TikTok Coin`, callback_data: "shop_tiktok", style: "primary" },
        { text: `${getBaseEmoji('GEMINI')} Gemini Plus`, callback_data: "shop_gemini", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('CAPCUT')} CapCut`, callback_data: "shop_capcut", style: "primary" },
        { text: `${getBaseEmoji('FREE_FIRE')} Free Fire`, callback_data: "shop_freefire", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('PUBG')} PUBG Mobile`, callback_data: "shop_pubg", style: "primary" },
        { text: "🧠 Claude API", callback_data: "shop_claude", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('AMAZON_PRIME')} Amazon Prime`, callback_data: "shop_qamify:amazon_prime", style: "primary" },
        { text: `${getBaseEmoji('NORDVPN')} NordVPN`, callback_data: "shop_qamify:nordvpn", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('NOTION')} Notion`, callback_data: "shop_qamify:notion", style: "primary" },
        { text: `${getBaseEmoji('SPOTIFY')} Spotify`, callback_data: "shop_qamify:spotify", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('CANVA')} Canva`.trim(), callback_data: "shop_qamify:canva", style: "primary" },
        { text: `${getBaseEmoji('LINKEDIN')} LinkedIn`.trim(), callback_data: "shop_qamify:linkedin", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('ADOBE')} Adobe`.trim(), callback_data: "shop_qamify:adobe", style: "primary" },
        { text: `${getBaseEmoji('DUOLINGO')} Super Duolingo`.trim(), callback_data: "shop_qamify:duolingo", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('MUSE')} Muse AI`.trim(), callback_data: "shop_qamify:muse", style: "primary" },
        { text: `${getBaseEmoji('CHATGPT')} ChatGPT`.trim(), callback_data: "shop_qamify:chatgpt", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('GROK')} Grok`.trim(), callback_data: "shop_qamify:grok", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('BACK')} Back to Main`, callback_data: "back_to_main" },
      ],
    ],
  };
}

// --------------------------------------------
// PUBG Mobile categories + Buy Again helpers
// --------------------------------------------
function pubg_category_of(rawName) {
  const n = String(rawName || "").toLowerCase().replace(/\(discounted\)/g, "").replace(/\s+/g, " ").trim();
  if (/prime[\s_-]*(\+|plus)/.test(n)) return "primeplus"; // must be checked before plain "prime"
  if (/prime/.test(n)) return "prime";
  if (/elite|royale|royal[\s_-]*pass|\brp\b/.test(n)) return "elite";
  if (/wow/.test(n)) return "wow";
  if (/pack|bundle|crate/.test(n)) return "packs";
  if (/\buc\b|\d\s*uc\b/.test(n)) return "uc";
  // Plain numeric names ("60", "325", "8100", "660+60") are UC amounts from G2Bulk
  if (/^\s*\d[\d,.\s+()a-z-]*$/i.test(n) && !/[a-z]{3,}/i.test(n)) return "uc";
  return "others";
}

function pubg_display_name(rawName, category) {
  const name = String(rawName || "").trim();
  if (category === "uc" && /^[\d.,\s]+$/.test(name)) return `${name} UC`;
  return name;
}

// PUBG selling price: API price (USD) x exchange rate, plus the game's markup as a PERCENTAGE
// (that is how the admin panel labels it). A per-package price override always wins over this.
function pubg_price_birr(apiPriceUsd, markupPercent) {
  const pct = Number(markupPercent);
  return Math.ceil((Number(apiPriceUsd) || 0) * EXCHANGE_RATE * (1 + (Number.isFinite(pct) ? pct : 0) / 100));
}

function get_pubg_sub_keyboard(counts = {}) {
  const btns = PUBG_CATEGORIES
    .filter(c => counts[c.key] > 0)
    .map(c => ({ text: `${c.icon} ${c.label}`, callback_data: `pubg_sub:${c.key}`, style: "primary" }));
  const rows = [];
  for (let i = 0; i < btns.length; i += 2) rows.push(btns.slice(i, i + 2)); // 2 per row
  rows.push([{ text: `${getBaseEmoji('BACK')} Back to Shop`, callback_data: "shop_back" }]);
  return { inline_keyboard: rows };
}

// ------------------------------------------------------------------
// My Orders: filter tabs (Open / Done / Cancelled), pagination, order details
// ------------------------------------------------------------------
const ORDER_FILTERS = {
  open: { label: "Open", statuses: ["pending_payment", "processing", "pending"] },
  done: { label: "Done", statuses: ["completed", "delivered", "success"] },
  cancelled: { label: "Cancelled", statuses: ["cancelled", "canceled", "rejected", "failed", "expired"] },
};
const ORDERS_PAGE_SIZE = 5;
const escOrd = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function orderStatusLabel(status) {
  const t = String(status || "").replace(/_/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Unknown";
}

async function build_orders_view(db, userId, filter = "open", page = 1) {
  if (!ORDER_FILTERS[filter]) filter = "open";
  const all = await db.get_user_orders(userId, 200);
  const list = all.filter(o => ORDER_FILTERS[filter].statuses.includes(String(o.status || "").toLowerCase()));
  const totalPages = Math.max(1, Math.ceil(list.length / ORDERS_PAGE_SIZE));
  page = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const slice = list.slice((page - 1) * ORDERS_PAGE_SIZE, page * ORDERS_PAGE_SIZE);

  let text = `{emoji:ORDERS} <b>My Orders — ${ORDER_FILTERS[filter].label}</b>\n` +
    `<i>Page ${page}/${totalPages} · ${list.length} total</i>\n\n`;
  if (!slice.length) text += `No ${ORDER_FILTERS[filter].label.toLowerCase()} orders.`;
  for (const o of slice) {
    text += `{emoji:${productEmojiKey(o.game)}} <b>#${escOrd(o.order_id)}</b> — ${escOrd(o.package_name || o.game)} · ${Math.floor(Number(o.charged_price) || 0)} ETB · <i>${escOrd((o.created_at || "").slice(0, 10))}</i>\n`;
  }

  const rows = [
    Object.keys(ORDER_FILTERS).map(k => ({
      text: `${k === filter ? "• " : ""}${ORDER_FILTERS[k].label}`,
      callback_data: `ord_list:${k}:1`,
      style: k === "cancelled" ? "danger" : "primary",
    })),
  ];
  for (const o of slice) {
    rows.push([{ text: `#${o.order_id} details`, callback_data: `ord_detail:${o.order_id}:${filter}:${page}` }]);
  }
  if (totalPages > 1) {
    const nav = [];
    if (page > 1) nav.push({ text: "‹ Prev", callback_data: `ord_list:${filter}:${page - 1}` });
    if (page < totalPages) nav.push({ text: "Next ›", callback_data: `ord_list:${filter}:${page + 1}` });
    rows.push(nav);
  }
  rows.push([{ text: "🔄 Refresh", callback_data: `ord_list:${filter}:${page}`, style: "primary" }]);
  rows.push([{ text: `{emoji:BACK} Back`, callback_data: "back_to_main", style: "primary" }]);
  return { text, markup: { inline_keyboard: rows } };
}

async function build_order_detail_view(db, userId, orderId, filter = "open", page = 1) {
  const order = await db.get_order_by_id(orderId).catch(() => null);
  if (!order || String(order.telegram_id) !== String(userId)) return null;
  let text = `{emoji:ORDERS} <b>Order #${escOrd(order.order_id)}</b>\n\n` +
    `{emoji:${productEmojiKey(order.game)}} <b>Product:</b> ${escOrd(order.game)}\n` +
    `{emoji:GIFT_RED} <b>Package:</b> ${escOrd(order.package_name)}\n` +
    `{emoji:MONEY} <b>Amount:</b> ${Math.floor(Number(order.charged_price) || 0)} ETB\n` +
    `{emoji:STATUS} <b>Status:</b> ${escOrd(orderStatusLabel(order.status))}\n` +
    `{emoji:CALENDAR} <b>Date:</b> ${formatReceiptDate(order.created_at)}`;
  if (order.reference) text += `\n{emoji:PAY} <b>Reference:</b> <code>${escOrd(order.reference)}</code>`;
  const rows = [];
  if (ORDER_FILTERS.done.statuses.includes(String(order.status || "").toLowerCase())) {
    rows.push([{ text: `{emoji:ORDERS} Get proof`, callback_data: `order_proof:${order.order_id}`, style: "primary" }]);
  }
  rows.push([{ text: `{emoji:BACK} Back to list`, callback_data: `ord_list:${filter}:${page}`, style: "primary" }]);
  return { text, markup: { inline_keyboard: rows } };
}

// Success-screen keyboard: "Buy Again" on top, then the normal main menu.
function get_post_order_keyboard(orderId) {
  return {
    inline_keyboard: [
      [{ text: `{emoji:ORDERS} Get proof`, callback_data: `order_proof:${orderId}` }],
      [{ text: `{emoji:BTN_BUY_AGAIN} Buy same again`, callback_data: `buy_again:${orderId}`, style: "primary" }],
      [
        { text: `{emoji:ORDERS} My Orders`, callback_data: `done_orders` , style: "primary" },
        { text: `{emoji:BTN_MAIN} Main`, callback_data: `done_main`, style: "primary" },
      ],
    ],
  };
}

// Renders the "Proof of purchase" card as a PNG (needs: npm i sharp). Returns null if sharp is unavailable.
async function generateProofImage(order) {
  let sharp;
  try { sharp = require("sharp"); } catch (_) { return null; }
  const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const clip = (value, max = 42) => {
    const t = String(value ?? "-").trim() || "-";
    return t.length > max ? `${t.slice(0, max - 1)}…` : t;
  };
  const amount = `${Math.floor(Number(order.verified_amount ?? order.charged_price) || 0).toLocaleString("en-US")} ETB`;
  const paidWith = order.tikur_pay_bank || order.tikur_pay_bank_name || "Not reported by TikurPay";
  const rows = [
    ["ORDER", order.order_id || "-"],
    ["PRODUCT", order.game || "-"],
    ["PACKAGE", order.package_name || "-"],
    ["PAID WITH", paidWith],
  ];
  const payer = order.tikur_pay_payer;
  if (payer) rows.push(["PAYER", payer]);
  const transaction = order.tikur_pay_verification_id || order.reference;
  if (transaction) rows.push(["TRANSACTION", transaction]);
  rows.push(["DATE", formatReceiptDate(order.tikur_pay_verified_at || order.verified_at || order.completed_at || order.created_at)]);

  const W = 900, headerH = 250, rowH = 78, bottomH = 112, H = headerH + rows.length * rowH + bottomH;
  let y = headerH + 12;
  const rowSvg = rows.map(([key, value]) => {
    const display = clip(value, key === "TRANSACTION" ? 34 : 42);
    const out = `<text x="72" y="${y}" font-size="21" font-weight="600" fill="#98A2B3" letter-spacing="2.5">${esc(key)}</text>` +
      `<text x="72" y="${y + 39}" font-size="31" font-weight="700" fill="#F4F7FB">${esc(display)}</text>` +
      `<line x1="72" y1="${y + 56}" x2="${W - 72}" y2="${y + 56}" stroke="#263244" stroke-width="1.5"/>`;
    y += rowH;
    return out;
  }).join("");
  const orderNo = esc(clip(order.order_id || "YAB TOPUP", 24));
  const status = "PAID";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif">
  <defs><linearGradient id="head" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#075B45"/><stop offset="100%" stop-color="#101827"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="#080D16"/>
  <rect x="0" y="0" width="${W}" height="250" fill="url(#head)"/>
  <text x="72" y="55" font-size="24" fill="#B7E7D5">${orderNo}</text>
  <text x="${W/2}" y="88" font-size="23" font-weight="600" fill="#B7E7D5" text-anchor="middle" letter-spacing="4">YAB TOPUPP</text>
  <text x="${W/2}" y="142" font-size="42" font-weight="700" fill="#FFFFFF" text-anchor="middle">Payment confirmed</text>
  <text x="${W/2}" y="211" font-size="58" font-weight="800" fill="#FFFFFF" text-anchor="middle">${esc(amount)}</text>
  ${rowSvg}
  <rect x="${W/2-112}" y="${y+7}" width="224" height="54" rx="27" fill="#075B45"/>
  <circle cx="${W/2-78}" cy="${y+34}" r="8" fill="#42E0A4"/>
  <text x="${W/2+8}" y="${y+43}" font-size="25" font-weight="700" fill="#D8FFF0" text-anchor="middle">${status}</text>
  <text x="${W/2}" y="${H-18}" font-size="18" fill="#7F8A9B" text-anchor="middle">Thank you for your purchase</text>
  </svg>`;
  return await sharp(Buffer.from(svg)).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}

// "19 Nov 2026 · 8:21 PM EAT"
function formatReceiptDate(date = new Date()) {
  const d = new Date(date);
  const day = d.toLocaleString("en-GB", { timeZone: "Africa/Addis_Ababa", day: "2-digit", month: "short", year: "numeric" });
  const time = d.toLocaleString("en-US", { timeZone: "Africa/Addis_Ababa", hour: "numeric", minute: "2-digit", hour12: true });
  return `${day} · ${time} EAT`;
}

function make_buy_again_snapshot(userId, data) {
  const out = {};
  for (const k of BUY_AGAIN_FIELDS) {
    if (data && data[k] !== undefined && data[k] !== null) out[k] = data[k];
  }
  // JSON round-trip drops anything Firestore would reject (undefined, functions).
  return { user_id: String(userId), saved_at: Date.now(), data: JSON.parse(JSON.stringify(out)) };
}

// Starting a new product selection must never inherit leftovers from a previous one
// (a stale Qamify ID or pending order would otherwise be reused for the wrong product).
function reset_product_selection(session) {
  for (const k of [
    "qamify_key", "qamify_product_id", "qamify_idempotency_key", "server_id", "server_name", "charname",
    "player_id", "nickname", "pending_order_id", "out_of_stock", "tikur_payment_number", "pay_method",
    "telegram_kind", "_premium_months", "product_link",
  ]) delete session.data[k];
}

function _get_telegram_shop_keyboard_raw() {
  return {
    inline_keyboard: [
      [
        { text: `${getBaseEmoji('STARS')} Telegram Stars`, callback_data: "svc_telegram_stars", style: "primary" },
        { text: `${getBaseEmoji('PREMIUM')} Telegram Premium`, callback_data: "svc_telegram_premium", style: "primary" },
      ],
      [
        { text: `${getBaseEmoji('BACK')} Back to Shop`, callback_data: "shop_back" },
      ],
    ],
  };
}

function get_wallet_keyboard() {
  const depositButtons = DEPOSIT_METHODS.map(m => ({
    text: `${getBaseEmoji(m.toUpperCase())} ${PAYMENT_METHODS[m].label}`,
    callback_data: `dep_method:${m}`,
  }));
  const rows = [];
  for (let i = 0; i < depositButtons.length; i += 2) {
    rows.push(depositButtons.slice(i, i + 2));
  }
  rows.push([{ text: `${getBaseEmoji('BACK')} Back to Main`, callback_data: "back_to_main" }]);
  return { inline_keyboard: rows };
}

function get_order_payment_keyboard(isAdmin = false) {
  const methods = isAdmin ? [...ORDER_PAYMENT_METHODS, "wallet"] : ORDER_PAYMENT_METHODS;
  const buttons = methods.map(m => ({
    text: m === "wallet" ? `${getBaseEmoji("WALLET")} Admin Wallet` : `${getBaseEmoji(m.toUpperCase())} ${PAYMENT_METHODS[m].label}`,
    callback_data: `pay_method:${m}`,
    style: m === "wallet" ? "success" : "primary",
  }));
  const rows = [];
  for (let i = 0; i < buttons.length; i += 2) rows.push(buttons.slice(i, i + 2));
  rows.push([{ text: `${getBaseEmoji('CANCEL')} Cancel`, callback_data: "order_cancel", style: "danger" }]);
  return { inline_keyboard: rows };
}

function get_deposit_keyboard() {
  const buttons = DEPOSIT_METHODS.map(m => ({
    text: `${getBaseEmoji(m.toUpperCase())} ${PAYMENT_METHODS[m].label}`,
    callback_data: `dep_method:${m}`,
  }));
  const rows = [];
  for (let i = 0; i < buttons.length; i += 2) {
    rows.push(buttons.slice(i, i + 2));
  }
  rows.push([{ text: `${getBaseEmoji('CANCEL')} Cancel`, callback_data: "cancel_action", style: "danger" }]);
  return { inline_keyboard: rows };
}

function get_confirmation_keyboard() {
  return {
    inline_keyboard: [
      [
        { text: `${getBaseEmoji('CONFIRM')} Confirm Order`, callback_data: "order_confirm", style: "success" },
      ],
      [
        { text: `${getBaseEmoji('BACK')} Back`, callback_data: "order_back", style: "danger" },
      ],
    ],
  };
}

function get_support_keyboard() {
  return {
    inline_keyboard: [
      [
        { text: "Chat with Admin", url: `https://t.me/${ADMIN_USERNAME.replace("@", "")}` },
      ],
      [
        { text: `${getBaseEmoji('BACK')} Back to Main`, callback_data: "back_to_main", style: "danger" },
      ],
    ],
  };
}

function get_freefire_sub_keyboard() {
  return {
    inline_keyboard: [
      [{ text: `${getBaseEmoji('FF_DIAMONDS')} Diamonds`, callback_data: "ff_sub:diamonds", style: "primary" }],
      [{ text: `${getBaseEmoji('FF_MEMBERSHIP')} Membership`, callback_data: "ff_sub:membership", style: "primary" }],
      [{ text: `${getBaseEmoji('FF_LEVELUP')} Level Up Pass`, callback_data: "ff_sub:levelup", style: "primary" }],
      [{ text: `${getBaseEmoji('BACK')} Back to Shop`, callback_data: "shop_back" }],
    ],
  };
}

// Admin keyboards (unchanged, will also inherit custom emojis)
function get_admin_keyboard() {
  return {
    inline_keyboard: [
      [{ text: "📊 Dashboard", callback_data: "admin_dashboard" }],
      [{ text: "🛍 Product Control", callback_data: "admin_pc" }],
      [
        { text: "🎟️ Promo Codes", callback_data: "admin_promo" },
        { text: "👥 Users", callback_data: "admin_user_manage" },
      ],
      [{ text: "🏆 Top Inviters", callback_data: "admin_top_inviters" }],
      [{ text: "Verified Transactions", callback_data: "admin_verified_txns" }],
      [{ text: "Settings / Markup", callback_data: "admin_settings" }],
      [{ text: "Close", callback_data: "admin_close" }],
    ],
  };
}

function get_admin_promo_keyboard() {
  return {
    inline_keyboard: [
      [
        { text: "Create Code", callback_data: "admin_promo_create" },
        { text: "📋 List Codes", callback_data: "admin_promo_list" },
      ],
      [{ text: "Delete Code", callback_data: "admin_promo_delete" }],
      [{ text: "🔙 Back", callback_data: "admin_back" }],
    ],
  };
}

function get_admin_settings_keyboard() {
  return {
    inline_keyboard: [
      [
        { text: "Game Prices", callback_data: "admin_game_products" },
        { text: "Telegram Prices", callback_data: "admin_set_product_price" },
      ],
      [
        { text: "Set Stars Markup", callback_data: "admin_stars_markup" },
        { text: "Set Premium Markup", callback_data: "admin_premium_markup" },
      ],
      [
        { text: "Toggle Maintenance", callback_data: "admin_toggle_maintenance" },
        { text: "Toggle Reports", callback_data: "admin_toggle_reports" },
      ],
      [{ text: "🔙 Back", callback_data: "admin_back" }],
    ],
  };
}

function get_user_manage_keyboard() {
  return {
    inline_keyboard: [
      [
        { text: "Broadcast", callback_data: "admin_broadcast" },
        { text: "Referral Lookup", callback_data: "admin_referral" },
      ],
      [{ text: "🏆 Top Inviters", callback_data: "admin_top_inviters" }],
      [
        { text: "Ban User", callback_data: "admin_ban" },
        { text: "Unban User", callback_data: "admin_unban" },
      ],
      [
        { text: "Search by ID", callback_data: "admin_search_by_id" },
      ],
      [{ text: "🔙 Back", callback_data: "admin_back" }],
    ],
  };
}

function get_search_by_id_keyboard() {
  return {
    inline_keyboard: [
      [{ text: "Search Order", callback_data: "admin_search_id:order" }],
      [{ text: "Search Deposit", callback_data: "admin_search_id:deposit" }],
      [
        { text: "Search Withdrawal", callback_data: "admin_search_id:withdrawal" },
      ],
      [{ text: "🔙 Back", callback_data: "admin_user_manage" }],
    ],
  };
}

// --------------------------------------------
// State Constants
// --------------------------------------------
const STATE_NONE = "none";
const STATE_SELECT_PKG = "select_pkg";
const STATE_ENTER_UID = "enter_uid";
const STATE_CONFIRM = "confirm";
const STATE_PAYMENT_METHOD = "pay_method";
const STATE_PAYMENT_TXN_ID = "pay_txn_id";
const STATE_PAYMENT_CBE_SUFFIX = "pay_cbe_suffix";
const STATE_DEPOSIT_AMOUNT = "dep_amount";
const STATE_DEPOSIT_TRANSACTION_ID = "dep_txn_id";
const STATE_DEPOSIT_CBE_SUFFIX = "dep_cbe_suffix";
const STATE_PROFILE_REDEEM = "profile_redeem";
const STATE_REFERRAL_WITHDRAW_ACCOUNT = "referral_withdraw_account";
const STATE_ADMIN_MAIN = "admin_main";
const STATE_ADMIN_CREATE_CODE = "admin_create_code";
const STATE_ADMIN_DELETE_CODE = "admin_delete_code";
const STATE_ADMIN_BROADCAST = "admin_broadcast";
const STATE_ADMIN_REFERRAL_INPUT = "admin_refer_input";
const STATE_ADMIN_BAN = "admin_ban";
const STATE_ADMIN_UNBAN = "admin_unban";
const STATE_ADMIN_SETBALANCE = "admin_setbalance";
const STATE_ADMIN_SEARCH_BY_ID = "admin_search_by_id";
const STATE_ADMIN_GAME_MARKUP = "admin_game_markup";
const STATE_ADMIN_GAME_PRICE_INPUT = "admin_game_price_input";
const STATE_ADMIN_GLOBAL_MARKUP = "admin_global_markup";
const STATE_ADMIN_SET_PRICE_INPUT = "admin_set_price_input";
const STATE_ADMIN_STARS_MARKUP = "admin_stars_markup";
const STATE_ADMIN_PREMIUM_MARKUP = "admin_premium_markup";
const STATE_ADMIN_GEMINI_PRICE = "admin_gemini_price";
const STATE_ADMIN_CAPCUT_PRICE = "admin_capcut_price";
const STATE_ADMIN_1MONTH_PRICE = "admin_1month_price";
const STATE_ADMIN_QAMIFY_PRICE_INPUT = "admin_qamify_price_input";
const STATE_ADMIN_CLAUDE_PRICE = "admin_claude_price";
const STATE_ADMIN_PC_PRICE = "admin_pc_price";
const STATE_SHOP = "shop";

const REFERRAL_REWARD = 5;
const REFERRAL_MIN_WITHDRAWAL = 50;

let userSessions = {};
function getUserSession(userId) {
  if (!userSessions[userId]) {
    userSessions[userId] = { state: STATE_NONE, data: {} };
  }
  return userSessions[userId];
}
function clearUserSession(userId) {
  if (userSessions[userId]) {
    userSessions[userId].state = STATE_NONE;
    userSessions[userId].data = {};
  }
}

let verify_attempts = {};
let pending_decline = {};
const processedBroadcastUpdates = new Set();
function claimBroadcastUpdate(message) {
  const key = `${message?.chat?.id || ""}:${message?.message_id || ""}`;
  if (!message?.message_id || processedBroadcastUpdates.has(key)) return false;
  processedBroadcastUpdates.add(key);
  if (processedBroadcastUpdates.size > 5000) processedBroadcastUpdates.delete(processedBroadcastUpdates.values().next().value);
  return true;
}

const IMG_TRANSACTION_ID =
  "https://img-mom.bitibiti.workers.dev/img/AgACAgQAAxkBAAIz_GqReSeH5xb_VFJkDyy89TWDKECCAAKfEGsbTqCJUJLAtuR8JLU8AQADAgADeQADPQQ";

// --------------------------------------------
// G2Bulk API Client
// --------------------------------------------
class G2BulkAPIClient {
  constructor(base_url, api_key, cache_ttl) {
    this.base_url = base_url;
    this.api_key = api_key;
    this.cache_ttl = cache_ttl;
    this._cache = {};
  }

  async _request(endpoint, method = "GET", data = null) {
    const url = `${this.base_url}${endpoint}`;
    const headers = {
      Authorization: `Bearer ${this.api_key}`,
      "X-API-Key": this.api_key,
      Accept: "application/json",
      "Content-Type": "application/json",
    };
    try {
      const response = await axios({ method, url, headers, data, timeout: 30000 });
      return response.data;
    } catch (e) {
      logger.error(`API Error on ${endpoint}: ${e.message}`);
      if (e.response && e.response.data) return e.response.data;
      return { success: false, message: e.message };
    }
  }

  async get_games() {
    const now = Date.now();
    if (this._cache["games"] && (now - this._cache["games"].ts) / 1000 < this.cache_ttl) {
      return this._cache["games"].data;
    }
    const data = await this._request("/games");
    if (data && data.success) {
      this._cache["games"] = { ts: now, data: data };
    }
    return data;
  }

  async get_category_products(category_id) {
    const cache_key = `cat_prod_${category_id}`;
    const now = Date.now();
    if (this._cache[cache_key] && (now - this._cache[cache_key].ts) / 1000 < this.cache_ttl) {
      return this._cache[cache_key].data;
    }
    const data = await this._request(`/category/${category_id}`);
    if (data && data.success) {
      this._cache[cache_key] = { ts: now, data: data };
    }
    return data;
  }

  async get_game_catalogue(game_code) {
    const cache_key = `cat_${game_code}`;
    const now = Date.now();
    if (this._cache[cache_key] && (now - this._cache[cache_key].ts) / 1000 < this.cache_ttl) {
      return this._cache[cache_key].data;
    }
    const data = await this._request(`/games/${game_code}/catalogue`);
    if (data && data.success) {
      this._cache[cache_key] = { ts: now, data: data };
    }
    return data;
  }

  async check_player_id(game_code, player_id, server_id = null, charname = null) {
    const endpoint = `/games/checkPlayerId`;
    const payload = { game: game_code, user_id: String(player_id) };
    if (server_id) payload.server_id = String(server_id);
    if (charname) payload.charname = String(charname);
    logger.info(`Checking player ID: ${JSON.stringify(payload)}`);
    const res = await this._request(endpoint, "POST", payload);
    logger.info(`Player ID Check Result: ${JSON.stringify(res)}`);
    if (res && res.error === "Endpoint not found") return { success: true };
    return res;
  }

  async purchase_product(product_id, quantity = 1) {
    const payload = { quantity: quantity };
    return await this._request(`/products/${product_id}/purchase`, "POST", payload);
  }

  async place_order(game_code, package_id, player_id, server_id = null, user_ip = null, package_hint = null) {
    let catalogue_name = package_id;
    const cat = await this.get_game_catalogue(game_code);
    const list = (cat && (cat.catalogues || cat.data)) || [];
    if (Array.isArray(list) && list.length) {
      const want = new Set();
      for (const v of [package_id, package_hint]) {
        if (v === null || v === undefined || v === "") continue;
        const t = String(v).trim().toLowerCase();
        want.add(t);
        want.add(t.replace(/\s*uc$/, "")); // "60 UC" (display name) -> "60" (provider name)
      }
      const matches = (p) => [p.id, p.code, p.name, p.catalogue_name, p.display_name, p.title]
        .some(v => v !== undefined && v !== null && want.has(String(v).trim().toLowerCase()));
      const pkg = list.find(p => String(p.id || p.name) === String(package_id)) || list.find(matches);
      if (pkg) catalogue_name = pkg.name || pkg.catalogue_name || pkg.display_name || pkg.title || catalogue_name;
      else logger.warn(`[ORDER] No catalogue entry matched package_id=${package_id} hint=${package_hint} in ${game_code}`);
    }
    const payload = { catalogue_name, player_id: String(player_id) };
    if (server_id) payload.server_id = String(server_id);
    if (user_ip) payload.user_ip = String(user_ip);
    return await this._request(`/games/${game_code}/order`, "POST", payload);
  }
}

// --------------------------------------------
// Qamify API Client
// --------------------------------------------
// Qamify product/order ids are 18-20 digit numbers. JSON.parse would round them to the nearest double,
// so the order would be sent with a wrong id. Quote those ids before parsing.
function qamifyParseJson(raw) {
  if (typeof raw !== "string") return raw;
  const safe = raw.replace(/("(?:id|product_id|order_id|item_id)"\s*:\s*)(-?\d{16,})(?=\s*[,}\]])/g, '$1"$2"');
  try { return JSON.parse(safe); } catch (_) { return raw; }
}

class QamifyAPIClient {
  constructor(base_url, api_key) {
    this.base_url = base_url;
    this.api_key = api_key;
  }

  async _request(endpoint, method = "GET", data = null, idempotency_key = null) {
    const url = `${this.base_url}${endpoint}`;
    const headers = {
      "Authorization": `Bearer ${this.api_key}`,
      "Accept": "application/json",
      "Content-Type": "application/json",
    };
    if (idempotency_key) {
      headers["Idempotency-Key"] = idempotency_key;
    }
    try {
      const response = await axios({ method, url, headers, data, timeout: 30000, transformResponse: [qamifyParseJson] });
      return response.data;
    } catch (e) {
      logger.error(`Qamify API Error: ${e.message}`);
      if (e.response && e.response.data) return e.response.data;
      return { ok: false, message: e.message };
    }
  }

  async get_product(product_id) {
    const response = await this._request(`/products/${product_id}`);
    // Qamify may wrap a product in data/product instead of returning it directly.
    if (response && typeof response === "object") {
      if (response.id !== undefined || response.product_id !== undefined) return response;
      if (response.product && typeof response.product === "object") return response.product;
      if (response.data && typeof response.data === "object" && !Array.isArray(response.data)) {
        if (response.data.id !== undefined || response.data.product_id !== undefined) return response.data;
        if (response.data.product && typeof response.data.product === "object") return response.data.product;
      }
    }
    return response;
  }

  async get_products() {
    const response = await this._request("/products");
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.products)) return response.products;
    if (Array.isArray(response?.data)) return response.data;
    if (Array.isArray(response?.data?.products)) return response.data.products;
    return [];
  }

  async find_product_by_aliases(aliases = []) {
    const wanted = aliases.map(x => String(x).toLowerCase().trim());
    const products = await this.get_products();
    return products.find(product => {
      const name = String(product?.name || product?.title || product?.product_name || "").toLowerCase().trim();
      return wanted.some(alias => name === alias || name.includes(alias));
    }) || null;
  }

  // Return every catalogue product whose name matches any alias (e.g. all Gemini Plus plans),
  // with the ID normalised to product.id and sorted cheapest first.
  async find_products_by_aliases(aliases = []) {
    const wanted = aliases.map(x => String(x).toLowerCase().trim());
    const products = await this.get_products();
    const words = (text) => String(text || "").toLowerCase().replace(/\+/g, " plus ").split(/[^a-z0-9]+/).filter(Boolean);
    return products
      .filter(product => {
        const nameWords = new Set(words(product?.name || product?.title || product?.product_name));
        return wanted.some(alias => {
          const aliasWords = words(alias);
          return aliasWords.length > 0 && aliasWords.every(w => nameWords.has(w));
        });
      })
      .map(product => {
        if (product.id === undefined || product.id === null) product.id = product.product_id;
        return product;
      })
      .filter(product => product.id !== undefined && product.id !== null)
      .sort((a, b) => (parseFloat(a.unit_price ?? a.price ?? 0) || 0) - (parseFloat(b.unit_price ?? b.price ?? 0) || 0));
  }

  async place_order(product_id, quantity = 1, idempotency_key = null) {
    // Keep Qamify product IDs as strings. Some IDs are 18-20 digits and
    // converting them with parseInt/Number can silently change the ID.
    // Reuse the same key when retrying the same order so Qamify can
    // safely deduplicate the request.
    const key = idempotency_key || `order-${Date.now()}-${Math.random().toString(36).substr(2, 12)}`;
    const payload = { product_id: String(product_id), qty: quantity };
    return await this._request("/orders", "POST", payload, key);
  }
}

// --------------------------------------------
// Verify payment (FIXED: robust parsing of top-level fields)
// --------------------------------------------
async function verify_payment(transaction_id, method = "telebirr", expected_amount = null, options = {}) {
  const bank = String(method || "").toLowerCase();
  if (!["telebirr", "cbe"].includes(bank)) {
    return { success: false, error: "Unsupported automatic verification method.", server_error: false };
  }
  if (!VERIFY_ET_API_KEY) {
    return { success: false, error: "VERIFY_ET_API_KEY is not configured.", server_error: true };
  }

  try {
    const paymentAccount = PAYMENT_METHODS[bank]?.account || "";
    let payload;
    if (bank === "cbe") {
      payload = {
        bank: "cbe",
        referenceNumber: transaction_id,
        accountSuffix: String(options.accountSuffix || options.cbeAccountSuffix || "").trim(),
        settlementAccount: paymentAccount || undefined,
      };
      if (!/^\d{8}$/.test(payload.accountSuffix)) {
        return { success: false, error: "CBE verification requires the last 8 digits of the account number.", server_error: false };
      }
    } else {
      payload = {
        bank: "telebirr",
        transactionNumber: transaction_id,
        settlementAccount: paymentAccount,
      };
    }

    const idempotencyKey = `yabtopup-${bank}-${String(transaction_id).trim()}-${uuidv4()}`;
    const url = `${VERIFY_ET_BASE_URL}/api/verify?waitMs=5000`;

    const response = await axios.post(url, payload, {
      headers: {
        "x-api-key": VERIFY_ET_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      timeout: 30000,
      validateStatus: () => true,
    });

    logger.info(`[VERIFY.ET] HTTP ${response.status} | bank=${bank} | reference=${transaction_id}`);
    logger.info(`[VERIFY.ET] Raw response | bank=${bank} | reference=${transaction_id} | body=${JSON.stringify(response.data)}`);

    const root = response.data || {};

    if (response.status >= 400) {
      const msg = root.message || root.error || `Payment verification service returned HTTP ${response.status}.`;
      return {
        success: false,
        error: String(msg),
        server_error: response.status >= 500 || response.status === 429 || response.status === 503,
      };
    }

    // 200 = completed immediately. Verify.ET returns transaction details in data[].
    let transaction = Array.isArray(root.data) ? root.data[0] : (
      root.data && typeof root.data === "object" ? root.data : null
    );

    // 202 = queued. Poll the status endpoint until it reaches a terminal state.
    if (response.status === 202 || root.verification?.processingStatus === "queued") {
      const requestId = root.requestId || root.verification?.requestId;
      if (!requestId) {
        return { success: false, error: "Payment verification is processing, but no request ID was returned. Please try again.", server_error: true };
      }

      let finalStatus = root.verification || {};
      for (let attempt = 0; attempt < 20; attempt++) {
        const wait = Number(root.links?.pollAfterMs || 1500);
        await new Promise(resolve => setTimeout(resolve, Math.max(500, Math.min(wait, 5000))));

        const statusResponse = await axios.get(
          `${VERIFY_ET_BASE_URL}/api/verify/${encodeURIComponent(requestId)}`,
          {
            headers: { "x-api-key": VERIFY_ET_API_KEY, "Accept": "application/json" },
            timeout: 15000,
            validateStatus: () => true,
          }
        );

        logger.info(`[VERIFY.ET] Poll ${attempt + 1}/20 | HTTP ${statusResponse.status} | requestId=${requestId} | body=${JSON.stringify(statusResponse.data)}`);

        if (statusResponse.status >= 400) {
          const msg = statusResponse.data?.message || statusResponse.data?.error || `Payment verification status returned HTTP ${statusResponse.status}.`;
          return { success: false, error: String(msg), server_error: statusResponse.status >= 500 || statusResponse.status === 429 || statusResponse.status === 503 };
        }

        const statusBody = statusResponse.data || {};
        finalStatus = statusBody.data || statusBody.verification || statusBody;
        const processingStatus = String(finalStatus.processingStatus || "").toLowerCase();
        const status = String(finalStatus.status || "").toLowerCase();

        if (processingStatus === "completed" || processingStatus === "failed" || ["success", "failed", "not_found"].includes(status)) {
          // Some Verify.ET deployments include the completed transaction in data.
          if (Array.isArray(statusBody.data)) transaction = statusBody.data[0];
          else if (statusBody.data?.amount != null || statusBody.data?.receiverName || statusBody.data?.timestamp) transaction = statusBody.data;
          break;
        }
      }

      const processingStatus = String(finalStatus.processingStatus || "").toLowerCase();
      const status = String(finalStatus.status || "").toLowerCase();
      if (processingStatus !== "completed" && !["success", "failed", "not_found"].includes(status)) {
        return { success: false, error: "Verification did not finish before the polling timeout. Please try again.", server_error: false };
      }
      if (status !== "success" && finalStatus.verified !== true) {
        return { success: false, error: finalStatus.message || `Payment verification failed (${status || processingStatus}).`, server_error: false };
      }

      // The documented status endpoint may expose status only. Never approve
      // without transaction details needed for amount/receiver/age validation.
      if (!transaction) {
        return { success: false, error: "Payment verification completed, but transaction details were not returned. Please try again.", server_error: false };
      }
    }

    if (!transaction || transaction.verified === false || (transaction.status && String(transaction.status).toLowerCase() !== "success")) {
      return { success: false, error: transaction?.message || "Transaction was not verified successfully.", server_error: false };
    }

    // CBE/Telebirr may return receiverName at the top level.
    const receiverName = transaction.receiverName ?? transaction.receiver ?? "";
    const receiverAccount = transaction.receiverAccount ?? "";
    const amount = transaction.amount ?? transaction.settledAmount;
    const paymentDate = transaction.timestamp ?? transaction.paymentDate ?? transaction.date;
    const settlementMatch = transaction.settlementAccountMatch;

    logger.info(`[VERIFY.ET] Extracted | bank=${bank} | reference=${transaction_id} | timestamp=${JSON.stringify(paymentDate)} | receiver=${JSON.stringify(receiverName)} | amount=${JSON.stringify(amount)} | settlement=${JSON.stringify(settlementMatch)}`);

    if (typeof receiverName !== "string" || normaliseName(receiverName) !== normaliseName(EXPECTED_RECEIVER_NAME)) {
      return {
        success: false,
        error: `Invalid recipient. Expected "${EXPECTED_RECEIVER_NAME}", but got "${receiverName || "empty"}".`,
        server_error: false,
      };
    }

    // Verify.ET can return settlementAccountMatch when settlementAccount was supplied.
    // Require a positive match when the API provides the matching object.
    if (settlementMatch && settlementMatch.matched !== true) {
      return {
        success: false,
        error: `Payment was not received in the configured ${bank === "cbe" ? "CBE" : "Telebirr"} settlement account.`,
        server_error: false,
      };
    }

    const parseProviderDate = (value) => {
      if (value == null || value === "") return NaN;
      if (typeof value === "number" && Number.isFinite(value)) return value < 100000000000 ? value * 1000 : value;
      const raw = String(value).trim();
      if (!raw) return NaN;
      if (/^\d{10,13}(?:\.\d+)?$/.test(raw)) {
        const n = Number(raw);
        return n < 100000000000 ? n * 1000 : n;
      }
      return Date.parse(raw);
    };

    const parsedPaymentDate = parseProviderDate(paymentDate);
    if (!Number.isFinite(parsedPaymentDate)) {
      return { success: false, error: "Payment timestamp was not returned. Please try again.", server_error: false };
    }

    const paymentAge = Date.now() - parsedPaymentDate;
    logger.info(`[VERIFY.ET] Payment age | bank=${bank} | reference=${transaction_id} | age_minutes=${(paymentAge / 60000).toFixed(2)}`);
    if (paymentAge > PAYMENT_MAX_AGE_MS || paymentAge < -2 * 60 * 1000) {
      return {
        success: false,
        error: "Payment is older than 15 minutes and has been rejected.",
        server_error: false,
        payment_too_old: paymentAge > PAYMENT_MAX_AGE_MS,
      };
    }

    const verifiedAmount = typeof amount === "string"
      ? Number((amount.match(/[0-9]+(?:\.[0-9]+)?/) || [""])[0])
      : Number(amount);

    if (!Number.isFinite(verifiedAmount)) {
      return { success: false, error: "Transaction amount not found or invalid.", server_error: false };
    }

    if (expected_amount !== null) {
      const expected = Number(expected_amount);
      if (!Number.isFinite(expected)) {
        return { success: false, error: "Expected payment amount is invalid.", server_error: false };
      }

      // Orders may overpay: surplus is credited to the wallet by place_order_flow.
      // Deposits remain exact-match by passing { exactAmount: true }.
      if (options.exactAmount ? verifiedAmount !== expected : verifiedAmount < expected) {
        return {
          success: false,
          error: options.exactAmount
            ? `Payment amount (${verifiedAmount} ETB) does not exactly match expected (${expected} ETB).`
            : `Payment amount (${verifiedAmount} ETB) is less than the order total (${expected} ETB).`,
          server_error: false,
        };
      }
    }

    return {
      success: true,
      data: {
        amount: verifiedAmount,
        receiver: receiverName,
        receiverAccount,
        paymentDate: new Date(parsedPaymentDate).toISOString(),
        sender: transaction.senderName || transaction.sender || null,
        referenceNumber: transaction.referenceNumber || transaction.reference || transaction_id,
        bank,
      },
    };
  } catch (e) {
    logger.error(`[VERIFY.ET] REQUEST FAILURE | bank=${bank} | reference=${transaction_id} | http_status=${e?.response?.status ?? "none"} | error=${e.message || "unknown"} | response_body=${JSON.stringify(e?.response?.data ?? null)}`);
    return {
      success: false,
      error: e.message || "Could not verify automatically.",
      server_error: !e.response || e.response.status >= 500,
    };
  }
}

// --------------------------------------------
// FirestoreDatabase class
// --------------------------------------------
class FirestoreDatabase {
  constructor() { this.db = _db; }

  async load_settings(appSettingsObj) {
    const d = await getDoc(doc(this.db, 'settings', 'appSettings'));
    if (d.exists()) Object.assign(appSettingsObj, d.data());
    else await setDoc(doc(this.db, 'settings', 'appSettings'), appSettingsObj);
  }

  async save_setting(key, value, appSettingsObj) {
    appSettingsObj[key] = value;
    await setDoc(doc(this.db, 'settings', 'appSettings'), { [key]: value }, { merge: true });
  }

  async register_user(userId, username, first_name, last_name) {
    const userRef = doc(this.db, 'users', String(userId));
    const d = await getDoc(userRef);
    if (!d.exists()) {
      await setDoc(userRef, {
        id: String(userId),
        username: username || '',
        first_name: first_name || '',
        last_name: last_name || '',
        balance: 0,
        referral_balance: 0,
        is_banned: 0,
        registered_at: new Date().toISOString()
      });
      return true;
    }
    return false;
  }

  async is_banned(userId) {
    const d = await getDoc(doc(this.db, 'users', String(userId)));
    return d.exists() && d.data().is_banned === 1;
  }

  async ban_user(userId) {
    await setDoc(doc(this.db, 'users', String(userId)), { is_banned: 1 }, { merge: true });
    return true;
  }

  async unban_user(userId) {
    await setDoc(doc(this.db, 'users', String(userId)), { is_banned: 0 }, { merge: true });
    return true;
  }

  async get_user_profile(userId) {
    const d = await getDoc(doc(this.db, 'users', String(userId)));
    return d.exists() ? d.data() : null;
  }

  async get_all_users() {
    const snap = await getDocs(collection(this.db, 'users'));
    return snap.docs
      .map(d => {
        const data = d.data() || {};
        return data.user_id ?? data.telegram_id ?? data.id ?? d.id;
      })
      .filter(Boolean)
      .map(String);
  }

  async update_balance(userId, amount) {
    const ref = doc(this.db, 'users', String(userId));
    await runTransaction(this.db, async (t) => {
      const d = await t.get(ref);
      if (d.exists()) {
        const newBal = (d.data().balance || 0) + amount;
        t.update(ref, { balance: newBal });
      }
    });
  }

  async set_balance(userId, amount) {
    await setDoc(doc(this.db, 'users', String(userId)), { balance: amount }, { merge: true });
  }

  async debit_balance(userId, amount) {
    const ref = doc(this.db, 'users', String(userId));
    let result = { success: false, balance: 0 };
    await runTransaction(this.db, async (t) => {
      const snap = await t.get(ref);
      if (!snap.exists()) return;
      const current = Number(snap.data().balance || 0);
      if (!Number.isFinite(current) || current < amount) {
        result = { success: false, balance: current };
        return;
      }
      const next = current - amount;
      t.update(ref, { balance: next });
      result = { success: true, balance: next };
    });
    return result;
  }

  async seed_admin_wallet(userId, amount = 1000000) {
    const ref = doc(this.db, 'users', String(userId));
    await runTransaction(this.db, async (t) => {
      const snap = await t.get(ref);
      if (snap.exists() && snap.data().admin_wallet_seeded === true) return;
      t.set(ref, {
        id: String(userId), balance: amount, admin_wallet_seeded: true,
        username: snap.exists() ? (snap.data().username || '') : '',
        first_name: snap.exists() ? (snap.data().first_name || 'Admin') : 'Admin',
        last_name: snap.exists() ? (snap.data().last_name || '') : '',
        referral_balance: snap.exists() ? Number(snap.data().referral_balance || 0) : 0,
        is_banned: snap.exists() ? Number(snap.data().is_banned || 0) : 0,
        registered_at: snap.exists() ? (snap.data().registered_at || new Date().toISOString()) : new Date().toISOString()
      }, { merge: true });
    });
  }

  async get_username(userId) {
    const d = await getDoc(doc(this.db, 'users', String(userId)));
    if (d.exists()) {
      const data = d.data();
      return data.username || data.first_name || String(userId);
    }
    return String(userId);
  }

  async create_promo_code(code, amount, max_uses) {
    await setDoc(doc(this.db, 'admin_codes', code), {
      code,
      reward_amount: amount,
      max_uses,
      uses: 0,
      created_at: new Date().toISOString()
    });
    return true;
  }

  async list_promo_codes() {
    const snap = await getDocs(collection(this.db, 'admin_codes'));
    return snap.docs.map(d => d.data());
  }

  async delete_promo_code(code) {
    await deleteDoc(doc(this.db, 'admin_codes', code));
    return true;
  }

  async use_promo_code(code, userId) {
    const ref = doc(this.db, 'admin_codes', code);
    const historyRef = doc(this.db, 'users', String(userId), 'promo_history', code);
    return await runTransaction(this.db, async (t) => {
      const histDoc = await t.get(historyRef);
      if (histDoc.exists()) return "already_used";
      const d = await t.get(ref);
      if (!d.exists()) return "invalid";
      const data = d.data();
      if (data.uses >= data.max_uses) return "exhausted";
      t.update(ref, { uses: increment(1) });
      t.set(historyRef, { used_at: new Date().toISOString() });
      const userRef = doc(this.db, 'users', String(userId));
      t.set(userRef, { balance: increment(data.reward_amount) }, { merge: true });
      return "success";
    });
  }

  // A valid new user earns the inviter the referral reward immediately.
  // Firestore transaction prevents duplicate credits if /start is processed twice.
  async create_referral(referrer_id, referred_id, reward = REFERRAL_REWARD) {
    if (!referrer_id || !referred_id || String(referrer_id) === String(referred_id)) return false;
    const inviterRef = doc(this.db, 'users', String(referrer_id));
    const newRef = doc(this.db, 'referrals', String(referred_id));
    return await runTransaction(this.db, async (t) => {
      const [inviter, existing] = await Promise.all([t.get(inviterRef), t.get(newRef)]);
      if (!inviter.exists() || existing.exists()) return false;
      const earned = Number(reward || REFERRAL_REWARD);
      t.set(newRef, {
        referrer_id: String(referrer_id),
        referred_id: String(referred_id),
        reward: earned,
        status: 'qualified',
        qualified_at: new Date().toISOString(),
        qualification_reason: 'valid_invite',
        created_at: new Date().toISOString()
      });
      t.set(inviterRef, { referral_balance: increment(earned) }, { merge: true });
      return true;
    });
  }

  // Called after every completed order. Returns the referral (with referrer_id) the first
  // time the invitee completes an order of at least `minPrice` ETB, otherwise null.
  async qualify_referral(referred_id, price, orderId, minPrice = REFERRAL_MIN_PURCHASE) {
    if (!(Number(price) >= minPrice)) return null;
    const ref = doc(this.db, 'referrals', String(referred_id));
    return await runTransaction(this.db, async (t) => {
      const d = await t.get(ref);
      if (!d.exists()) return null;
      const data = d.data();
      if (data.status === 'qualified') return null;
      const inviterRef = doc(this.db, 'users', String(data.referrer_id));
      const inviter = await t.get(inviterRef);
      if (!inviter.exists()) return null;
      const reward = Number(data.reward || REFERRAL_REWARD);
      t.update(ref, {
        status: 'qualified',
        reward,
        qualified_at: new Date().toISOString(),
        qualifying_order_id: String(orderId || ''),
        qualifying_amount: Number(price)
      });
      t.set(inviterRef, { referral_balance: increment(reward) }, { merge: true });
      return { referrer_id: data.referrer_id, referred_id: String(referred_id), reward };
    });
  }

  async get_referral_stats(userId) {
    const q = query(collection(this.db, 'referrals'), where('referrer_id', '==', String(userId)));
    const snap = await getDocs(q);
    let qualified = 0;
    let total_earned = 0;
    snap.docs.forEach(d => {
      const row = d.data();
      if (row.status === 'qualified') {
        qualified++;
        total_earned += Number(row.reward ?? 0);
      }
    });
    return { count: qualified, qualified, total: snap.size, pending: snap.size - qualified, total_earned };
  }

  async get_referral_list(userId) {
    const q = query(collection(this.db, 'referrals'), where('referrer_id', '==', String(userId)));
    const snap = await getDocs(q);
    return snap.docs
      .map(d => ({ ...d.data(), referred_user_id: d.data().referred_id }))
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  }

  // Leaderboard of inviters ranked by QUALIFIED invites.
  async get_top_inviters(limitCount = 10) {
    const snap = await getDocs(collection(this.db, 'referrals'));
    const tally = new Map();
    snap.docs.forEach(d => {
      const r = d.data();
      const id = String(r.referrer_id || '');
      if (!id) return;
      const row = tally.get(id) || { referrer_id: id, qualified: 0, pending: 0 };
      if (r.status === 'qualified') row.qualified++; else row.pending++;
      tally.set(id, row);
    });
    const top = [...tally.values()]
      .filter(r => r.qualified > 0)
      .sort((a, b) => b.qualified - a.qualified || b.pending - a.pending)
      .slice(0, limitCount);
    for (const row of top) {
      try {
        const u = await this.get_user_profile(row.referrer_id);
        row.first_name = u?.first_name || '';
        row.username = u?.username || '';
      } catch (_) {}
    }
    return top;
  }

  async get_next_numeric_id(collectionName) {
    const ref = doc(this.db, 'counters', collectionName);
    return await runTransaction(this.db, async (t) => {
      const d = await t.get(ref);
      let nextId = 1;
      if (d.exists()) nextId = (d.data().lastId || 0) + 1;
      t.set(ref, { lastId: nextId });
      return nextId;
    });
  }

  async create_order(userId, game, package_name, api_price, charged_price, status, reference) {
    const numId = await this.get_next_numeric_id('orders');
    const orderId = `ORD-${100000 + numId}`;
    await setDoc(doc(this.db, 'orders', orderId), {
      id: orderId,
      order_id: orderId,
      numeric_id: numId,
      telegram_id: String(userId),
      game,
      package_name,
      api_price,
      charged_price,
      status,
      reference: reference || "",
      created_at: new Date().toISOString()
    });
    return orderId;
  }

  async get_user_orders(userId, limitCount = 5) {
    const q = query(
      collection(this.db, 'orders'),
      where('telegram_id', '==', String(userId)),
      orderBy('created_at', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => { const data = d.data(); return { ...data, order_id: data.id }; });
  }

  async update_order(order_id, updates = {}) {
    if (!order_id) throw new Error('Missing order ID');
    await setDoc(doc(this.db, 'orders', String(order_id)), {
      ...updates,
      updated_at: new Date().toISOString()
    }, { merge: true });
    return String(order_id);
  }

  async get_user_pending_payment_orders(userId, limitCount = 10) {
    await this.cleanup_expired_pending_payment_orders(userId);
    const q = query(
      collection(this.db, 'orders'),
      where('telegram_id', '==', String(userId)),
      where('status', '==', 'pending_payment')
    );
    const snap = await getDocs(q);
    return snap.docs
      .map(d => { const data = d.data(); return { ...data, order_id: data.id }; })
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .slice(0, limitCount);
  }

  async delete_order(order_id) {
    if (!order_id) return;
    await deleteDoc(doc(this.db, 'orders', String(order_id)));
  }

  async delete_pending_payment(reference) {
    if (!reference) return;
    await deleteDoc(doc(this.db, 'pending_payments', encodeURIComponent(String(reference))));
  }

  async cleanup_expired_pending_payment_orders(userId = null) {
    const q = userId == null
      ? query(collection(this.db, 'orders'), where('status', '==', 'pending_payment'))
      : query(
          collection(this.db, 'orders'),
          where('telegram_id', '==', String(userId)),
          where('status', '==', 'pending_payment')
        );
    const snap = await getDocs(q);
    const cutoff = Date.now() - PENDING_PAYMENT_TIMEOUT_MS;
    const expired = [];
    for (const d of snap.docs) {
      const data = d.data();
      const created = Date.parse(data.created_at || '');
      if (!Number.isFinite(created) || created <= cutoff) {
        expired.push({ order_id: data.id || d.id, reference: data.reference || '' });
      }
    }
    for (const item of expired) {
      try { await this.delete_order(item.order_id); } catch (e) { logger.warn(`Could not delete expired order ${item.order_id}: ${e.message}`); }
      if (item.reference) {
        try { await this.delete_pending_payment(item.reference); } catch (e) { logger.warn(`Could not delete expired pending payment ${item.reference}: ${e.message}`); }
      }
    }
    return expired.length;
  }

  async cancel_all_pending_payment_orders(userId) {
    const q = query(
      collection(this.db, 'orders'),
      where('telegram_id', '==', String(userId)),
      where('status', '==', 'pending_payment')
    );
    const snap = await getDocs(q);
    let count = 0;
    for (const d of snap.docs) {
      const data = d.data();
      try { await this.delete_order(data.id || d.id); } catch (e) { logger.warn(`Could not cancel order ${data.id || d.id}: ${e.message}`); continue; }
      if (data.reference) {
        try { await this.delete_pending_payment(data.reference); } catch (e) { logger.warn(`Could not delete pending payment ${data.reference}: ${e.message}`); }
      }
      count++;
    }
    return count;
  }

  async get_order_by_id(order_id) {
    const d = await getDoc(doc(this.db, 'orders', order_id));
    if (d.exists()) { const data = d.data(); return { ...data, order_id: data.id }; }
    return null;
  }

  async get_order_by_numeric_id(numeric_id) {
    const q = query(collection(this.db, 'orders'), where('numeric_id', '==', numeric_id), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) { const data = snap.docs[0].data(); return { ...data, order_id: data.id }; }
    return null;
  }

  async create_pending_payment(data) {
    const ref = String(data.reference || uuidv4());
    await setDoc(doc(this.db, 'pending_payments', encodeURIComponent(ref)), {
      id: ref,
      reference: ref,
      user_id: String(data.user_id),
      product: data.product || "Unknown Product",
      package_name: data.package_name || "",
      amount: Number(data.amount || 0),
      method: data.method || "telebirr",
      status: "pending",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
    return ref;
  }

  async update_pending_payment(reference, status, extra = {}) {
    const ref = doc(this.db, 'pending_payments', encodeURIComponent(String(reference)));
    await setDoc(ref, { status, updated_at: new Date().toISOString(), ...extra }, { merge: true });
  }

  async get_user_pending_payments(user_id) {
    const q = query(
      collection(this.db, 'pending_payments'),
      where('user_id', '==', String(user_id)),
      where('status', '==', 'pending')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data()).sort((a,b) => String(b.created_at).localeCompare(String(a.created_at)));
  }

  async create_deposit(user_id, method, amount, currency, txn_id) {
    if (amount === undefined) throw new Error('Cannot create deposit with undefined amount');
    const numId = await this.get_next_numeric_id('deposits');
    const id = String(numId);
    await setDoc(doc(this.db, 'deposits', id), {
      id,
      numeric_id: numId,
      user_id: String(user_id),
      method,
      amount,
      currency,
      transaction_id: txn_id,
      status: "pending",
      admin_note: "",
      created_at: new Date().toISOString()
    });
    return id;
  }

  async get_deposit_by_id(dep_id) {
    const d = await getDoc(doc(this.db, 'deposits', String(dep_id)));
    return d.exists() ? d.data() : null;
  }

  async approve_deposit(deposit_id, note = "") {
    const ref = doc(this.db, 'deposits', String(deposit_id));
    return await runTransaction(this.db, async (t) => {
      const d = await t.get(ref);
      if (d.exists() && d.data().status === "pending") {
        t.update(ref, { status: "approved", admin_note: note });
        const userRef = doc(this.db, 'users', d.data().user_id);
        t.set(userRef, { balance: increment(d.data().amount) }, { merge: true });
        return true;
      }
      return false;
    });
  }

  async reject_deposit(deposit_id, note) {
    const ref = doc(this.db, 'deposits', String(deposit_id));
    return await runTransaction(this.db, async (t) => {
      const d = await t.get(ref);
      if (d.exists() && d.data().status === "pending") {
        t.update(ref, { status: "rejected", admin_note: note });
        return true;
      }
      return false;
    });
  }

  async get_pending_deposits() {
    const q = query(collection(this.db, 'deposits'), where('status', '==', 'pending'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data());
  }

  async is_transaction_used(txn_id) {
    const q = query(collection(this.db, 'transactions'), where('transaction_id', '==', String(txn_id)), limit(1));
    const snap = await getDocs(q);
    return !snap.empty;
  }

  async record_transaction_use(txn_id, user_id, amount, extra = {}) {
    await setDoc(doc(this.db, 'transactions', encodeURIComponent(String(txn_id))), {
      transaction_id: String(txn_id),
      user_id: String(user_id),
      amount: Number(amount || 0),
      used_at: new Date().toISOString(),
      ...extra
    });
  }

  async get_verified_transactions(limitCount = 30) {
    const snap = await getDocs(collection(this.db, 'transactions'));
    return snap.docs
      .map(d => ({ ...d.data(), id: d.id }))
      .sort((a, b) => String(b.used_at || '').localeCompare(String(a.used_at || '')))
      .slice(0, limitCount);
  }

  // Withdrawal methods (kept for admin)
  async create_withdrawal(user_id, method, amount, currency, account, nickname, fee) {
    const numId = await this.get_next_numeric_id('withdrawals');
    const id = String(1000 + numId);
    await setDoc(doc(this.db, 'withdrawals', id), {
      id,
      numeric_id: numId,
      user_id: String(user_id),
      method,
      amount,
      currency,
      account,
      nickname,
      fee,
      status: "pending",
      admin_note: "",
      approved_by: "",
      rejected_by: "",
      created_at: new Date().toISOString()
    });
    await this.update_balance(user_id, -(amount + fee));
    return id;
  }

  async create_referral_withdrawal(user_id, account, nickname) {
    const numId = await this.get_next_numeric_id('withdrawals');
    const id = String(1000 + numId);
    const userRef = doc(this.db, 'users', String(user_id));
    const withdrawalRef = doc(this.db, 'withdrawals', id);
    return await runTransaction(this.db, async (t) => {
      const userSnap = await t.get(userRef);
      if (!userSnap.exists()) return { success: false, reason: 'user_not_found' };
      const balance = Number(userSnap.data().referral_balance || 0);
      if (balance < REFERRAL_MIN_WITHDRAWAL) return { success: false, reason: 'below_minimum', balance };
      const amount = Math.floor(balance);
      t.update(userRef, { referral_balance: balance - amount });
      t.set(withdrawalRef, {
        id, numeric_id: numId, user_id: String(user_id), method: 'telebirr',
        amount, currency: 'ETB', account: String(account), nickname: String(nickname || ''),
        fee: 0, source: 'referral', status: 'pending', admin_note: '',
        approved_by: '', rejected_by: '', created_at: new Date().toISOString()
      });
      return { success: true, id, amount };
    });
  }

  async get_withdrawal_by_id(wth_id) {
    const d = await getDoc(doc(this.db, 'withdrawals', String(wth_id)));
    return d.exists() ? d.data() : null;
  }

  async approve_withdrawal(withdrawal_id, note, admin_id) {
    const ref = doc(this.db, 'withdrawals', String(withdrawal_id));
    return await runTransaction(this.db, async (t) => {
      const d = await t.get(ref);
      if (d.exists() && d.data().status === "pending") {
        t.update(ref, { status: "approved", admin_note: note, approved_by: String(admin_id) });
        return true;
      }
      return false;
    });
  }

  async reject_withdrawal(withdrawal_id, note, admin_id) {
    const ref = doc(this.db, 'withdrawals', String(withdrawal_id));
    return await runTransaction(this.db, async (t) => {
      const d = await t.get(ref);
      if (d.exists() && d.data().status === "pending") {
        t.update(ref, { status: "rejected", admin_note: note, rejected_by: String(admin_id) });
        const userRef = doc(this.db, 'users', d.data().user_id);
        if (d.data().source === 'referral') {
          t.set(userRef, { referral_balance: increment(d.data().amount + d.data().fee) }, { merge: true });
        } else {
          t.set(userRef, { balance: increment(d.data().amount + d.data().fee) }, { merge: true });
        }
        return true;
      }
      return false;
    });
  }

  async get_pending_withdrawals() {
    const q = query(collection(this.db, 'withdrawals'), where('status', '==', 'pending'));
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data());
  }

  async get_dashboard_stats() {
    let stats = {
      total_users: 0,
      total_orders: 0,
      total_deposits: 0,
      total_deposit_amount: 0,
      pending_deposits: 0,
      total_withdrawals: 0,
      total_withdrawal_amount: 0,
      pending_withdrawals: 0,
      revenue_today: 0
    };
    try {
      const usersSnap = await getCountFromServer(collection(this.db, 'users'));
      stats.total_users = usersSnap.data().count;
      const ordersSnap = await getCountFromServer(collection(this.db, 'orders'));
      stats.total_orders = ordersSnap.data().count;
      const today = new Date().toISOString().slice(0, 10);
      const qOrders = query(collection(this.db, 'orders'), where('status', '==', 'completed'));
      const todayOrders = await getDocs(qOrders);
      todayOrders.docs.forEach(d => {
        const o = d.data();
        if (o.created_at && o.created_at.startsWith(today)) {
          stats.revenue_today += (o.charged_price || 0) - (o.api_price || 0);
        }
      });
      const depsSnap = await getDocs(collection(this.db, 'deposits'));
      stats.total_deposits = depsSnap.size;
      depsSnap.docs.forEach(d => {
        const dep = d.data();
        if (dep.status === 'approved') stats.total_deposit_amount += (dep.amount || 0);
        if (dep.status === 'pending') stats.pending_deposits++;
      });
      const wthSnap = await getDocs(collection(this.db, 'withdrawals'));
      stats.total_withdrawals = wthSnap.size;
      wthSnap.docs.forEach(d => {
        const w = d.data();
        if (w.status === 'approved') stats.total_withdrawal_amount += (w.amount || 0);
        if (w.status === 'pending') stats.pending_withdrawals++;
      });
    } catch (e) { console.error("Dashboard stats error:", e); }
    return stats;
  }

  async get_game_markup(game_code) {
    const d = await getDoc(doc(this.db, 'game_overrides', String(game_code)));
    if (d.exists() && d.data().markup_percentage !== undefined) return d.data().markup_percentage;
    return global.appSettings ? global.appSettings.DEFAULT_MARKUP_PERCENT : 15.0;
  }

  async set_game_markup(game_code, markup_percent) {
    await setDoc(doc(this.db, 'game_overrides', String(game_code)), { markup_percentage: markup_percent });
  }

  async set_game_product_price_override(game_code, product_id, price) {
    const id = `${game_code}__${product_id}`;
    if (price === null) await deleteDoc(doc(this.db, 'product_overrides', id));
    else await setDoc(doc(this.db, 'product_overrides', id), { id, game_code, product_id, price_override: price, type: "game" });
  }

  async get_all_product_overrides() {
    const snap = await getDocs(collection(this.db, 'product_overrides'));
    return snap.docs.map(d => d.data());
  }

  // Reads a custom price by document id first (exact), then falls back to the legacy field query.
  // Game package overrides (type "game") live in the same collection and are never returned here,
  // so a Free Fire / PUBG price can no longer leak onto a Telegram or Qamify product with the same id.
  async get_product_price_override(product_id) {
    const id = String(product_id);
    try {
      const direct = await getDoc(doc(this.db, 'product_overrides', id));
      if (direct.exists()) {
        const d = direct.data();
        if (d.type !== 'game' && d.price_override !== undefined && d.price_override !== null) return Number(d.price_override);
      }
    } catch (e) { logger.warn(`[PRICE] direct override read failed for ${id}: ${e.message}`); }
    const q = query(collection(this.db, 'product_overrides'), where('product_id', '==', id));
    const snap = await getDocs(q);
    for (const s of snap.docs) {
      const d = s.data();
      if (d.type !== 'game' && d.price_override !== undefined && d.price_override !== null) return Number(d.price_override);
    }
    return null;
  }

  async get_game_product_price_override(game_code, product_id) {
    const snap = await getDoc(doc(this.db, 'product_overrides', `${game_code}__${product_id}`));
    if (!snap.exists()) return null;
    const v = snap.data().price_override;
    return v === undefined || v === null ? null : Number(v);
  }

  // ---- Product Control: items / products the admin switched off ----
  async get_disabled_products() {
    const snap = await getDocs(collection(this.db, 'product_controls'));
    return snap.docs.map(d => d.data()).filter(x => x && x.key && x.enabled === false).map(x => String(x.key));
  }

  async set_product_disabled(key, disabled) {
    const id = String(key).replace(/\//g, '%2F');
    if (disabled) await setDoc(doc(this.db, 'product_controls', id), { key: String(key), enabled: false, updated_at: new Date().toISOString() });
    else await deleteDoc(doc(this.db, 'product_controls', id));
  }

  async set_product_price_override(product_id, price, type = "stars") {
    const id = String(product_id);
    if (price === null) await deleteDoc(doc(this.db, 'product_overrides', id));
    else await setDoc(doc(this.db, 'product_overrides', id), { id, product_id: id, price_override: price, type });
  }
}

// --------------------------------------------
// CatalogService
// --------------------------------------------
let appSettings = {
  DEFAULT_MARKUP_PERCENT: 15.0,
  TELEGRAM_STARS_MARKUP: 10.0,
  TELEGRAM_PREMIUM_MARKUP: 50.0,
  MAINTENANCE_MODE: false,
  REPORT_EVENTS: true,
  MAX_DEPOSIT_LIMIT: 7000.0,
  MAX_WITHDRAW_LIMIT: 5000.0,
  WITHDRAWAL_FEE_PERCENT: 0.05,
};

class CatalogService {
  constructor(api_client, db) {
    this.api_client = api_client;
    this.db = db;
    this._telegram_cache = null;
    this._telegram_ts = 0;
  }
  clear_cache() {
    this._telegram_cache = null;
    this._telegram_ts = 0;
  }
  async get_telegram_catalogue(force = false) {
    const now = Date.now();
    if (!force && this._telegram_cache && (now - this._telegram_ts) / 1000 < CACHE_TTL) {
      return this._telegram_cache;
    }
    const games_res = await this.api_client.get_games();
    let telegram_code = null;
    const games = games_res && games_res.success ? games_res.games || games_res.data : [];
    if (games) {
      const tg = games.find(g =>
        (g.name && g.name.toLowerCase().includes("telegram")) ||
        (g.code && g.code.toLowerCase().includes("telegram"))
      );
      if (tg) telegram_code = tg.code;
    }
    if (!telegram_code) telegram_code = "Telegram";
    const cat_res = await this.api_client.get_game_catalogue(telegram_code);
    let packages = [];
    if (cat_res && cat_res.success) packages = cat_res.catalogues || cat_res.data || [];
    const overrides = new Map();
    for (const ov of await this.db.get_all_product_overrides()) {
      if (ov.type !== "game" && ov.price_override !== undefined && ov.price_override !== null) {
        overrides.set(String(ov.product_id || ov.id), parseFloat(ov.price_override));
      }
    }
    const mapped = packages.map((pkg) => {
      const product_id = pkg.id || pkg.code || pkg.name;
      const override = overrides.get(String(product_id));
      return { ...pkg, _game_code: telegram_code, _override_price: override };
    });
    this._telegram_cache = mapped;
    this._telegram_ts = now;
    return mapped;
  }
  async get_telegram_stars_packages() {
    const packages = await this.get_telegram_catalogue();
    return packages.filter(p => {
      const n = (p.name || p.title || p.catalogue_name || "").toLowerCase();
      return n.includes("star") || n.includes("stars");
    });
  }
  async get_telegram_premium_plans() {
    const packages = await this.get_telegram_catalogue();
    return packages.filter(p => {
      const n = (p.name || p.title || p.catalogue_name || "").toLowerCase();
      return n.includes("premium") || n.includes("month") || n.includes("year");
    });
  }
  async get_telegram_stars_markup() {
    return appSettings.TELEGRAM_STARS_MARKUP;
  }
  async get_telegram_premium_markup() {
    return appSettings.TELEGRAM_PREMIUM_MARKUP;
  }
}

// --------------------------------------------
// Helper UI functions with custom emoji support
// --------------------------------------------
async function clear_last_photo(ctx, session) {
  if (session.data.last_photo_msg_id) {
    try { await ctx.telegram.deleteMessage(ctx.chat.id, session.data.last_photo_msg_id); } catch (e) {}
    session.data.last_photo_msg_id = null;
  }
}

// Build message with custom emoji entities
function buildMessageWithCustomEmojis(text) {
  let value = String(text ?? "");
  const tokenMap = new Map();
  let tokenIndex = 0;

  // Protect custom emoji HTML tags that came directly from Telegram message
  // entities. Telegram sends Premium/custom emoji as normal text PLUS a
  // custom_emoji entity, so the entity must be preserved when broadcasting.
  const protectedEmojiTags = [];
  value = value.replace(/<tg-emoji\s+emoji-id=["']\d+["'][^>]*>[^<]*<\/tg-emoji>/g, (tag) => {
    const token = `__TELEGRAM_CUSTOM_EMOJI_${protectedEmojiTags.length}__`;
    protectedEmojiTags.push([token, tag]);
    return token;
  });
  const makeToken = (key) => {
    const customId = getCustomEmojiId(key);
    const token = `__CUSTOM_EMOJI_${tokenIndex++}__`;
    // Keep a normal Unicode fallback when the supplied ID is missing/invalid.
    // This prevents one bad custom ID from making the entire referral message fail.
    const fallback = EMOJI_BASE[key] || "⭐";
    tokenMap.set(token, customId
      ? `<tg-emoji emoji-id="${customId}">${fallback}</tg-emoji>`
      : fallback);
    return token;
  };

  // Convert explicit placeholders first.
  value = value.replace(/\{emoji:([A-Z_]+)\}/gi, (full, key) => makeToken(key));

  // Convert every known literal Unicode emoji that has its own custom ID.
  const known = Object.entries(EMOJI_BASE)
    .filter(([key, emoji]) => getCustomEmojiId(key) && emoji)
    .sort((a, b) => b[1].length - a[1].length);
  for (const [key, emoji] of known) {
    if (value.includes(emoji)) {
      const token = makeToken(key);
      value = value.split(emoji).join(token);
    }
  }

  // Remove any remaining ordinary Unicode emoji, but do this BEFORE restoring
  // custom-emoji HTML so the fallback character inside <tg-emoji> is retained.
  value = value.replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/gu, "");
  for (const [token, html] of tokenMap) value = value.split(token).join(html);
  for (const [token, tag] of protectedEmojiTags) value = value.split(token).join(tag);
  return value;
}

// Provider (Qamify) descriptions can contain their own emojis. buildMessageWithCustomEmojis()
// would turn those into OTHER products' custom emojis (e.g. a note emoji becomes the Notion icon),
// so every description is stripped of emojis / {emoji:..} placeholders and HTML-escaped first.
function decodeHtmlEntities(raw) {
  let t = String(raw ?? "");
  for (let i = 0; i < 6; i++) {
    const next = t
      .replace(/&#(\d+);/g, (m, n) => { try { return String.fromCodePoint(Number(n)); } catch (_) { return m; } })
      .replace(/&#x([0-9a-f]+);/gi, (m, n) => { try { return String.fromCodePoint(parseInt(n, 16)); } catch (_) { return m; } })
      .replace(/&nbsp;/gi, " ").replace(/&quot;/gi, '"').replace(/&apos;|&#39;/gi, "'")
      .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&amp;/gi, "&");
    if (next === t) break;
    t = next;
  }
  return t;
}

function stripProductEmoji(raw) {
  return decodeHtmlEntities(raw)
    .replace(/\{emoji:[A-Z_]+\}/gi, "")
    .replace(/<tg-emoji[^>]*>[\s\S]*?<\/tg-emoji>/gi, "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{E0020}-\u{E007F}\u203C\u2049\u2139\u2190-\u21FF\u2300-\u23FF\u25A0-\u25FF\u2600-\u27BF\u2B00-\u2BFF\u2934\u2935\u3030\u303D\u3297\u3299\uFE0E\uFE0F\u200D\u20E3]/gu, "")
    .replace(/[ \t]{2,}/g, " ").trim();
}

// Short name for buttons (full Qamify name stays on the product page).
function shortProductName(raw, max = 22) {
  // Show the FULL product name (no shortening, no "…"); only strip emoji.
  return stripProductEmoji(raw).replace(/\s{2,}/g, " ").trim();
}

// Qamify-backed product/plan pickers: keep each product button on its own row.
function pairButtons(btns) {
  return btns.map(button => [button]);
}

function cleanProductDescription(raw) {
  let t = decodeHtmlEntities(raw).trim(); // Qamify text already contains entities; decode first so escaping below is applied once
  if (!t) return "No description available.";
  t = t
    .replace(/\{emoji:[A-Z_]+\}/gi, "")
    .replace(/<tg-emoji[^>]*>[\s\S]*?<\/tg-emoji>/gi, "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{E0020}-\u{E007F}\u203C\u2049\u2139\u2190-\u21FF\u2300-\u23FF\u25A0-\u25FF\u2600-\u27BF\u2B00-\u2BFF\u2934\u2935\u3030\u303D\u3297\u3299\uFE0E\uFE0F\u200D\u20E3]/gu, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[ \t]+|[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return t || "No description available.";
}

// Preserve Premium/custom emoji entities from an admin's Telegram message.
// Telegram does not include the custom emoji ID in message.text itself.
function prepareBroadcastText(messageOrText) {
  if (typeof messageOrText === "string") return messageOrText;
  const text = String(messageOrText?.text ?? "");
  const entities = Array.isArray(messageOrText?.entities) ? messageOrText.entities : [];
  const customEntities = entities
    .filter(e => e && e.type === "custom_emoji" && Number.isInteger(e.offset) && Number.isInteger(e.length) && e.custom_emoji_id)
    .sort((a, b) => b.offset - a.offset);

  let value = text;
  for (const entity of customEntities) {
    const start = entity.offset;
    const end = entity.offset + entity.length;
    const selected = value.slice(start, end);
    if (!selected) continue;
    value = value.slice(0, start) +
      `<tg-emoji emoji-id="${String(entity.custom_emoji_id)}">${selected}</tg-emoji>` +
      value.slice(end);
  }
  return value;
}

async function sendOrEditPhoto(ctx, photoUrl, caption, extra = {}) {
  const session = getUserSession(ctx.from.id);
  const fullExtra = { parse_mode: "HTML", ...extra };
  fullExtra.reply_markup = processKeyboardCustomEmojis(fullExtra.reply_markup);
  caption = buildMessageWithCustomEmojis(caption);
  if (ctx.callbackQuery && ctx.callbackQuery.message) {
    try {
      await ctx.editMessageMedia(
        { type: "photo", media: photoUrl, caption: caption, parse_mode: "HTML" },
        fullExtra,
      );
      session.data.last_photo_msg_id = ctx.callbackQuery.message.message_id;
      return;
    } catch (e) {}
  }
  await clear_last_photo(ctx, session);
  try {
    const photoExtra = { parse_mode: "HTML", ...extra };
    photoExtra.reply_markup = processKeyboardCustomEmojis(photoExtra.reply_markup);
    const msg = await ctx.replyWithPhoto(photoUrl, { caption, ...photoExtra });
    session.data.last_photo_msg_id = msg.message_id;
  } catch (e) {
    await sendOrEdit(ctx, caption, extra);
  }
}

const silentDeepLinkUsers = new Set(); // users whose intermediate deep-link pages must not be displayed
async function sendOrEdit(ctx, text, extra = {}) {
  if (ctx.from && silentDeepLinkUsers.has(ctx.from.id)) return;
  const session = getUserSession(ctx.from.id);
  const fullExtra = { parse_mode: "HTML", ...extra };
  fullExtra.reply_markup = processKeyboardCustomEmojis(fullExtra.reply_markup);
  const processedText = buildMessageWithCustomEmojis(text);
  if (ctx.callbackQuery && ctx.callbackQuery.message) {
    try {
      if (ctx.callbackQuery.message.photo) {
        await ctx.deleteMessage().catch(() => {});
      } else {
        return await ctx.editMessageText(processedText, fullExtra);
      }
    } catch (e) {
      if (e.description && e.description.includes("message is not modified")) return;
    }
  }
  await clear_last_photo(ctx, session);
  if (ctx.callbackQuery && ctx.callbackQuery.message) {
    try { await ctx.deleteMessage().catch(() => {}); } catch (e) {}
  }
  return await ctx.reply(processedText, fullExtra);
}

async function sendNewMessage(ctx, text, extra = {}) {
  const session = getUserSession(ctx.from.id);
  await clear_last_photo(ctx, session);
  const fullExtra = { parse_mode: "HTML", ...extra };
  fullExtra.reply_markup = processKeyboardCustomEmojis(fullExtra.reply_markup);
  const processedText = buildMessageWithCustomEmojis(text);
  if (ctx.callbackQuery && ctx.callbackQuery.message) {
    try { await ctx.deleteMessage().catch(() => {}); } catch (e) {}
  }
  return await ctx.reply(processedText, fullExtra);
}

async function maintenance_check(ctx) {
  if (appSettings.MAINTENANCE_MODE && !ADMIN_CHAT_ID.includes(ctx.from.id)) {
    await sendOrEdit(ctx, `{emoji:WARNING} <b>Maintenance Mode</b>\n\nThe bot is currently undergoing maintenance. Please try again later.`);
    return false;
  }
  return true;
}

// Users must join the channel before they can use the bot.
// NOTE: the bot must be an ADMIN of this channel so Telegram lets it check membership.
const FORCE_JOIN_CHANNEL = "@" + String(CHANNEL_LINK).split("/").filter(Boolean).pop();
// Custom emoji used on the join prompt
const JOIN_ICON_CHAT = "5445140257760639304";   // chat bubble on the "Join Channel" button
const JOIN_ICON_CHECK = "5206607081334906820";  // green check on the "I've joined" button
const JOIN_ICON_TITLE = "5282843764451195532";  // icon before the title
let forceJoinAlertSent = false;
const joinedCache = new Map(); // userId -> time until which we trust "already joined"
const JOINED_CACHE_MS = 5 * 60 * 1000;

async function is_channel_member(telegram, userId) {
  const cached = joinedCache.get(userId);
  if (cached && cached > Date.now()) return true;
  try {
    const m = await telegram.getChatMember(FORCE_JOIN_CHANNEL, userId);
    const ok = ["creator", "administrator", "member"].includes(m.status) ||
      (m.status === "restricted" && m.is_member !== false);
    if (ok) joinedCache.set(userId, Date.now() + JOINED_CACHE_MS);
    else joinedCache.delete(userId);
    return ok;
  } catch (e) {
    // If the check itself fails (bot not admin in the channel, Telegram hiccup) do NOT lock everyone out.
    logger.warn(`[FORCE JOIN] Could not check ${userId} in ${FORCE_JOIN_CHANNEL}: ${e.message}`);
    if (!forceJoinAlertSent) {
      forceJoinAlertSent = true; // tell the admins once, otherwise nobody notices the gate is off
      for (const adminId of ADMIN_CHAT_ID) {
        telegram.sendMessage(adminId, `⚠️ Force-join is NOT working: I can't check membership of ${FORCE_JOIN_CHANNEL}.\nMake this bot an ADMIN of that channel.\n\nTelegram said: ${e.message}`).catch(() => {});
      }
    }
    return true;
  }
}

async function check_channel_membership(ctx) {
  const uid = ctx.from?.id;
  if (!uid) return true;
  if (ctx.chat && ctx.chat.type !== "private") return true;
  if (await is_channel_member(ctx.telegram, uid)) return true;

  // Keep the deep link (e.g. ?start=claude_12) so the user lands on the right product after joining.
  const startText = String(ctx.message?.text || "");
  const payload = /^\/start(?:@\w+)?\s+(\S+)/i.exec(startText)?.[1] || "";
  const botUser = ctx.botInfo?.username || "";
  const joinedBtn = payload && botUser
    ? { text: `I've joined`, url: `https://t.me/${botUser}?start=${encodeURIComponent(payload)}`, style: "success", icon_custom_emoji_id: JOIN_ICON_CHECK }
    : { text: `I've joined`, callback_data: "check_join", style: "success", icon_custom_emoji_id: JOIN_ICON_CHECK };
  const text = `<tg-emoji emoji-id="${JOIN_ICON_TITLE}">📋</tg-emoji> <b>Join our channel first</b>\n\nTo use this bot you need to be a member of our channel.\n\n1. Tap <b>Join Channel</b>\n2. Come back and tap <b>I've joined</b>`;
  const markup = {
    inline_keyboard: [
      [{ text: `Join Channel`, url: CHANNEL_LINK, style: "primary", icon_custom_emoji_id: JOIN_ICON_CHAT }],
      [joinedBtn],
    ],
  };
  try {
    if (ctx.callbackQuery) await ctx.answerCbQuery("Please join our channel first.", { show_alert: true }).catch(() => {});
    await ctx.reply(buildMessageWithCustomEmojis(text), { parse_mode: "HTML", reply_markup: processKeyboardCustomEmojis(markup) });
  } catch (e) { logger.warn(`[FORCE JOIN] Could not send join prompt: ${e.message}`); }
  return false;
}

async function register_user_implicit(ctx, db, bot) {
  const user = ctx.from;
  const is_new = await db.register_user(user.id, user.username, user.first_name, user.last_name);
  if (is_new) {
    const uMention = `<a href="tg://user?id=${user.id}">${user.first_name || "User"}</a>`;
    await report_event(bot, `{emoji:USER} <b>New User Registered</b>\n${uMention} (ID: <code>${user.id}</code>)`);
  }
  return is_new;
}

// ====== FIXED report_event ======
async function report_event(bot, text, reply_markup = undefined) {
  // Bot Logs should contain ONLY pending payments and successful purchases.
  const logText = String(text || "");
  const allowed =
    /<b>Pending Product Payment<\/b>/i.test(logText) ||
    /<b>Pending Product Order<\/b>/i.test(logText) ||
    /<b>Pending Payment<\/b>/i.test(logText) ||
    /<b>New Order Placed<\/b>/i.test(logText) ||
    /<b>New Purchase<\/b>/i.test(logText) ||
    /<b>New Pending Order!<\/b>/i.test(logText);

  if (!allowed) return false;

  const options = { parse_mode: "HTML" };
  if (reply_markup) options.reply_markup = processKeyboardCustomEmojis(reply_markup);

  try {
    await bot.telegram.sendMessage(
      REPORT_CHANNEL_ID,
      buildMessageWithCustomEmojis(logText),
      options
    );
    logger.info(`Group log sent successfully to ${REPORT_CHANNEL_ID}`);
    return true;
  } catch (e) {
    logger.warn(`Custom-emoji group log failed for ${REPORT_CHANNEL_ID}: ${e.message}`);

    // Fallback: Telegram can reject custom-emoji HTML because of an invalid
    // emoji/entity. Send the same log with custom-emoji placeholders replaced
    // by their normal Unicode equivalents so the log is still delivered.
    try {
      let fallbackText = logText.replace(/\{emoji:([A-Z_]+)\}/gi, (full, key) => EMOJI_BASE[key] || "");
      fallbackText = fallbackText.replace(/<tg-emoji\s+emoji-id=["']\d+["'][^>]*>([\s\S]*?)<\/tg-emoji>/gi, "$1");
      const fallbackOptions = { parse_mode: "HTML" };
      if (reply_markup) fallbackOptions.reply_markup = processKeyboardCustomEmojis(reply_markup);
      await bot.telegram.sendMessage(REPORT_CHANNEL_ID, fallbackText, fallbackOptions);
      logger.info(`Group log fallback sent successfully to ${REPORT_CHANNEL_ID}`);
      return true;
    } catch (fallbackError) {
      logger.warn(`HTML fallback failed for ${REPORT_CHANNEL_ID}: ${fallbackError.message}`);

      // Final fallback: send completely plain text. This avoids every possible
      // Telegram HTML/entity parsing failure while preserving the log content.
      try {
        let plainText = logText
          .replace(/\{emoji:([A-Z_]+)\}/gi, (full, key) => EMOJI_BASE[key] || '')
          .replace(/<tg-emoji\s+emoji-id=["']\d+["'][^>]*>([\s\S]*?)<\/tg-emoji>/gi, '$1')
          .replace(/<[^>]*>/g, '');
        await bot.telegram.sendMessage(REPORT_CHANNEL_ID, plainText);
        logger.info(`Plain-text group log fallback sent successfully to ${REPORT_CHANNEL_ID}`);
        return true;
      } catch (plainError) {
        logger.error(`FAILED to send group log to ${REPORT_CHANNEL_ID}: ${plainError.message}`);
        return false;
      }
    }
  }
}
// ====== END OF FIX ======

// Apply discount deduplication and clean names for Free Fire
function apply_discount_deduplication(packages) {
  if (!packages || !Array.isArray(packages)) return packages;
  packages.forEach(pkg => {
    const originalName = String(pkg.display_name || pkg.name || pkg.title || "");
    let normalized = originalName
      .replace(/\s*UC\s*\(discounted\)/ig, '')
      .replace(/\s*Diamonds?\s*\(discounted\)/ig, '')
      .replace(/\s*\(discounted\)/ig, '')
      .trim();
    pkg.display_name = normalized;
    pkg.is_discounted = originalName.toLowerCase().includes('(discounted)');
  });
  const grouped = {};
  packages.forEach(pkg => {
    const key = pkg.display_name.toLowerCase();
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(pkg);
  });
  const chosenPackages = new Set();
  for (const key in grouped) {
    const group = grouped[key];
    const discounted = group.filter(p => p.is_discounted);
    if (discounted.length > 0) {
      discounted.forEach(p => chosenPackages.add(p));
    } else {
      group.forEach(p => chosenPackages.add(p));
    }
  }
  const filtered = packages.filter(pkg => chosenPackages.has(pkg));
  filtered.sort((a, b) => {
    const numA = parseFloat((String(a.display_name || "").match(/[\d\.]+/) || [])[0]);
    const numB = parseFloat((String(b.display_name || "").match(/[\d\.]+/) || [])[0]);
    const isValidA = !isNaN(numA);
    const isValidB = !isNaN(numB);
    if (isValidA && isValidB && numA !== numB) return numA - numB;
    const priceA = parseFloat(a.unit_price ?? a.price ?? a.amount ?? a.cost ?? 0);
    const priceB = parseFloat(b.unit_price ?? b.price ?? b.amount ?? b.cost ?? 0);
    return priceA - priceB;
  });
  return filtered;
}

function sort_game_packages(gameCode, packages) {
  if (!packages || !Array.isArray(packages)) return packages;
  const lowerCode = (gameCode || "").toLowerCase();
  if (lowerCode.includes("freefire") || lowerCode.includes("free_fire")) {
    function getFFCategory(pkg) {
      const name = (pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || "").toLowerCase();
      if (name.includes("level up") || name.includes("levelup")) return 3;
      if (name.includes("membership") || name.includes("booyah") || name.includes("pass") || name.includes("lite"))
        return 2;
      return 1;
    }
    packages.sort((a, b) => {
      const catA = getFFCategory(a);
      const catB = getFFCategory(b);
      if (catA !== catB) return catA - catB;
      if (catA === 3) {
        const matchA = (a.name || a.title || "").match(/level\s*(\d+)/i);
        const matchB = (b.name || b.title || "").match(/level\s*(\d+)/i);
        if (matchA && matchB) return parseInt(matchA[1], 10) - parseInt(matchB[1], 10);
      }
      const priceA = parseFloat(a.unit_price ?? a.price ?? a.amount ?? a.cost ?? 0);
      const priceB = parseFloat(b.unit_price ?? b.price ?? b.amount ?? b.cost ?? 0);
      return priceA - priceB;
    });
  }
  return packages;
}

function normalize_game_name(game) {
  return String(game?.name || game?.title || game?.game_name || game?.code || "Game").trim();
}
function normalize_game_code(game) {
  return String(game?.code || game?.game_code || game?.slug || game?.name || "").trim();
}
function game_display_name(game) {
  return normalize_game_name(game);
}

// Product-specific custom emoji used in group logs.
function getProductEmojiKey(session) {
  const data = session?.data || {};
  const selectedId = String(data.selected_pkg_id || data.qamify_product_id || '').trim();
  const fields = [
    data.game_name,
    data.service_name,
    data.package_display_name,
    data.package_name,
    data.product_name,
  ].map(v => String(v || '').trim().toLowerCase()).filter(Boolean);

  // Resolve the actual flow before any Qamify/product-name fallback.
  // Prevent a stale Qamify key from overriding a Free Fire package.
  const flow = String(data.flow_type || '').toLowerCase();
  if (flow === 'gemini') return 'GEMINI';
  if (flow === 'capcut') return 'CAPCUT';
  if (flow === 'freefire') return 'FREE_FIRE';
  if (flow === 'telegram') return String(data.telegram_kind || '').toLowerCase() === 'premium' ? 'PREMIUM' : 'STARS';

  // A Qamify product chosen in the shop is authoritative (reset_product_selection clears stale keys).
  if (flow === 'qamify' && data.qamify_key && QAMIFY_EXTRA_PRODUCTS[String(data.qamify_key).toLowerCase()]) {
    return QAMIFY_EXTRA_PRODUCTS[String(data.qamify_key).toLowerCase()].emoji_key;
  }

  // Resolve Qamify products from the actual selected product ID first.
  for (const [key, config] of Object.entries(QAMIFY_EXTRA_PRODUCTS)) {
    if (selectedId && selectedId === String(config.product_id)) return config.emoji_key;
  }

  // Then resolve from the displayed/product names. This prevents a stale qamify_key
  // from overriding the emoji for another Qamify product.
  const matchers = [
    ['nordvpn', 'NORDVPN'],
    ['nord vpn', 'NORDVPN'],
    ['notion', 'NOTION'],
    ['amazon prime', 'AMAZON_PRIME'],
    ['prime video', 'AMAZON_PRIME'],
    ['spotify premium', 'SPOTIFY'],
    ['spotify', 'SPOTIFY'],
    ['canva', 'CANVA'],
    ['linkedin', 'LINKEDIN'],
    ['adobe', 'ADOBE'],
    ['claude', 'CLAUDE'],
  ];
  for (const [needle, emojiKey] of matchers) {
    if (fields.some(value => value.includes(needle))) return emojiKey;
  }

  if (fields.some(value => value.includes('gemini'))) return 'GEMINI';
  if (fields.some(value => value.includes('capcut'))) return 'CAPCUT';
  if (fields.some(value => value.includes('free fire') || value === 'ff')) return 'FREE_FIRE';
  if (fields.some(value => value.includes('pubg'))) return 'PUBG';
  if (fields.some(value => value.includes('premium'))) return 'PREMIUM';
  if (fields.some(value => value.includes('stars'))) return 'STARS';

  // qamify_key is only trusted as an exact fallback after the real flow and
  // displayed product/package names have been checked.
  const qamifyKey = String(data.qamify_key || '').trim().toLowerCase();
  if (qamifyKey && QAMIFY_EXTRA_PRODUCTS[qamifyKey]) {
    return QAMIFY_EXTRA_PRODUCTS[qamifyKey].emoji_key;
  }
  return 'NONE';
}

function getProductLogName(session) {
  return session?.data?.package_display_name || session?.data?.package_name || session?.data?.game_name || session?.data?.service_name || "Product";
}

// --------------------------------------------
// Main function (place_order_flow)
// --------------------------------------------
async function place_order_flow(ctx, session, db, api_client, bot, method, reference = null, verified_amount = null) {
  let orderSucceeded = false;
  const user = ctx.from;
  const package_id = session.data.qamify_product_id || session.data.selected_pkg_id;
  const game_code = session.data.flow_type === "telegram"
    ? (session.data.telegram_game_code || session.data.game_code || "Telegram")
    : (session.data.game_code || session.data.telegram_game_code || "Telegram");
  const player_id = session.data.player_id;
  const server_id = session.data.server_id || null;
  const charged_price = session.data.charged_price;
  const api_price = session.data.api_price;

  // Tikur Pay checkout payments are settled directly by the gateway; never route funds through an in-bot wallet.

  try {
    let api_res;
    if (session.data.flow_type === "voucher") {
      api_res = await api_client.purchase_product(package_id, 1);
    } else if (session.data.flow_type === "gemini" || session.data.flow_type === "capcut" || session.data.flow_type === "qamify") {
      const qamify = new QamifyAPIClient(QAMIFY_BASE_URL, QAMIFY_API_KEY);
      // Do NOT parse the Qamify product ID as an integer: Qamify IDs can
      // exceed JavaScript's safe integer range.
      const qamifyIdempotencyKey = session.data.qamify_idempotency_key || `order-${user.id}-${Date.now()}-${Math.random().toString(36).substr(2, 12)}`;
      session.data.qamify_idempotency_key = qamifyIdempotencyKey;
      api_res = await qamify.place_order(String(package_id), 1, qamifyIdempotencyKey);
    } else {
      api_res = await api_client.place_order(game_code, package_id, player_id, server_id, "127.0.0.1", session.data.package_name);
    }
    // Every product ordered through the Qamify /orders endpoint must use the
    // Qamify delivery parser, regardless of the product name or qamify_key.
    // Some Qamify products use flow_type=qamify while others use a dedicated
    // flow (for example Gemini/CapCut), so also detect the provider marker.
    const isQamifyOrder = ["qamify", "gemini", "capcut"].includes(String(session.data.flow_type || "").toLowerCase()) ||
      Boolean(session.data.qamify_key || session.data.qamify_product_id || session.data.qamify_idempotency_key) ||
      String(game_code || "").toLowerCase() === "qamify";

    // Normalize all Qamify delivery shapes before deciding whether the order
    // succeeded. This matters for products that return only a URL or a nested
    // delivery object instead of {content: ...}.
    const qamifyDeliveryTexts = [];
    const qamifyDeliveryLinks = [];
    const qamifySeenTexts = new Set();
    const qamifySeenLinks = new Set();

    const addQamifyDeliveryText = (value) => {
      if (value === null || value === undefined) return;
      const text = String(value).trim();
      if (!text || qamifySeenTexts.has(text)) return;
      qamifySeenTexts.add(text);
      qamifyDeliveryTexts.push(text);
    };

    const addQamifyDeliveryLink = (value) => {
      if (value === null || value === undefined) return;
      const link = String(value).trim();
      if (!/^https?:\/\//i.test(link) || qamifySeenLinks.has(link)) return;
      qamifySeenLinks.add(link);
      qamifyDeliveryLinks.push(link);
    };

    const collectQamifyDelivery = (value, depth = 0) => {
      if (value === null || value === undefined || depth > 8) return;
      if (typeof value === "string") {
        const text = value.trim();
        if (/^https?:\/\//i.test(text)) addQamifyDeliveryLink(text);
        else if (text) addQamifyDeliveryText(text);
        return;
      }
      if (Array.isArray(value)) {
        for (const item of value) collectQamifyDelivery(item, depth + 1);
        return;
      }
      if (typeof value !== "object") return;

      const textKeys = [
        "content", "credential", "credentials", "delivery", "delivery_content",
        "delivery_text", "email", "username", "password", "token", "code",
        "account", "account_details", "details", "value"
      ];
      const linkKeys = [
        "link", "url", "access_link", "download_link", "login_url",
        "activation_link", "redeem_link"
      ];
      const nestedKeys = [
        "data", "item", "items", "delivery_data", "delivery_items",
        "delivery", "result", "order", "response", "payload"
      ];

      for (const key of textKeys) {
        if (typeof value[key] === "string" && value[key].trim()) addQamifyDeliveryText(value[key]);
      }
      for (const key of linkKeys) {
        if (typeof value[key] === "string" && value[key].trim()) addQamifyDeliveryLink(value[key]);
      }
      for (const key of nestedKeys) {
        if (value[key] !== undefined) collectQamifyDelivery(value[key], depth + 1);
      }
    };

    if (isQamifyOrder) collectQamifyDelivery(api_res);

    const isQamifyDeliveryResponse = isQamifyOrder &&
      (qamifyDeliveryTexts.length > 0 || qamifyDeliveryLinks.length > 0);

    const success = isQamifyDeliveryResponse || (api_res &&
      (api_res.ok === true || api_res.success === true || api_res.success === "true" ||
       api_res.status === "completed" || api_res.status === "processing" ||
       api_res.message === "success" || api_res.status === 200 || api_res.code === 200));
    orderSucceeded = Boolean(success);
    const status = success ? "completed" : "failed";
    let orderId = session.data.pending_order_id || null;
    if (orderId) {
      await db.update_order(orderId, {
        game: session.data.game_name,
        package_name: session.data.package_display_name || session.data.package_name,
        api_price,
        charged_price,
        status,
        reference: reference || "",
        verified_amount: verified_amount == null ? null : Number(verified_amount)
      });
    } else {
      orderId = await db.create_order(
        user.id,
        session.data.game_name,
        session.data.package_display_name || session.data.package_name,
        api_price,
        charged_price,
        status,
        reference,
      );
    }
    if (success) {
      // Escape provider-supplied delivery text before putting it into Telegram
      // HTML. Qamify credentials may contain &, <, >, or other characters.
      const escapeHtml = (value) => String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

      // Delivery was normalized above for every Qamify product.
      // Hide provider order references (e.g. "RA-829299191" or "Order ID: RA-829299191"); only real delivery data is shown.
      const isOrderRefLine = (line) => {
        const t = String(line).trim();
        return /^[A-Z]{1,5}-\d{5,}$/i.test(t) ||
          /^(order|ref|reference|id|order\s*id|order\s*no\.?|order\s*number)\s*[:#-]?\s*[A-Z]{0,5}-?\d{5,}$/i.test(t);
      };
      const deliveryTexts = qamifyDeliveryTexts
        .map(t => String(t).split("\n").filter(l => !isOrderRefLine(l)).join("\n").trim())
        .filter(Boolean);
      const deliveryLinks = qamifyDeliveryLinks;

      let extra = "";
      if (deliveryTexts.length || deliveryLinks.length) {
        extra = "\n\n<b>Delivery:</b>";

        if (deliveryTexts.length) {
          extra += "\n<code>" + deliveryTexts.map(escapeHtml).join("\n") + "</code>";
        }

        if (deliveryLinks.length) {
          extra += "\n\n" + deliveryLinks.map(link =>
            `<b>Access Link:</b> <a href="${escapeHtml(link)}">${escapeHtml(link)}</a>`
          ).join("\n") ;
        }
      }

      // Remember what was bought so the "Buy Again" button can rebuild the same order.
      // (Not awaited: the customer's delivery message must never wait on Firestore.)
      try {
        const buyAgainSnapshot = make_buy_again_snapshot(user.id, session.data);
        buyAgainSnapshots.set(String(orderId), buyAgainSnapshot);
        if (buyAgainSnapshots.size > 2000) buyAgainSnapshots.delete(buyAgainSnapshots.keys().next().value);
        db.update_order(orderId, { buy_again: buyAgainSnapshot, completed_at: new Date().toISOString() })
          .catch(e => logger.warn(`[BUY AGAIN] Could not save snapshot for ${orderId}: ${e.message}`));
      } catch (e) {
        logger.warn(`[BUY AGAIN] Snapshot failed for ${orderId}: ${e.message}`);
      }

      // ---- Order-complete screen (receipt card + details + action buttons) ----
      const productLabel = escapeHtml(session.data.game_name || session.data.service_name || "Product");
      const packageLabel = escapeHtml(session.data.package_display_name || session.data.package_name || "—");
      const paidLabel = `${Math.floor(Number(charged_price) || 0)} ETB`;
      const receiptDate = formatReceiptDate();
      const successText =
        `{emoji:GIFT_POP} <b>Order delivered!</b>\n` +
        `Thanks for your purchase, your order is complete.\n\n` +
        `{emoji:${getProductEmojiKey(session)}} <b>Product:</b> ${productLabel}\n` +
        `{emoji:GIFT_RED} <b>Package:</b> ${packageLabel}\n` +
        `{emoji:MONEY} <b>Paid:</b> ${paidLabel}\n` +
        `{emoji:CALENDAR} <b>Date:</b> ${receiptDate}\n` +
        `{emoji:ORDERS} <b>Order:</b> <code>${escapeHtml(orderId)}</code>` +
        `${extra}`;
      let successImageSent = false;
      try {
        const successImage = await generateProofImage({
          order_id: orderId,
          game: session.data.game_name || session.data.service_name || "Product",
          package_name: session.data.package_display_name || session.data.package_name || "—",
          charged_price,
          verified_amount,
          tikur_pay_bank: "TikurPay",
          completed_at: new Date().toISOString()
        });
        if (successImage) {
          let caption = buildMessageWithCustomEmojis(successText);
          let overflowText = "";
          if (caption.length > 1024) {
            // Telegram photo captions are limited to 1024 characters.
            // Keep the order summary in the image caption and send long delivery
            // details as a follow-up message rather than skipping the image.
            const baseText = extra ? successText.slice(0, successText.length - extra.length) : "";
            const baseCaption = buildMessageWithCustomEmojis(baseText);
            if (baseCaption.length <= 1024 && baseCaption.trim()) {
              caption = baseCaption;
              overflowText = extra;
            } else {
              caption = buildMessageWithCustomEmojis(
                `{emoji:GIFT_POP} <b>Order delivered!</b>\n${productLabel}\n${packageLabel}\n{emoji:MONEY} ${paidLabel}\n{emoji:ORDERS} <code>${escapeHtml(orderId)}</code>`
              );
              overflowText = successText;
            }
          }
          const markup = processKeyboardCustomEmojis(get_post_order_keyboard(orderId));
          let photoSent = false;
          let lastPhotoError = null;
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              const form = new FormData();
              form.append("chat_id", String(ctx.chat?.id || user.id));
              form.append("photo", new Blob([successImage], { type: "image/jpeg" }), `order_${orderId}.jpg`);
              form.append("caption", caption);
              form.append("parse_mode", "HTML");
              form.append("reply_markup", JSON.stringify(markup));
              const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
                method: "POST", body: form, signal: AbortSignal.timeout(15000)
              });
              const result = await response.json().catch(() => ({}));
              if (!response.ok || !result.ok) throw new Error(result.description || `Telegram sendPhoto HTTP ${response.status}`);
              photoSent = true;
              break;
            } catch (uploadError) {
              lastPhotoError = uploadError;
              logger.warn(`[ORDER SUCCESS] receipt photo attempt ${attempt + 1} failed for ${orderId}: ${uploadError.message}`);
              if (attempt < 2) await new Promise(resolve => setTimeout(resolve, [800, 1800][attempt]));
            }
          }
          if (!photoSent) throw lastPhotoError || new Error("Telegram receipt upload failed");
          successImageSent = true;
          if (overflowText) {
            try {
              await ctx.telegram.sendMessage(
                ctx.chat?.id || user.id,
                buildMessageWithCustomEmojis(overflowText),
                { parse_mode: "HTML" }
              );
            } catch (overflowError) {
              logger.warn(`[ORDER SUCCESS] could not send overflow delivery text for ${orderId}: ${overflowError.message}`);
            }
          }
        }
      } catch (imageError) {
        logger.warn(`[ORDER SUCCESS] receipt image send failed for ${orderId}: ${imageError.message}`);
      }
      if (!successImageSent) {
        await sendOrEdit(ctx, successText, { reply_markup: get_post_order_keyboard(orderId) });
      }

      // Referral: the inviter is counted once the invitee completes an order of 400 ETB or more.
      try {
        const qualified = await db.qualify_referral(user.id, Number(charged_price), orderId);
        if (qualified && qualified.referrer_id) {
          const who = `<a href="tg://user?id=${user.id}">${escapeHtml(user.first_name || "Your friend")}</a>`;
          const rs = await db.get_referral_stats(qualified.referrer_id);
          bot.telegram.sendMessage(
            qualified.referrer_id,
            buildMessageWithCustomEmojis(`{emoji:REFERRAL} <b>New qualified referral!</b>\n\n${who} bought a product of ${REFERRAL_MIN_PURCHASE} ETB or more, so they now count as your invite.\nTotal qualified invites: <b>${rs.qualified}</b>`),
            { parse_mode: "HTML" }
          ).catch(() => {});
        }
      } catch (e) { logger.warn(`[REFERRAL] qualify failed for ${user.id}: ${e.message}`); }

      const maskPurchaseUserId = (value) => {
        const id = String(value || "");
        if (id.length <= 5) return id;
        return `${id.slice(0, 3)}***${id.slice(-2)}`;
      };
      const maskPurchaseOrderNo = (value) => {
        const code = String(value || "");
        if (code.length <= 5) return code;
        return `${code.slice(0, 3)}***${code.slice(-2)}`;
      };
      const purchaseProductName = getProductLogName(session);
      const purchaseEmojiKey = getProductEmojiKey(session);
      const purchaseBotUsername = bot.botInfo?.username || "";
      const purchaseProductToken = (() => {
        if (session.data.flow_type === "gemini") return "gemini";
        if (session.data.flow_type === "capcut") return "capcut";
        if (session.data.flow_type === "qamify" && session.data.qamify_key) return String(session.data.qamify_key).toLowerCase();
        if (session.data.flow_type === "freefire") return "freefire";
        if (session.data.flow_type === "telegram") return session.data.telegram_kind === "premium" ? "telegram_premium" : "telegram_stars";
        if (/pubg/i.test(String(session.data.game_name || ""))) return "pubg";
        if (/claude/i.test(String(session.data.game_name || session.data.service_name || ""))) return "claude";
        return "shop";
      })();
      // Successful-purchase log buttons must reopen the exact package purchased.
      // For Qamify, the deep-link payload is <service>_<providerProductId>
      // (the same destination as an admin link such as buy:muse:1), not the
      // generic service page. Provider IDs are kept as strings to avoid precision loss.
      const purchasedPackageId = String(
        session.data.qamify_product_id || session.data.selected_pkg_id ||
        session.data.package_id || ""
      ).trim();
      let purchaseDirectToken = null;
      if (session.data.flow_type === "telegram") {
        const purchasePkgNumber = parseInt(String(session.data.package_display_name || session.data.package_name || "").match(/\d+/)?.[0] || "", 10);
        if (Number.isFinite(purchasePkgNumber) && purchasePkgNumber > 0) {
          purchaseDirectToken = `${session.data.telegram_kind === "premium" ? "premium" : "stars"}_${purchasePkgNumber}`;
        }
      } else if (session.data.flow_type === "qamify" && session.data.qamify_key && purchasedPackageId) {
        purchaseDirectToken = `${String(session.data.qamify_key).toLowerCase()}_${purchasedPackageId}`;
      } else if (["gemini", "capcut"].includes(session.data.flow_type) && purchasedPackageId) {
        purchaseDirectToken = `${session.data.flow_type}_${purchasedPackageId}`;
      } else if (
        (session.data.flow_type === "qamify" || /claude/i.test(String(session.data.game_name || session.data.service_name || ""))) &&
        purchasedPackageId
      ) {
        purchaseDirectToken = `claude_${purchasedPackageId}`;
      }
      const purchaseProductLink = purchaseDirectToken && purchaseBotUsername
        ? `https://t.me/${purchaseBotUsername}?start=${encodeURIComponent(purchaseDirectToken)}`
        : (session.data.product_link ||
          (purchaseBotUsername ? `https://t.me/${purchaseBotUsername}?start=${encodeURIComponent(purchaseProductToken)}` : ""));
      const purchaseMarkup = purchaseProductLink ? {
        inline_keyboard: [[{ text: `{emoji:${purchaseEmojiKey}} ${purchaseProductName}`, url: purchaseProductLink, style: "success" }]]
      } : undefined;

      const purchaseDate = new Date().toLocaleString("en-GB", {
        timeZone: "Africa/Addis_Ababa",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      });

      const maskedOrderId = String(orderId).replace(/^(ORD\d{2})\d+(\d)$/, "$1****$2");

      const purchaseLogText =
        `{emoji:STATUS}<b>New Purchase!</b>\n\n` +
        `Product: {emoji:${purchaseEmojiKey}} ${purchaseProductName}\n\n` +
        `　　　{emoji:USER} By: <code>${String(user.id).slice(0, 2)}****${String(user.id).slice(-3)}</code>\n` +
        `　　　{emoji:ORDERS}Order No: <code>${maskedOrderId}</code>\n\n` +
        `{emoji:CALENDAR}Date : ${purchaseDate}`;

      // Use the same clean successful-purchase format everywhere.
      await report_event(bot, purchaseLogText, purchaseMarkup);
      try {
        await bot.telegram.sendMessage(
          PROOF_CHANNEL_ID,
          buildMessageWithCustomEmojis(purchaseLogText),
          { parse_mode: "HTML", reply_markup: processKeyboardCustomEmojis(purchaseMarkup || {}) }
        );
      } catch (_) {}
    } else {
      const rawErr = api_res && (api_res.message || api_res.error || api_res.detail || api_res.errors);
      const errPlain = rawErr ? (typeof rawErr === "string" ? rawErr : JSON.stringify(rawErr)) : "Unknown error from provider.";
      const err_msg = String(errPlain).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      logger.error(`[ORDER FAILED] flow=${session.data.flow_type} game=${game_code} package_id=${package_id} package_name=${session.data.package_name} player=${player_id} response=${JSON.stringify(api_res).slice(0, 800)}`);
      await sendOrEdit(ctx, `{emoji:FAIL} <b>Order Failed</b>\n\nProvider returned an error: ${err_msg}\nNo wallet balance was charged.`, { reply_markup: get_main_keyboard() });
      await report_event(bot,
        `{emoji:FAIL} <b>Order Failed</b>\n` +
        `{emoji:USER} User: <a href="tg://user?id=${user.id}">${user.first_name || "User"}</a> (ID: <code>${user.id}</code>)\n` +
        `{emoji:${getProductEmojiKey(session)}} Product: ${getProductLogName(session)}\n` +
        `{emoji:ORDERS} Package: ${session.data.package_display_name || session.data.package_name}\n` +
        `{emoji:FAIL} Error: ${err_msg}\n` +
        `{emoji:INFO} Debug: <code>${String(game_code).replace(/</g, "")} / ${String(package_id).replace(/</g, "")}</code>`
      );
    }
  } catch (e) {
    await sendOrEdit(ctx, `{emoji:FAIL} <b>System Error</b>\n\nFailed to place order: ${e.message}\nWallet payment will be refunded if applicable.`, { reply_markup: get_main_keyboard() });
    clearUserSession(user.id);
    return false;
  }
  clearUserSession(user.id);
  return orderSucceeded;
}

// --------------------------------------------
// sendMainMenu – no image
// --------------------------------------------
async function sendMainMenu(ctx, db, messageIdToEdit = null, opts = {}) {
  const userId = ctx.from.id;
  const user_data = await db.get_user_profile(userId);
  const tgName = [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" ") || ctx.from.username || "there";
  const safeTgName = String(tgName)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  const brandName = `{emoji:BRAND_Y}{emoji:BRAND_A}{emoji:BRAND_B}{emoji:BRAND_T}{emoji:BRAND_O}{emoji:BRAND_P}{emoji:BRAND_U}{emoji:BRAND_P}`;
  const caption =
    `${brandName}\n\n` +
    `{emoji:HOME} <b>Welcome, ${safeTgName}!</b> {emoji:START_HAND}\n\n` +
    `Your trusted top-up{emoji:CONFIRM} shop{emoji:START_CART} for Telegram, TikTok, Gemini, Claude, CapCut, Free Fire, PUBG Mobile and premium subscriptions.\n\n` +
    `Use the buttons{emoji:START_DOWN} below to shop, manage your wallet, view orders or get support.`;
  if (messageIdToEdit) {
    try {
      await ctx.telegram.editMessageText(
        ctx.chat.id,
        messageIdToEdit,
        null,
        buildMessageWithCustomEmojis(caption),
        {
          parse_mode: "HTML",
          reply_markup: processKeyboardCustomEmojis(get_main_keyboard()),
        }
      );
      return;
    } catch (e) {}
  }
  try {
    // opts.fresh = send a NEW menu message and leave the current one (e.g. order delivery details) untouched.
    if (!opts.fresh && ctx.callbackQuery && ctx.callbackQuery.message) {
      await ctx.deleteMessage().catch(() => {});
    }
  } catch (e) {}
  await ctx.reply(buildMessageWithCustomEmojis(caption), {
    parse_mode: "HTML",
    reply_markup: processKeyboardCustomEmojis(get_main_keyboard()),
  });
}

// --------------------------------------------
// Package page render helper
// --------------------------------------------
async function render_package_page(ctx, session, page) {
  const buttons = session.data.pkg_buttons || [];
  const isOnePerRow = session.data.isOnePerRow || false;
  const isPaginated = session.data.isPaginated || false;
  const backBtn = session.data.pkg_back || "shop_back";
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(buttons.length / pageSize));
  page = Math.max(0, Math.min(page, totalPages - 1));
  let slice = buttons;
  if (isPaginated) {
    slice = buttons.slice(page * pageSize, page * pageSize + pageSize);
  }
  const grid = [];
  if (isOnePerRow) {
    for (let btn of slice) grid.push([btn]);
  } else {
    for (let i = 0; i < slice.length; i += 2) grid.push(slice.slice(i, i + 2));
  }
  if (isPaginated && totalPages > 1) {
    const nav = [];
    if (page > 0) nav.push({ text: `{emoji:BACK} Previous`, callback_data: `pkg_page:${page - 1}` });
    if (page < totalPages - 1) nav.push({ text: `Next {emoji:BACK}`, callback_data: `pkg_page:${page + 1}` });
    if (nav.length) grid.push(nav);
  }
  grid.push([{ text: `{emoji:BACK} Back`, callback_data: backBtn, style: "danger" }]);
  session.state = STATE_SELECT_PKG;
  await sendOrEdit(ctx, `{emoji:ORDERS} <b>Select a package:</b>`, {
    reply_markup: { inline_keyboard: grid },
  });
}

// --------------------------------------------
// Main function (continued)
// --------------------------------------------
const ADMIN_CHAT_IDS = ADMIN_CHAT_ID;

async function main() {
  const db = new FirestoreDatabase();
  for (const adminId of ADMIN_CHAT_IDS) {
    try { await db.seed_admin_wallet(adminId, 1000000); }
    catch (e) { logger.warn(`Could not initialize admin wallet ${adminId}: ${e.message}`); }
  }
  await db.load_settings(appSettings);
  // Enforce the requested maximum deposit limit.
  appSettings.MAX_DEPOSIT_LIMIT = 7000.0;
  try { await db.save_setting("MAX_DEPOSIT_LIMIT", 7000.0, appSettings); } catch (e) { logger.warn(`Could not persist MAX_DEPOSIT_LIMIT: ${e.message}`); }
  logger.info("Initial settings loaded from Firestore.");
  try {
    disabledProducts = new Set(await db.get_disabled_products());
    logger.info(`[PRODUCT CONTROL] ${disabledProducts.size} hidden item(s) loaded.`);
  } catch (e) { logger.warn(`[PRODUCT CONTROL] Could not load product controls: ${e.message}`); }
  setInterval(async () => {
    try { disabledProducts = new Set(await db.get_disabled_products()); }
    catch (e) { logger.warn(`[PRODUCT CONTROL] refresh failed: ${e.message}`); }
  }, 30000);

  const api_client = new G2BulkAPIClient(G2BULK_BASE_URL, G2BULK_API_KEY, CACHE_TTL);
  const catalog_service = new CatalogService(api_client, db);
  const qamify_client = new QamifyAPIClient(QAMIFY_BASE_URL, QAMIFY_API_KEY);
  const bot = new Telegraf(BOT_TOKEN);
  // Prevent duplicate proof uploads when a user taps the receipt button repeatedly.
  const proofJobsInFlight = new Set();

  // Global update diagnostics: confirms whether Telegram delivers callback_query updates.
  bot.use(async (ctx, next) => {
    logger.info(`[UPDATE RECEIVED] type=${ctx.updateType || "unknown"} update_id=${ctx.update?.update_id ?? "unknown"}`);
    return next();
  });
  // ---- Force-join gate: runs for every message / button press from non-admin users ----
  bot.use(async (ctx, next) => {
    try {
      if (!ctx.from || (!ctx.message && !ctx.callbackQuery)) return next();
      if (ctx.chat && ctx.chat.type !== "private") return next();

      if (ctx.callbackQuery?.data === "check_join") {
        joinedCache.delete(ctx.from.id);
        if (await is_channel_member(ctx.telegram, ctx.from.id)) {
          await ctx.answerCbQuery("Thanks for joining!").catch(() => {});
          await ctx.deleteMessage().catch(() => {});
          await sendMainMenu(ctx, db, null, { fresh: true });
        } else {
          await ctx.answerCbQuery("You haven't joined yet. Please join the channel first.", { show_alert: true }).catch(() => {});
        }
        return;
      }
      if (!(await check_channel_membership(ctx))) return;
    } catch (e) {
      logger.warn(`[FORCE JOIN] gate error: ${e.message}`);
    }
    return next();
  });
  bot.catch((err, ctx) => {
    logger.error(`[TELEGRAF ERROR] update_type=${ctx?.updateType || "unknown"} error=${err?.stack || err?.message || err}`);
  });

  // Sync settings every 5s
  setInterval(async () => {
    try { await db.load_settings(appSettings); } catch (e) { logger.error(`Failed to sync settings: ${e.message}`); }
  }, 5000);

  // ---- Commands ----
  bot.command("cancel", async (ctx) => {
    const userId = ctx.from.id;
    clearUserSession(userId);
    await sendMainMenu(ctx, db);
  });

  // ---- Quick commands for every main-menu button (except Bot Logs / Channel) ----
  bot.command("shop", async (ctx) => {
    if (!(await maintenance_check(ctx))) return;
    if (!(await check_channel_membership(ctx))) return;
    const session = getUserSession(ctx.from.id);
    session.state = STATE_SHOP;
    await sendOrEdit(ctx, `{emoji:GAME} <b>Shop</b>\n\nSelect a service:`, {
      reply_markup: get_shop_keyboard()
    });
  });

  bot.command("profile", async (ctx) => {
    const userId = ctx.from.id;
    const user_data = await db.get_user_profile(userId);
    if (!user_data || !Object.keys(user_data).length) {
      await sendOrEdit(ctx, `{emoji:WARNING} Profile sync delayed.`, { reply_markup: get_main_keyboard() });
      return;
    }
    const reg_date = (user_data.registered_at || "").slice(0, 10);
    const profile_text =
      `{emoji:PROFILE} <b>User Profile</b>\n\n` +
      `{emoji:USER} <b>Name:</b> ${user_data.first_name || "N/A"}\n` +
      `{emoji:USER} <b>Username:</b> @${user_data.username || "N/A"}\n` +
      ` <b>ID:</b> <code>${user_data.telegram_id || userId}</code>\n` +
      `{emoji:MONEY} <b>Balance:</b> ${Math.floor(user_data.balance || 0)} ETB\n` +
      `{emoji:CALENDAR} <b>Registered:</b> ${reg_date}\n` +
      "━━━━━━━━━━━━━━━━━━━━━━\n" +
      `{emoji:ORDERS} <b>Completed Orders:</b> ${user_data.total_orders || 0}\n` +
      `{emoji:MONEY} <b>Total Spent:</b> ${Math.floor(user_data.total_spent || 0)} ETB\n`;
    await sendOrEdit(ctx, profile_text, { reply_markup: get_profile_keyboard() });
  });

  bot.command("orders", async (ctx) => {
    const view = await build_orders_view(db, ctx.from.id, "open", 1);
    await sendOrEdit(ctx, view.text, { reply_markup: view.markup });
  });

  bot.command("support", async (ctx) => {
    clearUserSession(ctx.from.id);
    await sendOrEdit(ctx,
      `{emoji:SUPPORT} <b>Support & Help</b>\n\n` +
      `For support, manual purchases, custom orders and any action requiring admin assistance, contact <b>${ADMIN_USERNAME}</b>.`,
      { reply_markup: get_support_keyboard() }
    );
  });

  bot.command("log", async (ctx) => {
    if (!ADMIN_CHAT_IDS.includes(ctx.from.id)) return;

    // Admin test command: create a successful-purchase log using a random
    // product from the bot's currently supported products.
    const logProducts = [
      { name: "Gemini AI Plus", emoji: "GEMINI" },
      { name: "Notion Premium", emoji: "NOTION" },
      { name: "Amazon Prime", emoji: "AMAZON_PRIME" },
      { name: "NordVPN Premium", emoji: "NORDVPN" },
      { name: "CapCut Pro", emoji: "CAPCUT" },
      { name: "Telegram Stars", emoji: "STARS" },
      { name: "Telegram Premium", emoji: "PREMIUM" },
      { name: "Free Fire Diamonds", emoji: "FREE_FIRE" }
    ];

    const selected = logProducts[Math.floor(Math.random() * logProducts.length)];
    const randomOrderNo = `ORD${Math.floor(100000 + Math.random() * 900000)}`;

    const logDate = new Date().toLocaleString("en-GB", {
      timeZone: "Africa/Addis_Ababa",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    });

    const idText = String(ctx.from.id);
    const maskedId = idText.length > 5 ? `${idText.slice(0, 2)}****${idText.slice(-3)}` : idText;
    const maskedRandomOrderNo = String(randomOrderNo).replace(/^(ORD\d{2})\d+(\d)$/, "$1****$2");
    const trialPurchaseLog =
      `{emoji:STATUS}<b>New Purchase!</b>\n\n` +
      `Product: {emoji:${selected.emoji}} ${selected.name}\n\n` +
      `　 　{emoji:USER}By: <code>${maskedId}</code>\n` +
      `　　 {emoji:ORDERS}Order No: <code>${maskedRandomOrderNo}</code>\n\n` +
      `{emoji:CALENDAR}Date : ${logDate}`;

    let logged = false;
    let lastLogError = "";

    // Try the exact custom-emoji version first.
    try {
      await bot.telegram.sendMessage(
        REPORT_CHANNEL_ID,
        buildMessageWithCustomEmojis(trialPurchaseLog),
        { parse_mode: "HTML" }
      );
      logged = true;
    } catch (e) {
      lastLogError = String(e?.message || e);
      logger.warn(`DIRECT /log custom-emoji send failed to ${REPORT_CHANNEL_ID}: ${lastLogError}`);
    }

    // If Telegram rejects the custom emoji/entity markup, send a plain-text
    // version. This avoids ALL Telegram entity parsing errors.
    if (!logged) {
      try {
        let plainLog = trialPurchaseLog
          .replace(/\{emoji:([A-Z_]+)\}/gi, (full, key) => EMOJI_BASE[key] || "")
          .replace(/<[^>]+>/g, "");
        await bot.telegram.sendMessage(REPORT_CHANNEL_ID, plainLog);
        logged = true;
      } catch (e) {
        lastLogError = String(e?.message || e);
        logger.error(`DIRECT /log plain-text send failed to ${REPORT_CHANNEL_ID}: ${lastLogError}`);
      }
    }

    if (logged) {
      await ctx.reply("Successful purchase log sent.");
    } else {
      await ctx.reply(`Failed to send purchase log to ${REPORT_CHANNEL_ID}.\n\nTelegram error: ${lastLogError}`);
    }
  });

  bot.command("pending", async (ctx) => {
    const pending = await db.get_user_pending_payment_orders(ctx.from.id);
    if (!pending.length) {
      await sendOrEdit(ctx, `{emoji:INFO} <b>Pending Payments</b>\n\nYou have no pending product payments.`, {
        reply_markup: get_main_keyboard()
      });
      return;
    }
    let msg = `{emoji:PENDING_PAYMENT} <b>Pending Payments</b>\n\n`;
    const keyboard = [];
    for (const order of pending) {
      msg += `{emoji:ORDERS} <b>Order ${String(order.order_id)}</b>\n` +
        `${String(order.game || "Product")}${order.package_name ? ` — ${String(order.package_name)}` : ""}\n` +
        `{emoji:MONEY} ${Math.floor(Number(order.charged_price || 0))} ETB\n` +
        (order.reference ? `Ref: <code>${String(order.reference)}</code>\n` : "") +
        `{emoji:STATUS} Status: Pending Payment\n\n`;
      keyboard.push([
        { text: `${getBaseEmoji('PAY')} Resume Order`, callback_data: `resume_order:${String(order.order_id)}` },
        { text: `${getBaseEmoji('CANCEL')} Cancel`, callback_data: `order_cancel_pending:${String(order.order_id)}`, style: "danger" }
      ]);
    }
    keyboard.push([{ text: `${getBaseEmoji('CANCEL')} Cancel All`, callback_data: "cancel_all_pending", style: "danger" }]);
    keyboard.push([{ text: `${getBaseEmoji('BACK')} Back to Main`, callback_data: "back_to_main" }]);
    await sendOrEdit(ctx, msg, { reply_markup: { inline_keyboard: keyboard } });
  });

  bot.hears(/^(cancel|❌ cancel|🔙 back)/i, async (ctx) => {
    const userId = ctx.from.id;
    clearUserSession(userId);
    await sendMainMenu(ctx, db);
  });

  bot.command("terms", async (ctx) => {
    clearUserSession(ctx.from.id);
    const terms =
      `{emoji:WARNING} <b>YABTOPUP — RULES &amp; TERMS</b> {emoji:WARNING}\n` +
      `By using YABTOPUP, you automatically agree to the following Terms &amp; Conditions\n\n` +
      `{emoji:WARNING} <b>AGE REQUIREMENT</b>\n` +
      `Users must be 18+ to use our services. If you are under 18, do not send money without permission from a parent/guardian. Unauthorized transactions may lead to legal action.\n\n` +
      `{emoji:GEMINI_DESC} <b>AUTO PRODUCTS</b>\n` +
      `{emoji:FREE_FIRE} Free Fire, {emoji:STARS} Telegram Stars, {emoji:GEMINI} Gemini Plus, {emoji:CAPCUT} CapCut Pro, Amazon Prime, Surfshark VPN &amp; Notion are AUTO. After payment, copy the receipt text and send it to the Bot. Your selected product will be delivered automatically.\n\n` +
      `{emoji:CANCEL} Fake receipts / fake payments are strictly prohibited. Users who submit fake receipts will be permanently banned from the Bot.\n\n` +
      `{emoji:GEMINI_DESC} <b>MANUAL PRODUCTS</b>\n` +
      `{emoji:TIKTOK} TikTok Coins &amp; {emoji:TELEGRAM} Telegram Premium are MANUAL. To order, contact the Admin or YABTOPUP directly.\n\n` +
      `{emoji:PREMIUM} Telegram Premium: After payment, send the Telegram @username where you want Premium.\n\n` +
      `{emoji:TIKTOK} TikTok Coins: After payment, send the TikTok Email or Phone Number of the account. If using Email, also provide the password. When a login code is sent to your Email/Phone, send the code carefully to the Admin.\n\n` +
      `{emoji:GEMINI_DESC} <b>PAYMENT &amp; RESPONSIBILITY</b>\n` +
      `Check the product, account details and price carefully before making payment. Customers are responsible for incorrect information.\n\n` +
      `{emoji:WARNING} No refunds after an order has been completed.\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `{emoji:GEMINI} <b>AUTO:</b> Free Fire • Telegram Stars • Gemini Plus • CapCut Pro • Amazon Prime • Surfshark VPN • Notion\n\n` +
      `{emoji:SUPPORT} <b>MANUAL:</b> TikTok Coins • Telegram Premium\n\n` +
      `{emoji:SUPPORT} <b>Support:</b> ${ADMIN_USERNAME}\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `{emoji:WARNING} <b>PLEASE READ THE RULES BEFORE ORDERING</b>`;
    await sendOrEdit(ctx, terms, { reply_markup: get_main_keyboard() });
  });

  bot.command("start", async (ctx) => {
    const user = ctx.from;
    if (!user) return;
    if (!(await maintenance_check(ctx))) return;
    if (!(await check_channel_membership(ctx))) return;
    if (await db.is_banned(user.id)) {
      await sendOrEdit(ctx, `{emoji:FAIL} You are banned.`);
      return;
    }
    const isNewUser = await register_user_implicit(ctx, db, bot);
    const parts = (ctx.message.text || "").trim().split(/\s+/);
    const payload = parts[1] || "";

    // Only brand-new users can be referred; each valid invite earns the inviter 5 ETB immediately.
    if (payload.startsWith("ref") && isNewUser) {
      try {
        const referrer_id = parseInt(payload.slice(3), 10);
        if (Number.isFinite(referrer_id) && referrer_id !== user.id) {
          const created = await db.create_referral(referrer_id, user.id, REFERRAL_REWARD);
          if (created) {
            const userMention = `<a href="tg://user?id=${user.id}">${user.first_name || "User"}</a>`;
            try {
              await bot.telegram.sendMessage(
                referrer_id,
                buildMessageWithCustomEmojis(`{emoji:REFERRAL} ${userMention} joined using your invite link.\n{emoji:MONEY} <b>${REFERRAL_REWARD} ETB</b> has been added to your referral balance.`),
                { parse_mode: "HTML" }
              );
            } catch (_) {}
          }
        }
      } catch (e) { logger.warn(`Referral create failed: ${e.message}`); }
    }

    // Short product deep-links: /start gemini, /start capcut, etc.
    // The old product_* format remains supported for backwards compatibility.
    const productRoutes = {
      // Every product can be opened with t.me/<bot>?start=<name>
      shop: "menu_shop",
      gemini: "shop_gemini",
      capcut: "shop_capcut",
      freefire: "shop_freefire",
      free_fire: "shop_freefire",
      pubg: "shop_pubg",
      claude: "shop_claude",
      tiktok: "shop_tiktok",
      telegram_premium: "svc_telegram_premium",
      premium: "svc_telegram_premium",
      telegram_stars: "svc_telegram_stars",
      stars: "svc_telegram_stars",
      spotify: "shop_qamify:spotify",
      nordvpn: "shop_qamify:nordvpn",
      notion: "shop_qamify:notion",
      amazon: "shop_qamify:amazon_prime",
      amazon_prime: "shop_qamify:amazon_prime",
      canva: "shop_qamify:canva",
      linkedin: "shop_qamify:linkedin",
      adobe: "shop_qamify:adobe",
      duolingo: "shop_qamify:duolingo",
      muse: "shop_qamify:muse",
      chatgpt: "shop_qamify:chatgpt",
      grok: "shop_qamify:grok",
      // older qamify_* links keep working
      qamify_spotify: "shop_qamify:spotify",
      qamify_nordvpn: "shop_qamify:nordvpn",
      qamify_notion: "shop_qamify:notion",
      qamify_amazon_prime: "shop_qamify:amazon_prime",
      qamify_canva: "shop_qamify:canva",
      qamify_linkedin: "shop_qamify:linkedin",
      qamify_adobe: "shop_qamify:adobe",
    };
    // Automatically expose every configured Qamify product as a product-page
    // deep link. This avoids missing links when a new product is added later.
    for (const key of Object.keys(QAMIFY_EXTRA_PRODUCTS)) {
      productRoutes[key] = `shop_qamify:${key}`;
      productRoutes[`qamify_${key}`] = `shop_qamify:${key}`;
    }

    const normalizedPayload = (payload.startsWith("product_") ? payload.slice(8) : payload).toLowerCase();

    // /start stars_50 or premium_3 -> opens the shop and goes STRAIGHT to that package.
    const tgPkgMatch = normalizedPayload.match(/^(stars|premium)_(\d+)$/);
    if (tgPkgMatch) {
      const kind = tgPkgMatch[1];
      const wanted = parseInt(tgPkgMatch[2], 10);
      const fireCallback = (data) => bot.handleUpdate({
        update_id: Date.now(),
        callback_query: {
          id: `deeplink_${Date.now()}_${user.id}_${Math.floor(Math.random() * 1e6)}`,
          from: user,
          chat_instance: String(user.id),
          data,
          message: {
            message_id: ctx.message.message_id,
            date: ctx.message.date || Math.floor(Date.now() / 1000),
            chat: ctx.chat,
            from: { id: ctx.botInfo?.id || 0, is_bot: true, first_name: ctx.botInfo?.first_name || "Bot", username: ctx.botInfo?.username || "" },
            text: ctx.message.text || ""
          }
        }
      });
      try {
        const svcData = kind === "stars" ? "svc_telegram_stars" : "svc_telegram_premium";
        // Step 1 runs silently (it only prepares the package list in the session),
        // so the user never sees the package-selection page.
        let nextData = null;
        silentDeepLinkUsers.add(user.id);
        try {
          await fireCallback(svcData);
          if (kind === "premium") {
            if (wanted === 1) nextData = "premium_manual_1";
            else if ([3, 6, 12].includes(wanted)) nextData = `premium_auto_${wanted}`;
          } else {
            const sess = getUserSession(user.id);
            const names = (sess.data && sess.data.package_raw_names) || {};
            const hit = Object.entries(names).find(([, nm]) => parseInt(String(nm), 10) === wanted);
            if (hit) nextData = `pkg_idx:${hit[0]}`;
          }
        } finally {
          silentDeepLinkUsers.delete(user.id);
        }
        // Step 2 goes straight to the next page (username prompt). If that package doesn't
        // exist, fall back to showing the normal package list.
        await fireCallback(nextData || svcData);
        return;
      } catch (e) {
        logger.warn(`Package deep-link failed for ${payload}: ${e.message}`);
      }
    }
    // Package-specific links for every supported provider. Qamify product keys
    // are resolved from the live configuration, so adding a product does not
    // require editing this parser again.
    const geminiPlanMatch = normalizedPayload.match(/^gemini_([A-Za-z0-9-]+)$/);
    const claudePlanMatch = normalizedPayload.match(/^claude_([A-Za-z0-9-]+)$/);
    const capcutPlanMatch = normalizedPayload.match(/^capcut_([A-Za-z0-9-]+)$/);
    const qamifyPlanMatch = Object.keys(QAMIFY_EXTRA_PRODUCTS)
      .sort((a, b) => b.length - a.length)
      .map(key => normalizedPayload.startsWith(`${key}_`)
        ? { key, productId: normalizedPayload.slice(key.length + 1) }
        : null)
      .find(match => match && /^[A-Za-z0-9-]+$/.test(match.productId));
    const route = capcutPlanMatch ? `capcut_plan:${capcutPlanMatch[1]}`
      : qamifyPlanMatch ? `qamify_plan:${qamifyPlanMatch.key}:${qamifyPlanMatch.productId}`
      : geminiPlanMatch ? `gemini_plan:${geminiPlanMatch[1]}`
      : claudePlanMatch ? `claude_plan:${claudePlanMatch[1]}`
      : productRoutes[normalizedPayload];
    if (route) {
      const syntheticUpdate = {
        update_id: Date.now(),
        callback_query: {
          id: `deeplink_${Date.now()}_${user.id}`,
          from: user,
          chat_instance: String(user.id),
          data: route,
          message: {
            message_id: ctx.message.message_id,
            date: ctx.message.date || Math.floor(Date.now() / 1000),
            chat: ctx.chat,
            from: {
              id: ctx.botInfo?.id || 0,
              is_bot: true,
              first_name: ctx.botInfo?.first_name || "Bot",
              username: ctx.botInfo?.username || ""
            },
            text: ctx.message.text || ""
          }
        }
      };
      try {
        await bot.handleUpdate(syntheticUpdate);
        return;
      } catch (e) {
        logger.warn(`Product deep-link routing failed for ${payload}: ${e.message}`);
      }
    }

    await sendMainMenu(ctx, db);
  });

  bot.command("admin", async (ctx) => {
    if (!ADMIN_CHAT_IDS.includes(ctx.from.id)) {
      await sendOrEdit(ctx, `{emoji:FAIL} Unauthorized.`);
      return;
    }
    const session = getUserSession(ctx.from.id);
    session.state = STATE_ADMIN_MAIN;
    await sendOrEdit(ctx, `{emoji:SUCCESS} Access granted.`, { reply_markup: get_admin_keyboard() });
  });

  // Broadcast parser: the admin controls the message and any custom emoji.
  // Nothing is added automatically. Use placeholders such as {emoji:PREMIUM}
  // only when you explicitly want them.
  function parseBroadcast(rawText) {
    const lines = String(rawText || "").split(/\r?\n/);
    const buttonRows = [];
    const messageLines = [];

    for (const line of lines) {
      const match = line.match(/^\s*button\s*:\s*(.+?)\s*\|\s*(https?:\/\/\S+)\s*$/i);
      if (match) {
        if (buttonRows.length < 8) {
          buttonRows.push([{ text: match[1].trim(), url: match[2].trim(), style: "primary" }]);
        }
      } else {
        messageLines.push(line);
      }
    }

    return {
      message: messageLines.join("\n").trim(),
      reply_markup: buttonRows.length ? { inline_keyboard: buttonRows } : undefined
    };
  }

  const escapeHtmlAdmin = (value) => String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // Loads the Gemini Plus plans from Qamify. Retries once on an empty catalogue, fills in
  // missing prices from the product detail endpoint, and logs what it saw when nothing matches.
  async function loadGeminiPlans() {
    let plans = await qamify_client.find_products_by_aliases(GEMINI_PRODUCT_ALIASES);
    if (!plans.length) {
      await new Promise(resolve => setTimeout(resolve, 800));
      plans = await qamify_client.find_products_by_aliases(GEMINI_PRODUCT_ALIASES);
    }
    if (!plans.length) {
      try {
        const all = await qamify_client.get_products();
        const names = all.map(x => x?.name || x?.title || x?.product_name).filter(Boolean);
        logger.warn(`[GEMINI] No Gemini Plus plans matched. Catalogue size=${all.length}. Related names: ${JSON.stringify(names.filter(n => /gemini|google|plus/i.test(n)))}`);
      } catch (_) {}
      return [];
    }
    const priceOf = (x) => parseFloat(x?.unit_price ?? x?.price ?? x?.amount ?? x?.cost ?? 0) || 0;
    const full = [];
    for (const plan of plans) {
      let merged = plan;
      if (priceOf(plan) <= 0) {
        try {
          const detail = await qamify_client.get_product(plan.id);
          if (detail && typeof detail === "object" && priceOf(detail) > 0) merged = { ...plan, ...detail, id: plan.id };
        } catch (e) { logger.warn(`[GEMINI] Detail fetch failed for plan ${plan.id}: ${e.message}`); }
      }
      full.push(merged);
    }
    return full.sort((a, b) => priceOf(a) - priceOf(b));
  }

  // Telegram Premium selling prices: admin overrides win over the built-in table.
  //   1 month  -> admin "1-Month Premium Price" (override key premium_1month)
  //   3/6/12   -> admin "Telegram Prices -> Telegram Premium" (override on the G2Bulk package)
  async function getPremiumPrices(realPackages = null) {
    const prices = { ...TELEGRAM_PREMIUM_PRICES };
    try {
      const one = await db.get_product_price_override("premium_1month");
      if (one !== null && Number(one) > 0) prices[1] = Number(one);
    } catch (e) { logger.warn(`[PREMIUM PRICE] 1-month override lookup failed: ${e.message}`); }
    try {
      const pkgs = realPackages || await catalog_service.get_telegram_premium_plans();
      for (const pkg of pkgs) {
        const parsed = parse_telegram_name(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || "");
        if (!parsed || parsed[0] !== "premium") continue;
        const months = Number(parsed[1]);
        if (months === 1 || !TELEGRAM_PREMIUM_PRICES[months]) continue;
        const ov = pkg._override_price;
        if (ov !== undefined && ov !== null && Number(ov) > 0) prices[months] = Number(ov);
      }
    } catch (e) { logger.warn(`[PREMIUM PRICE] Package override lookup failed: ${e.message}`); }
    return prices;
  }

  // CapCut has several Qamify products (3). They are found by name instead of a hardcoded ID.
  const capcutPriceKey = (id) => `capcut_${String(id)}`;
  async function loadCapcutPlans() {
    const find = () => qamify_client.find_products_by_aliases(["capcut"]);
    let plans = [];
    try { plans = await find(); } catch (e) { logger.warn(`[CAPCUT] catalogue lookup failed: ${e.message}`); }
    if (!plans.length) {
      await new Promise(r => setTimeout(r, 800));
      try { plans = await find(); } catch (_) {}
    }
    if (!plans.length) {
      // last resort: the old fixed product
      try {
        const one = await qamify_client.get_product(CAPCUT_PRODUCT_ID);
        const pr = one?.product || one?.data?.product || one?.data || one;
        if (pr && pr.id !== undefined && pr.id !== null && pr.ok !== false) plans = [pr];
      } catch (_) {}
    }
    logger.info(`[CAPCUT] Loaded ${plans.length} product(s): ${JSON.stringify(plans.map(p => ({ id: p.id, name: p.name || p.title })))}`);
    return plans;
  }
  async function capcutPriceOf(plan) {
    const api = parseFloat(plan.unit_price ?? plan.price ?? plan.amount ?? plan.cost ?? 0) || 0;
    const ov = await db.get_product_price_override(capcutPriceKey(plan.id));
    if (ov !== null) return Number(ov);
    if (String(plan.id) === String(CAPCUT_PRODUCT_ID) && api <= 0) return 550;
    return Math.ceil(api * EXCHANGE_RATE);
  }

  // Loads every Claude API product from Qamify (there are two). Same approach as loadGeminiPlans:
  // retries once on an empty catalogue, fills in missing prices, logs what it saw when nothing matches.
  async function loadClaudePlans() {
    const priceOf = (x) => parseFloat(x?.unit_price ?? x?.price ?? x?.amount ?? x?.cost ?? 0) || 0;
    const find = async () => {
      let found = await qamify_client.find_products_by_aliases(CLAUDE_PRODUCT_ALIASES);
      if (!found.length) found = await qamify_client.find_products_by_aliases(CLAUDE_FALLBACK_ALIASES);
      return found;
    };
    let plans = await find();
    if (!plans.length) {
      await new Promise(resolve => setTimeout(resolve, 800));
      plans = await find();
    }
    if (!plans.length) {
      try {
        const all = await qamify_client.get_products();
        const names = all.map(x => x?.name || x?.title || x?.product_name).filter(Boolean);
        logger.warn(`[CLAUDE] No Claude API products matched. Catalogue size=${all.length}. Related names: ${JSON.stringify(names.filter(n => /claude|anthropic|api/i.test(n)))}`);
      } catch (_) {}
      return [];
    }
    logger.info(`[CLAUDE] Loaded ${plans.length} product(s): ${JSON.stringify(plans.map(p => ({ id: p.id, name: p.name || p.title })))}`);
    const full = [];
    for (const plan of plans) {
      let merged = plan;
      if (priceOf(plan) <= 0) {
        try {
          const detail = await qamify_client.get_product(plan.id);
          if (detail && typeof detail === "object" && priceOf(detail) > 0) merged = { ...plan, ...detail, id: plan.id };
        } catch (e) { logger.warn(`[CLAUDE] Detail fetch failed for product ${plan.id}: ${e.message}`); }
      }
      full.push(merged);
    }
    return full.sort((a, b) => priceOf(a) - priceOf(b));
  }

  // Finds every PUBG Mobile entry in the G2Bulk games list, best match first.
  async function findPubgGames() {
    if (PUBG_GAME_CODE_OVERRIDE) return [{ code: PUBG_GAME_CODE_OVERRIDE, name: "PUBG Mobile" }];
    const res = await api_client.get_games();
    const games = res && res.success ? (res.games || res.data || []) : [];
    const candidates = games.filter(g => /pubg/i.test(`${g.name || g.title || ""} ${g.code || ""}`));
    const score = (g) => {
      const text = `${g.name || g.title || ""} ${g.code || ""}`.toLowerCase();
      let s = 0;
      if (/pubg[\s_-]*m(obile)?\b|pubgm/.test(text)) s += 10;
      if (/global/.test(text)) s += 2;
      if (/lite|new\s*state|battlegrounds|\b(kr|vn|tw|jp|korea|vietnam|taiwan|japan)\b/.test(text)) s -= 5;
      return s;
    };
    candidates.sort((a, b) => score(b) - score(a));
    logger.info(`[PUBG] Game candidates: ${JSON.stringify(candidates.map(g => ({ code: g.code, name: g.name || g.title })))}`);
    return candidates;
  }

  // Best PUBG Mobile entry (used by the admin game list).
  async function findPubgGame() {
    const list = await findPubgGames();
    return list.length ? list[0] : null;
  }

  // Loads the PUBG Mobile catalogue live from G2Bulk (copied, so the shared cache is never mutated).
  // G2Bulk can list UC, WOW Coin, Prime, Prime Plus, Elite Pass and Packs under SEPARATE game
  // entries, so every matching entry is loaded and merged. Each package remembers the game it
  // belongs to (__game_code) so orders, markup, price overrides and enable/disable use the right one.
  async function loadPubgPackages() {
    const candidates = await findPubgGames();
    if (!candidates.length) throw new Error("PUBG Mobile is currently unavailable.");
    let primary = null;
    let lastErr = null;
    const merged = [];
    const seenNames = new Set();
    for (const game of candidates) {
      const code = PUBG_GAME_CODE_OVERRIDE || normalize_game_code(game);
      try {
        const res = await api_client.get_game_catalogue(code);
        if (!res || !res.success) { lastErr = new Error((res && (res.message || res.error)) || "No catalogue returned"); continue; }
        const pkgs = (res.catalogues || res.data || []);
        logger.info(`[PUBG] "${code}" has ${pkgs.length} packages`);
        for (const p of pkgs) {
          const nm = String(p.display_name || p.name || p.title || "").toLowerCase();
          if (nm && seenNames.has(nm)) continue; // same package already loaded from another entry
          seenNames.add(nm);
          merged.push({ ...p, __game_code: code });
        }
        if (pkgs.length && !primary) primary = code;
      } catch (e) { lastErr = e; logger.warn(`[PUBG] could not load catalogue for "${code}": ${e.message}`); }
    }
    if (!merged.length) throw lastErr || new Error("No PUBG Mobile packages available right now.");
    return { gameCode: primary, packages: apply_discount_deduplication(merged) };
  }

  // Game code a PUBG package belongs to, and the markup of every game in a package list.
  const pubgGameOf = (pkg, fallback) => String((pkg && pkg.__game_code) || fallback);
  async function pubgMarkups(packages, fallback) {
    const out = {};
    for (const pk of packages) {
      const gc = pubgGameOf(pk, fallback);
      if (out[gc] === undefined) out[gc] = await db.get_game_markup(gc);
    }
    return out;
  }

  // ===================================================================
  // PRODUCT CONTROL helpers (price + availability for every product)
  // ===================================================================
  const pcEsc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const pcFmt = (n) => (n === null || n === undefined || !Number.isFinite(Number(n))) ? "n/a" : `${Math.round(Number(n) * 100) / 100} ETB`;
  const PC_PAGE_SIZE = 8;

  // Loads every sellable item of one service with its default and custom price.
  async function pcLoadItems(svc) {
    const items = [];
    const gameOv = new Map();
    for (const ov of await db.get_all_product_overrides()) {
      if (ov && ov.type === "game" && ov.price_override !== undefined && ov.price_override !== null) gameOv.set(String(ov.id), Number(ov.price_override));
    }
    const mk = (o) => {
      const custom = (o.custom !== undefined && o.custom !== null && Number.isFinite(Number(o.custom))) ? Number(o.custom) : null;
      const def = (o.def !== undefined && o.def !== null && Number.isFinite(Number(o.def))) ? Number(o.def) : null;
      const toggleKey = PC_SINGLE_SERVICES.has(svc) ? `svc:${svc}` : o.key;
      return { ...o, def, custom, price: custom !== null ? custom : def, toggleKey, disabled: isProductDisabled(toggleKey) };
    };
    const priceOf = (x) => parseFloat(x?.unit_price ?? x?.price ?? x?.amount ?? x?.cost ?? 0) || 0;

    if (svc === "freefire") {
      const gamesRes = await api_client.get_games();
      const games = gamesRes && gamesRes.success ? (gamesRes.games || gamesRes.data || []) : [];
      const ffGame = games.find(g => {
        const n = (g.name || g.title || "").toLowerCase();
        const c = (g.code || "").toLowerCase();
        return (n.includes("free fire") || n.includes("freefire") || c.includes("free_fire") || c.includes("freefire")) &&
          (n.includes("middle east") || n.includes("me"));
      });
      if (!ffGame) throw new Error("Free Fire Middle East was not found in the G2Bulk games list.");
      const gameCode = ffGame.code;
      const res = await api_client.get_game_catalogue(gameCode);
      if (!res || !res.success) throw new Error((res && res.message) || "No catalogue returned");
      const all = res.catalogues || res.data || [];
      const cats = [["diamonds", "💎"], ["membership", "🎫"], ["levelup", "⬆️"]];
      for (const [category, icon] of cats) {
        let pk = all.filter(pkg => {
          const name = (pkg.display_name || pkg.name || pkg.title || "").toLowerCase();
          const isNumeric = /^\d+$/.test(name.trim());
          const hasDiamond = name.includes("diamond");
          if (category === "diamonds") return (hasDiamond || isNumeric) && !name.includes("membership") && !name.includes("level") && !name.includes("pass") && !name.includes("booyah");
          if (category === "membership") return name.includes("membership") || name.includes("booyah") || name.includes("pass");
          return name.includes("level up") || name.includes("levelup");
        });
        pk = pk.filter(pkg => getFixedFFPrice(category, clean_freefire_package_name(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || "")) !== null);
        pk = apply_discount_deduplication(pk);
        for (const pkg of pk) {
          const rawName = clean_freefire_package_name(String(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || "Package"));
          const productId = String(pkg.id || pkg.code || rawName);
          const key = `${gameCode}__${productId}`;
          items.push(mk({ key, name: `${icon} ${rawName}`, def: getFixedFFPrice(category, rawName), custom: gameOv.get(key), w: { kind: "game", game_code: gameCode, product_id: productId } }));
        }
      }
    } else if (svc === "pubg") {
      const { gameCode: pubgPrimary, packages } = await loadPubgPackages();
      const markups = await pubgMarkups(packages, pubgPrimary);
      for (const cat of PUBG_CATEGORIES) {
        for (const pkg of packages) {
          const base = String(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || "");
          if (pubg_category_of(base) !== cat.key) continue;
          const rawName = pubg_display_name(base, cat.key);
          const productId = String(pkg.id || pkg.code || rawName);
          const gameCode = pubgGameOf(pkg, pubgPrimary);
          const key = `${gameCode}__${productId}`;
          items.push(mk({ key, name: `${cat.icon} ${rawName}`, def: pubg_price_birr(priceOf(pkg), markups[gameCode]), custom: gameOv.get(key), w: { kind: "game", game_code: gameCode, product_id: productId } }));
        }
      }
    } else if (svc === "tg_stars") {
      await catalog_service.get_telegram_catalogue(true);
      let pk = (await catalog_service.get_telegram_stars_packages()).filter(pkg => getFixedStarsPrice(pkg.display_name || pkg.name || pkg.title || "") !== null);
      pk = apply_discount_deduplication(pk);
      for (const pkg of pk) {
        const name = pkg.display_name || pkg.name || pkg.title || "";
        const parsed = parse_telegram_name(name);
        const id = String(pkg.id || pkg.code || pkg.name);
        items.push(mk({ key: id, name: `⭐️ ${parsed ? parsed[1] : name} stars`, def: getFixedStarsPrice(name), custom: pkg._override_price, sort: parsed ? Number(parsed[1]) : 0, w: { kind: "override", id, type: "stars" } }));
      }
      items.sort((a, b) => (a.sort || 0) - (b.sort || 0));
    } else if (svc === "tg_premium") {
      await catalog_service.get_telegram_catalogue(true);
      const real = await catalog_service.get_telegram_premium_plans();
      const oneOv = await db.get_product_price_override("premium_1month");
      items.push(mk({ key: "premium_1month", name: "💎 1 Month (manual order)", def: TELEGRAM_PREMIUM_PRICES[1], custom: oneOv, sort: 1, w: { kind: "override", id: "premium_1month", type: "premium" } }));
      const seen = new Set();
      for (const pkg of real) {
        const parsed = parse_telegram_name(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || "");
        if (!parsed || parsed[0] !== "premium") continue;
        const months = Number(parsed[1]);
        if (months === 1 || !TELEGRAM_PREMIUM_PRICES[months] || seen.has(months)) continue;
        seen.add(months);
        const id = String(pkg.id || pkg.code || pkg.name);
        items.push(mk({ key: id, name: `💎 ${months} Months`, def: TELEGRAM_PREMIUM_PRICES[months], custom: pkg._override_price, sort: months, w: { kind: "override", id, type: "premium" } }));
      }
      items.sort((a, b) => (a.sort || 0) - (b.sort || 0));
    } else if (svc === "gemini") {
      for (const plan of await loadGeminiPlans()) {
        const key = geminiPriceKey(plan.id);
        items.push(mk({ key, name: `✨ ${plan.name || plan.title || plan.id}`, def: Math.ceil(priceOf(plan) * EXCHANGE_RATE), custom: await db.get_product_price_override(key), w: { kind: "override", id: key, type: "gemini" } }));
      }
    } else if (svc === "claude") {
      for (const plan of await loadClaudePlans()) {
        const key = `qamify_${String(plan.id)}`;
        items.push(mk({ key, name: `🧠 ${plan.name || plan.title || plan.id}`, def: Math.ceil(priceOf(plan) * EXCHANGE_RATE), custom: await db.get_product_price_override(key), w: { kind: "override", id: key, type: "qamify" } }));
      }
    } else if (svc === "capcut") {
      for (const plan of await loadCapcutPlans()) {
        const key = capcutPriceKey(plan.id);
        const apiP = priceOf(plan);
        items.push(mk({ key, name: `${stripProductEmoji(plan.name || plan.title || plan.id)}`, def: (String(plan.id) === String(CAPCUT_PRODUCT_ID) && apiP <= 0) ? 550 : Math.ceil(apiP * EXCHANGE_RATE), custom: await db.get_product_price_override(key), w: { kind: "override", id: key, type: "capcut" } }));
      }
    } else if (QAMIFY_EXTRA_PRODUCTS[svc]) {
      const cfg = QAMIFY_EXTRA_PRODUCTS[svc];
      if (cfg.multi) {
        const many = await qamify_client.find_products_by_aliases(cfg.aliases || [cfg.label]);
        if (!many.length) throw new Error(`${cfg.label} was not found in the Qamify catalogue.`);
        for (const pr of many) {
          const key = `qamify_${String(pr.id)}`;
          items.push(mk({ key, name: `${stripProductEmoji(pr.name || pr.title || cfg.label)}`, def: Math.ceil(priceOf(pr) * EXCHANGE_RATE), custom: await db.get_product_price_override(key), w: { kind: "override", id: key, type: "qamify" } }));
        }
        return items;
      }
      let product = null;
      if (cfg.product_id) product = await qamify_client.get_product(cfg.product_id);
      if (!product || (product.id === undefined && product.product_id === undefined)) product = await qamify_client.find_product_by_aliases(cfg.aliases || [cfg.label]);
      if (!product || (product.id === undefined && product.product_id === undefined)) throw new Error(`${cfg.label} was not found in the Qamify catalogue.`);
      const pid = String(product.id ?? product.product_id);
      const key = `qamify_${pid}`;
      const def = cfg.fixed_price != null ? Number(cfg.fixed_price) : Math.ceil(priceOf(product) * EXCHANGE_RATE);
      items.push(mk({ key, name: `${cfg.label}`, def, custom: await db.get_product_price_override(key), w: { kind: "override", id: key, type: "qamify" } }));
    }
    // tiktok (manual product) has no priced items: only the service switch applies.
    return items;
  }

  // Writes (or clears, with null) a custom price and reads it straight back so the admin sees the truth.
  async function pcWritePrice(item, price) {
    if (item.w.kind === "game") await db.set_game_product_price_override(item.w.game_code, item.w.product_id, price);
    else await db.set_product_price_override(item.w.id, price, item.w.type);
    catalog_service.clear_cache();
    if (item.w.kind === "game") return await db.get_game_product_price_override(item.w.game_code, item.w.product_id);
    return await db.get_product_price_override(item.w.id);
  }

  async function pcToggle(key) {
    const nowDisabled = !isProductDisabled(key);
    await db.set_product_disabled(key, nowDisabled);
    if (nowDisabled) disabledProducts.add(String(key)); else disabledProducts.delete(String(key));
    return nowDisabled;
  }
  function pcSyncDisabled(pc) { for (const it of pc.items) it.disabled = isProductDisabled(it.toggleKey); }

  async function pcShowMenu(ctx) {
    const rows = [];
    for (let i = 0; i < PC_SERVICES.length; i += 2) {
      rows.push(PC_SERVICES.slice(i, i + 2).map(s => ({
        text: `${isServiceDisabled(s.key) ? "🚫" : "✅"} ${s.icon} ${s.label}`,
        callback_data: `admin_pc_s:${s.key}`,
      })));
    }
    rows.push([{ text: "🔙 Back", callback_data: "admin_back" }]);
    await sendOrEdit(ctx, `🛍 <b>Product Control</b>\n\nPick a product to change prices or switch items on/off.\n\n✅ on sale   🚫 hidden from customers`, { reply_markup: { inline_keyboard: rows } });
  }

  async function pcShowService(ctx, session, page = 0) {
    const pc = session.data.pc;
    if (!pc) return pcShowMenu(ctx);
    const svc = PC_SERVICES.find(s => s.key === pc.svc) || { label: pc.svc, icon: "🛍" };
    const pages = Math.max(1, Math.ceil(pc.items.length / PC_PAGE_SIZE));
    page = Math.min(Math.max(0, Number.isFinite(page) ? page : 0), pages - 1);
    pc.page = page;
    pcSyncDisabled(pc);
    const off = isServiceDisabled(pc.svc);
    const rows = [[{ text: off ? "✅ Turn whole product ON" : "🚫 Turn whole product OFF", callback_data: "admin_pc_st" }]];
    pc.items.slice(page * PC_PAGE_SIZE, (page + 1) * PC_PAGE_SIZE).forEach((it, i) => {
      rows.push([{ text: `${it.disabled ? "🚫" : "✅"} ${it.name} · ${pcFmt(it.price)}${it.custom !== null ? " ✏️" : ""}`, callback_data: `admin_pc_i:${page * PC_PAGE_SIZE + i}` }]);
    });
    if (pages > 1) {
      const nav = [];
      if (page > 0) nav.push({ text: "◀️ Prev", callback_data: `admin_pc_p:${page - 1}` });
      if (page < pages - 1) nav.push({ text: "Next ▶️", callback_data: `admin_pc_p:${page + 1}` });
      rows.push(nav);
    }
    rows.push([{ text: "🔙 Products", callback_data: "admin_pc" }]);
    let text = `${svc.icon} <b>${pcEsc(svc.label)}</b>: ${off ? "🚫 OFF (hidden from customers)" : "✅ ON"}\n`;
    text += pc.items.length
      ? `\nTap an item to set its price or switch it on/off.\n✏️ = custom price   🚫 = hidden${pages > 1 ? `\n\nPage ${page + 1}/${pages}` : ""}`
      : `\nThis product is handled manually, so there are no priced items. You can still switch it on or off.`;
    await sendOrEdit(ctx, text, { reply_markup: { inline_keyboard: rows } });
  }

  async function pcShowItem(ctx, session, idx, notice = "") {
    const pc = session.data.pc;
    const it = pc && pc.items[idx];
    if (!it) return pcShowService(ctx, session, pc ? pc.page : 0);
    pc.idx = idx;
    pcSyncDisabled(pc);
    const svc = PC_SERVICES.find(s => s.key === pc.svc) || { label: pc.svc, icon: "🛍" };
    let text = `${svc.icon} <b>${pcEsc(it.name)}</b>\n\n` +
      `Status: ${it.disabled ? "🚫 hidden from customers" : "✅ on sale"}\n` +
      `Selling price: <b>${pcFmt(it.price)}</b> ${it.custom !== null ? "(custom)" : "(default)"}\n` +
      `Default price: ${pcFmt(it.def)}\n` +
      `ID: <code>${pcEsc(it.key)}</code>`;
    if (notice) text = `${notice}\n\n${text}`;
    const rows = [[{ text: "✏️ Set price", callback_data: "admin_pc_sp" }]];
    if (it.custom !== null) rows.push([{ text: "♻️ Back to default price", callback_data: "admin_pc_rp" }]);
    rows.push([{ text: it.disabled ? "✅ Turn ON" : "🚫 Turn OFF", callback_data: "admin_pc_t" }]);
    rows.push([{ text: "🔙 Back", callback_data: `admin_pc_p:${pc.page || 0}` }]);
    await sendOrEdit(ctx, text, { reply_markup: { inline_keyboard: rows } });
  }

  // Buy Again used to reuse the price saved with the old order, so admin price changes never reached repeat buyers.
  // This looks up the CURRENT price (and availability) of the product behind a Buy Again snapshot.
  async function pcRepriceForBuyAgain(d) {
    const flow = String(d.flow_type || "").toLowerCase();
    let svc = null, key = null;
    if (flow === "game") { svc = /pubg/i.test(`${d.game_code} ${d.game_name}`) ? "pubg" : "freefire"; key = `${d.game_code}__${String(d.selected_pkg_id)}`; }
    else if (flow === "telegram") { svc = d.telegram_kind === "premium" ? "tg_premium" : "tg_stars"; key = String(d.selected_pkg_id); }
    else if (flow === "gemini") { svc = "gemini"; key = geminiPriceKey(d.qamify_product_id || d.selected_pkg_id); }
    else if (flow === "capcut") { svc = "capcut"; key = capcutPriceKey(d.qamify_product_id || d.selected_pkg_id); }
    else if (flow === "qamify") {
      svc = (d.qamify_key && QAMIFY_EXTRA_PRODUCTS[d.qamify_key]) ? d.qamify_key : "claude";
      key = `qamify_${d.qamify_product_id || d.selected_pkg_id}`;
    }
    if (!svc) return null;
    if (isServiceDisabled(svc)) return { unavailable: true };
    const items = await pcLoadItems(svc);
    const it = items.find(x => x.key === key);
    if (!it) return null; // cannot match: keep the saved price
    if (it.disabled) return { unavailable: true };
    return { price: it.price };
  }

  // Builds the "Buy Now" post + deep link for one Gemini Plus plan (or "all" plans).
  async function buildGeminiPost(target) {
    const username = bot.botInfo?.username || (await bot.telegram.getMe()).username;
    const plans = await loadGeminiPlans();
    if (!plans.length) throw new Error("No Gemini Plus plans found in the Qamify catalogue.");
    const priceOf = async (plan) => {
      const override = await db.get_product_price_override(geminiPriceKey(plan.id));
      if (override !== null) return Number(override);
      const api = parseFloat(plan.unit_price ?? plan.price ?? plan.amount ?? plan.cost ?? 0) || 0;
      return Math.ceil(api * EXCHANGE_RATE);
    };
    if (target === "all") {
      const lines = [];
      for (const plan of plans) lines.push(`• <b>${escapeHtmlAdmin(plan.name || plan.title || "Gemini Plus")}</b> - ${Math.floor(await priceOf(plan))} ETB`);
      return {
        url: `https://t.me/${username}?start=gemini`,
        text: `{emoji:GEMINI} <b>Gemini AI Plus</b>\n\n${lines.join("\n")}\n\nTap Buy Now to choose your plan.`
      };
    }
    const plan = plans.find(x => String(x.id) === String(target));
    if (!plan) throw new Error("That plan is no longer in the catalogue.");
    return {
      url: `https://t.me/${username}?start=gemini_${plan.id}`,
      text: `{emoji:GEMINI} <b>${escapeHtmlAdmin(plan.name || plan.title || "Gemini Plus")}</b>\n\n{emoji:MONEY} <b>Price:</b> ${Math.floor(await priceOf(plan))} ETB\n\nTap Buy Now to order.`
    };
  }

  async function sendBroadcast(rawInput) {
    const rawText = prepareBroadcastText(rawInput);
    const parsed = parseBroadcast(rawText);
    if (!parsed.message) throw new Error("Broadcast message is empty.");

    const users = [...new Set((await db.get_all_users()).map(v => String(v).trim()).filter(v => /^-?\d+$/.test(v)))];
    // IMPORTANT: only use the emoji/button content the admin explicitly typed.
    const processedText = buildMessageWithCustomEmojis(parsed.message);
    const extra = { parse_mode: "HTML" };
    if (parsed.reply_markup) extra.reply_markup = processKeyboardCustomEmojis(parsed.reply_markup);

    let success = 0;
    let failed = 0;
    const failures = {};

    const recordFailure = (uid, err) => {
      const msg = String(err?.response?.description || err?.description || err?.message || err || "Unknown error");
      const key = msg.slice(0, 140);
      failures[key] = (failures[key] || 0) + 1;
      logger.warn(`Broadcast failed for user ${uid}: ${msg}`);
    };

    async function deliver(uid) {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          await bot.telegram.sendMessage(uid, processedText, extra);
          return true;
        } catch (e) {
          const code = e?.response?.error_code;
          if (code === 429) {
            const retryAfter = Number(e?.response?.parameters?.retry_after || 2);
            await new Promise(resolve => setTimeout(resolve, Math.min(Math.max(retryAfter, 1), 10) * 1000));
            continue;
          }
          recordFailure(uid, e);
          return false;
        }
      }
      recordFailure(uid, new Error("Telegram rate limit retry exhausted"));
      return false;
    }

    // Send sequentially. It is slower, but avoids Telegram flood-limit bursts.
    for (const uid of users) {
      if (await deliver(uid)) success++;
      else failed++;
      await new Promise(resolve => setTimeout(resolve, 45));
    }

    return { success, failed, total: users.length, failures };
  }


  // ------------------------------------------------------------------
  // Broadcast v2: copies the admin's message AS IS (copyMessage), so every Telegram
  // format survives: quotes, expandable quotes, tables, spoilers, custom emoji, code,
  // photos/videos with captions, etc.
  // Only when the message contains "button:" lines (or /broadcast prefix) is the text
  // re-sent with the ORIGINAL entities (offsets shifted), never re-built from HTML.
  //
  // Button lines (they are removed from the sent text):
  //   button: Visit site | https://example.com
  //   button: Buy Claude 1mo | buy:claude:1mo        -> opens that exact package
  //   button: Buy 50 Stars | buy:stars:50
  //   button: Premium 3 months | buy:premium:3
  //   button: Open Claude | buy:claude               -> opens the product page
  //   button: A | https://a.com && B | buy:gemini:1mo  -> two buttons on one row
  // ------------------------------------------------------------------
  function cutRanges(text, entities, ranges) {
    const sorted = [...ranges].filter(r => r[1] > r[0]).sort((a, b) => a[0] - b[0]);
    const mapPos = (pos) => {
      let removed = 0;
      for (const [a, b] of sorted) { if (pos >= b) removed += b - a; else if (pos > a) removed += pos - a; }
      return pos - removed;
    };
    let out = "", last = 0;
    for (const [a, b] of sorted) { out += text.slice(last, a); last = b; }
    out += text.slice(last);
    const ents = [];
    for (const e of entities || []) {
      const ns = mapPos(e.offset), ne = mapPos(e.offset + e.length);
      if (ne > ns) ents.push({ ...e, offset: ns, length: ne - ns });
    }
    return { text: out, entities: ents };
  }

  function trimWithEntities(text, entities) {
    const lead = text.length - text.trimStart().length;
    const trail = text.length - text.trimEnd().length;
    const ranges = [];
    if (lead) ranges.push([0, lead]);
    if (trail && text.length - trail > lead) ranges.push([text.length - trail, text.length]);
    return ranges.length ? cutRanges(text, entities, ranges) : { text, entities };
  }

  function parseBroadcastMessage(rawText, rawEntities, prefixLen = 0) {
    let text = String(rawText || "");
    let entities = rawEntities || [];
    let modified = false;
    if (prefixLen) {
      ({ text, entities } = cutRanges(text, entities, [[0, prefixLen]]));
      modified = true;
    }
    const buttonLines = [];
    const ranges = [];
    let offset = 0;
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      const lineEnd = offset + line.length;
      const m = line.match(/^\s*button\s*:\s*(.+?)\s*$/i);
      if (m) {
        const row = [];
        let partCursor = 0;
        const contentStart = offset + line.indexOf(m[1]);
        for (const part of m[1].split("&&")) {
          const partIndex = m[1].indexOf(part, partCursor);
          const cut = part.lastIndexOf("|");
          if (cut > 0) {
            let label = part.slice(0, cut).trim();
            const target = part.slice(cut + 1).trim();
            const leading = part.slice(0, cut).length - part.slice(0, cut).trimStart().length;
            const labelStart = contentStart + partIndex + leading;
            const labelEnd = labelStart + label.length;
            const customEntity = (entities || []).find(e =>
              e && e.type === "custom_emoji" && Number.isInteger(e.offset) &&
              e.offset >= labelStart && e.offset + e.length <= labelEnd && e.custom_emoji_id
            );
            const button = { label, target };
            if (customEntity) {
              const rel = customEntity.offset - labelStart;
              label = label.slice(0, rel) + label.slice(rel + customEntity.length);
              button.label = label.trim();
              button.icon_custom_emoji_id = String(customEntity.custom_emoji_id);
            }
            if (button.label && target) row.push(button);
          }
          partCursor = partIndex + part.length + 2;
        }
        if (row.length) {
          buttonLines.push(row);
          ranges.push([offset, Math.min(lineEnd + 1, text.length)]);
        }
      }
      offset = lineEnd + 1;
    });
    if (ranges.length) {
      ({ text, entities } = cutRanges(text, entities, ranges));
      modified = true;
    }
    const trimmed = trimWithEntities(text, entities);
    if (trimmed.text !== text) modified = true;
    return { text: trimmed.text, entities: trimmed.entities, buttonLines, modified };
  }

  // Normalises names so "1mo", "1 month" and "1 Month" all match.
  const normBuyName = (v) => String(v || "").toLowerCase()
    .replace(/(\d+)\s*(?:mos?|months?)\b/g, "$1month")
    .replace(/(\d+)\s*(?:yrs?|years?)\b/g, "$1year")
    .replace(/[^a-z0-9]+/g, " ").trim();

  // Plans of a product exactly as the shop shows them (same order, same hidden/disabled filter),
  // so button number 1 = first button, 2 = second button, ...
  async function loadShopPlans(svc) {
    if (svc === "claude") return (await loadClaudePlans()).filter(p => !isProductDisabled(`qamify_${String(p.id)}`));
    if (svc === "gemini") return (await loadGeminiPlans()).filter(p => !isProductDisabled(geminiPriceKey(p.id)));
    if (svc === "capcut") return (await loadCapcutPlans()).filter(p => !isProductDisabled(capcutPriceKey(p.id)));
    const cfg = QAMIFY_EXTRA_PRODUCTS[svc];
    if (cfg) {
      const products = await qamify_client.find_products_by_aliases(cfg.aliases || [cfg.label]);
      return products
        .filter(p => p && (p.id !== undefined || p.product_id !== undefined))
        .map(p => ({ ...p, id: String(p.id ?? p.product_id) }))
        .filter(p => !isProductDisabled(`qamify_${String(p.id)}`));
    }
    return null;
  }

  // buy:<service>[:<package>]  ->  https://t.me/<bot>?start=<payload>
  async function resolveBuyLink(spec) {
    const username = bot.botInfo?.username || (await bot.telegram.getMe()).username;
    const base = `https://t.me/${username}?start=`;
    const parts = String(spec).split(":");
    const svc = (parts[1] || "").trim().toLowerCase();
    const query = parts.slice(2).join(":").trim();
    if (!svc) throw new Error(`Button target "${spec}" is missing a product. Example: buy:claude:1mo`);

    if (["stars", "telegram_stars"].includes(svc)) {
      const n = query.match(/\d+/)?.[0];
      return base + (n ? `stars_${n}` : "stars");
    }
    if (["premium", "telegram_premium"].includes(svc)) {
      const n = query.match(/\d+/)?.[0];
      return base + (n ? `premium_${n}` : "premium");
    }

    let plans = null, key = svc, label = svc;
    if (QAMIFY_EXTRA_PRODUCTS[svc]) label = QAMIFY_EXTRA_PRODUCTS[svc].label;
    if (query) plans = await loadShopPlans(svc);

    if (!plans && !QAMIFY_EXTRA_PRODUCTS[svc] && !["shop", "pubg", "freefire", "free_fire", "tiktok"].includes(svc)) {
      throw new Error(`Unknown product "${svc}" in button target "${spec}". Send /buylinks to see valid options.`);
    }
    if (!query) return base + key; // product page (all packages)
    if (!plans) throw new Error(`"${svc}" has no separate packages. Use buy:${svc} to open the product page.`);
    if (!plans.length) throw new Error(`No packages found for "${svc}" right now.`);

    const nameOf = (pl) => String(pl.name || pl.title || pl.product_name || pl.id);
    // A plain number = the button's position in the shop (1 = first button, 2 = second ...).
    const posMatch = query.match(/^#?(\d{1,3})$/);
    if (posMatch) {
      const n = parseInt(posMatch[1], 10);
      if (n >= 1 && n <= plans.length) return base + `${key}_${plans[n - 1].id}`;
      throw new Error(`${label} has ${plans.length} package button(s), so "${query}" is out of range.\n` +
        plans.map((pl, i) => `${i + 1}. ${nameOf(pl)}`).join("\n"));
    }
    let match = plans.filter(pl => String(pl.id) === query);
    if (!match.length) {
      const tokens = normBuyName(query).split(" ").filter(Boolean);
      match = plans.filter(pl => { const n = normBuyName(nameOf(pl)); return tokens.every(t => n.includes(t)); });
    }
    if (match.length > 1) {
      // exact name match wins when several contain the words
      const exact = match.filter(pl => normBuyName(nameOf(pl)) === normBuyName(query));
      if (exact.length === 1) match = exact;
    }
    if (match.length !== 1) {
      const names = plans.map((pl, i) => `${i + 1}. ${nameOf(pl)}`).join("\n");
      throw new Error(`${match.length ? "More than one" : "No"} ${label} package matches "${query}".\nPackage buttons:\n${names}\n\nTip: use the number, e.g. buy:${svc}:1`);
    }
    return base + `${key}_${match[0].id}`;
  }

  async function resolveBroadcastTarget(target) {
    const t = String(target).trim();
    if (/^(https?:\/\/|tg:\/\/)/i.test(t)) return t;
    if (/^buy\s*:/i.test(t)) return await resolveBuyLink(t.replace(/^buy\s*:/i, "buy:"));
    throw new Error(`Invalid button target "${t}". Use a https:// link or buy:<product>:<package>.`);
  }

  async function sendBroadcastMessage(msg, prefixLen = 0) {
    const hasText = typeof msg.text === "string";
    const hasMedia = !hasText && !!(msg.photo || msg.video || msg.document || msg.animation || msg.audio || msg.voice || msg.video_note || msg.sticker || msg.poll || msg.location || msg.contact);
    const parsed = parseBroadcastMessage(hasText ? msg.text : (msg.caption || ""), hasText ? msg.entities : msg.caption_entities, hasText ? prefixLen : 0);
    if (hasText && !parsed.text) throw new Error("Broadcast message is empty.");
    if (!hasText && !hasMedia) throw new Error("This message type can't be broadcast.");

    // Resolve every button BEFORE sending, so a typo never reaches users.
    const rows = [];
    for (const row of parsed.buttonLines.slice(0, 10)) {
      const btns = [];
      for (const b of row) btns.push({ text: b.label, url: await resolveBroadcastTarget(b.target), style: "primary", ...(b.icon_custom_emoji_id ? { icon_custom_emoji_id: b.icon_custom_emoji_id } : {}) });
      rows.push(btns);
    }
    const extra = {};
    if (rows.length) extra.reply_markup = processKeyboardCustomEmojis({ inline_keyboard: rows });

    const users = [...new Set((await db.get_all_users()).map(v => String(v).trim()).filter(v => /^-?\d+$/.test(v)))];
    let success = 0, failed = 0;
    const failures = {};
    const recordFailure = (uid, err) => {
      const m = String(err?.response?.description || err?.description || err?.message || err || "Unknown error");
      failures[m.slice(0, 140)] = (failures[m.slice(0, 140)] || 0) + 1;
      logger.warn(`Broadcast failed for user ${uid}: ${m}`);
    };

    async function deliver(uid) {
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          if (hasText && parsed.modified) {
            await bot.telegram.sendMessage(uid, parsed.text, { ...extra, entities: parsed.entities });
          } else if (hasText) {
            await bot.telegram.copyMessage(uid, msg.chat.id, msg.message_id, extra);
          } else if (parsed.modified) {
            await bot.telegram.copyMessage(uid, msg.chat.id, msg.message_id, { ...extra, caption: parsed.text, caption_entities: parsed.entities });
          } else {
            await bot.telegram.copyMessage(uid, msg.chat.id, msg.message_id, extra);
          }
          return true;
        } catch (e) {
          if (e?.response?.error_code === 429) {
            const retryAfter = Number(e?.response?.parameters?.retry_after || 2);
            await new Promise(r => setTimeout(r, Math.min(Math.max(retryAfter, 1), 10) * 1000));
            continue;
          }
          recordFailure(uid, e);
          return false;
        }
      }
      recordFailure(uid, new Error("Telegram rate limit retry exhausted"));
      return false;
    }

    for (const uid of users) {
      if (await deliver(uid)) success++; else failed++;
      await new Promise(r => setTimeout(r, 45));
    }
    return { success, failed, total: users.length, failures };
  }

  // Admin helper: shows what Qamify really sends for stock, e.g. /stockcheck canva
  bot.command("stockcheck", async (ctx) => {
    if (!ADMIN_CHAT_IDS.includes(ctx.from.id)) return;
    const q = ctx.message.text.replace(/^\/stockcheck(?:@\w+)?\s*/i, "").trim().toLowerCase();
    if (!q) { await ctx.reply("Usage: /stockcheck canva"); return; }
    try {
      const all = await qamify_client.get_products();
      const hits = all.filter(x => String(x?.name || x?.title || x?.product_name || "").toLowerCase().includes(q)).slice(0, 8);
      if (!hits.length) { await ctx.reply("No Qamify product matches that name."); return; }
      const out = hits.map(x => {
        const fields = {};
        for (const [k, v] of Object.entries(x)) if (/stock|unlimit|infinit|inventor|availab|quantity/i.test(k)) fields[k] = v;
        const st = qamifyStock(x);
        return `<b>${escapeHtmlAdmin(x.name || x.title || x.product_name)}</b>\nbot sees: <b>${st === null ? "no info" : st === Infinity ? "unlimited" : st}</b> → ${isOutOfStock(x) ? "OUT OF STOCK" : "in stock"}\n<code>${escapeHtmlAdmin(JSON.stringify(fields))}</code>`;
      }).join("\n\n");
      await ctx.reply(out, { parse_mode: "HTML" });
    } catch (e) { await ctx.reply(`Failed: ${e.message}`); }
  });

  // Admin helper: lists the exact button targets you can paste into a broadcast.
  bot.command("buylinks", async (ctx) => {
    if (!ADMIN_CHAT_IDS.includes(ctx.from.id)) return;
    try {
      const out = [`<b>Broadcast product buttons</b>\nUse:  <code>button: Text | buy:product:package</code>\n`];
      out.push(`<b>Telegram</b>\n<code>buy:stars:50</code>, <code>buy:stars:100</code> …\n<code>buy:premium:3</code>, <code>buy:premium:12</code>\n`);
      const add = async (title, key) => {
        try {
          const plans = await loadShopPlans(key);
          if (!plans || !plans.length) return;
          out.push(`<b>${title}</b> (number = button position)\n` + plans.map((pl, i) => `<code>buy:${key}:${i + 1}</code> – ${escapeHtmlAdmin(pl.name || pl.title || pl.id)}`).join("\n") + "\n");
        } catch (e) { out.push(`<b>${title}</b>: failed to load (${escapeHtmlAdmin(e.message)})\n`); }
      };
      await add("Claude API", "claude");
      await add("Gemini Plus", "gemini");
      await add("CapCut", "capcut");
      for (const k of Object.keys(QAMIFY_EXTRA_PRODUCTS)) {
        if (QAMIFY_EXTRA_PRODUCTS[k].multi) await add(QAMIFY_EXTRA_PRODUCTS[k].label, k);
      }
      out.push(`<b>Other products</b> (opens the product page)\n<code>buy:shop</code>, <code>buy:pubg</code>, <code>buy:freefire</code>, <code>buy:tiktok</code>, <code>buy:spotify</code>, <code>buy:canva</code> …\n\nThe number is the package button's position in the shop: <code>buy:claude:2</code> = second Claude button. (Names like <code>buy:claude:1mo</code> also work.)`);
      await ctx.reply(out.join("\n"), { parse_mode: "HTML" });
    } catch (e) { await ctx.reply(`Failed: ${e.message}`); }
  });

  bot.command("broadcast", async (ctx) => {
    if (!ADMIN_CHAT_IDS.includes(ctx.from.id)) return;
    if (!claimBroadcastUpdate(ctx.message)) return;
    const text = ctx.message.text.replace(/^\/broadcast\s*/, "").trim();
    if (!text) {
      await sendOrEdit(ctx, "Usage: /broadcast <message>");
      return;
    }

    try {
      const message = ctx.message;
      const commandMatch = String(message.text || "").match(/^\/broadcast(?:@\w+)?\s*/i);
      const commandLength = commandMatch ? commandMatch[0].length : 0;
      const result = await sendBroadcastMessage(message, commandLength);
      await sendOrEdit(ctx, `{emoji:SUCCESS} Broadcast sent to ${result.success}/${result.total} users.\nFailed: ${result.failed}`);
    } catch (e) {
      logger.error(`Broadcast error: ${e.message}`);
      await sendOrEdit(ctx, `{emoji:FAIL} Broadcast failed: ${e.message}`);
    }
  });

  bot.command("gencode", async (ctx) => {
    if (!ADMIN_CHAT_IDS.includes(ctx.from.id)) return;
    const args = ctx.message.text.trim().split(/\s+/).slice(1);
    if (!args.length) { await sendOrEdit(ctx, "Usage: /gencode <amount> [max_uses] [code]"); return; }
    const amount = parseFloat(args[0]);
    if (isNaN(amount)) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid amount.`); return; }
    const max_uses = args.length > 1 ? parseInt(args[1], 10) : 1;
    const code = args.length > 2 ? args[2].toUpperCase() : uuidv4().slice(0, 8).toUpperCase();
    const success = await db.create_promo_code(code, amount, max_uses);
    if (success) await sendOrEdit(ctx, `{emoji:SUCCESS} Code <b>${code}</b> created for ${Math.floor(amount)} ETB, uses: ${max_uses}`);
    else await sendOrEdit(ctx, `{emoji:FAIL} Code already exists.`);
  });

  bot.command("listcodes", async (ctx) => {
    if (!ADMIN_CHAT_IDS.includes(ctx.from.id)) return;
    const codes = await db.list_promo_codes();
    if (!codes.length) { await sendOrEdit(ctx, `{emoji:INFO} No promo codes found.`); return; }
    let msg = `{emoji:MONEY} <b>Active Promo Codes</b>\n\n`;
    for (const c of codes) msg += `<code>${c.code}</code>: ${Math.floor(c.amount)} ETB | ${c.used_count}/${c.max_uses} used\n`;
    await sendOrEdit(ctx, msg);
  });

  bot.command("delcode", async (ctx) => {
    if (!ADMIN_CHAT_IDS.includes(ctx.from.id)) return;
    const args = ctx.message.text.trim().split(/\s+/).slice(1);
    if (!args.length) { await sendOrEdit(ctx, "Usage: /delcode <code>"); return; }
    const code = args[0].toUpperCase();
    await db.delete_promo_code(code);
    await sendOrEdit(ctx, `{emoji:SUCCESS} Code <b>${code}</b> deleted.`);
  });

  bot.command("refer", async (ctx) => {
    if (!ADMIN_CHAT_IDS.includes(ctx.from.id)) return;
    const args = ctx.message.text.trim().split(/\s+/).slice(1);
    if (!args.length) { await sendOrEdit(ctx, "Usage: /refer <user_id>"); return; }
    const user_id = parseInt(args[0], 10);
    if (isNaN(user_id)) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid ID.`); return; }
    const stats = await db.get_referral_stats(user_id);
    const referrals = await db.get_referral_list(user_id);
    let msg = `{emoji:INFO} <b>Referral Stats for ID <code>${user_id}</code></b>\n\n`;
    msg += `{emoji:USER} Qualified invites: <b>${stats.qualified}</b>\n`;
    msg += `{emoji:PENDING_PAYMENT} Pending: <b>${stats.pending}</b>\n\n`;
    if (referrals.length) {
      msg += "<b>Recent invites:</b>\n";
      for (const r of referrals.slice(0, 20)) {
        const ok = r.status === 'qualified';
        msg += ` ${ok ? '{emoji:SUCCESS}' : '{emoji:PENDING_PAYMENT}'} <code>${r.referred_id}</code> (${ok ? 'qualified' : 'pending'}) – ${(r.created_at || "").slice(0, 10)}\n`;
      }
    } else { msg += "<i>No invites yet.</i>"; }
    await sendOrEdit(ctx, msg);
  });

  bot.command("listgames", async (ctx) => {
    if (!ADMIN_CHAT_IDS.includes(ctx.from.id)) return;
    const games_res = await api_client.get_games();
    const games = (games_res && (games_res.games || games_res.data)) || [];
    if (!games.length) { await sendOrEdit(ctx, "No games found."); return; }
    let msg = `{emoji:GAME} <b>Game Codes</b>\n\n`;
    for (const g of games) msg += `<code>${g.code}</code> – ${g.name}\n`;
    await sendOrEdit(ctx, msg);
  });

  // ---- Callback query handler ----
  bot.on("callback_query", async (ctx) => {
    try {
      const data = String(ctx.callbackQuery?.data || "");
      const userId = ctx.from.id;
      const session = getUserSession(userId);
      logger.info(`[CALLBACK RECEIVED] data=${data || "<empty>"} update_id=${ctx.update?.update_id ?? "unknown"}`);
      // Acknowledge immediately so Telegram stops showing the loading spinner.
      await ctx.answerCbQuery().catch((e) => logger.warn(`[CALLBACK ACK FAILED] ${e.message}`));
      if (await db.is_banned(userId)) {
        await sendOrEdit(ctx, `{emoji:FAIL} You are banned.`);
        return;
      }

      // Product Control: a product the admin switched off cannot be opened or bought.
      {
        const guardedSvc = serviceForCallback(data);
        if (guardedSvc && isServiceDisabled(guardedSvc)) {
          await sendOrEdit(ctx, `{emoji:WARNING} <b>Temporarily unavailable</b>\n\nThis product is not on sale right now. Please check back later.`, { reply_markup: get_shop_keyboard() });
          return;
        }
      }

      // Out-of-stock Qamify products: the red button does nothing and no *_buy step is reachable.
      if (data === "out_of_stock") {
        await ctx.answerCbQuery("This product is out of stock right now.", { show_alert: true }).catch(() => {});
        return;
      }
      if ((data === "gemini_buy" || data === "claude_buy" || data === "capcut_buy" || data.startsWith("qamify_buy:")) && session.data.out_of_stock) {
        await ctx.answerCbQuery("This product is out of stock right now.", { show_alert: true }).catch(() => {});
        return;
      }

      // Package pagination must be handled in this primary listener. A second
      // callback_query listener below cannot run after this handler consumes the update.
      if (data.startsWith("pkg_page:")) {
        const page = Number.parseInt(data.slice("pkg_page:".length), 10);
        if (!Number.isInteger(page) || page < 0) {
          await sendOrEdit(ctx, `{emoji:FAIL} Invalid package page. Please reopen the shop.`);
          return;
        }
        await render_package_page(ctx, session, page);
        return;
      }

      // Cancel / back
      if (data === "cancel_action") {
        await clear_last_photo(ctx, session);
        clearUserSession(userId);
        delete verify_attempts[userId];
        await ctx.answerCbQuery("Action cancelled.").catch(() => {});
        await sendMainMenu(ctx, db);
        return;
      }
      if (data === "back_to_main") {
        clearUserSession(userId);
        await sendMainMenu(ctx, db);
        return;
      }

      if (data === "retry_payment") {
        const orderId = session.data.pending_order_id;
        const order = orderId ? await db.get_order_by_id(orderId) : null;
        if (!order || String(order.telegram_id) !== String(userId)) {
          clearUserSession(userId);
          await sendOrEdit(ctx, `{emoji:CANCEL} <b>Payment rejected.</b>\n\nThis payment session is no longer available. Please create a new order.`, {
            reply_markup: get_main_keyboard()
          });
          return;
        }

        const method = order.payment_method;
        const methodInfo = PAYMENT_METHODS[method];
        if (method === "tikur_pay") {
          session.data.pending_order_id = orderId;
          session.data.pay_method = "tikur_pay";
          session.data.tikur_payment_number = order.payment_number || null;
          session.data.charged_price = Number(order.charged_price || 0);
          if (!session.data.tikur_payment_number) {
            await sendOrEdit(ctx, `{emoji:FAIL} This order has no saved Tikur Pay payment number. Please create a new order.`);
            clearUserSession(userId);
            return;
          }
          session.state = STATE_PAYMENT_TXN_ID;
          await sendOrEdit(ctx, `{emoji:PAY} Continue your Tikur Pay checkout.\nPayment number: <code>${session.data.tikur_payment_number}</code>`, { reply_markup: { inline_keyboard: [[{ text: "Check Payment Status", callback_data: "tikur_check_status" }]] } });
          return;
        }
        if (!methodInfo || method === "wallet") {
          clearUserSession(userId);
          await sendOrEdit(ctx, `{emoji:CANCEL} <b>Payment rejected.</b>\n\nPlease create a new order.`, {
            reply_markup: get_main_keyboard()
          });
          return;
        }

        // Re-open the same pending order so the user can submit a new reference.
        await db.update_order(orderId, {
          status: "pending_payment",
          payment_stage: "waiting_reference",
          payment_error: null
        });

        session.state = STATE_PAYMENT_TXN_ID;
        session.data.pending_order_id = orderId;
        session.data.pay_method = method;
        session.data.game_name = order.game_name || order.game || "Product";
        session.data.service_name = order.service_name || "";
        session.data.package_name = order.package_name || "";
        session.data.package_display_name = order.package_display_name || order.package_name || "";
        session.data.charged_price = Number(order.charged_price || 0);
        session.data.api_price = Number(order.api_price || 0);
        session.data.game_code = order.game_code || "Telegram";
        session.data.telegram_game_code = order.game_code || "Telegram";
        session.data.selected_pkg_id = order.selected_pkg_id || "";
        session.data.player_id = order.player_id || "";
        session.data.server_id = order.server_id || null;
        session.data.flow_type = order.flow_type || "game";
        delete verify_attempts[userId];

        let retryCaption;
        if (method === "telebirr") {
          retryCaption =
            `{emoji:PAY} Payment Instructions\n\n` +
            `{emoji:${productEmojiKey(session.data.game_name, session.data.game_code)}} ${session.data.package_display_name || session.data.package_name}\n` +
            `{emoji:TELEBIRR} TeleBirr Account\n\n` +
            `Number: ${methodInfo.account}\n` +
            `Name: ${methodInfo.name}\n` +
            `{emoji:MONEY} Amount: ${Math.floor(session.data.charged_price)} Birr\n\n` +
            `Please complete your payment within 15 minutes.\n\n` +
            `Now send your Transaction Number.`;
        } else if (method === "cbe") {
          retryCaption =
            `{emoji:PAY} Payment Instructions\n\n` +
            `{emoji:${productEmojiKey(session.data.game_name, session.data.game_code)}} ${session.data.package_display_name || session.data.package_name}\n` +
            `{emoji:CBE} CBE Account\n\n` +
            `Account: ${methodInfo.account}\n` +
            `Name: ${methodInfo.name}\n` +
            `{emoji:MONEY} Amount: ${Math.floor(session.data.charged_price)} Birr\n\n` +
            `If you have a link that looks like https://mbreceipt.cbe.com.et/...\n` +
            `paste the link and send your last 8 digits of your CBE account.`;
        } else {
          retryCaption =
            `{emoji:PAY} Payment Instructions\n\n` +
            `{emoji:${productEmojiKey(session.data.game_name, session.data.game_code)}} ${session.data.package_display_name || session.data.package_name}\n` +
            `{emoji:${method.toUpperCase()}} ${methodInfo?.label || "Payment"} Account\n\n` +
            (methodInfo?.account ? `Account: ${methodInfo.account}\n` : "") +
            (methodInfo?.name ? `Name: ${methodInfo.name}\n` : "") +
            `{emoji:MONEY} Amount: ${Math.floor(session.data.charged_price)} Birr`;
        }

        const retryKb = {
          inline_keyboard: [[
            { text: `{emoji:CANCEL} Cancel`, callback_data: "order_cancel", style: "danger" }
          ]]
        };
        await sendOrEdit(ctx, retryCaption, { reply_markup: retryKb });
        return;
      }

      if (data === "menu_pending_payments") {
        const pending = await db.get_user_pending_payment_orders(userId);
        if (!pending.length) {
          await sendNewMessage(ctx, `{emoji:INFO} <b>Pending Payments</b>\n\nYou have no pending product payments.`, { reply_markup: { inline_keyboard: [[{ text: `${getBaseEmoji('BACK')} Back to Main`, callback_data: "back_to_main" }]] } });
          return;
        }
        let msg = `{emoji:PENDING_PAYMENT} <b>Pending Payments</b>\n\n`;
        const keyboard = [];
        for (const order of pending) {
          msg += `{emoji:ORDERS} <b>Order ${String(order.order_id)}</b>\n` +
            `${String(order.game || "Product")}` +
            (order.package_name ? ` — ${String(order.package_name)}` : "") +
            `\n{emoji:MONEY} ${Math.floor(Number(order.charged_price || 0))} ETB\n` +
            (order.reference ? `Ref: <code>${String(order.reference)}</code>\n` : "") +
            `{emoji:STATUS} Status: Pending Payment\n\n`;
          keyboard.push([
            { text: `${getBaseEmoji('PAY')} Resume Order`, callback_data: `resume_order:${String(order.order_id)}` },
            { text: `${getBaseEmoji('CANCEL')} Cancel`, callback_data: `order_cancel_pending:${String(order.order_id)}`, style: "danger" }
          ]);
        }
        keyboard.push([{ text: `${getBaseEmoji('CANCEL')} Cancel All`, callback_data: "cancel_all_pending", style: "danger" }]);
        keyboard.push([{ text: `${getBaseEmoji('BACK')} Back to Main`, callback_data: "back_to_main" }]);
        await sendNewMessage(ctx, msg, { reply_markup: { inline_keyboard: keyboard } });
        return;
      }

      if (data === "cancel_all_pending") {
        const count = await db.cancel_all_pending_payment_orders(userId);
        clearUserSession(userId);
        delete verify_attempts[userId];
        await ctx.answerCbQuery(count ? `${count} pending order${count === 1 ? '' : 's'} cancelled.` : "No pending orders to cancel.").catch(() => {});
        await sendMainMenu(ctx, db);
        return;
      }

      if (data.startsWith("order_cancel_pending:")) {
        const orderId = data.slice("order_cancel_pending:".length);
        const order = await db.get_order_by_id(orderId);
        if (!order || String(order.telegram_id) !== String(userId) || String(order.status) !== "pending_payment") {
          await ctx.answerCbQuery("This pending order is no longer available.").catch(() => {});
          return;
        }
        try { await db.delete_order(orderId); } catch (e) { logger.warn(`Could not cancel pending order ${orderId}: ${e.message}`); }
        if (order.reference) {
          try { await db.delete_pending_payment(order.reference); } catch (e) { logger.warn(`Could not delete pending payment ${order.reference}: ${e.message}`); }
        }
        clearUserSession(userId);
        delete verify_attempts[userId];
        await ctx.answerCbQuery("Order cancelled.").catch(() => {});
        const remaining = await db.get_user_pending_payment_orders(userId);
        if (!remaining.length) {
          await sendOrEdit(ctx, `{emoji:INFO} <b>Pending Payments</b>\n\nAll pending payments have been cancelled.`, { reply_markup: get_main_keyboard() });
        } else {
          let msg = `{emoji:PENDING_PAYMENT} <b>Pending Payments</b>\n\n`;
          const keyboard = [];
          for (const item of remaining) {
            msg += `{emoji:ORDERS} <b>Order ${String(item.order_id)}</b>\n` +
              `${String(item.game || "Product")}${item.package_name ? ` — ${String(item.package_name)}` : ""}\n` +
              `{emoji:MONEY} ${Math.floor(Number(item.charged_price || 0))} ETB\n` +
              (item.reference ? `Ref: <code>${String(item.reference)}</code>\n` : "") +
              `{emoji:STATUS} Status: Pending Payment\n\n`;
            keyboard.push([
              { text: `${getBaseEmoji('PAY')} Resume Order`, callback_data: `resume_order:${String(item.order_id)}` },
              { text: `${getBaseEmoji('CANCEL')} Cancel`, callback_data: `order_cancel_pending:${String(item.order_id)}`, style: "danger" }
            ]);
          }
          keyboard.push([{ text: `${getBaseEmoji('CANCEL')} Cancel All`, callback_data: "cancel_all_pending", style: "danger" }]);
          keyboard.push([{ text: `${getBaseEmoji('BACK')} Back to Main`, callback_data: "back_to_main" }]);
          await sendOrEdit(ctx, msg, { reply_markup: { inline_keyboard: keyboard } });
        }
        return;
      }

      if (data.startsWith("resume_order:")) {
        const orderId = data.slice("resume_order:".length);
        const order = await db.get_order_by_id(orderId);
        if (!order || String(order.telegram_id) !== String(userId) || order.status !== "pending_payment") {
          await sendOrEdit(ctx, `{emoji:FAIL} This pending order is no longer available.`, { reply_markup: get_main_keyboard() });
          return;
        }
        const method = order.payment_method;
        const methodInfo = PAYMENT_METHODS[method];
        if (method === "tikur_pay") {
          session.data.pending_order_id = orderId;
          session.data.pay_method = "tikur_pay";
          session.data.tikur_payment_number = order.payment_number || null;
          session.data.charged_price = Number(order.charged_price || 0);
          if (!session.data.tikur_payment_number) {
            await sendOrEdit(ctx, `{emoji:FAIL} This order has no saved Tikur Pay payment number. Please create a new order.`);
            clearUserSession(userId);
            return;
          }
          session.state = STATE_PAYMENT_TXN_ID;
          await sendOrEdit(ctx, `{emoji:PAY} Continue your Tikur Pay checkout.\nPayment number: <code>${session.data.tikur_payment_number}</code>`, { reply_markup: { inline_keyboard: [[{ text: "Check Payment Status", callback_data: "tikur_check_status" }]] } });
          return;
        }
        if (!methodInfo || method === "wallet") {
          await sendOrEdit(ctx, `{emoji:FAIL} This payment session cannot be resumed. Please create a new order.`, { reply_markup: get_main_keyboard() });
          return;
        }

        session.state = STATE_PAYMENT_TXN_ID;
        session.data.pending_order_id = orderId;
        session.data.pay_method = method;
        session.data.game_name = order.game_name || order.game || "Product";
        session.data.service_name = order.service_name || "";
        session.data.package_name = order.package_name || "";
        session.data.package_display_name = order.package_display_name || order.package_name || "";
        session.data.charged_price = Number(order.charged_price || 0);
        session.data.api_price = Number(order.api_price || 0);
        session.data.game_code = order.game_code || "Telegram";
        session.data.telegram_game_code = order.game_code || "Telegram";
        session.data.selected_pkg_id = order.selected_pkg_id || "";
        session.data.player_id = order.player_id || "";
        session.data.server_id = order.server_id || null;
        session.data.flow_type = order.flow_type || "game";

        let caption;
        if (method === "telebirr") {
          caption =
            `{emoji:PAY} Payment Instructions\n\n` +
            `{emoji:PREMIUM} ${session.data.package_display_name || session.data.package_name}\n` +
            `{emoji:TELEBIRR} TeleBirr Account\n\n` +
            `Number: ${methodInfo.account}\n` +
            `Name: ${methodInfo.name}\n` +
            `{emoji:MONEY} Amount: ${Math.floor(session.data.charged_price)} Birr\n\n` +
            `Please complete your payment within 15 minutes.\n\n` +
            `Now send your Transaction Number.`;
        } else if (method === "cbe") {
          caption =
            `{emoji:PAY} Payment Instructions\n\n` +
            `{emoji:PREMIUM} ${session.data.package_display_name || session.data.package_name}\n` +
            `{emoji:CBE} CBE Account\n\n` +
            `Account: ${methodInfo.account}\n` +
            `Name: ${methodInfo.name}\n` +
            `{emoji:MONEY} Amount: ${Math.floor(session.data.charged_price)} Birr\n\n` +
            `If you have a link that looks like https://mbreceipt.cbe.com.et/...\npaste the link and send your last 8 digits of your CBE account.`;
        } else {
          caption =
            `{emoji:PAY} Payment Instructions\n\n` +
            `{emoji:PREMIUM} ${session.data.package_display_name || session.data.package_name}\n` +
            `{emoji:${method.toUpperCase()}} ${methodInfo.label} Account\n\n` +
            `Account: ${methodInfo.account}\n` +
            `Name: ${methodInfo.name}\n` +
            `{emoji:MONEY} Amount: ${Math.floor(session.data.charged_price)} Birr\n\n` +
            `After sending, please provide the transaction reference.`;
        }
        await db.update_order(orderId, { payment_stage: "waiting_reference" });
        const cancel_kb = { inline_keyboard: [[{ text: `{emoji:CANCEL} Cancel`, callback_data: "order_cancel", style: "danger" }]] };
        await clear_last_photo(ctx, session);
        await sendOrEditPhoto(ctx, IMG_TRANSACTION_ID, caption, { reply_markup: cancel_kb });
        return;
      }

      // ---- Profile ----
      if (data === "menu_profile") {
        const user_data = await db.get_user_profile(userId);
        if (!user_data || !Object.keys(user_data).length) {
          await sendOrEdit(ctx, `{emoji:WARNING} Profile sync delayed.`, { reply_markup: get_main_keyboard() });
          return;
        }
        const reg_date = (user_data.registered_at || "").slice(0, 10);
        const profile_text =
          `{emoji:PROFILE} <b>User Profile</b>\n\n` +
          `{emoji:USER} <b>Name:</b> ${user_data.first_name || "N/A"}\n` +
          `{emoji:USER} <b>Username:</b> @${user_data.username || "N/A"}\n` +
          ` <b>ID:</b> <code>${user_data.telegram_id || userId}</code>\n` +
          `{emoji:MONEY} <b>Balance:</b> ${Math.floor(user_data.balance)} ETB\n` +
          `{emoji:CALENDAR} <b>Registered:</b> ${reg_date}\n` +
          "━━━━━━━━━━━━━━━━━━━━━━\n" +
          `{emoji:ORDERS} <b>Completed Orders:</b> ${user_data.total_orders}\n` +
          `{emoji:MONEY} <b>Total Spent:</b> ${Math.floor(user_data.total_spent)} ETB\n`;
        await sendOrEdit(ctx, profile_text, { reply_markup: get_profile_keyboard() });
        return;
      }

      if (data === "profile_referral") {
        logger.info(`[REFERRAL SCREEN] opening for user=${userId}`);
        let stats;
        try {
          stats = await db.get_referral_stats(userId);
          logger.info(`[REFERRAL SCREEN] stats loaded for user=${userId}`);
        } catch (e) {
          logger.error(`[REFERRAL SCREEN] stats load failed user=${userId}: ${e?.stack || e?.message || e}`);
          await ctx.reply("Referral information is temporarily unavailable. Please try again in a moment.");
          return;
        }
        let username = bot.botInfo?.username;
        if (!username) {
          try { username = (await bot.telegram.getMe()).username; }
          catch (e) {
            logger.error(`[REFERRAL SCREEN] bot username lookup failed: ${e?.message || e}`);
            await ctx.reply("The referral link is temporarily unavailable. Please try again shortly.");
            return;
          }
        }
        const ref_link = `https://t.me/${username}?start=ref${userId}`;
        let userData = null;
        try { userData = await db.get_user_profile(userId); }
        catch (e) { logger.warn(`[REFERRAL SCREEN] balance lookup failed user=${userId}: ${e?.message || e}`); }
        const referralBalance = Math.floor(Number(userData?.referral_balance || 0));
        const totalEarned = Math.floor(Number(stats.total_earned || 0));
        const msgText =
          `{emoji:REFERRAL} <b>Refer & Earn</b>\n` +
          `<i>Earn ${REFERRAL_REWARD} ETB for every valid new friend — invite them to YAB TOPUP.</i>\n` +
          `━━━━━━━━━━━━━━━━━━━━━━\n\n` +
          `{emoji:STATS} <b>Your Stats</b>\n` +
          `{emoji:MONEY} Earned: <b>${totalEarned.toLocaleString()} ETB</b>\n` +
          `{emoji:PEOPLE} Referrals: <b>${stats.total}</b>\n` +
          `{emoji:SUCCESS} Rewarded: <b>${stats.qualified}</b>\n` +
          `{emoji:PENDING} Pending: <b>${stats.pending}</b>\n\n` +
          `━━━━━━━━━━━━━━━━━━━━━━\n` +
          `{emoji:LINK} <b>Your Link</b>\n` +
          `<code>${ref_link}</code>\n` +
          `<i>Tap the link to copy it, then share with friends.</i>\n\n` +
          `━━━━━━━━━━━━━━━━━━━━━━\n` +
          `{emoji:REWARDS} <b>Rewards</b>\n` +
          `{emoji:USER_ADD} <b>You get</b>\n` +
          `- ${REFERRAL_REWARD} ETB added to your referral balance for every valid new invite\n` +
          `- Withdraw your rewards to Telebirr\n` +
          `- Minimum withdrawal: <b>${REFERRAL_MIN_WITHDRAWAL} ETB</b>\n\n` +
          `{emoji:FRIEND_BONUS} <b>Your friend gets</b>\n` +
          `- Access to the YAB TOPUP shop and its available services\n\n` +
          `━━━━━━━━━━━━━━━━━━━━━━\n` +
          `{emoji:SETTINGS} <b>How It Works</b>\n` +
          `1. Share your link {emoji:LINK}\n` +
          `2. Your friend joins using your link\n` +
          `3. A valid new user is recorded as your referral\n` +
          `4. You receive ${REFERRAL_REWARD} ETB instantly {emoji:SUCCESS}\n\n` +
          `━━━━━━━━━━━━━━━━━━━━━━\n` +
          `{emoji:RULES} <b>Rules</b>\n` +
          `- Only valid new Telegram users count\n` +
          `- One reward per new Telegram account\n` +
          `- Self-referrals are rejected\n` +
          `- Existing users and duplicate referrals do not count\n` +
          `- Minimum withdrawal: ${REFERRAL_MIN_WITHDRAWAL} ETB via Telebirr`;
        const kb = { inline_keyboard: [
          [{ text: `{emoji:REFERRAL} Share invite link`, url: `https://t.me/share/url?url=${encodeURIComponent(ref_link)}&text=${encodeURIComponent("Join YAB TOPUP and get access to our shop:")}` }],
          [{ text: `{emoji:WALLET} Withdraw (${referralBalance} ETB)`, callback_data: "referral_withdraw", style: "success" }],
          [{ text: `${getBaseEmoji('BACK')} Back to Main`, callback_data: "back_to_main" }],
        ] };
        try {
          await sendOrEdit(ctx, msgText, { reply_markup: kb });
          logger.info(`[REFERRAL SCREEN] rendered successfully for user=${userId}`);
        } catch (e) {
          logger.error(`[REFERRAL SCREEN] render failed user=${userId}: ${e?.stack || e?.message || e}`);
          await ctx.reply("Sorry, the referral page could not be displayed. Please try again.");
        }
        return;
      }

      if (data === "referral_withdraw") {
        const userData = await db.get_user_profile(userId);
        const available = Math.floor(Number(userData?.referral_balance || 0));
        if (available < REFERRAL_MIN_WITHDRAWAL) {
          await ctx.answerCbQuery(`Minimum withdrawal is ${REFERRAL_MIN_WITHDRAWAL} ETB. Your balance is ${available} ETB.`, { show_alert: true }).catch(() => {});
          return;
        }
        session.state = STATE_REFERRAL_WITHDRAW_ACCOUNT;
        await sendOrEdit(ctx,
          `{emoji:WALLET} <b>Withdraw referral balance</b>\n\nAvailable: <b>${available} ETB</b>\nMinimum: <b>${REFERRAL_MIN_WITHDRAWAL} ETB</b>\n\nEnter your Telebirr phone number:`,
          { reply_markup: { inline_keyboard: [[{ text: `{emoji:CANCEL} Cancel`, callback_data: "cancel_action" }]] } }
        );
        return;
      }

      if (data === "profile_redeem") {
        session.state = STATE_PROFILE_REDEEM;
        await sendOrEdit(ctx, `{emoji:MONEY} <b>Enter your promo code:</b>`, {
          reply_markup: { inline_keyboard: [[{ text: `{emoji:CANCEL} Cancel`, callback_data: "cancel_action" }]] }
        });
        return;
      }

      // ---- Shop ----
      if (data === "menu_shop") {
        if (!(await maintenance_check(ctx))) return;
        if (!(await check_channel_membership(ctx))) return;
        await clear_last_photo(ctx, session);
        session.state = STATE_SHOP;
        await sendOrEdit(ctx, `{emoji:GAME} <b>Shop</b>\n\nSelect a service:`, { reply_markup: get_shop_keyboard() });
        return;
      }

      if (data === "shop_back") {
        if (!(await maintenance_check(ctx))) return;
        await clear_last_photo(ctx, session);
        session.state = STATE_SHOP;
        await sendOrEdit(ctx, `{emoji:GAME} <b>Shop</b>\n\nSelect a service:`, { reply_markup: get_shop_keyboard() });
        return;
      }

      if (data === "shop_telegram") {
        await sendOrEdit(ctx, `{emoji:STARS} <b>Telegram Services</b>\n\nChoose a service:`, { reply_markup: get_telegram_shop_keyboard() });
        return;
      }

      if (data === "shop_tiktok") {
        await sendOrEdit(ctx,
          `{emoji:WARNING} <b>TikTok Top-Up</b>\n\nTikTok purchases are handled manually by our admin.\nPlease contact ${ADMIN_USERNAME} to place your order.`,
          {
            reply_markup: {
              inline_keyboard: [
                [{ text: "Contact Admin", url: `https://t.me/${ADMIN_USERNAME.replace("@", "")}` }],
                [{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back" }],
              ],
            },
          }
        );
        return;
      }

      if (data === "shop_freefire") {
        await sendOrEdit(ctx, `{emoji:FREE_FIRE} <b>Free Fire Middle East</b>\n\nSelect category:`, {
          reply_markup: get_freefire_sub_keyboard(),
        });
        return;
      }

      // ---- Free Fire sub-category handling ----
      if (data.startsWith("ff_sub:")) {
        const category = data.split(":")[1];
        let games = session.data.available_games || [];
        try {
          const gamesRes = await api_client.get_games();
          if (gamesRes && gamesRes.success) games = gamesRes.games || gamesRes.data || [];
        } catch (e) { logger.warn(`Failed to refresh games: ${e.message}`); }
        session.data.available_games = games;
        const ffGame = games.find(g => {
          const n = (g.name || g.title || "").toLowerCase();
          const c = (g.code || "").toLowerCase();
          return (n.includes("free fire") || n.includes("freefire") || c.includes("free_fire") || c.includes("freefire")) &&
            (n.includes("middle east") || n.includes("me"));
        });
        if (!ffGame) {
          await sendOrEdit(ctx, `{emoji:FAIL} Free Fire Middle East is currently unavailable.`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back" }]] }
          });
          return;
        }
        const gameCode = ffGame.code;
        const gameName = "Free Fire Middle East";
        session.data.game_code = gameCode;
        session.data.game_name = gameName;
        session.data.flow_type = "game";
        await clear_last_photo(ctx, session);
        await sendOrEdit(ctx, `{emoji:FREE_FIRE} <b>${gameName}</b>\n\nLoading ${category} packages...`);
        try {
          const res = await api_client.get_game_catalogue(gameCode);
          if (!res || !res.success) throw new Error((res && res.message) || "No catalogue returned");
          let packages = res.catalogues || res.data || [];
          
          packages = packages.filter(pkg => {
            const name = (pkg.display_name || pkg.name || pkg.title || "").toLowerCase();
            const isNumeric = /^\d+$/.test(name.trim());
            const hasDiamond = name.includes("diamond");
            
            if (category === "diamonds") {
              return (hasDiamond || isNumeric) && !name.includes("membership") && !name.includes("level") && !name.includes("pass") && !name.includes("booyah");
            } else if (category === "membership") {
              return name.includes("membership") || name.includes("booyah") || name.includes("pass");
            } else if (category === "levelup") {
              return name.includes("level up") || name.includes("levelup");
            }
            return false;
          });
          
          packages = packages.filter(pkg => {
            const cleaned = clean_freefire_package_name(
              pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || ""
            );
            return getFixedFFPrice(category, cleaned) !== null;
          });
          if (!packages.length) throw new Error(`No configured ${category} packages available.`);
          packages = sort_game_packages(gameCode, packages);
          if (category === "membership") {
            const order = (n) => {
              const l = String(n).toLowerCase();
              return l.includes("weekly") ? 0 : l.includes("monthly") ? 1 : l.includes("booyah") ? 2 : 99;
            };
            packages.sort((a, b) => order(clean_freefire_package_name(a.display_name || a.name || a.title || "")) -
                                  order(clean_freefire_package_name(b.display_name || b.name || b.title || "")));
          }
          const markup = await db.get_game_markup(gameCode);
          const overrides = new Map();
          for (const ov of await db.get_all_product_overrides()) {
            if (ov.type === "game" && ov.price_override !== undefined && ov.price_override !== null)
              overrides.set(String(ov.id), parseFloat(ov.price_override));
          }
          packages = apply_discount_deduplication(packages);
          packages = packages.filter(pkg => !isProductDisabled(`${gameCode}__${String(pkg.id || pkg.code || clean_freefire_package_name(String(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || "Package")))}`));
          if (!packages.length) throw new Error(`No ${category} packages are available right now.`);
          session.data.active_packages = packages;
          session.data.game_markup = markup;
          session.data.package_raw_names = {};
          const buttons = [];
          for (let idx = 0; idx < packages.length; idx++) {
            const pkg = packages[idx];
            let rawName = String(
              pkg.display_name || pkg.name || pkg.title ||
              pkg.catalogue_name || pkg.code || `Package ${idx + 1}`
            );
            rawName = clean_freefire_package_name(rawName);
            const productId = String(pkg.id || pkg.code || rawName);
            const apiPrice = parseFloat(pkg.unit_price ?? pkg.price ?? pkg.amount ?? pkg.cost ?? 0);
            const override = overrides.get(`${gameCode}__${productId}`) ?? overrides.get(productId);
            const fixedPrice = getFixedFFPrice(category, rawName);
            const charged = override !== undefined
              ? override
              : (fixedPrice !== null ? fixedPrice : api_price_to_birr(apiPrice, markup));
            session.data.package_raw_names[String(idx)] = rawName;
            session.data[`pkg_price_${idx}`] = charged;
            // Use the emoji assigned to the actual Free Fire category.
            let ffEmojiKey = "FF_DIAMONDS";
            const lowerRawName = rawName.toLowerCase();
            if (category === "levelup" || lowerRawName.includes("level")) ffEmojiKey = "FF_LEVELUP";
            else if (category === "membership" || lowerRawName.includes("membership") || lowerRawName === "weekly" || lowerRawName === "monthly") ffEmojiKey = "FF_MEMBERSHIP";
            buttons.push({
              text: `${getBaseEmoji(ffEmojiKey)}${rawName} - ${Math.floor(charged)} ETB`.trim(),
              callback_data: `pkg_game:${idx}`,
              style: "primary",
            });
          }
          session.data.pkg_buttons = buttons;
          session.data.pkg_back = "shop_freefire";
          session.data.isOnePerRow = false;
          session.data.isPaginated = true;
          await render_package_page(ctx, session, 0);
        } catch (e) {
          logger.error(`Error fetching FF ${category} packages: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load ${category} packages.\n\n${e.message}`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back`, callback_data: "shop_freefire", style: "primary" }]] }
          });
        }
        return;
      }

      // ---- Buy Again (re-opens the order summary for the product just bought) ----
      // ---- Order-complete buttons: these send NEW messages so the delivery details stay visible ----
      if (data.startsWith("order_proof:")) {
        const orderId = data.slice("order_proof:".length);
        logger.info(`[PROOF] requested order=${orderId} by user=${userId}`);
        let order = null;
        try { order = await db.get_order_by_id(orderId); }
        catch (e) { logger.warn(`[PROOF] order lookup failed for ${orderId}: ${e.message}`); }
        if (!order) {
          logger.warn(`[PROOF] order ${orderId} not found`);
          await ctx.answerCbQuery("Order not found.", { show_alert: true }).catch(() => {});
          return;
        }
        if (String(order.telegram_id) !== String(userId)) {
          logger.warn(`[PROOF] order ${orderId} belongs to ${order.telegram_id}, not ${userId}`);
          await ctx.answerCbQuery("This order belongs to another account.", { show_alert: true }).catch(() => {});
          return;
        }
        const chatId = ctx.chat?.id || userId;
        const proofJobKey = `${chatId}:${orderId}`;
        if (proofJobsInFlight.has(proofJobKey)) {
          logger.info(`[PROOF] duplicate request ignored for ${orderId}`);
          void ctx.telegram.sendMessage(chatId, "Your receipt is already being prepared. Please wait a moment.").catch(() => {});
          return;
        }
        proofJobsInFlight.add(proofJobKey);
        // The callback was acknowledged above. Send the receipt outside the webhook handler.
        setImmediate(() => {
          (async () => {
            try {
          const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const mainKb = { inline_keyboard: [[{ text: `{emoji:BTN_MAIN} Main`, callback_data: "done_main", style: "primary" }]] };
          const proofCaption = `{emoji:SUCCESS} <b>Proof of purchase</b>`;
          const plainCaption = "✅ Proof of purchase";
          await ctx.telegram.sendChatAction(chatId, "upload_photo").catch(() => {});

          // 1) receipt IMAGE (needs: npm i sharp). Each step falls back to the next one if Telegram rejects it.
          let img = null;
          try { img = await generateProofImage(order); }
          catch (e) { logger.error(`[PROOF] image render failed for ${orderId}: ${e.stack || e.message}`); }
          if (img) {
            // Upload directly with a hard 25-second timeout. This prevents a dead socket from
            // holding the webhook open for Telegraf's full 90-second handler timeout.
            const isTransientUploadError = (err) => {
              const message = String(err?.message || err || "").toLowerCase();
              const code = String(err?.code || err?.cause?.code || "").toUpperCase();
              return ["ECONNRESET", "ECONNABORTED", "ETIMEDOUT", "EAI_AGAIN", "ENOTFOUND", "EPIPE"].includes(code) ||
                err?.name === "TimeoutError" || err?.name === "AbortError" ||
                message.includes("socket hang up") || message.includes("network error") ||
                message.includes("timed out") || message.includes("timeout") ||
                message.includes("connection reset") || message.includes("connection aborted");
            };
            const sendPhotoWithRetry = async (options, label) => {
              const delays = [1000, 2500]; // initial attempt + at most 2 retries
              for (let attempt = 0; ; attempt++) {
                try {
                  const form = new FormData();
                  form.append("chat_id", String(chatId));
                  form.append("photo", new Blob([img], { type: "image/jpeg" }), `proof_${order.order_id || orderId}.jpg`);
                  if (options.caption) form.append("caption", options.caption);
                  if (options.parse_mode) form.append("parse_mode", options.parse_mode);
                  if (options.reply_markup) form.append("reply_markup", JSON.stringify(options.reply_markup));
                  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
                    method: "POST", body: form, signal: AbortSignal.timeout(25000)
                  });
                  const result = await response.json().catch(() => ({}));
                  if (!response.ok || !result.ok) {
                    const error = new Error(result.description || `Telegram HTTP ${response.status}`);
                    error.code = result.error_code || response.status;
                    throw error;
                  }
                  return result.result;
                } catch (err) {
                  const retry = attempt < delays.length && isTransientUploadError(err);
                  logger.warn(`[PROOF] ${label} upload attempt ${attempt + 1} failed for ${orderId}: ${err.code || err.name || "no-code"} ${err.message || err}${retry ? `; retrying in ${delays[attempt]}ms` : ""}`);
                  if (!retry) throw err;
                  await new Promise(resolve => setTimeout(resolve, delays[attempt]));
                }
              }
            };
            try {
              await sendPhotoWithRetry({
                caption: buildMessageWithCustomEmojis(proofCaption), parse_mode: "HTML", reply_markup: processKeyboardCustomEmojis(mainKb),
              }, "styled sendPhoto");
              logger.info(`[PROOF] image receipt delivered for ${orderId}`);
              return;
            } catch (e) { logger.error(`[PROOF] photo delivery failed for ${orderId}; switching to text receipt: ${e.stack || e.message}`); }
          } else {
            logger.warn(`[PROOF] no image was produced (is "sharp" installed? run: npm i sharp). Sending text receipt.`);
          }

          // 2) text receipt fallback
          const proof =
            `{emoji:SUCCESS} <b>Proof of purchase</b>\n\n` +
            `<b>Order:</b> <code>${esc(order.order_id || orderId)}</code>\n` +
            `<b>Paid with:</b> ${esc(order.tikur_pay_bank || "Not reported by TikurPay")}\n` +
            `<b>Amount:</b> ${Math.floor(Number(order.verified_amount ?? order.charged_price) || 0)} ETB\n` +
            `<b>Date:</b> ${formatReceiptDate(order.tikur_pay_verified_at || order.verified_at || order.completed_at || order.created_at)}`;
          try {
            await ctx.telegram.sendMessage(chatId, buildMessageWithCustomEmojis(proof), { parse_mode: "HTML", reply_markup: processKeyboardCustomEmojis(mainKb) });
            return;
          } catch (e) { logger.error(`[PROOF] text receipt (styled) failed for ${orderId}: ${e.message}`); }
          try {
            await ctx.telegram.sendMessage(chatId,
              `Proof of purchase\n\nOrder: ${order.order_id || orderId}\nProduct: ${order.game}\nPackage: ${order.package_name}\nAmount: ${Math.floor(Number(order.charged_price) || 0)} ETB\nDate: ${formatReceiptDate(order.completed_at || order.created_at)}\nStatus: ${String(order.status || "completed").toUpperCase()}`);
          } catch (e) {
            logger.error(`[PROOF] every proof format failed for ${orderId}: ${e.message}`);
            await ctx.answerCbQuery("Could not create the proof. Please contact support.", { show_alert: true }).catch(() => {});
          }
              return;
            } catch (jobError) {
              logger.error(`[PROOF] background delivery crashed for ${orderId}: ${jobError.stack || jobError.message || jobError}`);
              void ctx.telegram.sendMessage(chatId, "We could not send your receipt right now. Please contact support.").catch(() => {});
            } finally {
              proofJobsInFlight.delete(proofJobKey);
            }
          })().catch(err => logger.error(`[PROOF] unhandled background error for ${orderId}: ${err.stack || err.message || err}`));
        });
        return;
      }

      if (data === "done_orders") {
        // New message so the delivery details above stay visible.
        const view = await build_orders_view(db, userId, "done", 1);
        await ctx.reply(buildMessageWithCustomEmojis(view.text), {
          parse_mode: "HTML",
          reply_markup: processKeyboardCustomEmojis(view.markup),
        });
        return;
      }

      if (data.startsWith("ord_list:")) {
        const [, f, pg] = data.split(":");
        const view = await build_orders_view(db, userId, f, Number(pg));
        await sendOrEdit(ctx, view.text, { reply_markup: view.markup });
        return;
      }

      if (data.startsWith("ord_detail:")) {
        const [, oid, f, pg] = data.split(":");
        const view = await build_order_detail_view(db, userId, oid, f, Number(pg));
        if (!view) {
          await ctx.answerCbQuery("Order not found.", { show_alert: true }).catch(() => {});
          return;
        }
        await sendOrEdit(ctx, view.text, { reply_markup: view.markup });
        return;
      }

      if (data === "done_main") {
        // The old shim hid ctx.callbackQuery, which made ctx.from undefined and crashed
        // ("internal error"). Now we just ask sendMainMenu for a fresh message.
        await sendMainMenu(ctx, db, null, { fresh: true });
        return;
      }

      if (data.startsWith("buy_again:")) {
        if (!(await maintenance_check(ctx))) return;
        if (!(await check_channel_membership(ctx))) return;
        const orderId = data.slice("buy_again:".length);
        let snap = buyAgainSnapshots.get(orderId);
        if (!snap) {
          // Bot was restarted since the purchase: fall back to the copy saved on the order.
          try {
            const order = await db.get_order_by_id(orderId);
            if (order && String(order.telegram_id) === String(userId) && order.buy_again) snap = order.buy_again;
          } catch (e) { logger.warn(`[BUY AGAIN] Could not load order ${orderId}: ${e.message}`); }
        }
        if (!snap || !snap.data || String(snap.user_id) !== String(userId) || Date.now() - Number(snap.saved_at || 0) > BUY_AGAIN_TTL_MS) {
          await sendOrEdit(ctx, `{emoji:INFO} This quick re-order has expired. Please pick the product from the shop.`, { reply_markup: get_shop_keyboard() });
          return;
        }
        await clear_last_photo(ctx, session);
        clearUserSession(userId); // resets this same session object in place
        session.data = { ...snap.data }; // fresh order: no pending order ID, payment number or Qamify idempotency key
        const d = session.data;
        try {
          const rp = await pcRepriceForBuyAgain(d);
          if (rp && rp.unavailable) {
            clearUserSession(userId);
            await sendOrEdit(ctx, `{emoji:FAIL} This item is currently unavailable.`, { reply_markup: get_shop_keyboard() });
            return;
          }
          if (rp && Number.isFinite(rp.price) && rp.price > 0) d.charged_price = rp.price;
        } catch (e) { logger.warn(`[BUY AGAIN] Could not refresh the price: ${e.message}`); }
        const flow = String(d.flow_type || "").toLowerCase();
        const noIdFlow = ["gemini", "capcut", "qamify", "voucher"].includes(flow);
        const lines = [
          "━━━━━━━━━━━━━━━━━━━━━━",
          `{emoji:ORDERS} <b>Order Summary</b>\n`,
          `{emoji:${getProductEmojiKey(session)}} <b>Product:</b> ${escapeHtmlAdmin(getProductLogName(session))}`,
        ];
        if (!noIdFlow) {
          lines.push(`{emoji:ORDERS} <b>Service:</b> ${escapeHtmlAdmin(d.service_name || "Direct Top-Up")}`);
          lines.push(`{emoji:USER} <b>Name:</b> ${escapeHtmlAdmin(d.nickname || d.player_id || "")}`);
          lines.push(`{emoji:USER} <b>Player ID:</b> ${escapeHtmlAdmin(d.player_id || "")}`);
          if (d.server_name) lines.push(`{emoji:GAME} <b>Region:</b> ${escapeHtmlAdmin(d.server_name)}`);
        }
        lines.push(`{emoji:MONEY} <b>Package:</b> ${escapeHtmlAdmin(d.package_display_name || d.package_name || "")}`);
        lines.push(`{emoji:MONEY} <b>Price:</b> ${Math.floor(Number(d.charged_price || 0))} ETB`);
        lines.push("━━━━━━━━━━━━━━━━━━━━━━");
        if (flow === "gemini" || flow === "capcut" || flow === "qamify") {
          lines.push("\nNo player ID required. After payment, your order will be delivered here.");
        }
        session.state = STATE_CONFIRM;
        await sendOrEdit(ctx, lines.join("\n"), { reply_markup: get_confirmation_keyboard() });
        return;
      }

      // ---- PUBG Mobile (G2Bulk): UC / Wow Coin / Elite Pass / Prime / Prime Plus / Packs / Others ----
      if (data === "shop_pubg") {
        await clear_last_photo(ctx, session);
        await sendOrEdit(ctx, `{emoji:PUBG} <b>PUBG Mobile</b>\n\nLoading categories...`);
        try {
          const { gameCode, packages } = await loadPubgPackages();
          const counts = {};
          for (const pkg of packages) {
            const cat = pubg_category_of(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || "");
            const baseName = String(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || "");
            if (isProductDisabled(`${pubgGameOf(pkg, gameCode)}__${String(pkg.id || pkg.code || pubg_display_name(baseName, cat))}`)) continue;
            counts[cat] = (counts[cat] || 0) + 1;
          }
          reset_product_selection(session);
          session.data.game_code = gameCode;
          session.data.game_name = "PUBG Mobile";
          session.data.flow_type = "game";
          await sendOrEdit(ctx, `{emoji:PUBG} <b>PUBG Mobile</b>\n\nSelect category:`, { reply_markup: get_pubg_sub_keyboard(counts) });
        } catch (e) {
          logger.error(`Error loading PUBG Mobile: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load PUBG Mobile.\n\n${escapeHtmlAdmin(e.message)}`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back" }]] }
          });
        }
        return;
      }

      if (data.startsWith("pubg_sub:")) {
        const category = data.slice("pubg_sub:".length);
        const catInfo = PUBG_CATEGORIES.find(c => c.key === category);
        if (!catInfo) return;
        await clear_last_photo(ctx, session);
        await sendOrEdit(ctx, `{emoji:PUBG} <b>PUBG Mobile - ${catInfo.label}</b>\n\nLoading packages...`);
        try {
          const { gameCode, packages: allPackages } = await loadPubgPackages();
          const packages = allPackages.filter(pkg => {
            const baseName = String(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || "");
            if (pubg_category_of(baseName) !== category) return false;
            return !isProductDisabled(`${pubgGameOf(pkg, gameCode)}__${String(pkg.id || pkg.code || pubg_display_name(baseName, category))}`);
          });
          if (!packages.length) throw new Error(`No ${catInfo.label} packages available right now.`);
          const markup = await db.get_game_markup(gameCode);
          const markups = await pubgMarkups(packages, gameCode);
          const overrides = new Map();
          for (const ov of await db.get_all_product_overrides()) {
            if (ov.type === "game" && ov.price_override !== undefined && ov.price_override !== null)
              overrides.set(String(ov.id), parseFloat(ov.price_override));
          }
          reset_product_selection(session);
          session.data.game_code = gameCode;
          session.data.game_name = "PUBG Mobile";
          session.data.flow_type = "game";
          session.data.active_packages = packages;
          session.data.game_markup = markup;
          session.data.package_raw_names = {};
          const buttons = [];
          for (let idx = 0; idx < packages.length; idx++) {
            const pkg = packages[idx];
            const baseName = String(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || `Package ${idx + 1}`);
            const rawName = pubg_display_name(baseName, category);
            const productId = String(pkg.id || pkg.code || rawName);
            const apiPrice = parseFloat(pkg.unit_price ?? pkg.price ?? pkg.amount ?? pkg.cost ?? 0);
            const pkgGame = pubgGameOf(pkg, gameCode);
            const override = overrides.get(`${pkgGame}__${productId}`) ?? overrides.get(productId);
            const pkgMarkup = markups[pkgGame] !== undefined ? markups[pkgGame] : markup;
            pkg.__markup = pkgMarkup;
            const charged = override !== undefined ? override : pubg_price_birr(apiPrice, pkgMarkup);
            session.data.package_raw_names[String(idx)] = rawName;
            session.data[`pkg_price_${idx}`] = charged;
            buttons.push({
              text: `${catInfo.icon} ${rawName} - ${Math.floor(charged)} ETB`,
              callback_data: `pkg_game:${idx}`,
              style: "primary",
            });
          }
          session.data.pkg_buttons = buttons;
          session.data.pkg_back = "shop_pubg";
          session.data.isOnePerRow = false;
          session.data.isPaginated = true;
          await render_package_page(ctx, session, 0);
        } catch (e) {
          logger.error(`Error fetching PUBG ${category} packages: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load ${catInfo.label} packages.\n\n${escapeHtmlAdmin(e.message)}`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back`, callback_data: "shop_pubg", style: "primary" }]] }
          });
        }
        return;
      }

      // ---- Claude API (Qamify, two products) ----
      const claudeBackKb = { inline_keyboard: [[{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back" }]] };
      const claudePriceOf = async (product) => {
        const apiPrice = parseFloat(product.unit_price ?? product.price ?? product.amount ?? product.cost ?? 0) || 0;
        const override = await db.get_product_price_override(`qamify_${String(product.id)}`);
        return override !== null ? Number(override) : Math.ceil(apiPrice * EXCHANGE_RATE);
      };

      const showClaudePlan = async (product) => {
        if (isProductDisabled(`qamify_${String(product.id)}`)) throw new Error("This product is currently unavailable.");
        const rawName = product.name || product.title || "Claude API";
        const description = product.description || "No description available.";
        const priceInUSD = parseFloat(product.unit_price ?? product.price ?? product.amount ?? product.cost ?? 0);
        if (!Number.isFinite(priceInUSD) || priceInUSD <= 0) throw new Error("Invalid product price. Please try again later.");
        const finalPrice = await claudePriceOf(product);

        reset_product_selection(session);
        session.data.flow_type = "qamify";
        session.data.game_code = "Qamify";
        session.data.game_name = "Claude API";
        session.data.service_name = "Claude API";
        session.data.selected_pkg_id = String(product.id);
        session.data.qamify_product_id = String(product.id);
        session.data.package_name = rawName;
        session.data.package_display_name = rawName;
        session.data.api_price = priceInUSD;
        session.data.charged_price = finalPrice;
        session.data.markup = 0;
        session.data.player_id = "ClaudeOrder";
        session.data.nickname = "ClaudeOrder";

        const details =
          `{emoji:CLAUDE} <b>${escapeHtmlAdmin(stripProductEmoji(rawName))}</b>\n\n` +
          `{emoji:GEMINI_DESC} <b>Description:</b>\n${cleanProductDescription(description)}\n\n` +
          `{emoji:MONEY} <b>Price:</b> ${Math.floor(finalPrice)} ETB\n` +
          `{emoji:INFO} <b>Stock:</b> ${stockLabel(product)}\n` +
          `{emoji:INFO} <b>Sold:</b> ${product.sold_total ?? "N/A"}\n\n` +
          `Tap "Buy Now" to proceed with your order.`;
        await sendOrEdit(ctx, details, {
          reply_markup: {
            inline_keyboard: [
              [buyNowButton(session, product, "claude_buy")],
              [{ text: `{emoji:BACK} Back`, callback_data: "shop_claude", style: "danger" }],
            ],
          },
        });
      };

      if (data === "shop_claude") {
        await clear_last_photo(ctx, session);
        await sendOrEdit(ctx, `{emoji:CLAUDE} <b>Claude API</b>\n\nLoading products...`);
        try {
          const plans = (await loadClaudePlans()).filter(p => !isProductDisabled(`qamify_${String(p.id)}`));
          if (!plans.length) throw new Error("Claude API is currently unavailable. Please try again later.");
          const btns = [];
          for (const plan of plans) {
            const price = await claudePriceOf(plan);
            btns.push({ text: `{emoji:CLAUDE} ${shortProductName(plan.name || plan.title || "Claude API", 18)}${stockTag(plan)}`, callback_data: `claude_plan:${plan.id}`, style: isOutOfStock(plan) ? "danger" : "primary" });
          }
          const rows = pairButtons(btns);
          rows.push([{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back", style: "danger" }]);
          await sendOrEdit(ctx, `{emoji:CLAUDE} <b>Claude API</b>\n\nChoose your product:`, { reply_markup: { inline_keyboard: rows } });
        } catch (e) {
          logger.error(`Error fetching Claude API: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load Claude API.\n\n${escapeHtmlAdmin(e.message)}`, { reply_markup: claudeBackKb });
        }
        return;
      }

      if (data.startsWith("claude_plan:")) {
        const planId = data.slice("claude_plan:".length);
        try {
          const plans = await loadClaudePlans();
          const plan = plans.find(x => String(x.id) === planId);
          if (!plan) throw new Error("This product is no longer available. Please pick another one.");
          await showClaudePlan(plan);
        } catch (e) {
          logger.error(`Error loading Claude product ${planId}: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load product.\n\n${escapeHtmlAdmin(e.message)}`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back`, callback_data: "shop_claude" }]] }
          });
        }
        return;
      }

      if (data === "claude_buy") {
        if (!session.data.qamify_product_id || session.data.service_name !== "Claude API") {
          await sendOrEdit(ctx, `{emoji:WARNING} Please choose a Claude API product first.`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Choose product`, callback_data: "shop_claude" }]] }
          });
          return;
        }
        const summary =
          "━━━━━━━━━━━━━━━━━━━━━━\n" +
          `{emoji:ORDERS} <b>Order Summary</b>\n\n` +
          `{emoji:CLAUDE} <b>Product:</b> ${escapeHtmlAdmin(session.data.game_name)}\n` +
          `{emoji:MONEY} <b>Package:</b> ${escapeHtmlAdmin(session.data.package_display_name || session.data.package_name)}\n` +
          `{emoji:MONEY} <b>Price:</b> ${Math.floor(session.data.charged_price)} ETB\n` +
          "━━━━━━━━━━━━━━━━━━━━━━\n\n" +
          `No player ID required. After payment, your Claude API access will be delivered here.`;
        session.state = STATE_CONFIRM;
        await sendOrEdit(ctx, summary, { reply_markup: get_confirmation_keyboard() });
        return;
      }

      // ---- Gemini Plus (several plans, e.g. 3 month / 12 month) ----
      const geminiBackKb = { inline_keyboard: [[{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back" }]] };

      const showGeminiPlan = async (product) => {
        if (isProductDisabled(geminiPriceKey(product.id))) throw new Error("This plan is currently unavailable.");
        const rawName = product.name || product.title || "Gemini Plus";
        const description = product.description || "No description available.";
        const priceInUSD = parseFloat(product.unit_price ?? product.price ?? product.amount ?? product.cost ?? 0);
        if (!Number.isFinite(priceInUSD) || priceInUSD <= 0) throw new Error("Invalid product price. Please try again later.");
        const override = await db.get_product_price_override(geminiPriceKey(product.id));
        const finalPrice = override !== null ? Number(override) : Math.ceil(priceInUSD * EXCHANGE_RATE);

        session.data.flow_type = "gemini";
        session.data.game_code = "gemini";
        session.data.game_name = rawName;
        session.data.selected_pkg_id = String(product.id);
        // Make sure a previously browsed Qamify product can never override this plan's ID.
        session.data.qamify_product_id = String(product.id);
        delete session.data.qamify_key;
        session.data.package_name = rawName;
        session.data.package_display_name = rawName;
        session.data.api_price = priceInUSD;
        session.data.charged_price = finalPrice;
        session.data.markup = 0;
        session.data.service_name = "Gemini Plus API";
        session.data.player_id = "GeminiOrder";
        session.data.nickname = "GeminiOrder";

        const details =
          `{emoji:GEMINI} <b>${escapeHtmlAdmin(stripProductEmoji(rawName))}</b>\n\n` +
          `{emoji:GEMINI_DESC} <b>Description:</b>\n${cleanProductDescription(description)}\n\n` +
          `{emoji:MONEY} <b>Price:</b> ${Math.floor(finalPrice)} ETB\n` +
          `{emoji:INFO} <b>Stock:</b> ${stockLabel(product)}\n` +
          `{emoji:INFO} <b>Sold:</b> ${product.sold_total ?? 'N/A'}\n\n` +
          `Tap "Buy Now" to proceed with your order.`;

        const buy_kb = {
          inline_keyboard: [
            [buyNowButton(session, product, "gemini_buy")],
            [{ text: `{emoji:BACK} Back`, callback_data: "shop_gemini", style: "danger" }],
          ],
        };
        await sendOrEdit(ctx, details, { reply_markup: buy_kb });
      };

      if (data === "shop_gemini") {
        await clear_last_photo(ctx, session);
        await sendOrEdit(ctx, `{emoji:GEMINI} <b>Gemini Plus</b>\n\nLoading plans...`);
        try {
          const plans = (await loadGeminiPlans()).filter(p => !isProductDisabled(geminiPriceKey(p.id)));
          if (!plans.length) throw new Error("Gemini Plus is currently unavailable. Please try again later.");
          if (plans.length === 1) {
            await showGeminiPlan(plans[0]);
            return;
          }
          const btns = [];
          for (const plan of plans) {
            const apiPrice = parseFloat(plan.unit_price ?? plan.price ?? plan.amount ?? plan.cost ?? 0) || 0;
            const override = await db.get_product_price_override(geminiPriceKey(plan.id));
            const price = override !== null ? Number(override) : Math.ceil(apiPrice * EXCHANGE_RATE);
            const label = shortProductName(plan.name || plan.title || "Gemini Plus", 18);
            btns.push({ text: `{emoji:GEMINI} ${label}${stockTag(plan)}`, callback_data: `gemini_plan:${plan.id}`, style: isOutOfStock(plan) ? "danger" : "primary" });
          }
          const rows = pairButtons(btns);
          rows.push([{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back", style: "danger" }]);
          await sendOrEdit(ctx, `{emoji:GEMINI} <b>Gemini Plus</b>\n\nChoose your plan:`, { reply_markup: { inline_keyboard: rows } });
        } catch (e) {
          logger.error(`Error fetching Gemini Plus: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load Gemini Plus.\n\n${e.message}`, { reply_markup: geminiBackKb });
        }
        return;
      }

      if (data.startsWith("gemini_plan:")) {
        const planId = data.slice("gemini_plan:".length);
        try {
          const plans = await loadGeminiPlans();
          const plan = plans.find(x => String(x.id) === planId);
          if (!plan) throw new Error("This plan is no longer available. Please pick another one.");
          await showGeminiPlan(plan);
        } catch (e) {
          logger.error(`Error loading Gemini plan ${planId}: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load plan.\n\n${e.message}`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back`, callback_data: "shop_gemini" }]] }
          });
        }
        return;
      }

      if (data === "gemini_buy") {
        const summary =
          "━━━━━━━━━━━━━━━━━━━━━━\n" +
          `{emoji:ORDERS} <b>Order Summary</b>\n\n` +
          `{emoji:${getProductEmojiKey(session)}} <b>Product:</b> ${getProductLogName(session)}\n` +
          `{emoji:MONEY} <b>Package:</b> ${session.data.package_display_name || session.data.package_name}\n` +
          `{emoji:MONEY} <b>Price:</b> ${Math.floor(session.data.charged_price)}ETB\n` +
          "━━━━━━━━━━━━━━━━━━━━━━\n\n" +
          `No player ID required. After payment, your subscription will be activated.`;
        session.state = STATE_CONFIRM;
        await sendOrEdit(ctx, summary, { reply_markup: get_confirmation_keyboard() });
        return;
      }

      // ---- CapCut Pro ----
      if (data === "shop_capcut") {
        await clear_last_photo(ctx, session);
        await sendOrEdit(ctx, `{emoji:CAPCUT} <b>CapCut</b>\n\nLoading products...`);
        try {
          const plans = (await loadCapcutPlans()).filter(pl => !isProductDisabled(capcutPriceKey(pl.id)));
          if (!plans.length) throw new Error("CapCut is currently unavailable. Please try again later.");
          const btns = [];
          for (const pl of plans) {
            const price = await capcutPriceOf(pl);
            btns.push({ text: `{emoji:CAPCUT} ${shortProductName(pl.name || pl.title || "CapCut Pro", 18)}${stockTag(pl)}`, callback_data: `capcut_plan:${pl.id}`, style: isOutOfStock(pl) ? "danger" : "primary" });
          }
          const rows = pairButtons(btns);
          rows.push([{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back", style: "danger" }]);
          await sendOrEdit(ctx, `{emoji:CAPCUT} <b>CapCut</b>\n\nChoose your product:`, { reply_markup: { inline_keyboard: rows } });
        } catch (e) {
          logger.error(`Error fetching CapCut: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load CapCut.\n\n${escapeHtmlAdmin(e.message)}`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back" }]] }
          });
        }
        return;
      }

      if (data.startsWith("capcut_plan:")) {
        const planId = data.slice("capcut_plan:".length);
        try {
          const plans = await loadCapcutPlans();
          const product = plans.find(x => String(x.id) === planId);
          if (!product) throw new Error("This product is no longer available. Please pick another one.");
          if (isProductDisabled(capcutPriceKey(product.id))) throw new Error("This product is currently unavailable.");
          const rawName = stripProductEmoji(product.name || product.title || "CapCut Pro") || "CapCut Pro";
          const description = product.description || "No description available.";
          const priceInUSD = parseFloat(product.unit_price ?? product.price ?? product.amount ?? product.cost ?? 0) || 0;
          const finalPrice = await capcutPriceOf(product);

          reset_product_selection(session);
          session.data.flow_type = "capcut";
          session.data.game_code = "capcut";
          session.data.game_name = rawName;
          session.data.selected_pkg_id = String(product.id);
          session.data.qamify_product_id = String(product.id);
          session.data.package_name = rawName;
          session.data.package_display_name = rawName;
          session.data.api_price = priceInUSD;
          session.data.charged_price = finalPrice;
          session.data.markup = 0;
          session.data.service_name = "CapCut Pro";
          session.data.player_id = "CapCutOrder";
          session.data.nickname = "CapCutOrder";

          const details =
            `{emoji:CAPCUT} <b>${escapeHtmlAdmin(rawName)}</b>\n\n` +
            `{emoji:GEMINI_DESC} <b>Description:</b>\n${cleanProductDescription(description)}\n\n` +
            `{emoji:MONEY} <b>Price:</b> ${Math.floor(finalPrice)} ETB\n` +
            `{emoji:INFO} <b>Stock:</b> ${stockLabel(product)}\n` +
            `{emoji:INFO} <b>Sold:</b> ${product.sold_total ?? 'N/A'}\n\n` +
            `Tap "Buy Now" to proceed with your order.`;
          await sendOrEdit(ctx, details, { reply_markup: { inline_keyboard: [
            [buyNowButton(session, product, "capcut_buy")],
            [{ text: `{emoji:BACK} Back`, callback_data: "shop_capcut", style: "danger" }],
          ] } });
        } catch (e) {
          logger.error(`Error loading CapCut product ${planId}: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load product.\n\n${escapeHtmlAdmin(e.message)}`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back`, callback_data: "shop_capcut" }]] }
          });
        }
        return;
      }

      if (data === "capcut_buy") {
        const summary =
          "━━━━━━━━━━━━━━━━━━━━━━\n" +
          `{emoji:ORDERS} <b>Order Summary</b>\n\n` +
          `{emoji:${getProductEmojiKey(session)}} <b>Product:</b> ${getProductLogName(session)}\n` +
          `{emoji:MONEY} <b>Package:</b> ${session.data.package_display_name || session.data.package_name}\n` +
          `{emoji:MONEY} <b>Price:</b> ${Math.floor(session.data.charged_price)}ETB\n` +
          "━━━━━━━━━━━━━━━━━━━━━━\n\n" +
          `No player ID required. After payment, your subscription will be activated.`;
        session.state = STATE_CONFIRM;
        await sendOrEdit(ctx, summary, { reply_markup: get_confirmation_keyboard() });
        return;
      }

      // ---- Qamify subscription products ----
      if (data.startsWith("shop_qamify:") || data.startsWith("qamify_plan:")) {
        const isPlan = data.startsWith("qamify_plan:");
        const key = data.split(":")[1];
        const planId = isPlan ? data.split(":")[2] : null;
        const config = QAMIFY_EXTRA_PRODUCTS[key];
        if (!config) return;
        await clear_last_photo(ctx, session);

        // Products that have several plans (Canva has 2): show a list first.
        if (config.multi && !isPlan) {
          await sendOrEdit(ctx, `{emoji:${config.emoji_key}} <b>${config.label}</b>\n\nLoading products...`);
          try {
            const found = (await qamify_client.find_products_by_aliases(config.aliases || [config.label]))
              .filter(pr => !isProductDisabled(`qamify_${String(pr.id)}`));
            if (!found.length) throw new Error(`${config.label} is currently unavailable. Please try again later.`);
            const btns = [];
            for (const pr of found) {
              const apiP = parseFloat(pr.unit_price ?? pr.price ?? pr.amount ?? pr.cost ?? 0) || 0;
              const ov = await db.get_product_price_override(`qamify_${String(pr.id)}`);
              const price = ov !== null ? Number(ov) : Math.ceil(apiP * EXCHANGE_RATE);
              btns.push({ text: `{emoji:${config.emoji_key}} ${shortProductName(pr.name || pr.title || config.label, 18)}${stockTag(pr)}`.trim(), callback_data: `qamify_plan:${key}:${pr.id}`, style: isOutOfStock(pr) ? "danger" : "primary" });
            }
            const rows = pairButtons(btns);
          rows.push([{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back", style: "danger" }]);
            await sendOrEdit(ctx, `{emoji:${config.emoji_key}} <b>${config.label}</b>\n\nChoose your product:`, { reply_markup: { inline_keyboard: rows } });
          } catch (e) {
            logger.error(`Error fetching ${config.label}: ${e.message}`);
            await sendOrEdit(ctx, `{emoji:FAIL} Failed to load ${config.label}.\n\n${escapeHtmlAdmin(e.message)}`, {
              reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back" }]] }
            });
          }
          return;
        }
        await sendOrEdit(ctx, `{emoji:${config.emoji_key}} <b>${config.label}</b>\n\nLoading product details...`);
        try {
          let product = config.product_id && !isPlan ? await qamify_client.get_product(config.product_id) : null;
          if (isPlan) {
            const all = await qamify_client.find_products_by_aliases(config.aliases || [config.label]);
            product = all.find(pr => String(pr.id) === String(planId)) || null;
            if (!product) throw new Error("This product is no longer available. Please pick another one.");
            if (isProductDisabled(`qamify_${String(product.id)}`)) throw new Error("This product is currently unavailable.");
          }

          // Some Qamify deployments expose the catalogue through /products but do not
          // resolve every numeric product ID through /products/:id. Fall back to the
          // catalogue and match the configured product name/aliases in that case.
          if (!product || (product.id === undefined && product.product_id === undefined)) {
            product = await qamify_client.find_product_by_aliases(config.aliases || [config.label]);
          }
          if (!product || (product.id === undefined && product.product_id === undefined)) {
            throw new Error("Product is currently unavailable. Please try again later.");
          }

          // Normalize alternate Qamify product-id fields so the rest of the flow
          // always uses the actual catalogue ID returned by Qamify.
          if (product.id === undefined || product.id === null) product.id = product.product_id;
          // Always retain the actual Qamify catalogue ID returned by the API.
          // discovered from the catalogue instead of hardcoded in the config.
          config.product_id = String(product.id);
          session.data.qamify_product_id = String(product.id);
          const apiPrice = parseFloat(product.unit_price ?? product.price ?? product.amount ?? product.cost ?? 0);
          if (!Number.isFinite(apiPrice) || apiPrice <= 0) throw new Error("Invalid product price. Please try again later.");
          const qamifyOverride = await db.get_product_price_override(`qamify_${String(product.id)}`);
          const finalPrice = qamifyOverride !== null
            ? Number(qamifyOverride)
            : (config.fixed_price != null ? Number(config.fixed_price) : Math.ceil(apiPrice * EXCHANGE_RATE));
          const rawName = stripProductEmoji(product.name || product.title || config.label) || config.label;
          const description = product.description || "No description available.";

          session.data.flow_type = "qamify";
          session.data.qamify_key = key;
          session.data.game_code = "Qamify";
          session.data.game_name = config.label;
          session.data.service_name = config.label;
          session.data.selected_pkg_id = String(product.id);
          session.data.package_name = rawName;
          session.data.package_display_name = rawName;
          session.data.api_price = apiPrice;
          session.data.charged_price = finalPrice;
          session.data.markup = 0;
          session.data.player_id = "";
          session.data.nickname = "";

          const details =
            `{emoji:${config.emoji_key}} <b>${escapeHtmlAdmin(rawName)}</b>\n\n` +
            `{emoji:GEMINI_DESC} <b>Description:</b>\n${cleanProductDescription(description)}\n\n` +
            `{emoji:MONEY} <b>Price:</b> ${Math.floor(finalPrice)} ETB\n` +
            `{emoji:INFO} <b>Stock:</b> ${stockLabel(product)}\n` +
            `{emoji:INFO} <b>Sold:</b> ${product.sold_total ?? "N/A"}\n\n` +
            `Tap "Buy Now" to proceed with your order.`;
          const detailButtons = [
            [buyNowButton(session, product, `qamify_buy:${key}`)],
          ];
          detailButtons.push([config.multi
            ? { text: `{emoji:BACK} Back`, callback_data: `shop_qamify:${key}`, style: "danger" }
            : { text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back", style: "danger" }]);
          await sendOrEdit(ctx, details, { reply_markup: { inline_keyboard: detailButtons } });
        } catch (e) {
          logger.error(`Error fetching ${config.label}: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load ${config.label}.\n\n${e.message}`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back to Shop`, callback_data: "shop_back" }]] }
          });
        }
        return;
      }

      if (data.startsWith("qamify_buy:")) {
        const key = data.split(":")[1];
        const config = QAMIFY_EXTRA_PRODUCTS[key];
        if (!config || session.data.qamify_key !== key) return;
        const summary =
          "━━━━━━━━━━━━━━━━━━━━━━\n" +
          `{emoji:ORDERS} <b>Order Summary</b>\n\n` +
          `{emoji:${config.emoji_key}} <b>Product:</b> ${session.data.game_name}\n` +
          `{emoji:MONEY} <b>Package:</b> ${session.data.package_display_name || session.data.package_name}\n` +
          `{emoji:MONEY} <b>Price:</b> ${Math.floor(session.data.charged_price)} ETB\n` +
          "━━━━━━━━━━━━━━━━━━━━━━\n\n" +
          `No account/player ID is required here. After payment, your subscription will be activated.`;
        session.state = STATE_CONFIRM;
        await sendOrEdit(ctx, summary, { reply_markup: get_confirmation_keyboard() });
        return;
      }

      // ---- Telegram services (Stars / Premium) ----
      if (data === "svc_telegram_stars" || data === "svc_telegram_premium") {
        const selection = data === "svc_telegram_stars" ? "stars" : "premium";
        if (selection === "premium") {
          session.data.telegram_kind = "premium";
          session.data.game_name = "Telegram Premium";
          session.data.flow_type = "telegram";
          session.data.game_code = "Telegram";
          await clear_last_photo(ctx, session);
          const pp = await getPremiumPrices();
          const fmtPremium = (n) => Number(n).toLocaleString("en-US");
          const premiumKeyboard = {
            inline_keyboard: [
              [{ text: `${getBaseEmoji('PREMIUM')} 1 Month - ${fmtPremium(pp[1])} ETB`.trim(), callback_data: "premium_manual_1", style: "primary" }],
              [{ text: `${getBaseEmoji('PREMIUM')} 3 Months - ${fmtPremium(pp[3])} ETB`.trim(), callback_data: "premium_auto_3", style: "primary" }],
              [{ text: `${getBaseEmoji('PREMIUM')} 6 Months - ${fmtPremium(pp[6])} ETB`.trim(), callback_data: "premium_auto_6", style: "primary" }],
              [{ text: `${getBaseEmoji('PREMIUM')} 12 Months - ${fmtPremium(pp[12])} ETB`.trim(), callback_data: "premium_auto_12", style: "primary" }],
              [{ text: `${getBaseEmoji('BACK')} Back to Telegram`.trim(), callback_data: "shop_telegram" }]
            ]
          };
          await sendOrEdit(ctx, `{emoji:PREMIUM} <b>Telegram Premium</b>\n\nSelect your subscription:`, { reply_markup: premiumKeyboard });
          return;
        }
        session.data.telegram_kind = selection;
        session.data.game_name = selection === "stars" ? "Telegram Stars" : "Telegram Premium";
        session.data.flow_type = "telegram";
        session.data.game_code = "Telegram";
        await clear_last_photo(ctx, session);
        const emoji = selection === "stars" ? 'STARS' : 'PREMIUM';
        await sendOrEdit(ctx, `{emoji:${emoji}} <b>${session.data.game_name}</b>\n\nLoading packages...`);
        let packages = [], markup = 0.0;
        try {
          if (selection === "stars") {
            packages = await catalog_service.get_telegram_stars_packages();
            markup = await catalog_service.get_telegram_stars_markup();
          } else {
            const realPackages = await catalog_service.get_telegram_premium_plans();
            const premiumPrices = await getPremiumPrices(realPackages);

            // Keep only the G2Bulk Premium plans that we sell automatically.
            // 1 month is our manual/admin product and is added separately below.
            const autoPremiumPackages = realPackages
              .map(pkg => {
                const name = pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || "";
                const parsed = parse_telegram_name(name);
                if (!parsed || parsed[0] !== "premium") return null;
                const months = Number(parsed[1]);
                if (!TELEGRAM_PREMIUM_PRICES[months] || months === 1) return null;
                return {
                  ...pkg,
                  _premium_months: months,
                  _override_price: premiumPrices[months],
                  _g2bulk_auto: true,
                };
              })
              .filter(Boolean);

            // Remove duplicate G2Bulk entries for the same duration.
            const seenMonths = new Set();
            const uniqueAutoPremium = autoPremiumPackages.filter(pkg => {
              if (seenMonths.has(pkg._premium_months)) return false;
              seenMonths.add(pkg._premium_months);
              return true;
            }).sort((a, b) => a._premium_months - b._premium_months);

            const virtual = {
              ...PREMIUM_1MONTH,
              _game_code: "Telegram",
              _override_price: premiumPrices[1],
              _premium_months: 1,
              _manual_admin: true,
            };

            packages = [virtual, ...uniqueAutoPremium];
            markup = 0.0;
          }
        } catch (e) {
          logger.error(`Error fetching Telegram packages: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Failed to load plans.`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back`, callback_data: "shop_telegram" }]] }
          });
          return;
        }
        if (selection === "stars") {
          packages = packages.filter(pkg =>
            getFixedStarsPrice(pkg.display_name || pkg.name || pkg.title || "") !== null
          );
        }
        packages = packages.filter(pkg => !isProductDisabled(String(pkg.id || pkg.code || pkg.name)));
        if (!packages.length) {
          await sendOrEdit(ctx, `{emoji:FAIL} No plans found.`, {
            reply_markup: { inline_keyboard: [[{ text: `{emoji:BACK} Back`, callback_data: "shop_telegram" }]] }
          });
          return;
        }
        packages = apply_discount_deduplication(packages);
        packages = sort_telegram_packages(packages);
        session.data.active_packages = packages;
        session.data.telegram_markup = markup;
        session.data.telegram_game_code = packages[0]._game_code || "Telegram";
        session.data.package_raw_names = {};
        const keyboard_buttons = [];
        for (let idx = 0; idx < packages.length; idx++) {
          const pkg = packages[idx];
          let raw_name = pkg.display_name || pkg.name || pkg.title || "Package";
          const override = pkg._override_price;
          let birr_price;
          if (selection === "stars") {
            const parsed = parse_telegram_name(raw_name);
            if (parsed && parsed[0] === "stars") {
              const amount = parsed[1];
              birr_price = (override !== undefined && override !== null)
                ? override
                : FIXED_STARS_PRICES[amount];
              raw_name = `${amount} stars`;
            } else {
              const api_price = parseFloat(pkg.unit_price || pkg.price || pkg.amount || 0.0);
              birr_price = (override !== undefined && override !== null)
                ? override
                : api_price_to_birr(api_price, markup, true);
              const numMatch = raw_name.match(/(\d+)/);
              if (numMatch) raw_name = `${numMatch[1]} stars`;
            }
          } else {
            if (override !== undefined && override !== null) birr_price = override;
            else {
              const api_price = parseFloat(pkg.unit_price || pkg.price || pkg.amount || 0.0);
              birr_price = api_price_to_birr(api_price, markup, true);
            }
            const parsed = parse_telegram_name(raw_name);
            if (parsed && parsed[0] === "premium") {
              raw_name = `${parsed[1]} ${Number(parsed[1]) === 1 ? "Month" : "Months"}`;
            } else {
              const numMatch = raw_name.match(/(\d+)/);
              if (numMatch) {
                const months = Number(numMatch[1]);
                raw_name = `${months} ${months === 1 ? "Month" : "Months"}`;
              }
            }
          }
          session.data.package_raw_names[String(idx)] = raw_name;
          const packageEmojiKey = selection === "stars" ? "STARS" : "PREMIUM";
          const display_text = `${getBaseEmoji(packageEmojiKey)}${raw_name} - ${Math.floor(birr_price)} ETB`.trim();
          session.data[`pkg_price_${idx}`] = birr_price;
          keyboard_buttons.push({
            text: display_text,
            callback_data: `pkg_idx:${idx}`,
            style: "primary",
          });
        }
        let grid = [];
        if (selection === "premium") {
          for (let i = 0; i < keyboard_buttons.length; i += 2) {
            grid.push(keyboard_buttons.slice(i, i + 2));
          }
        } else {
          for (let i = 0; i < keyboard_buttons.length; i += 2) grid.push(keyboard_buttons.slice(i, i + 2));
        }
        grid.push([
          { text: `{emoji:SUPPORT} Contact Admin for Custom`, callback_data: "contact_admin_custom" },
        ]);
        grid.push([
          { text: `{emoji:BACK} Back`, callback_data: "shop_telegram", style: "danger" },
        ]);
        session.state = STATE_SELECT_PKG;
        await sendOrEdit(ctx, `{emoji:ORDERS} <b>Select a package:</b>`, {
          reply_markup: { inline_keyboard: grid },
        });
        return;
      }

      if (data === "contact_admin_custom") {
        await sendOrEdit(ctx,
          `{emoji:INFO} For custom orders (large quantity, special requests), please contact ${ADMIN_USERNAME} directly.`,
          {
            reply_markup: {
              inline_keyboard: [
                [{ text: "Chat with Admin", url: `https://t.me/${ADMIN_USERNAME.replace("@", "")}` }],
                [{ text: `{emoji:BACK} Back`, callback_data: "shop_telegram" }],
              ],
            },
          }
        );
        return;
      }

      // ---- Telegram Premium duration selection ----
      if (["premium_manual_1", "premium_auto_3", "premium_auto_6", "premium_auto_12"].includes(data)) {
        const months = Number(data.split("_").pop());
        const price = (await getPremiumPrices())[months];
        if (data === "premium_manual_1") {
          await sendOrEdit(ctx,
            `⚠️ <b>1 Month Telegram Premium</b>\n\nPrice: <b>${price} ETB</b>\nThis plan is handled manually by our admin.`,
            { reply_markup: { inline_keyboard: [
              [{ text: "Contact Admin", url: `https://t.me/${ADMIN_USERNAME.replace("@", "")}` }],
              [{ text: `${getBaseEmoji('BACK')} Back to Premium`.trim(), callback_data: "svc_telegram_premium" }]
            ] } }
          );
          clearUserSession(userId);
          return;
        }

        const realPackages = await catalog_service.get_telegram_premium_plans();
        const matching = realPackages.find(pkg => {
          const name = pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || "";
          const parsed = parse_telegram_name(name);
          return parsed && parsed[0] === "premium" && Number(parsed[1]) === months;
        });
        if (!matching) {
          await sendOrEdit(ctx, `❌ ${months}-Month Telegram Premium is currently unavailable right now.`, {
            reply_markup: { inline_keyboard: [[{ text: `${getBaseEmoji('BACK')} Back to Premium`.trim(), callback_data: "svc_telegram_premium" }]] }
          });
          return;
        }
        session.data.telegram_kind = "premium";
        session.data._premium_months = months;
        session.data.game_name = "Telegram Premium";
        session.data.flow_type = "telegram";
        session.data.game_code = "Telegram";
        // Normalize the selected G2Bulk Premium package into the same session
        // fields used by the normal package-selection flow. This prevents the
        // confirmation summary from showing undefined / NaN values.
        const packageDisplayName = `${months} ${months === 1 ? "Month" : "Months"}`;
        const packageName = matching.catalogue_name || matching.display_name || matching.name || matching.title || matching.code || packageDisplayName;
        const apiPrice = Number(matching.unit_price ?? matching.price ?? matching.amount ?? matching.cost ?? 0);

        session.data.active_packages = [{
          ...matching,
          _premium_months: months,
          _override_price: price,
          _g2bulk_auto: true,
        }];
        session.data.package_raw_names = { "0": packageDisplayName };
        session.data.pkg_price_0 = price;
        session.data.selected_pkg_id = matching.id || matching.code || packageName;
        session.data.package_name = packageName;
        session.data.package_display_name = packageDisplayName;
        session.data.api_price = apiPrice;
        session.data.charged_price = Number(price);
        session.data.markup = 0;
        session.data.service_name = "Telegram Premium";
        session.data.game_name = "Telegram Premium";
        session.data.telegram_markup = 0;
        session.state = STATE_ENTER_UID;
        await sendOrEdit(ctx, `{emoji:PREMIUM} <b>${months} ${months === 1 ? "Month" : "Months"} Telegram Premium</b>\n\nPrice: <b>${price} ETB</b>\n\nEnter your Telegram username (with @):`, {
          reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "cancel_action", style: "danger" }]] }
        });
        return;
      }

      // ---- Package selection ----
      if (data.startsWith("pkg_game:") || data.startsWith("pkg_idx:")) {
        let idx;
        if (data.startsWith("pkg_game:")) idx = parseInt(data.slice("pkg_game:".length), 10);
        else idx = parseInt(data.split(":")[1], 10);
        const packages = session.data.active_packages || [];
        if (isNaN(idx) || idx < 0 || idx >= packages.length) {
          await sendOrEdit(ctx, `{emoji:FAIL} Package unavailable.`, { reply_markup: get_main_keyboard() });
          clearUserSession(userId);
          return;
        }
        const pkg = packages[idx];
        const rawName = (session.data.package_raw_names && session.data.package_raw_names[String(idx)]) ||
          pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || "Item";
        if (pkg.__game_code) {
          // Merged catalogues (PUBG): order, ID check and markup must use this package's own game.
          session.data.game_code = pkg.__game_code;
          if (pkg.__markup !== undefined) session.data.game_markup = pkg.__markup;
        }
        {
          const ctlKey = session.data.flow_type === "game"
            ? `${session.data.game_code}__${String(pkg.id || pkg.code || rawName)}`
            : String(pkg.id || pkg.code || pkg.name || "");
          if (ctlKey && isProductDisabled(ctlKey)) {
            await sendOrEdit(ctx, `{emoji:FAIL} This item is currently unavailable.`, { reply_markup: get_shop_keyboard() });
            return;
          }
        }
        const apiPrice = parseFloat(pkg.unit_price ?? pkg.price ?? pkg.amount ?? pkg.cost ?? 0);
        const chargedPrice = session.data[`pkg_price_${idx}`] ??
          api_price_to_birr(apiPrice, session.data.game_markup || 0);
        session.data.selected_pkg_id = pkg.id || pkg.code || rawName;
        session.data.package_name = pkg.catalogue_name || pkg.display_name || pkg.name || pkg.title || pkg.code || rawName;
        session.data.package_display_name = rawName;
        session.data.api_price = apiPrice;
        session.data.charged_price = chargedPrice;
        session.data.markup = session.data.game_markup || 0;
        session.data.service_name = pkg.service || pkg.description || "Direct Top-Up";

        // 1-month Premium virtual package => redirect to admin
        if (pkg.is_virtual && pkg.id === 'premium_1month') {
          await sendOrEdit(ctx,
            `{emoji:WARNING} <b>1-Month Premium</b>\n\nThis plan is available only via manual purchase.\nPlease contact ${ADMIN_USERNAME} to complete your order.`,
            {
              reply_markup: {
                inline_keyboard: [
                  [{ text: "Chat with Admin", url: `https://t.me/${ADMIN_USERNAME.replace("@", "")}` }],
                  [{ text: `{emoji:BACK} Back to Telegram`, callback_data: "shop_telegram" }],
                ],
              },
            }
          );
          clearUserSession(userId);
          return;
        }

        // 3/6/12-month Premium plans are delivered automatically by G2Bulk.
        // Only the 1-month virtual plan is redirected to the admin.

        if (session.data.flow_type === "voucher") {
          session.data.player_id = "VOUCHER";
          session.data.nickname = "VOUCHER";
          const summary =
            "━━━━━━━━━━━━━━━━━━━━━━\n" +
            `{emoji:ORDERS} <b>Order Summary</b>\n\n` +
            `{emoji:${getProductEmojiKey(session)}} <b>Product:</b> ${getProductLogName(session)}\n` +
            `{emoji:MONEY} <b>Package:</b> ${session.data.package_display_name || session.data.package_name}\n` +
            `{emoji:MONEY} <b>Price:</b> ${Math.floor(session.data.charged_price)}ETB\n` +
            "━━━━━━━━━━━━━━━━━━━━━━";
          session.state = STATE_CONFIRM;
          await sendOrEdit(ctx, summary, { reply_markup: get_confirmation_keyboard() });
          return;
        }

        // For normal game flows, ask for player ID or username
        session.state = STATE_ENTER_UID;
        const cancel_kb = { inline_keyboard: [[{ text: `{emoji:CANCEL} Cancel`, callback_data: "cancel_action", style: "danger" }]] };
        const prompt = session.data.flow_type === "telegram"
          ? `{emoji:USER} <b>Enter your Telegram username</b> (with @) for <b>${rawName}</b>:\n<i>Your username will be verified.</i>`
          : `{emoji:USER} <b>Enter your player ID</b> for <b>${rawName}</b>:\n<i>Your player ID will be verified before payment.</i>`;
        await sendOrEdit(ctx, prompt, { reply_markup: cancel_kb });
        return;
      }

      // ---- Order confirmation: admins choose Wallet or Tikur Pay; customers use Tikur Pay directly ----
      if (data === "order_confirm") {
        {
          const d = session.data;
          let blocked = false;
          if (d.flow_type === "gemini") blocked = isServiceDisabled("gemini") || isProductDisabled(geminiPriceKey(d.qamify_product_id || d.selected_pkg_id));
          else if (d.flow_type === "capcut") blocked = isServiceDisabled("capcut") || isProductDisabled(capcutPriceKey(d.qamify_product_id || d.selected_pkg_id));
          else if (d.flow_type === "qamify") blocked = isServiceDisabled((d.qamify_key && QAMIFY_EXTRA_PRODUCTS[d.qamify_key]) ? d.qamify_key : "claude") || isProductDisabled(`qamify_${d.qamify_product_id || d.selected_pkg_id}`);
          else if (d.flow_type === "game") blocked = isProductDisabled(`${d.game_code}__${String(d.selected_pkg_id)}`);
          else if (d.flow_type === "telegram") blocked = isProductDisabled(String(d.selected_pkg_id));
          if (["gemini", "capcut", "qamify"].includes(d.flow_type) && d.out_of_stock) blocked = true;
          if (blocked) {
            clearUserSession(userId);
            await sendOrEdit(ctx, `{emoji:FAIL} This item is currently unavailable.`, { reply_markup: get_shop_keyboard() });
            return;
          }
        }
        const chargedPrice = Number(session.data.charged_price || 0);
        if (!(chargedPrice > 0)) {
          await sendOrEdit(ctx, `{emoji:FAIL} Invalid order amount. Please start again.`);
          clearUserSession(userId);
          return;
        }

        // Only admins receive a payment-method choice. Regular customers proceed
        // directly to Tikur Pay without an extra selection step.
        if (ADMIN_CHAT_IDS.includes(userId)) {
          session.state = STATE_PAYMENT_METHOD;
          await sendOrEdit(ctx,
            `{emoji:PAY} <b>Choose Payment Method</b>\n\n` +
            `<b>Order total:</b> ${Math.floor(chargedPrice)} ETB\n` +
            `Select how you want to pay for this order.`,
            { reply_markup: get_order_payment_keyboard(true) }
          );
          return;
        }

        try {
          await sendOrEdit(ctx, `{emoji:PENDING_PAYMENT} Creating your secure Tikur Pay checkout...`);
          const productName = session.data.package_display_name || session.data.package_name || session.data.game_name || "Order";
          const checkout = await createTikurPayCheckout(chargedPrice, `Tikur Pay order: ${productName}`);
          if (!session.data.pending_order_id) {
            session.data.pending_order_id = await db.create_order(
              userId, session.data.game_name || session.data.service_name || "Product",
              productName, Number(session.data.api_price || 0), chargedPrice, "pending_payment", ""
            );
          }
          session.data.pay_method = "tikur_pay";
          session.data.tikur_payment_number = checkout.paymentNumber;
          session.state = STATE_PAYMENT_TXN_ID;
          await db.update_order(session.data.pending_order_id, {
            payment_method: "tikur_pay",
            payment_provider: "Tikur Pay",
            payment_number: checkout.paymentNumber,
            checkout_url: checkout.checkoutUrl,
            payment_stage: "checkout_created",
            status: "pending_payment"
          });
          await sendOrEdit(ctx,
            `{emoji:PAY} <b>Secure Tikur Pay Checkout</b>\n\n` +
            `<b>Product:</b> ${productName}\n` +
            `<b>Amount:</b> ${Math.floor(chargedPrice)} ETB\n` +
            `<b>Payment number:</b> <code>${checkout.paymentNumber}</code>\n\n` +
            `1. Complete payment using the checkout link below.\n` +
            `2. Return here and tap Check Payment Status.\n\n` +
            `<i>Do not share your banking password, PIN, or OTP.</i>`,
            { reply_markup: { inline_keyboard: [
              [{ text: "Open Checkout", url: checkout.checkoutUrl, style: "primary" }],
              [{ text: "Check Payment Status", callback_data: "tikur_check_status", style: "success" }],
              [{ text: "Cancel", callback_data: "order_cancel", style: "danger" }]
            ] } }
          );
          return;
        } catch (e) {
          logger.error(`[TIKUR PAY CREATE] ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Could not create checkout: ${String(e.message).replace(/</g, "&lt;")}`, { reply_markup: get_main_keyboard() });
          return;
        }
      }

      if (data.startsWith("pay_method:")) {
        const method = data.split(":")[1];
        if (method === "wallet") {
          if (!ADMIN_CHAT_IDS.includes(userId)) {
            await sendOrEdit(ctx, `{emoji:FAIL} Wallet checkout is only available to admins.`);
            return;
          }
          const chargedPrice = Number(session.data.charged_price || 0);
          if (!(chargedPrice > 0)) {
            await sendOrEdit(ctx, `{emoji:FAIL} Invalid order amount. Please start again.`);
            clearUserSession(userId);
            return;
          }
          const debit = await db.debit_balance(userId, chargedPrice);
          if (!debit.success) {
            await sendOrEdit(ctx, `{emoji:FAIL} Insufficient admin wallet balance. Current balance: ${Math.floor(debit.balance)} ETB.`);
            return;
          }
          let walletRefundAttempted = false;
          try {
            const productName = session.data.package_display_name || session.data.package_name || session.data.game_name || "Order";
            session.data.pending_order_id = await db.create_order(
              userId, session.data.game_name || session.data.service_name || "Product",
              productName, Number(session.data.api_price || 0), chargedPrice, "processing", "admin_wallet"
            );
            await db.update_order(session.data.pending_order_id, {
              payment_method: "wallet", payment_provider: "Admin Wallet", payment_stage: "wallet_paid",
              game_code: session.data.game_code || session.data.telegram_game_code || "Telegram",
              selected_pkg_id: session.data.qamify_product_id || session.data.selected_pkg_id || "",
              player_id: session.data.player_id || "", server_id: session.data.server_id || null,
              flow_type: session.data.flow_type || "game", service_name: session.data.service_name || ""
            });
            const completed = await place_order_flow(ctx, session, db, api_client, bot, "wallet", "admin_wallet", chargedPrice);
            if (!completed) {
              walletRefundAttempted = true;
              await db.update_balance(userId, chargedPrice);
              await sendOrEdit(ctx, `{emoji:FAIL} Order failed. ${Math.floor(chargedPrice)} ETB was refunded to your admin wallet.`);
            }
          } catch (e) {
            if (!walletRefundAttempted) {
              walletRefundAttempted = true;
              await db.update_balance(userId, chargedPrice);
            }
            logger.error(`[ADMIN WALLET ORDER] ${e.stack || e.message}`);
            await sendOrEdit(ctx, `{emoji:FAIL} Wallet order failed. The ${Math.floor(chargedPrice)} ETB has been refunded.`);
          }
          return;
        }
        if (method !== "tikur_pay") {
          await sendOrEdit(ctx, `{emoji:FAIL} Invalid payment option.`);
          return;
        }
        const chargedPrice = Number(session.data.charged_price || 0);
        if (!(chargedPrice > 0)) {
          await sendOrEdit(ctx, `{emoji:FAIL} Invalid order amount. Please start again.`);
          clearUserSession(userId);
          return;
        }
        try {
          await sendOrEdit(ctx, `{emoji:PENDING_PAYMENT} Creating your secure Tikur Pay checkout...`);
          const productName = session.data.package_display_name || session.data.package_name || session.data.game_name || "Order";
          const checkout = await createTikurPayCheckout(chargedPrice, `Tikur Pay order: ${productName}`);
          if (!session.data.pending_order_id) {
            session.data.pending_order_id = await db.create_order(
              userId, session.data.game_name || session.data.service_name || "Product",
              productName, Number(session.data.api_price || 0), chargedPrice, "pending_payment", ""
            );
          }
          session.data.pay_method = method;
          session.data.tikur_payment_number = checkout.paymentNumber;
          session.state = STATE_PAYMENT_TXN_ID;
          await db.update_order(session.data.pending_order_id, {
            payment_method: "tikur_pay",
            payment_provider: "Tikur Pay",
            payment_number: checkout.paymentNumber,
            checkout_url: checkout.checkoutUrl,
            payment_stage: "checkout_created",
            status: "pending_payment"
          });
          await sendOrEdit(ctx,
            `{emoji:PAY} <b>Secure Tikur Pay Checkout</b>\n\n` +
            `<b>Product:</b> ${productName}\n` +
            `<b>Amount:</b> ${Math.floor(chargedPrice)} ETB\n` +
            `<b>Payment number:</b> <code>${checkout.paymentNumber}</code>\n\n` +
            `1. Complete payment using the checkout link you received from Tikur Pay.\n` +
            `2. Return here and tap Check Payment Status.\n\n` +
            `<i>Do not share your banking password, PIN, or OTP.</i>`,
            { reply_markup: { inline_keyboard: [
              [{ text: "Open Checkout", url: checkout.checkoutUrl, style: "primary" }],
              [{ text: "Check Payment Status", callback_data: "tikur_check_status", style: "success" }],
              [{ text: "Cancel", callback_data: "order_cancel", style: "danger" }]
            ] } }
          );
          return;
        } catch (e) {
          logger.error(`[TIKUR PAY CREATE] ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Could not create checkout: ${String(e.message).replace(/</g, "&lt;")}`, { reply_markup: get_main_keyboard() });
          return;
        }
      }

      if (data === "tikur_check_status") {
        const paymentNumber = session.data.tikur_payment_number;
        const orderId = session.data.pending_order_id;
        if (!paymentNumber || !orderId) {
          await sendOrEdit(ctx, `{emoji:FAIL} No active Tikur Pay checkout was found.`);
          return;
        }
        try {
          const statusBody = await getTikurPayCheckoutStatus(paymentNumber);
          const paymentStatus = normalizeTikurPayStatus(statusBody);
          if (paymentStatus === "completed") {
            await db.update_order(orderId, {
              status: "processing", payment_stage: "payment_completed", tikur_pay_status: "completed",
              verified_at: new Date().toISOString(),
              tikur_pay_bank: statusBody.bank || statusBody.bankName || statusBody.data?.bank || statusBody.data?.bankName || null,
              tikur_pay_payer: statusBody.payer || statusBody.payerName || statusBody.data?.payer || statusBody.data?.payerName || null,
              tikur_pay_verification_id: statusBody.verification_id || statusBody.verificationId || statusBody.data?.verification_id || statusBody.data?.verificationId || null,
              tikur_pay_verified_at: statusBody.verified_at || statusBody.verifiedAt || statusBody.data?.verified_at || statusBody.data?.verifiedAt || new Date().toISOString(),
              tikur_pay_payment_number: statusBody.payment_number || statusBody.paymentNumber || paymentNumber,
              verified_amount: Number(statusBody.amount ?? statusBody.data?.amount ?? session.data.charged_price ?? 0)
            });
            await sendOrEdit(ctx, `{emoji:SUCCESS} Payment confirmed by Tikur Pay. Your order is now processing.`);
            await place_order_flow(ctx, session, db, api_client, bot, "tikur_pay", paymentNumber, Number(session.data.charged_price || 0));
          } else if (paymentStatus === "rejected") {
            await db.update_order(orderId, { status: "rejected", payment_stage: "payment_rejected", tikur_pay_status: String(statusBody.status || statusBody.data?.status || "rejected"), payment_error: "Tikur Pay reports failed, rejected, or expired." });
            await sendOrEdit(ctx, `{emoji:FAIL} <b>Order rejected.</b> Tikur Pay reports that this payment is failed, rejected, or expired. Please create a new order.`, { reply_markup: get_main_keyboard() });
            clearUserSession(userId);
          } else {
            await db.update_order(orderId, { status: "pending_payment", payment_stage: "awaiting_payment", tikur_pay_status: "pending" });
            await sendOrEdit(ctx, `{emoji:CLOCK} Payment is still pending. Complete checkout, then check again.`, { reply_markup: { inline_keyboard: [[{ text: "Check Payment Status", callback_data: "tikur_check_status" }], [{ text: "Cancel", callback_data: "order_cancel" }]] } });
          }
        } catch (e) {
          logger.error(`[TIKUR PAY STATUS] ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Could not retrieve payment status: ${String(e.message).replace(/</g, "&lt;")}`);
        }
        return;
      }

      if (data === "order_cancel") {
        const pendingOrderId = session.data.pending_order_id;
        if (pendingOrderId) {
          try {
            await db.update_order(pendingOrderId, {
              status: "cancelled",
              payment_stage: "cancelled",
              cancelled_at: new Date().toISOString()
            });
            await report_event(bot,
              `{emoji:CANCEL} <b>Pending Order Cancelled</b>\n` +
              `{emoji:ORDERS} Order: <code>${pendingOrderId}</code>\n` +
              `{emoji:USER} User ID: <code>${userId}</code>`
            );
          } catch (e) { logger.warn(`Could not mark order cancelled: ${e.message}`); }
        }
        await clear_last_photo(ctx, session);
        clearUserSession(userId);
        delete verify_attempts[userId];
        await ctx.answerCbQuery("Order cancelled.").catch(() => {});
        await sendMainMenu(ctx, db);
        return;
      }

      if (data === "order_back") {
        await clear_last_photo(ctx, session);
        // Subscription-style products (Gemini, CapCut, Claude, ...) have no player ID step to go back to.
        if (["gemini", "capcut", "qamify"].includes(String(session.data.flow_type || "").toLowerCase())) {
          session.state = STATE_SHOP;
          await sendOrEdit(ctx, `{emoji:GAME} <b>Shop</b>\n\nSelect a service:`, { reply_markup: get_shop_keyboard() });
          return;
        }
        session.state = STATE_ENTER_UID;
        const package_name = session.data.package_display_name || session.data.package_name || "package";
        const prompt = session.data.flow_type === "telegram"
          ? `{emoji:USER} Enter your Telegram username (with @) for ${package_name}:`
          : `{emoji:USER} Enter your player ID for ${package_name}:`;
        const cancel_kb = { inline_keyboard: [[{ text: `{emoji:CANCEL} Cancel`, callback_data: "cancel_action", style: "danger" }]] };
        await sendOrEdit(ctx, prompt, { reply_markup: cancel_kb });
        return;
      }

      // ---- Orders ----
      if (data === "menu_orders") {
        const view = await build_orders_view(db, userId, "open", 1);
        await sendNewMessage(ctx, view.text, { reply_markup: view.markup });
        return;
      }

      // ---- Support ----
      if (data === "menu_support") {
        clearUserSession(userId);
        const help_msg =
          `{emoji:SUPPORT} <b>Support & Help</b>\n\n` +
          "<b> Quick start:</b>\n" +
          "1. Use the <b>inline buttons</b> to navigate.\n" +
          "2. Most flows guide you step by step — just follow the prompts.\n\n" +
          `{emoji:MONEY} <b>Deposit:</b>\n` +
          "1. Tap <b>Wallet</b> then choose a deposit method.\n" +
          "2. Enter the amount (min 50 ETB).\n" +
          "3. Send the money to the provided account.\n" +
          "4. After paying, <b>type the Transaction ID</b> (Telebirr) or <b>Transaction Link</b> (CBE).\n" +
          "5. Once verified, the ETB is added to your balance.\n\n" +
          `{emoji:GAME} <b>Buy Services:</b>\n` +
          "1. Tap <b>Shop</b> and select a service.\n" +
          "2. Choose your package.\n" +
          "3. Enter your player ID or username.\n" +
          "4. Confirm and pay using Wallet or Bank.\n\n" +
          `{emoji:USER} <b>Referral:</b>\n` +
          `Tap Referral in Profile to get your invite link. Each friend earns you ${REFERRAL_REWARD} ETB instantly.\n\n` +
          `Need more help? Contact ${ADMIN_USERNAME}`;
        await sendOrEdit(ctx, help_msg, { reply_markup: get_support_keyboard() });
        return;
      }

      // ---- Admin panel callbacks ----
      if (ADMIN_CHAT_IDS.includes(userId)) {
        // Approve/reject deposit
        if (data.startsWith("admin_approve_dep:")) {
          const deposit_id = data.split(":")[1];
          const success = await db.approve_deposit(deposit_id);
          if (success) {
            const deposit = await db.get_deposit_by_id(deposit_id);
            try { await bot.telegram.sendMessage(deposit.user_id, `✅ Deposit of ${Math.floor(deposit.amount)} ETB approved!`, { parse_mode: "HTML" }); } catch (_) {}
            await sendOrEdit(ctx, `{emoji:SUCCESS} Deposit ${format_deposit_id(deposit_id)} approved.`);
            await report_event(bot, `{emoji:SUCCESS} <b>Deposit Approved</b>\n{emoji:USER} User ID: <code>${deposit.user_id}</code>\n{emoji:MONEY} Amount: ${Math.floor(deposit.amount)} ${deposit.currency || "ETB"}\n{emoji:TELEBIRR} Method: ${deposit.method || "?"}\n Deposit: <code>${format_deposit_id(deposit_id)}</code>\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${ctx.from.first_name || "Admin"}</a>`);
            await ctx.answerCbQuery(` Deposit ${format_deposit_id(deposit_id)} approved`, { show_alert: true });
          } else {
            await ctx.answerCbQuery(" Deposit not found or already processed", { show_alert: true });
          }
          return;
        }

        if (data.startsWith("admin_decline_dep:")) {
          const deposit_id = data.split(":")[1];
          pending_decline[`dep_${deposit_id}`] = true;
          await sendOrEdit(ctx, `{emoji:INFO} Reply to this message with the reason for declining deposit ${format_deposit_id(deposit_id)}:`);
          await report_event(bot, `{emoji:CANCEL} <b>Deposit Declined</b> (pending reason)\n Deposit: <code>${format_deposit_id(deposit_id)}</code>\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${ctx.from.first_name || "Admin"}</a>`);
          await ctx.answerCbQuery(` Reply with reason to decline deposit ${format_deposit_id(deposit_id)}`, { show_alert: true });
          return;
        }

        // Approve/reject withdrawal
        if (data.startsWith("admin_approve_wth:")) {
          const w_id = data.split(":")[1];
          const success = await db.approve_withdrawal(w_id, "", userId);
          if (success) {
            const w = await db.get_withdrawal_by_id(w_id);
            try { await bot.telegram.sendMessage(w.user_id, `{emoji:SUCCESS} Withdrawal of ${Math.floor(w.amount)} ETB to ${w.account} approved!`, { parse_mode: "HTML" }); } catch (_) {}
            await sendOrEdit(ctx, `{emoji:SUCCESS} Withdrawal ${format_withdrawal_id(w_id)} approved.`);
            await report_event(bot, `{emoji:SUCCESS} <b>Withdrawal Approved</b>\n{emoji:USER} User ID: <code>${w.user_id}</code>\n{emoji:MONEY} Amount: ${Math.floor(w.amount)} ETB\n{emoji:TELEBIRR} Account: ${w.account}\n Withdrawal: <code>${format_withdrawal_id(w_id)}</code>\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${ctx.from.first_name || "Admin"}</a> (ID: <code>${userId}</code>)`);
            await ctx.answerCbQuery(` Withdrawal ${format_withdrawal_id(w_id)} approved`, { show_alert: true });
          } else {
            await ctx.answerCbQuery(" Withdrawal not found or already processed", { show_alert: true });
          }
          return;
        }

        if (data.startsWith("admin_decline_wth:")) {
          const w_id = data.split(":")[1];
          pending_decline[`wth_${w_id}`] = true;
          await report_event(bot, `{emoji:FAIL} <b>Withdrawal Declined</b> (pending reason)\n Withdrawal: <code>${format_withdrawal_id(w_id)}</code>\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${ctx.from.first_name || "Admin"}</a> (ID: <code>${userId}</code>)`);
          await sendOrEdit(ctx, `{emoji:INFO} Reply to this message with the reason for declining withdrawal ${format_withdrawal_id(w_id)}:`);
          await ctx.answerCbQuery(` Reply with reason to decline withdrawal ${format_withdrawal_id(w_id)}`, { show_alert: true });
          return;
        }

        // Admin navigation
        if (data === "admin_dashboard") {
          const stats = await db.get_dashboard_stats();
          const dashboard_text =
            `{emoji:INFO} <b>Dashboard</b>\n\n` +
            `{emoji:USER} Total Users: ${stats.total_users}\n` +
            `{emoji:MONEY} Total Deposits: ${stats.total_deposits} (Amount: ${Math.floor(stats.total_deposit_amount)} ETB)\n` +
            `{emoji:CLOCK} Pending Deposits: ${stats.pending_deposits}\n` +
            `{emoji:MONEY} Total Withdrawals: ${stats.total_withdrawals} (Amount: ${Math.floor(stats.total_withdrawal_amount)} ETB)\n` +
            `{emoji:CLOCK} Pending Withdrawals: ${stats.pending_withdrawals}\n` +
            `{emoji:ORDERS} Total Orders: ${stats.total_orders}\n` +
            `{emoji:MONEY} Today's Revenue: ${Math.floor(stats.revenue_today)} ETB\n` +
            `{emoji:INFO} Maintenance: ${appSettings.MAINTENANCE_MODE ? "ON" : "OFF"}`;
          await sendOrEdit(ctx, dashboard_text, { reply_markup: get_admin_keyboard() });
          return;
        }

        if (data === "admin_verified_txns") {
          const txns = await db.get_verified_transactions(30);
          if (!txns.length) {
            await sendOrEdit(ctx, `{emoji:INFO} <b>Verified Transactions</b>\n\nNo verified transactions found.`, { reply_markup: get_admin_keyboard() });
            return;
          }
          let text = `{emoji:SUCCESS} <b>Verified Transactions</b>\n\n`;
          txns.forEach((txn, i) => {
            const ref = String(txn.transaction_id || txn.id || "-");
            const user = String(txn.user_id || "-");
            const amount = Number(txn.amount || 0);
            const method = txn.method ? ` | ${txn.method}` : "";
            const kind = txn.type ? ` | ${txn.type}` : "";
            const date = txn.used_at ? String(txn.used_at).replace("T", " ").replace(/\.\d{3}Z$/, " UTC") : "-";
            text += `<b>${i + 1}.</b> <code>${ref}</code>\nUser: <code>${user}</code>\nAmount: <b>${Math.floor(amount)} ETB</b>${method}${kind}\nVerified: ${date}\n\n`;
          });
          await sendOrEdit(ctx, text, { reply_markup: { inline_keyboard: [[{ text: "🔄 Refresh", callback_data: "admin_verified_txns" }], [{ text: "🔙 Back", callback_data: "admin_back" }]] } });
          return;
        }

        if (data === "admin_deposits") {
          const pending = await db.get_pending_deposits();
          if (!pending.length) {
            await sendOrEdit(ctx, `{emoji:INFO} No pending deposits.`, { reply_markup: get_admin_keyboard() });
            return;
          }
          let text = `{emoji:MONEY} <b>Pending Deposits</b>\n\n`;
          for (const dep of pending) {
            text += ` <code>${format_deposit_id(dep.id)}</code> | User: ${dep.user_id}\nAmount: ${Math.floor(dep.amount)} ETB | Method: ${dep.method}\nDate: ${(dep.created_at || "").slice(0, 10)}\n\n`;
          }
          const keyboard = pending.map((dep) => [
            { text: `Approve ${format_deposit_id(dep.id)}`, callback_data: `admin_approve_dep:${dep.id}` },
            { text: `Decline ${format_deposit_id(dep.id)}`, callback_data: `admin_decline_dep:${dep.id}` },
          ]);
          keyboard.push([{ text: "🔙 Back", callback_data: "admin_back" }]);
          await sendOrEdit(ctx, text, { reply_markup: { inline_keyboard: keyboard } });
          return;
        }

        if (data === "admin_withdrawals") {
          const pending = await db.get_pending_withdrawals();
          if (!pending.length) {
            await sendOrEdit(ctx, `{emoji:INFO} No pending withdrawals.`, { reply_markup: get_admin_keyboard() });
            return;
          }
          let text = `{emoji:MONEY} <b>Pending Withdrawals</b>\n\n`;
          for (const w of pending) {
            text += ` <code>${format_withdrawal_id(w.id)}</code> | User: ${w.user_id}\nAmount: ${Math.floor(w.amount)} ETB | Account: ${w.account}\nNickname: ${w.nickname} | Fee: ${Math.floor(w.fee || 0)} ETB\nDate: ${(w.created_at || "").slice(0, 10)}\n\n`;
          }
          const keyboard = pending.map((w) => [
            { text: `Approve ${format_withdrawal_id(w.id)}`, callback_data: `admin_approve_wth:${w.id}` },
            { text: `Decline ${format_withdrawal_id(w.id)}`, callback_data: `admin_decline_wth:${w.id}` },
          ]);
          keyboard.push([{ text: "🔙 Back", callback_data: "admin_back" }]);
          await sendOrEdit(ctx, text, { reply_markup: { inline_keyboard: keyboard } });
          return;
        }

        if (data === "admin_promo") {
          await sendOrEdit(ctx, `{emoji:MONEY} <b>Promo Codes Management</b>`, { reply_markup: get_admin_promo_keyboard() });
          return;
        }

        if (data === "admin_promo_create") {
          session.state = STATE_ADMIN_CREATE_CODE;
          await sendOrEdit(ctx, `{emoji:ADD} <b>Create Promo Code</b>\n\nFormat: <code>amount [max_uses] [code]</code>`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] }
          });
          return;
        }

        if (data === "admin_promo_list") {
          const codes = await db.list_promo_codes();
          let text;
          if (!codes.length) text = `{emoji:INFO} No active promo codes.`;
          else {
            text = `{emoji:MONEY} <b>Active Promo Codes</b>\n\n`;
            for (const c of codes) text += `<code>${c.code}</code>: ${Math.floor(c.amount)} ETB | ${c.used_count}/${c.max_uses} used\n`;
          }
          await sendOrEdit(ctx, text, { reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] } });
          return;
        }

        if (data === "admin_promo_delete") {
          session.state = STATE_ADMIN_DELETE_CODE;
          await sendOrEdit(ctx, `{emoji:DELETE} <b>Delete Promo Code</b>\n\nReply with the code (or use /delcode):`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] }
          });
          return;
        }

        if (data === "admin_broadcast") {
          session.state = STATE_ADMIN_BROADCAST;
          await sendOrEdit(ctx, `{emoji:MEGAPHONE} <b>Broadcast Message</b>\n\nSend the message exactly as you want users to see it (text, quotes, tables, photo, video...). It is sent as-is.\n\n<b>Buttons</b> (add on separate lines, they are removed from the post):\n<code>button: Visit | https://example.com</code>\n<code>button: Buy Claude | buy:claude:2</code> (2 = second package button)\n<code>button: Buy 50 Stars | buy:stars:50</code>\n\nSee all product options with /buylinks`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] }
          });
          return;
        }

        if (data === "admin_referral") {
          session.state = STATE_ADMIN_REFERRAL_INPUT;
          await sendOrEdit(ctx, `{emoji:USER} <b>Referral Lookup</b>\n\nEnter the user's Telegram ID:`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] }
          });
          return;
        }

        if (data === "admin_search_by_id") {
          await sendOrEdit(ctx, `{emoji:SEARCH} <b>Search by ID</b>\n\nSelect the type:`, { reply_markup: get_search_by_id_keyboard() });
          return;
        }

        if (data.startsWith("admin_search_id:")) {
          const search_type = data.split(":")[1];
          session.data.admin_search_type = search_type;
          session.state = STATE_ADMIN_SEARCH_BY_ID;
          await sendOrEdit(ctx, `{emoji:SEARCH} <b>Search ${search_type.toUpperCase()}</b>\n\nEnter the ID (any format):`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_search_by_id" }]] }
          });
          return;
        }

        if (data === "admin_settings") {
          await sendOrEdit(ctx, `{emoji:SETTINGS} <b>Settings & Tools</b>`, { reply_markup: get_admin_settings_keyboard() });
          return;
        }

        if (data === "admin_user_manage") {
          await sendOrEdit(ctx, `{emoji:USER} <b>User Management</b>`, { reply_markup: get_user_manage_keyboard() });
          return;
        }

        if (data === "admin_top_inviters") {
          const top = await db.get_top_inviters(10);
          const medals = ["🥇", "🥈", "🥉"];
          let msg = `{emoji:REFERRAL} <b>Top Inviters</b>\n<i>Ranked by invites who bought a product of ${REFERRAL_MIN_PURCHASE} ETB or more</i>\n\n`;
          if (!top.length) {
            msg += "<i>No qualified invites yet.</i>";
          } else {
            const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
            top.forEach((r, i) => {
              const who = r.username ? `@${esc(r.username)}` : esc(r.first_name || "User");
              msg += `${medals[i] || `<b>${i + 1}.</b>`} <a href="tg://user?id=${r.referrer_id}">${who}</a> — <b>${r.qualified}</b> qualified` +
                (r.pending ? ` (+${r.pending} pending)` : "") + `\n   ID: <code>${r.referrer_id}</code>\n`;
            });
          }
          await sendOrEdit(ctx, msg, { reply_markup: { inline_keyboard: [
            [{ text: "🔄 Refresh", callback_data: "admin_top_inviters" }],
            [{ text: "🔙 Back", callback_data: "admin_user_manage" }],
          ] } });
          return;
        }

        if (data === "admin_ban") {
          session.state = STATE_ADMIN_BAN;
          await sendOrEdit(ctx, `{emoji:BAN} <b>Ban User</b>\n\nEnter the user's Telegram ID:`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_user_manage" }]] }
          });
          return;
        }

        if (data === "admin_unban") {
          session.state = STATE_ADMIN_UNBAN;
          await sendOrEdit(ctx, `{emoji:UNBAN} <b>Unban User</b>\n\nEnter the user's Telegram ID:`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_user_manage" }]] }
          });
          return;
        }

        if (data === "admin_set_balance") {
          session.state = STATE_ADMIN_SETBALANCE;
          await sendOrEdit(ctx, `{emoji:MONEY} <b>Set Balance</b>\n\nEnter: <code>user_id amount</code>`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_user_manage" }]] }
          });
          return;
        }

        // ---- Admin Game Management ----
        if (data === "admin_game_products") {
          let games = [];
          try {
            const gamesRes = await api_client.get_games();
            games = gamesRes && gamesRes.success ? gamesRes.games || gamesRes.data || [] : [];
          } catch (e) { logger.error(`Failed to fetch games for admin: ${e.message}`); }
          session.data.admin_games = games;
          const buttons = [];
          const ffGame = games.find(g => {
            const n = (g.name || "").toLowerCase();
            const c = (g.code || "").toLowerCase();
            return (n.includes("free fire") || n.includes("freefire") || c.includes("free_fire") || c.includes("freefire")) &&
              (n.includes("middle east") || n.includes("me"));
          });
          if (ffGame) {
            const code = ffGame.code;
            const name = ffGame.name || "Free Fire ME";
            buttons.push([
              { text: `🔥 ${name}`, callback_data: `admin_game_select:${code}` },
            ]);
          } else {
            buttons.push([
              { text: "🔥 Free Fire ME (Not found)", callback_data: "admin_back" },
            ]);
          }
          try {
            const pubgGame = await findPubgGame();
            if (pubgGame) {
              buttons.push([{ text: "{emoji:PUBG} PUBG Mobile", callback_data: `admin_game_select:${PUBG_GAME_CODE_OVERRIDE || normalize_game_code(pubgGame)}` }]);
            } else {
              buttons.push([{ text: "🎯 PUBG Mobile (Not found)", callback_data: "admin_back" }]);
            }
          } catch (e) {
            logger.warn(`Failed to look up PUBG for admin: ${e.message}`);
            buttons.push([{ text: "🎯 PUBG Mobile (Error)", callback_data: "admin_back" }]);
          }
          buttons.push([
            { text: "🧠 Claude API Prices", callback_data: "admin_claude_price" },
          ]);
          buttons.push([
            { text: `{emoji:GEMINI} Gemini Plus Price`, callback_data: "admin_gemini_price" },
          ]);
          buttons.push([
            { text: `{emoji:CAPCUT} CapCut Pro Price`, callback_data: "admin_capcut_price" },
          ]);
          buttons.push([
            { text: `{emoji:PREMIUM} 1-Month Premium Price`, callback_data: "admin_1month_price" },
          ]);
          buttons.push([
            { text: "Subscription Prices", callback_data: "admin_qamify_prices" },
          ]);
          buttons.push([
            { text: "Global Games Markup", callback_data: "admin_global_markup" },
          ]);
          buttons.push([{ text: "🔙 Back", callback_data: "admin_settings" }]);
          await sendOrEdit(ctx, `{emoji:GAME} <b>Game Products Management</b>\n\nManage Free Fire ME, PUBG Mobile, Claude API, Gemini Plus, CapCut Pro, subscription, and Premium prices.`, {
            reply_markup: { inline_keyboard: buttons },
          });
          return;
        }

        // Admin price handlers
        if (data === "admin_gemini_price") {
          const plans = await loadGeminiPlans();
          if (!plans.length) {
            await sendOrEdit(ctx, `{emoji:FAIL} No Gemini Plus plans found in the Qamify catalogue.`, {
              reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_game_products" }]] }
            });
            return;
          }
          const rows = [];
          for (const plan of plans) {
            const cur = await db.get_product_price_override(geminiPriceKey(plan.id));
            rows.push([{ text: `${plan.name || plan.title || plan.id} (${cur !== null ? cur + " ETB override" : "auto"})`, callback_data: `admin_gemini_plan:${plan.id}` }]);
          }
          rows.push([{ text: "🔗 Buy Now link (all plans)", callback_data: "admin_gemini_link:all" }]);
          rows.push([{ text: "🔙 Back", callback_data: "admin_game_products" }]);
          await sendOrEdit(ctx, `{emoji:GEMINI} <b>Gemini Plus - Prices & Links</b>\n\nSelect a plan:`, { reply_markup: { inline_keyboard: rows } });
          return;
        }

        // Plan menu: set price or get a Buy Now link
        if (data.startsWith("admin_gemini_plan:")) {
          const planId = data.slice("admin_gemini_plan:".length);
          session.state = STATE_ADMIN_MAIN;
          const plans = await loadGeminiPlans();
          const plan = plans.find(x => String(x.id) === planId);
          const currentPrice = await db.get_product_price_override(geminiPriceKey(planId));
          const currentDisplay = currentPrice !== null ? `${currentPrice} ETB (override)` : "auto (Qamify price x rate)";
          await sendOrEdit(ctx, `{emoji:GEMINI} <b>${escapeHtmlAdmin(plan?.name || plan?.title || "Gemini Plus plan")}</b>\n\nPlan ID: <code>${planId}</code>\nPrice: <b>${currentDisplay}</b>`, {
            reply_markup: { inline_keyboard: [
              [{ text: "✏️ Set price", callback_data: `admin_gemini_setprice:${planId}` }],
              [{ text: "🔗 Buy Now link", callback_data: `admin_gemini_link:${planId}` }],
              [{ text: "🔙 Back", callback_data: "admin_gemini_price" }],
            ] }
          });
          return;
        }

        if (data.startsWith("admin_gemini_setprice:")) {
          const planId = data.slice("admin_gemini_setprice:".length);
          session.state = STATE_ADMIN_GEMINI_PRICE;
          session.data.admin_gemini_plan_id = planId;
          const currentPrice = await db.get_product_price_override(geminiPriceKey(planId));
          const currentDisplay = currentPrice !== null ? `${currentPrice} ETB` : "auto (Qamify price x rate)";
          await sendOrEdit(ctx, `{emoji:GEMINI} <b>Gemini Plus Price</b>\n\nPlan ID: <code>${planId}</code>\nCurrent override: <b>${currentDisplay}</b>\n\nEnter new price in ETB (enter 0 to remove override):`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: `admin_gemini_plan:${planId}` }]] }
          });
          return;
        }

        // Buy Now link: target is a plan ID, or "all" for the plan picker
        if (data.startsWith("admin_gemini_link:")) {
          const target = data.slice("admin_gemini_link:".length);
          try {
            const post = await buildGeminiPost(target);
            // 1) Clean, forwardable post with only the Buy Now button
            await bot.telegram.sendMessage(ctx.from.id, buildMessageWithCustomEmojis(post.text), {
              parse_mode: "HTML",
              reply_markup: processKeyboardCustomEmojis({ inline_keyboard: [[{ text: "Buy Now", url: post.url, style: "primary" }]] })
            });
            // 2) Admin controls
            await sendOrEdit(ctx, `{emoji:SUCCESS} <b>Buy Now post ready</b>\n\nForward the message above to any chat or channel, or copy the link:\n<code>${post.url}</code>\n\nIt opens ${target === "all" ? "the Gemini Plus plan list" : "this plan"} in the bot.`, {
              reply_markup: { inline_keyboard: [
                [{ text: "📢 Send to all users", callback_data: `admin_gemini_bcast:${target}` }],
                [{ text: "🔙 Back", callback_data: target === "all" ? "admin_gemini_price" : `admin_gemini_plan:${target}` }],
              ] }
            });
          } catch (e) {
            logger.error(`Gemini link error: ${e.message}`);
            await sendOrEdit(ctx, `{emoji:FAIL} Could not build the link: ${escapeHtmlAdmin(e.message)}`, {
              reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_gemini_price" }]] }
            });
          }
          return;
        }

        if (data.startsWith("admin_gemini_bcast:")) {
          const target = data.slice("admin_gemini_bcast:".length);
          await sendOrEdit(ctx, `{emoji:WARNING} <b>Send the Gemini Plus Buy Now post to ALL users?</b>\n\nThis cannot be undone.`, {
            reply_markup: { inline_keyboard: [
              [{ text: "✅ Yes, send", callback_data: `admin_gemini_bcast_yes:${target}` }],
              [{ text: "❌ Cancel", callback_data: `admin_gemini_link:${target}` }],
            ] }
          });
          return;
        }

        if (data.startsWith("admin_gemini_bcast_yes:")) {
          const target = data.slice("admin_gemini_bcast_yes:".length);
          try {
            const post = await buildGeminiPost(target);
            await sendOrEdit(ctx, `{emoji:INFO} Sending... this can take a while.`);
            const result = await sendBroadcast(`${post.text}\nbutton: Buy Now | ${post.url}`);
            await sendOrEdit(ctx, `{emoji:SUCCESS} Sent to ${result.success}/${result.total} users.\nFailed: ${result.failed}`, { reply_markup: get_admin_keyboard() });
            await report_event(bot, `{emoji:MEGAPHONE} <b>Gemini Plus Buy Now broadcast</b>\n{emoji:MAIL} Delivered: ${result.success}/${result.total}\n{emoji:FAIL} Failed: ${result.failed}\n{emoji:USER} By admin: <a href="tg://user?id=${ctx.from.id}">${escapeHtmlAdmin(ctx.from.first_name || "Admin")}</a> (ID: <code>${ctx.from.id}</code>)`);
          } catch (e) {
            logger.error(`Gemini broadcast error: ${e.message}`);
            await sendOrEdit(ctx, `{emoji:FAIL} Broadcast failed: ${escapeHtmlAdmin(e.message)}`, { reply_markup: get_admin_keyboard() });
          }
          return;
        }

        if (data === "admin_capcut_price") {
          session.state = STATE_ADMIN_CAPCUT_PRICE;
          const currentPrice = await db.get_product_price_override(`capcut_${CAPCUT_PRODUCT_ID}`);
          const currentDisplay = currentPrice !== null ? `${currentPrice} ETB` : '550 ETB';
          await sendOrEdit(ctx, `{emoji:CAPCUT} <b>CapCut Pro Price</b>\n\nCurrent override: <b>${currentDisplay}</b>\n\nEnter new price in ETB (enter 0 to remove override):`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_game_products" }]] }
          });
          return;
        }

        if (data === "admin_1month_price") {
          session.state = STATE_ADMIN_1MONTH_PRICE;
          const currentPrice = await db.get_product_price_override('premium_1month');
          const currentDisplay = currentPrice !== null ? `${currentPrice} ETB` : `Default (${PREMIUM_1MONTH.price} ETB)`;
          await sendOrEdit(ctx, `{emoji:PREMIUM} <b>1-Month Premium Price</b>\n\nCurrent override: <b>${currentDisplay}</b>\n\nEnter new price in ETB (enter 0 to remove override):`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_game_products" }]] }
          });
          return;
        }

        if (data === "admin_qamify_prices") {
          const buttons = [];
          session.data.admin_qamify_products = {};
          try {
            for (const key of Object.keys(QAMIFY_EXTRA_PRODUCTS)) {
              const config = QAMIFY_EXTRA_PRODUCTS[key];
              if (!config || config.multi) continue; // multi-plan products are priced in Product Control
              let product = null;
              if (config.product_id) product = await qamify_client.get_product(config.product_id);
              if (!product || (product.id === undefined && product.product_id === undefined)) {
                product = await qamify_client.find_product_by_aliases(config.aliases || [config.label]);
              }
              if (!product || (product.id === undefined && product.product_id === undefined)) continue;
              const productId = String(product.id ?? product.product_id);
              // Qamify products always have a concrete product ID available.
              config.product_id = productId;
              const name = product.name || product.title || config.label;
              const apiPrice = parseFloat(product.unit_price ?? product.price ?? product.amount ?? product.cost ?? 0);
              const override = await db.get_product_price_override(`qamify_${productId}`);
              const current = override !== null ? override : (config.fixed_price != null ? Number(config.fixed_price) : Math.ceil(apiPrice * EXCHANGE_RATE));
              session.data.admin_qamify_products[key] = { id: productId, name, api_price: apiPrice };
              buttons.push([{ text: `${getBaseEmoji(config.emoji_key)} ${name} - ${Math.floor(current)} ETB`.trim(), callback_data: `admin_qamify_price:${key}` }]);
            }
          } catch (e) {
            logger.warn(`Failed to load Qamify prices: ${e.message}`);
          }
          buttons.push([{ text: "🔙 Back", callback_data: "admin_game_products" }]);
          await sendOrEdit(ctx, "<b>Subscription Product Prices</b>\n\nSelect a product to change its selling price:", { reply_markup: { inline_keyboard: buttons } });
          return;
        }

        if (data.startsWith("admin_qamify_price:")) {
          const key = data.slice("admin_qamify_price:".length);
          const product = session.data.admin_qamify_products?.[key];
          const config = QAMIFY_EXTRA_PRODUCTS[key];
          if (!product || !config) { await sendOrEdit(ctx, "{emoji:FAIL} Product unavailable."); return; }
          session.data.admin_qamify_price_key = key;
          session.data.admin_qamify_price_product_id = String(product.id);
          session.state = STATE_ADMIN_QAMIFY_PRICE_INPUT;
          const current = await db.get_product_price_override(`qamify_${product.id}`);
          const apiDefault = config.fixed_price != null ? Number(config.fixed_price) : Math.ceil(Number(product.api_price || 0) * EXCHANGE_RATE);
          const display = current !== null ? `${Math.floor(current)} ETB` : `${Math.floor(apiDefault)} ETB (default)`;
          await sendOrEdit(ctx, `${getBaseEmoji(config.emoji_key)} <b>${product.name}</b>\n\nCurrent price: <b>${display}</b>\n\nEnter new selling price in ETB. Enter <code>0</code> to remove the override.`, { reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_qamify_prices" }]] } });
          return;
        }

        if (data === "admin_global_markup") {
          session.state = STATE_ADMIN_GLOBAL_MARKUP;
          await sendOrEdit(ctx, `{emoji:MONEY} <b>Global Games Markup</b>\n\nCurrent global markup: <b>${appSettings.DEFAULT_MARKUP_PERCENT}%</b>\n\nEnter new global markup percentage (e.g., 15):`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_game_products" }]] }
          });
          return;
        }

        if (data.startsWith("admin_game_select:")) {
          const code = data.slice("admin_game_select:".length);
          const game = (session.data.admin_games || []).find(g => normalize_game_code(g) === code);
          const name = game ? game_display_name(game) : code;
          session.data.admin_game_code = code;
          session.data.admin_game_name = name;
          const currentMarkup = await db.get_game_markup(code);
          const kb = {
            inline_keyboard: [
              [{ text: "Set Game Markup", callback_data: "admin_game_set_markup" }],
              [{ text: "Set Package Price", callback_data: /pubg/i.test(`${code} ${name}`) ? "admin_pubg_prices" : "admin_game_set_price" }],
              [{ text: "🔙 Back", callback_data: "admin_game_products" }],
            ],
          };
          await sendOrEdit(ctx, `{emoji:${productEmojiKey(name, code) === "PUBG_UC" ? "PUBG" : "GAME"}} <b>${name}</b>\n\nCurrent markup: <b>${currentMarkup}%</b>\n\nChoose what to manage:`, { reply_markup: kb });
          return;
        }

        // ---- Admin: PUBG Mobile package prices, grouped by category ----
        if (data === "admin_pubg_prices") {
          try {
            const { gameCode, packages } = await loadPubgPackages();
            const counts = {};
            for (const pkg of packages) {
              const c = pubg_category_of(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || "");
              counts[c] = (counts[c] || 0) + 1;
            }
            session.data.admin_game_code = gameCode;
            session.data.admin_game_name = "PUBG Mobile";
            const rows = PUBG_CATEGORIES
              .filter(c => counts[c.key] > 0)
              .map(c => [{ text: `${c.icon} ${c.label} (${counts[c.key]})`, callback_data: `admin_pubg_cat:${c.key}` }]);
            rows.push([{ text: "🔙 Back", callback_data: `admin_game_select:${gameCode}` }]);
            await sendOrEdit(ctx, `{emoji:PUBG} <b>PUBG Mobile Prices</b>\n\nSelect a category:`, { reply_markup: { inline_keyboard: rows } });
          } catch (e) {
            logger.error(`Admin PUBG prices error: ${e.message}`);
            await sendOrEdit(ctx, `{emoji:FAIL} Failed to load PUBG packages.\n\n${escapeHtmlAdmin(e.message)}`, {
              reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_game_products" }]] }
            });
          }
          return;
        }

        if (data.startsWith("admin_pubg_cat:")) {
          const category = data.slice("admin_pubg_cat:".length);
          const catInfo = PUBG_CATEGORIES.find(c => c.key === category);
          if (!catInfo) return;
          try {
            const { gameCode, packages: allPackages } = await loadPubgPackages();
            const packages = allPackages.filter(pkg =>
              pubg_category_of(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || "") === category);
            if (!packages.length) throw new Error(`No ${catInfo.label} packages found.`);
            const markup = await db.get_game_markup(gameCode);
            const markups = await pubgMarkups(packages, gameCode);
            const overrides = new Map();
            for (const ov of await db.get_all_product_overrides()) {
              if (ov.type === "game" && ov.price_override !== undefined && ov.price_override !== null) overrides.set(String(ov.id), parseFloat(ov.price_override));
            }
            session.data.admin_game_code = gameCode;
            session.data.admin_game_name = "PUBG Mobile";
            session.data.admin_game_packages = packages;
            session.data.admin_game_price_back = `admin_pubg_cat:${category}`;
            const buttons = packages.map((pkg, idx) => {
              const rawName = pubg_display_name(pkg.display_name || pkg.name || pkg.title || pkg.catalogue_name || pkg.code || `Package ${idx + 1}`, category);
              const productId = String(pkg.id || pkg.code || pkg.name || idx);
              const apiPrice = parseFloat(pkg.unit_price ?? pkg.price ?? pkg.amount ?? pkg.cost ?? 0);
              const pkgGame = pubgGameOf(pkg, gameCode);
              const ov = overrides.get(`${pkgGame}__${productId}`) ?? overrides.get(productId);
              const price = ov !== undefined ? ov : pubg_price_birr(apiPrice, markups[pkgGame] !== undefined ? markups[pkgGame] : markup);
              return [{ text: `${catInfo.icon} ${rawName} - ${Math.floor(price)} ETB${ov !== undefined ? " (custom)" : ""}`, callback_data: `admin_game_price:${idx}` }];
            });
            buttons.push([{ text: "🔙 Back", callback_data: "admin_pubg_prices" }]);
            await sendOrEdit(ctx, `${catInfo.icon} <b>PUBG Mobile - ${catInfo.label}</b>\n\nSelect a package to set its price:`, { reply_markup: { inline_keyboard: buttons } });
          } catch (e) {
            logger.error(`Admin PUBG ${category} error: ${e.message}`);
            await sendOrEdit(ctx, `{emoji:FAIL} ${escapeHtmlAdmin(e.message)}`, {
              reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_pubg_prices" }]] }
            });
          }
          return;
        }

        // ---- Admin: Claude API product prices ----
        if (data === "admin_claude_price") {
          try {
            const plans = await loadClaudePlans();
            if (!plans.length) throw new Error("No Claude API products found in the Qamify catalogue.");
            const rows = [];
            for (const plan of plans) {
              const ov = await db.get_product_price_override(`qamify_${plan.id}`);
              const price = await claudePriceOf(plan);
              rows.push([{ text: `${plan.name || plan.title || plan.id} - ${Math.floor(price)} ETB (${ov !== null ? "custom" : "auto"})`, callback_data: `admin_claude_plan:${plan.id}` }]);
            }
            rows.push([{ text: "🔙 Back", callback_data: "admin_game_products" }]);
            await sendOrEdit(ctx, `{emoji:CLAUDE} <b>Claude API - Prices</b>\n\nSelect a product:`, { reply_markup: { inline_keyboard: rows } });
          } catch (e) {
            logger.error(`Admin Claude prices error: ${e.message}`);
            await sendOrEdit(ctx, `{emoji:FAIL} ${escapeHtmlAdmin(e.message)}`, {
              reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_game_products" }]] }
            });
          }
          return;
        }

        if (data.startsWith("admin_claude_plan:")) {
          const planId = data.slice("admin_claude_plan:".length);
          session.state = STATE_ADMIN_MAIN;
          const plans = await loadClaudePlans();
          const plan = plans.find(x => String(x.id) === planId);
          if (!plan) {
            await sendOrEdit(ctx, `{emoji:FAIL} That product is no longer in the catalogue.`, {
              reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_claude_price" }]] }
            });
            return;
          }
          const ov = await db.get_product_price_override(`qamify_${planId}`);
          const autoPrice = Math.ceil((parseFloat(plan.unit_price ?? plan.price ?? plan.amount ?? plan.cost ?? 0) || 0) * EXCHANGE_RATE);
          const display = ov !== null ? `${Math.floor(ov)} ETB (custom)` : `${autoPrice} ETB (auto: Qamify price x rate)`;
          await sendOrEdit(ctx, `{emoji:CLAUDE} <b>${escapeHtmlAdmin(plan.name || plan.title || "Claude API")}</b>\n\nProduct ID: <code>${planId}</code>\nPrice: <b>${display}</b>`, {
            reply_markup: { inline_keyboard: [
              [{ text: "✏️ Set price", callback_data: `admin_claude_setprice:${planId}` }],
              [{ text: "🔙 Back", callback_data: "admin_claude_price" }],
            ] }
          });
          return;
        }

        if (data.startsWith("admin_claude_setprice:")) {
          const planId = data.slice("admin_claude_setprice:".length);
          session.state = STATE_ADMIN_CLAUDE_PRICE;
          session.data.admin_claude_plan_id = planId;
          const ov = await db.get_product_price_override(`qamify_${planId}`);
          await sendOrEdit(ctx, `{emoji:CLAUDE} <b>Claude API Price</b>\n\nProduct ID: <code>${planId}</code>\nCurrent custom price: <b>${ov !== null ? Math.floor(ov) + " ETB" : "none (auto)"}</b>\n\nEnter the new selling price in ETB (enter 0 to remove the custom price):`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: `admin_claude_plan:${planId}` }]] }
          });
          return;
        }

        if (data === "admin_game_set_markup") {
          session.state = STATE_ADMIN_GAME_MARKUP;
          const code = session.data.admin_game_code;
          const current = await db.get_game_markup(code);
          await sendOrEdit(ctx, `Enter markup percentage for <b>${session.data.admin_game_name}</b>.\n\nCurrent: <b>${current}%</b>\nExample: <code>15</code>`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: `admin_game_select:${code}` }]] }
          });
          return;
        }

        if (data === "admin_game_set_price") {
          delete session.data.admin_game_price_back;
          const code = session.data.admin_game_code;
          try {
            const res = await api_client.get_game_catalogue(code);
            const packages = res && res.success ? res.catalogues || res.data || [] : [];
            session.data.admin_game_packages = packages;
            const overrides = new Map();
            for (const ov of await db.get_all_product_overrides()) {
              if (ov.game_code === code && ov.price_override != null)
                overrides.set(String(ov.product_id || ov.id), parseFloat(ov.price_override));
            }
            const markup = await db.get_game_markup(code);
            const buttons = [];
            packages.forEach((pkg, idx) => {
              const id = String(pkg.id || pkg.code || pkg.name || idx);
              const base = parseFloat(pkg.unit_price ?? pkg.price ?? pkg.amount ?? pkg.cost ?? 0);
              const cleaned = clean_freefire_package_name(pkg.display_name || pkg.name || pkg.title || id);
              const lowerCleaned = cleaned.toLowerCase();
              const inferredCategory =
                /booyah|membership|weekly|monthly/.test(lowerCleaned) ? "membership" :
                /level/.test(lowerCleaned) ? "levelup" : "diamonds";
              const fixedPrice = getFixedFFPrice(inferredCategory, cleaned);
              const price = overrides.has(id)
                ? overrides.get(id)
                : (fixedPrice !== null ? fixedPrice : api_price_to_birr(base, markup));
              buttons.push([
                { text: `${pkg.display_name || pkg.name || pkg.title || id} - ${Math.floor(price)} ETB`,
                  callback_data: `admin_game_price:${idx}` },
              ]);
            });
            buttons.push([{ text: "🔙 Back", callback_data: `admin_game_select:${code}` }]);
            await sendOrEdit(ctx, `{emoji:MONEY} <b>${session.data.admin_game_name} Packages</b>\n\nSelect a package:`, {
              reply_markup: { inline_keyboard: buttons },
            });
          } catch (e) {
            await sendOrEdit(ctx, `{emoji:FAIL} Failed to load packages.\n\n${e.message}`, {
              reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: `admin_game_select:${code}` }]] }
            });
          }
          return;
        }

        if (data.startsWith("admin_game_price:")) {
          const idx = parseInt(data.split(":")[1], 10);
          const pkg = (session.data.admin_game_packages || [])[idx];
          if (!pkg) { await sendOrEdit(ctx, `{emoji:FAIL} Package unavailable.`); return; }
          session.data.admin_game_price_index = idx;
          if (pkg.__game_code) session.data.admin_game_code = pkg.__game_code; // override is saved under the package's own game
          session.data.admin_game_price_product_id = String(pkg.id || pkg.code || pkg.name || idx);
          session.state = STATE_ADMIN_GAME_PRICE_INPUT;
          const name = pkg.display_name || pkg.name || pkg.title || "Package";
          await sendOrEdit(ctx, `Enter the selling price in ETB for <b>${name}</b>.\nEnter <code>0</code> to remove the override.`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: session.data.admin_game_price_back || "admin_game_set_price" }]] }
          });
          return;
        }

        if (data === "admin_set_product_price") {
          const kb = {
            inline_keyboard: [
              [{ text: "⭐️ Telegram Stars", callback_data: "admin_price_type:stars" }],
              [{ text: "💎 Telegram Premium", callback_data: "admin_price_type:premium" }],
              [{ text: "🔙 Back", callback_data: "admin_back" }],
            ],
          };
          await sendOrEdit(ctx, "Select product type to set price:", { reply_markup: kb });
          return;
        }

        if (data.startsWith("admin_price_type:")) {
          const ptype = data.split(":")[1];
          session.data.admin_price_type = ptype;
          let packages;
          if (ptype === "stars") packages = await catalog_service.get_telegram_stars_packages();
          else packages = await catalog_service.get_telegram_premium_plans();
          if (!packages.length) {
            await sendOrEdit(ctx, "No packages found.", { reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] } });
            return;
          }
          const kb_buttons = [];
          for (const pkg of packages) {
            const name = pkg.display_name || pkg.name || pkg.title || "Package";
            let price = pkg._override_price;
            if (price === undefined || price === null) {
              if (ptype === "premium") {
                const pm = parse_telegram_name(name);
                if (pm && pm[0] === "premium" && TELEGRAM_PREMIUM_PRICES[Number(pm[1])]) price = TELEGRAM_PREMIUM_PRICES[Number(pm[1])];
              } else {
                const fixedStars = getFixedStarsPrice(name);
                if (fixedStars !== null) price = fixedStars;
              }
            }
            if (price === undefined || price === null) {
              const api_price = parseFloat(pkg.unit_price || pkg.price || pkg.amount || 0.0);
              const markup = ptype === "stars" ? await catalog_service.get_telegram_stars_markup() : await catalog_service.get_telegram_premium_markup();
              price = api_price_to_birr(api_price, markup, true);
            }
            const product_id = pkg.id || pkg.code || pkg.name;
            kb_buttons.push([
              { text: `${name} - ${Math.floor(price)} ETB`, callback_data: `admin_price_select:${product_id}` },
            ]);
          }
          kb_buttons.push([{ text: "🔙 Back", callback_data: "admin_back" }]);
          await sendOrEdit(ctx, "Select package to set price:", { reply_markup: { inline_keyboard: kb_buttons } });
          return;
        }

        if (data.startsWith("admin_price_select:")) {
          const product_id = data.split(":")[1];
          session.data.admin_price_product_id = product_id;
          session.state = STATE_ADMIN_SET_PRICE_INPUT;
          await sendOrEdit(ctx, "Enter new price in ETB for this product (or 0 to remove override):", {
            reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_back" }]] }
          });
          return;
        }

        if (data === "admin_toggle_maintenance") {
          appSettings.MAINTENANCE_MODE = !appSettings.MAINTENANCE_MODE;
          await db.save_setting("MAINTENANCE_MODE", appSettings.MAINTENANCE_MODE, appSettings);
          await sendOrEdit(ctx, `{emoji:TOGGLE} Maintenance mode has been ${appSettings.MAINTENANCE_MODE ? "ENABLED" : "DISABLED"}.`, { reply_markup: get_admin_settings_keyboard() });
          return;
        }

        if (data === "admin_toggle_reports") {
          appSettings.REPORT_EVENTS = !appSettings.REPORT_EVENTS;
          await db.save_setting("REPORT_EVENTS", appSettings.REPORT_EVENTS, appSettings);
          await sendOrEdit(ctx, `{emoji:TOGGLE} Reports have been ${appSettings.REPORT_EVENTS ? "ENABLED" : "DISABLED"}.`, { reply_markup: get_admin_settings_keyboard() });
          return;
        }

        if (data === "admin_stars_markup") {
          session.state = STATE_ADMIN_STARS_MARKUP;
          await sendOrEdit(ctx, `{emoji:STARS} <b>Set Telegram Stars Markup</b>\n\nCurrent: <b>${Math.floor(appSettings.TELEGRAM_STARS_MARKUP)} ETB</b>\nEnter the fixed markup amount in ETB (e.g., 10) that will be added to the base price.`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_settings" }]] }
          });
          catalog_service.clear_cache();
          await catalog_service.get_telegram_catalogue(true);
          return;
        }

        if (data === "admin_premium_markup") {
          session.state = STATE_ADMIN_PREMIUM_MARKUP;
          await sendOrEdit(ctx, `{emoji:PREMIUM} <b>Set Telegram Premium Markup</b>\n\nCurrent: <b>${Math.floor(appSettings.TELEGRAM_PREMIUM_MARKUP)} ETB</b>\nEnter the fixed markup amount in ETB (e.g., 10) that will be added to the base price.`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_settings" }]] }
          });
          catalog_service.clear_cache();
          await catalog_service.get_telegram_catalogue(true);
          return;
        }

        // ---- Product Control: price + on/off for every product ----
        if (data === "admin_pc") {
          session.state = STATE_ADMIN_MAIN;
          await pcShowMenu(ctx);
          return;
        }

        if (data.startsWith("admin_pc_s:")) {
          const svcKey = data.slice("admin_pc_s:".length);
          const svcInfo = PC_SERVICES.find(s => s.key === svcKey);
          if (!svcInfo) return;
          session.state = STATE_ADMIN_MAIN;
          await sendOrEdit(ctx, `${svcInfo.icon} <b>${pcEsc(svcInfo.label)}</b>\n\nLoading products...`);
          try {
            session.data.pc = { svc: svcKey, items: await pcLoadItems(svcKey), page: 0 };
          } catch (e) {
            logger.error(`[PRODUCT CONTROL] load ${svcKey} failed: ${e.message}`);
            await sendOrEdit(ctx, `❌ Could not load <b>${pcEsc(svcInfo.label)}</b>.\n\n${pcEsc(e.message)}`, {
              reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_pc" }]] }
            });
            return;
          }
          await pcShowService(ctx, session, 0);
          return;
        }

        if (data.startsWith("admin_pc_p:")) {
          session.state = STATE_ADMIN_MAIN;
          await pcShowService(ctx, session, parseInt(data.slice("admin_pc_p:".length), 10));
          return;
        }

        if (data.startsWith("admin_pc_i:")) {
          session.state = STATE_ADMIN_MAIN;
          await pcShowItem(ctx, session, parseInt(data.slice("admin_pc_i:".length), 10));
          return;
        }

        if (data === "admin_pc_st") {
          const pc = session.data.pc;
          if (!pc) { await pcShowMenu(ctx); return; }
          try {
            const nowOff = await pcToggle(`svc:${pc.svc}`);
            await report_event(bot, `{emoji:TOGGLE} <b>Product ${nowOff ? "switched OFF" : "switched ON"}</b>\n{emoji:INFO} ${pcEsc(pc.svc)}\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${pcEsc(ctx.from.first_name || "Admin")}</a> (ID: <code>${userId}</code>)`);
          } catch (e) {
            logger.error(`[PRODUCT CONTROL] service toggle failed: ${e.message}`);
            await sendOrEdit(ctx, `❌ Could not save the change: ${pcEsc(e.message)}`, { reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_pc" }]] } });
            return;
          }
          await pcShowService(ctx, session, pc.page || 0);
          return;
        }

        if (data === "admin_pc_t") {
          const pc = session.data.pc;
          const it = pc && pc.items[pc.idx];
          if (!it) { await pcShowMenu(ctx); return; }
          try {
            const nowOff = await pcToggle(it.toggleKey);
            await report_event(bot, `{emoji:TOGGLE} <b>Item ${nowOff ? "switched OFF" : "switched ON"}</b>\n{emoji:INFO} ${pcEsc(it.name)} (<code>${pcEsc(it.key)}</code>)\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${pcEsc(ctx.from.first_name || "Admin")}</a> (ID: <code>${userId}</code>)`);
            await pcShowItem(ctx, session, pc.idx, nowOff ? "🚫 Hidden from customers." : "✅ Back on sale.");
          } catch (e) {
            logger.error(`[PRODUCT CONTROL] item toggle failed: ${e.message}`);
            await sendOrEdit(ctx, `❌ Could not save the change: ${pcEsc(e.message)}`, { reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_pc" }]] } });
          }
          return;
        }

        if (data === "admin_pc_sp") {
          const pc = session.data.pc;
          const it = pc && pc.items[pc.idx];
          if (!it) { await pcShowMenu(ctx); return; }
          session.state = STATE_ADMIN_PC_PRICE;
          await sendOrEdit(ctx, `✏️ <b>${pcEsc(it.name)}</b>\n\nCurrent price: <b>${pcFmt(it.price)}</b>\n\nSend the new selling price in ETB, for example <code>450</code>.\nSend <code>0</code> to go back to the default price.`, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: `admin_pc_i:${pc.idx}` }]] }
          });
          return;
        }

        if (data === "admin_pc_rp") {
          const pc = session.data.pc;
          const it = pc && pc.items[pc.idx];
          if (!it) { await pcShowMenu(ctx); return; }
          try {
            const stored = await pcWritePrice(it, null);
            it.custom = stored !== null && stored !== undefined ? Number(stored) : null;
            it.price = it.custom !== null ? it.custom : it.def;
            await pcShowItem(ctx, session, pc.idx, it.custom === null ? "✅ Custom price removed. The default price applies again." : "⚠️ The custom price is still there. Check the Firestore rules for product_overrides.");
          } catch (e) {
            logger.error(`[PRODUCT CONTROL] reset price failed: ${e.message}`);
            await sendOrEdit(ctx, `❌ Could not reset the price: ${pcEsc(e.message)}`, { reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_pc" }]] } });
          }
          return;
        }

        if (data === "admin_back") {
          await sendOrEdit(ctx, `{emoji:INFO} <b>Admin Panel</b>`, { reply_markup: get_admin_keyboard() });
          return;
        }

        if (data === "admin_close") {
          clearUserSession(userId);
          await sendOrEdit(ctx, "Admin panel closed.");
          return;
        }
      }

      // Fallback
      await ctx.answerCbQuery("Invalid action.").catch(() => {});

    } catch (err) {
      logger.error("CRASH IN CALLBACK HANDLER: " + (err?.stack || err?.message || err));
      // The callback was already acknowledged above, so send a normal message
      // as the visible error fallback instead of trying to answer it twice.
      try {
        await ctx.reply("Sorry, that button action failed. Please try again. If it keeps happening, contact support.");
      } catch (replyErr) {
        logger.error(`[CALLBACK ERROR MESSAGE FAILED] ${replyErr.message}`);
      }
    }
  });

  // ---- Message handler ----
  bot.on("message", async (ctx) => {
    try {
      const text = ctx.message.text ? ctx.message.text.trim() : "";
      const userId = ctx.from.id;
      const session = getUserSession(userId);

      // Admin reply for decline reasons
      if (ctx.message.reply_to_message && ADMIN_CHAT_IDS.includes(userId)) {
        const keys = Object.keys(pending_decline);
        if (keys.length) {
          const key = keys[keys.length - 1];
          const reason = text || "No reason given";
          if (key.startsWith("dep_")) {
            const depId = key.replace("dep_", "");
            const success = await db.reject_deposit(depId, reason);
            if (success) {
              const deposit = await db.get_deposit_by_id(depId);
              try { await bot.telegram.sendMessage(deposit.user_id, `❌ Deposit rejected: ${reason}`, { parse_mode: "HTML" }); } catch (_) {}
              await sendOrEdit(ctx, `{emoji:CANCEL} Deposit rejected.`);
            } else { await sendOrEdit(ctx, "Failed to reject deposit."); }
          } else if (key.startsWith("wth_")) {
            const wId = key.replace("wth_", "");
            const success = await db.reject_withdrawal(wId, reason, userId);
            if (success) {
              const w = await db.get_withdrawal_by_id(wId);
              try { await bot.telegram.sendMessage(w.user_id, `{emoji:FAIL} Withdrawal of ${Math.floor(w.amount)} ETB rejected: ${reason}`, { parse_mode: "HTML" }); } catch (_) {}
              await sendOrEdit(ctx, `{emoji:FAIL} Withdrawal rejected.`);
            } else { await sendOrEdit(ctx, "Failed to reject withdrawal."); }
          }
          delete pending_decline[key];
          return;
        }
      }

      if (session.state === STATE_REFERRAL_WITHDRAW_ACCOUNT) {
        const phone = String(text || "").replace(/[\\s-]/g, "");
        if (!/^(\\+251|0)9\\d{8}$/.test(phone)) {
          await sendOrEdit(ctx, `{emoji:FAIL} Enter a valid Ethiopian Telebirr number, e.g. 09XXXXXXXX.`);
          return;
        }
        const profile = await db.get_user_profile(userId);
        const result = await db.create_referral_withdrawal(
          userId, phone, profile?.first_name || ctx.from.first_name || ""
        );
        session.state = STATE_NONE;
        session.data = {};
        if (!result.success) {
          await sendOrEdit(ctx, result.reason === "below_minimum"
            ? `{emoji:FAIL} Minimum withdrawal is ${REFERRAL_MIN_WITHDRAWAL} ETB. Your available balance is ${Math.floor(result.balance || 0)} ETB.`
            : `{emoji:FAIL} Could not create your withdrawal request. Please try again.`);
          return;
        }
        await sendOrEdit(ctx,
          `{emoji:SUCCESS} <b>Referral withdrawal requested</b>\n\nAmount: <b>${result.amount} ETB</b>\nTelebirr: <code>${phone}</code>\nRequest: <code>${format_withdrawal_id(result.id)}</code>\n\nYour request is waiting for admin approval.`,
          { reply_markup: get_main_keyboard() }
        );
        await report_event(bot,
          `{emoji:WALLET} <b>Referral Withdrawal Request</b>\nUser: <code>${userId}</code>\nAmount: <b>${result.amount} ETB</b>\nTelebirr: <code>${phone}</code>\nRequest: <code>${format_withdrawal_id(result.id)}</code>`
        );
        return;
      }

      // Admin states
      if (session.state === STATE_ADMIN_BROADCAST) {
        if (!claimBroadcastUpdate(ctx.message)) return;
        if (["cancel", "back"].includes(text.toLowerCase())) {
          session.state = STATE_ADMIN_MAIN;
          await sendOrEdit(ctx, `{emoji:CANCEL} Cancelled.`, { reply_markup: get_admin_keyboard() });
          return;
        }
        try {
          const result = await sendBroadcastMessage(ctx.message, 0);
          session.state = STATE_ADMIN_MAIN;
          await sendOrEdit(ctx, `{emoji:SUCCESS} Broadcast sent to ${result.success}/${result.total} users.\nFailed: ${result.failed}`, { reply_markup: get_admin_keyboard() });
          await report_event(bot, `{emoji:MEGAPHONE} <b>Broadcast Sent</b>\n{emoji:MAIL} Delivered: ${result.success}/${result.total}\n{emoji:FAIL} Failed: ${result.failed}\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${ctx.from.first_name || "Admin"}</a> (ID: <code>${userId}</code>)\n\n<b>Message:</b>\n${String(text || ctx.message.caption || "[media]").slice(0, 600)}`);
        } catch (e) {
          logger.error(`Admin broadcast error: ${e.message}`);
          await sendOrEdit(ctx, `{emoji:FAIL} Broadcast failed: ${e.message}`, { reply_markup: get_admin_keyboard() });
        }
        return;
      }

      if (session.state === STATE_ADMIN_CREATE_CODE) {
        const args = text.split(/\s+/);
        const amount = parseFloat(args[0]);
        if (isNaN(amount)) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid amount.`); return; }
        const max_uses = args.length > 1 ? parseInt(args[1], 10) : 1;
        const code = args.length > 2 ? args[2].toUpperCase() : uuidv4().slice(0, 8).toUpperCase();
        const success = await db.create_promo_code(code, amount, max_uses);
        session.state = STATE_ADMIN_MAIN;
        if (success) {
          await sendOrEdit(ctx, `{emoji:SUCCESS} Code <b>${code}</b> created for ${Math.floor(amount)} ETB, uses: ${max_uses}`, { reply_markup: get_admin_keyboard() });
          await report_event(bot, `{emoji:MONEY} <b>Promo Code Created</b>\n{emoji:INFO} Code: <code>${code}</code>\n{emoji:MONEY} Amount: ${Math.floor(amount)} ETB\n{emoji:INFO} Max uses: ${max_uses}\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${ctx.from.first_name || "Admin"}</a>`);
        } else { await sendOrEdit(ctx, `{emoji:FAIL} Code already exists.`, { reply_markup: get_admin_keyboard() }); }
        return;
      }

      if (session.state === STATE_ADMIN_DELETE_CODE) {
        const code = text.toUpperCase();
        await db.delete_promo_code(code);
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, `{emoji:SUCCESS} Code <b>${code}</b> deleted.`, { reply_markup: get_admin_keyboard() });
        await report_event(bot, `{emoji:MONEY} <b>Promo Code Deleted</b>\n{emoji:INFO} Code: <code>${code}</code>\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${ctx.from.first_name || "Admin"}</a>`);
        return;
      }

      if (session.state === STATE_ADMIN_REFERRAL_INPUT) {
        if (["cancel", "back"].includes(text.toLowerCase())) {
          session.state = STATE_ADMIN_MAIN;
          await sendOrEdit(ctx, `{emoji:CANCEL} Cancelled.`, { reply_markup: get_admin_keyboard() });
          return;
        }
        const targetUid = parseInt(text, 10);
        if (isNaN(targetUid)) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid ID.`); return; }
        const stats = await db.get_referral_stats(targetUid);
        const referrals = await db.get_referral_list(targetUid);
        let msg = `{emoji:INFO} <b>Referral Stats for ID <code>${targetUid}</code></b>\n\n`;
        msg += `{emoji:USER} Qualified invites: <b>${stats.qualified}</b>\n`;
        msg += `{emoji:PENDING_PAYMENT} Pending: <b>${stats.pending}</b>\n`;
        msg += `{emoji:ORDERS} Total joined: <b>${stats.total}</b>\n\n`;
        if (referrals.length) {
          msg += "<b>Recent invites:</b>\n";
          for (const r of referrals.slice(0, 20)) {
            const ok = r.status === 'qualified';
            msg += ` ${ok ? '{emoji:SUCCESS}' : '{emoji:PENDING_PAYMENT}'} <code>${r.referred_id}</code> (${ok ? 'qualified' : 'pending'}) – ${(r.created_at || "").slice(0, 10)}\n`;
          }
        } else { msg += "<i>No invites yet.</i>"; }
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, msg, { reply_markup: get_admin_keyboard() });
        return;
      }

      if (session.state === STATE_ADMIN_BAN) {
        const targetUid = parseInt(text, 10);
        if (isNaN(targetUid)) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid ID.`); return; }
        await db.ban_user(targetUid);
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, `{emoji:BAN} User <code>${targetUid}</code> banned.`, { reply_markup: get_admin_keyboard() });
        await report_event(bot, `{emoji:BAN} <b>User Banned</b>\n{emoji:USER} User ID: <code>${targetUid}</code>\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${ctx.from.first_name || "Admin"}</a> (ID: <code>${userId}</code>)`);
        return;
      }

      if (session.state === STATE_ADMIN_UNBAN) {
        const targetUid = parseInt(text, 10);
        if (isNaN(targetUid)) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid ID.`); return; }
        await db.unban_user(targetUid);
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, `{emoji:UNBAN} User <code>${targetUid}</code> unbanned.`, { reply_markup: get_admin_keyboard() });
        await report_event(bot, `{emoji:UNBAN} <b>User Unbanned</b>\n{emoji:USER} User ID: <code>${targetUid}</code>\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${ctx.from.first_name || "Admin"}</a> (ID: <code>${userId}</code>)`);
        return;
      }

      if (session.state === STATE_ADMIN_SETBALANCE) {
        const parts = text.split(/\s+/);
        if (parts.length !== 2) { await sendOrEdit(ctx, `{emoji:FAIL} Format: user_id amount`); return; }
        const targetUid = parseInt(parts[0], 10);
        const amount = parseFloat(parts[1]);
        if (isNaN(targetUid) || isNaN(amount)) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid numbers.`); return; }
        await db.set_balance(targetUid, amount);
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, `{emoji:MONEY} Balance of <code>${targetUid}</code> set to <b>${Math.floor(amount)} ETB</b>.`, { reply_markup: get_admin_keyboard() });
        await report_event(bot, `{emoji:MONEY} <b>Balance Set by Admin</b>\n{emoji:USER} User ID: <code>${targetUid}</code>\n{emoji:MONEY} New balance: <b>${Math.floor(amount)} ETB</b>\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${ctx.from.first_name || "Admin"}</a> (ID: <code>${userId}</code>)`);
        return;
      }

      // Product Control: new selling price typed by the admin
      if (session.state === STATE_ADMIN_PC_PRICE) {
        const pc = session.data.pc;
        const it = pc && pc.items[pc.idx];
        if (!it) {
          session.state = STATE_ADMIN_MAIN;
          await sendOrEdit(ctx, `❌ That session expired. Open Product Control again.`, { reply_markup: get_admin_keyboard() });
          return;
        }
        if (["cancel", "back"].includes(text.toLowerCase())) {
          session.state = STATE_ADMIN_MAIN;
          await pcShowItem(ctx, session, pc.idx);
          return;
        }
        const price = parsePriceInput(text);
        if (price === null) {
          await sendOrEdit(ctx, `❌ Send a number in ETB, for example <code>450</code>. Send <code>0</code> to go back to the default price.`);
          return;
        }
        try {
          const target = price === 0 ? null : price;
          const stored = await pcWritePrice(it, target);
          const saved = target === null ? (stored === null || stored === undefined) : Number(stored) === target;
          it.custom = stored !== null && stored !== undefined ? Number(stored) : null;
          it.price = it.custom !== null ? it.custom : it.def;
          session.state = STATE_ADMIN_MAIN;
          const notice = !saved
            ? `⚠️ The price did not save (Firestore returned a different value). Check the Firestore rules for product_overrides.`
            : (target === null ? `✅ Custom price removed. The default price applies again.` : `✅ Price saved: <b>${pcFmt(target)}</b>. Customers see it now.`);
          await pcShowItem(ctx, session, pc.idx, notice);
          if (saved) {
            await report_event(bot, `{emoji:MONEY} <b>Price changed</b>\n{emoji:INFO} ${pcEsc(it.name)} (<code>${pcEsc(it.key)}</code>)\n{emoji:MONEY} New price: <b>${target === null ? "default (" + pcFmt(it.def) + ")" : pcFmt(target)}</b>\n{emoji:USER} By admin: <a href="tg://user?id=${userId}">${pcEsc(ctx.from.first_name || "Admin")}</a> (ID: <code>${userId}</code>)`);
          }
        } catch (e) {
          logger.error(`[PRODUCT CONTROL] set price failed: ${e.stack || e.message}`);
          session.state = STATE_ADMIN_MAIN;
          await sendOrEdit(ctx, `❌ Could not save the price: ${pcEsc(e.message)}`, { reply_markup: get_admin_keyboard() });
        }
        return;
      }

      // Admin price input handlers
      if (session.state === STATE_ADMIN_GEMINI_PRICE) {
        const price = parseFloat(text);
        if (isNaN(price) || price < 0) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid price. Enter 0 or a positive number.`); return; }
        const planId = session.data.admin_gemini_plan_id;
        if (!planId) { session.state = STATE_ADMIN_MAIN; await sendOrEdit(ctx, `{emoji:FAIL} No plan selected. Open Gemini Plus Price again.`, { reply_markup: get_admin_keyboard() }); return; }
        const productId = geminiPriceKey(planId);
        if (price === 0) {
          await db.set_product_price_override(productId, null, 'gemini');
          await sendOrEdit(ctx, `{emoji:SUCCESS} Gemini Plus plan price override removed.`, { reply_markup: get_admin_keyboard() });
        } else {
          await db.set_product_price_override(productId, price, 'gemini');
          await sendOrEdit(ctx, `{emoji:SUCCESS} Gemini Plus plan price set to ${price} ETB.`, { reply_markup: get_admin_keyboard() });
        }
        session.state = STATE_ADMIN_MAIN;
        return;
      }

      if (session.state === STATE_ADMIN_CAPCUT_PRICE) {
        const price = parseFloat(text);
        if (isNaN(price) || price < 0) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid price. Enter 0 or a positive number.`); return; }
        const productId = `capcut_${CAPCUT_PRODUCT_ID}`;
        if (price === 0) {
          await db.set_product_price_override(productId, null, 'capcut');
          await sendOrEdit(ctx, `{emoji:SUCCESS} CapCut Pro price override removed.`, { reply_markup: get_admin_keyboard() });
        } else {
          await db.set_product_price_override(productId, price, 'capcut');
          await sendOrEdit(ctx, `{emoji:SUCCESS} CapCut Pro price set to ${price} ETB.`, { reply_markup: get_admin_keyboard() });
        }
        session.state = STATE_ADMIN_MAIN;
        return;
      }

      if (session.state === STATE_ADMIN_1MONTH_PRICE) {
        const price = parseFloat(text);
        if (isNaN(price) || price < 0) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid price. Enter 0 or a positive number.`); return; }
        const productId = 'premium_1month';
        if (price === 0) {
          await db.set_product_price_override(productId, null, 'premium');
          await sendOrEdit(ctx, `{emoji:SUCCESS} 1-Month Premium price override removed.`, { reply_markup: get_admin_keyboard() });
        } else {
          await db.set_product_price_override(productId, price, 'premium');
          await sendOrEdit(ctx, `{emoji:SUCCESS} 1-Month Premium price set to ${price} ETB.`, { reply_markup: get_admin_keyboard() });
        }
        session.state = STATE_ADMIN_MAIN;
        return;
      }

      if (session.state === STATE_ADMIN_CLAUDE_PRICE) {
        const price = parseFloat(text);
        if (!Number.isFinite(price) || price < 0) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid price. Enter 0 or a positive number.`); return; }
        const planId = session.data.admin_claude_plan_id;
        if (!planId) { session.state = STATE_ADMIN_MAIN; await sendOrEdit(ctx, `{emoji:FAIL} No product selected. Open Claude API Prices again.`, { reply_markup: get_admin_keyboard() }); return; }
        if (price === 0) {
          await db.set_product_price_override(`qamify_${planId}`, null, "qamify");
          await sendOrEdit(ctx, `{emoji:SUCCESS} Claude API custom price removed (back to automatic pricing).`, { reply_markup: get_admin_keyboard() });
        } else {
          await db.set_product_price_override(`qamify_${planId}`, price, "qamify");
          await sendOrEdit(ctx, `{emoji:SUCCESS} Claude API price set to <b>${Math.floor(price)} ETB</b>.`, { reply_markup: get_admin_keyboard() });
        }
        session.state = STATE_ADMIN_MAIN;
        return;
      }

      if (session.state === STATE_ADMIN_QAMIFY_PRICE_INPUT) {
        const newPrice = parseFloat(text);
        if (!Number.isFinite(newPrice) || newPrice < 0) {
          await sendOrEdit(ctx, "{emoji:FAIL} Invalid price. Enter 0 or a positive ETB amount.");
          return;
        }
        const productId = session.data.admin_qamify_price_product_id;
        const key = session.data.admin_qamify_price_key;
        if (!productId || !key) {
          session.state = STATE_ADMIN_MAIN;
          await sendOrEdit(ctx, "{emoji:FAIL} Product price session expired.", { reply_markup: get_admin_keyboard() });
          return;
        }
        if (newPrice === 0) {
          await db.set_product_price_override(`qamify_${productId}`, null, "qamify");
          await sendOrEdit(ctx, "{emoji:SUCCESS} Product price override removed.", { reply_markup: get_admin_keyboard() });
        } else {
          await db.set_product_price_override(`qamify_${productId}`, newPrice, "qamify");
          await sendOrEdit(ctx, `{emoji:SUCCESS} ${QAMIFY_EXTRA_PRODUCTS[key]?.label || "Product"} price set to <b>${Math.floor(newPrice)} ETB</b>.`, { reply_markup: get_admin_keyboard() });
        }
        session.state = STATE_ADMIN_MAIN;
        return;
      }

      // Other admin states (markup, etc.)
      if (session.state === STATE_ADMIN_STARS_MARKUP) {
        const amount = parseFloat(text);
        if (isNaN(amount) || amount < 0) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid number. Please enter a valid ETB amount (>= 0).`); return; }
        appSettings.TELEGRAM_STARS_MARKUP = amount;
        await db.save_setting("TELEGRAM_STARS_MARKUP", amount, appSettings);
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, `{emoji:SUCCESS} Telegram Stars markup set to <b>${Math.floor(amount)} ETB</b>.`, { reply_markup: get_admin_keyboard() });
        catalog_service.clear_cache();
        await catalog_service.get_telegram_catalogue(true);
        return;
      }

      if (session.state === STATE_ADMIN_PREMIUM_MARKUP) {
        const amount = parseFloat(text);
        if (isNaN(amount) || amount < 0) { await sendOrEdit(ctx, `{emoji:FAIL} Invalid number. Please enter a valid ETB amount (>= 0).`); return; }
        appSettings.TELEGRAM_PREMIUM_MARKUP = amount;
        await db.save_setting("TELEGRAM_PREMIUM_MARKUP", amount, appSettings);
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, `{emoji:SUCCESS} Telegram Premium markup set to <b>${Math.floor(amount)} ETB</b>.`, { reply_markup: get_admin_keyboard() });
        catalog_service.clear_cache();
        await catalog_service.get_telegram_catalogue(true);
        return;
      }

      if (session.state === STATE_ADMIN_GLOBAL_MARKUP) {
        const amount = parseFloat(text);
        if (!Number.isFinite(amount) || amount < 0) { await sendOrEdit(ctx, "Invalid markup. Enter a number 0 or greater."); return; }
        appSettings.DEFAULT_MARKUP_PERCENT = amount;
        await db.save_setting("DEFAULT_MARKUP_PERCENT", amount, appSettings);
        catalog_service.clear_cache();
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, `{emoji:SUCCESS} Global Games Markup updated to <b>${amount}%</b>.`, { reply_markup: get_admin_keyboard() });
        return;
      }

      if (session.state === STATE_ADMIN_GAME_MARKUP) {
        const amount = parseFloat(text);
        if (!Number.isFinite(amount) || amount < 0) { await sendOrEdit(ctx, "Invalid markup. Enter a number 0 or greater."); return; }
        await db.set_game_markup(session.data.admin_game_code, amount);
        catalog_service.clear_cache();
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, `{emoji:SUCCESS} ${session.data.admin_game_name} markup set to <b>${amount}%</b>.`, { reply_markup: get_admin_keyboard() });
        return;
      }

      if (session.state === STATE_ADMIN_GAME_PRICE_INPUT) {
        const price = parseFloat(text);
        if (!Number.isFinite(price) || price < 0) { await sendOrEdit(ctx, "Invalid price. Enter 0 or a positive ETB amount."); return; }
        await db.set_game_product_price_override(
          session.data.admin_game_code,
          session.data.admin_game_price_product_id,
          price <= 0 ? null : price
        );
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, price <= 0 ? `{emoji:SUCCESS} Game package price override removed.` : `{emoji:SUCCESS} Game package price set to <b>${Math.floor(price)} ETB</b>.`, { reply_markup: get_admin_keyboard() });
        return;
      }

      if (session.state === STATE_ADMIN_SET_PRICE_INPUT) {
        const newPrice = parseFloat(text);
        if (isNaN(newPrice)) { await sendOrEdit(ctx, " Invalid number. Please enter a valid amount (e.g., 150)."); return; }
        const productId = session.data.admin_price_product_id;
        const ptype = session.data.admin_price_type || "stars";
        if (newPrice <= 0) {
          await db.set_product_price_override(productId, null, ptype);
          await sendOrEdit(ctx, " Price override removed for product.");
        } else {
          await db.set_product_price_override(productId, newPrice, ptype);
          await sendOrEdit(ctx, ` Price set to ${Math.floor(newPrice)} ETB for product.`);
        }
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, "Returning to admin panel.", { reply_markup: get_admin_keyboard() });
        catalog_service.clear_cache();
        await catalog_service.get_telegram_catalogue(true);
        return;
      }

      if (session.state === STATE_ADMIN_SEARCH_BY_ID) {
        const search_type = session.data.admin_search_type;
        let result_text = "";
        if (search_type === "order") {
          let order = null;
          if (/^\d+$/.test(text)) order = await db.get_order_by_numeric_id(parseInt(text, 10));
          if (!order) order = await db.get_order_by_id(text);
          if (order) {
            const uname = (await db.get_username(order.telegram_id)) || "Unknown";
            result_text =
              `{emoji:ORDERS} <b>Order Details</b>\n\n` +
              ` Order ID: <code>${order.order_id}</code>\n` +
              `{emoji:USER} User: <code>${order.telegram_id}</code> (@${uname})\n` +
              `{emoji:${productEmojiKey(order.game)}} Game: ${order.game}\n` +
              `{emoji:ORDERS} Package: ${order.package_name}\n` +
              `{emoji:MONEY} Charged: ${Math.floor(order.charged_price)} ETB\n` +
              `{emoji:STATUS} Status: ${order.status}\n` +
              `{emoji:CALENDAR} Created: ${order.created_at}`;
          } else result_text = `{emoji:FAIL} Order not found.`;
        } else if (search_type === "deposit") {
          let deposit = null;
          if (text.toUpperCase().startsWith("EX")) {
            const parsed = parse_formatted_id(text, "deposit");
            if (parsed) deposit = await db.get_deposit_by_id(parsed);
          }
          if (!deposit && /^\d+$/.test(text)) deposit = await db.get_deposit_by_id(text);
          if (deposit) {
            const uname = (await db.get_username(deposit.user_id)) || "Unknown";
            result_text =
              `{emoji:MONEY} <b>Deposit Details</b>\n\n` +
              ` Deposit ID: <code>${format_deposit_id(deposit.id)}</code>\n` +
              `{emoji:USER} User: <code>${deposit.user_id}</code> (@${uname})\n` +
              `{emoji:MONEY} Amount: ${Math.floor(deposit.amount)} ${deposit.currency}\n` +
              `{emoji:TELEBIRR} Method: ${deposit.method}\n` +
              `{emoji:SUCCESS} Status: ${deposit.status}\n` +
              `{emoji:CALENDAR} Created: ${deposit.created_at}\n` +
              `{emoji:INFO} Admin Note: ${deposit.admin_note || "N/A"}`;
          } else result_text = `{emoji:FAIL} Deposit not found.`;
        } else if (search_type === "withdrawal") {
          let withdrawal = await db.get_withdrawal_by_id(text);
          if (!withdrawal && text.toUpperCase().startsWith("EX")) {
            const parsed = parse_formatted_id(text, "withdrawal");
            if (parsed) withdrawal = await db.get_withdrawal_by_id(parsed);
          }
          if (!withdrawal && /^\d+$/.test(text)) {
            withdrawal = await db.get_withdrawal_by_id(text);
            if (!withdrawal) withdrawal = await db.get_withdrawal_by_id(`WTH-${text}`);
          }
          if (withdrawal && Object.keys(withdrawal).length) {
            const uname = (await db.get_username(withdrawal.user_id)) || "Unknown";
            result_text =
              `{emoji:MONEY} <b>Withdrawal Details</b>\n\n` +
              ` Withdrawal ID: <code>${format_withdrawal_id(withdrawal.id)}</code>\n` +
              `{emoji:USER} User: <code>${withdrawal.user_id}</code> (@${uname})\n` +
              `{emoji:MONEY} Amount: ${Math.floor(withdrawal.amount)} ${withdrawal.currency}\n` +
              `{emoji:TELEBIRR} Account: ${withdrawal.account}\n` +
              `{emoji:USER} Nickname: ${withdrawal.nickname}\n` +
              `{emoji:MONEY} Fee: ${Math.floor(withdrawal.fee || 0)} ETB\n` +
              `{emoji:SUCCESS} Status: ${withdrawal.status}\n` +
              `{emoji:CALENDAR} Created: ${withdrawal.created_at}\n` +
              `{emoji:INFO} Admin Note: ${withdrawal.admin_note || "N/A"}`;
          } else result_text = `{emoji:FAIL} Withdrawal not found.`;
        }
        session.state = STATE_ADMIN_MAIN;
        await sendOrEdit(ctx, result_text, { reply_markup: get_admin_keyboard() });
        return;
      }

      // ---- User states ----
      if (session.state === STATE_PROFILE_REDEEM) {
        if (!(await maintenance_check(ctx))) return;
        if (!(await check_channel_membership(ctx))) return;
        const result = await db.use_promo_code(text, userId);
        clearUserSession(userId);
        if (result === "success") {
          await sendOrEdit(ctx, `{emoji:SUCCESS} Promo code accepted! ETB added to your balance.`, { reply_markup: get_main_keyboard() });
        } else {
          await sendOrEdit(ctx, `{emoji:FAIL} ${result}`, { reply_markup: get_main_keyboard() });
        }
        return;
      }

      if (session.state === STATE_ENTER_UID) {
        if (!(await maintenance_check(ctx))) return;
        const flowType = session.data.flow_type || "telegram";
        let playerId = text.trim();
        if (!playerId || (flowType === "telegram" && !playerId.startsWith("@"))) {
          await sendOrEdit(
            ctx,
            flowType === "telegram" ? `{emoji:WARNING} Invalid username. Must start with @.` : `{emoji:WARNING} Please enter a valid player ID.`
          );
          return;
        }
        session.data.player_id = playerId;
        session.data.nickname = playerId;
        const gameCode = session.data.game_code || session.data.telegram_game_code || "Telegram";
        await sendOrEdit(ctx, flowType === "telegram" ? "Resolving Telegram username..." : "Verifying player ID...");
        let resolvedName = playerId.replace(/^@/, "");
        try {
          const check = await api_client.check_player_id(
            gameCode,
            playerId,
            session.data.server_id || null,
            session.data.charname || null,
          );
          let valid = false;
          if (check) {
            if (check.valid === false || check.valid === "invalid" || check.valid === "false" ||
              check.success === false || check.success === "false" || check.error) {
              valid = false;
            } else if (
              check.valid === true || check.valid === "valid" || check.valid === "true" ||
              check.success === true || check.success === "true" || check.success === "ok"
            ) {
              valid = true;
            } else if (check.name || check.nickname || check.username || check.player_name ||
              (check.user && check.user.name)) {
              valid = true;
            } else if (
              check.success === undefined && check.valid === undefined &&
              check.error === undefined && check.message === undefined &&
              Object.keys(check).length > 0
            ) {
              valid = true;
            }
          }
          if (!valid && flowType !== "gemini" && flowType !== "capcut" && flowType !== "telegram") {
            await sendOrEdit(ctx, `{emoji:FAIL} ${(check && check.message) || "Player ID could not be verified."}\n\nPlease enter a valid player ID.`);
            return;
          }
          if (typeof check === "string") {
            resolvedName = check;
          } else if (typeof check === "object" && check !== null) {
            // G2Bulk may return the resolved Telegram name at different nesting
            // levels (for example data.name, data.user.name, player_name, etc.).
            // Walk the complete response so the Order Summary uses the actual
            // name returned by G2Bulk instead of the entered username.
            const findReturnedName = (obj) => {
              if (!obj || typeof obj !== "object") return null;
              const preferredKeys = [
                "name", "nickname", "player_name", "playerName",
                "display_name", "displayName", "first_name", "firstName"
              ];
              for (const key of preferredKeys) {
                const value = obj[key];
                if (typeof value === "string" && value.trim()) return value.trim();
              }
              if (typeof obj.username === "string" && obj.username.trim()) {
                return obj.username.trim();
              }
              for (const value of Object.values(obj)) {
                if (value && typeof value === "object") {
                  const found = findReturnedName(value);
                  if (found) return found;
                }
              }
              return null;
            };

            const returnedName = findReturnedName(check);
            if (returnedName) {
              resolvedName = returnedName;
            } else {
              const isJustSuccess = Object.keys(check).every(k => ["success", "valid", "status", "code"].includes(k));
              if (isJustSuccess) resolvedName = "Verified";
              else resolvedName = playerId.replace(/^@/, "");
            }
          }
        } catch (e) {
          logger.error(`Player verification failed: ${e.message}`);
          if (flowType !== "gemini" && flowType !== "capcut" && flowType !== "telegram") {
            await sendOrEdit(ctx, `{emoji:FAIL} Player verification failed. Please try again.`);
            return;
          }
        }
        // Telegram Premium summary must always use the values selected before
        // username verification. The Name is the resolved value returned by G2Bulk.
        if (flowType === "telegram" && session.data.telegram_kind === "premium") {
          session.data.game_name = "Telegram Premium";
          session.data.service_name = "Telegram Premium";
          if (!session.data.package_display_name && session.data._premium_months) {
            const m = Number(session.data._premium_months);
            session.data.package_display_name = `${m} ${m === 1 ? "Month" : "Months"}`;
          }
          if (session.data.charged_price == null || Number.isNaN(Number(session.data.charged_price))) {
            const m = Number(session.data._premium_months || 0);
            session.data.charged_price = TELEGRAM_PREMIUM_PRICES[m] ?? 0;
          }
        }
        session.data.nickname = resolvedName;
        const safeName = String(resolvedName).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const summary =
          "━━━━━━━━━━━━━━━━━━━━━━\n" +
          `{emoji:ORDERS} <b>Order Summary</b>\n\n` +
          `{emoji:${getProductEmojiKey(session)}} <b>Product:</b> ${getProductLogName(session)}\n` +
          `{emoji:ORDERS} <b>Service:</b> ${session.data.service_name}\n` +
          `{emoji:USER} <b>Name:</b> ${safeName}\n` +
          `{emoji:USER} <b>Player ID:</b> ${playerId}\n` +
          (session.data.server_name ? `{emoji:GAME} <b>Region:</b> ${session.data.server_name}\n` : "") +
          `{emoji:MONEY} <b>Package:</b> ${session.data.package_display_name || session.data.package_name}\n` +
          `{emoji:MONEY} <b>Price:</b> ${Math.floor(session.data.charged_price)}ETB\n` +
          "━━━━━━━━━━━━━━━━━━━━━━";
        session.state = STATE_CONFIRM;
        await sendOrEdit(ctx, summary, { reply_markup: get_confirmation_keyboard() });
        return;
      }

      if (session.state === STATE_PAYMENT_TXN_ID || session.state === STATE_PAYMENT_CBE_SUFFIX) {
        const method = session.data.pay_method;
        const charged_price = session.data.charged_price || 0.0;
        let reference;
        let accountSuffix = null;
        if (session.state === STATE_PAYMENT_CBE_SUFFIX) {
          reference = String(session.data.cbe_reference || "").trim();
          accountSuffix = text.trim();
          if (!/^\d{8}$/.test(accountSuffix)) {
            await sendOrEdit(ctx, `{emoji:FAIL} Please enter exactly the last 8 digits of your CBE account number.`);
            return;
          }
        } else {
          reference = text.trim();
          if (!reference) { await sendOrEdit(ctx, `{emoji:FAIL} Please enter a valid transaction ID.`); return; }
        }
        if (await db.is_transaction_used(reference)) {
          await sendOrEdit(ctx, `{emoji:FAIL} This reference has already been used.`, { reply_markup: get_main_keyboard() });
          clearUserSession(userId);
          return;
        }
        const pendingPayment = {
          reference,
          user_id: userId,
          product: session.data.game_name || session.data.service_name || "Product",
          package_name: session.data.package_display_name || session.data.package_name || "",
          amount: charged_price,
          method
        };
        try {
          // The order was already created as pending while waiting for the reference.
          // Now attach the reference instead of creating a duplicate order.
          const pendingOrderId = session.data.pending_order_id;
          if (pendingOrderId) {
            await db.update_order(pendingOrderId, {
              reference,
              payment_method: method,
              payment_stage: "reference_submitted"
            });
          } else {
            session.data.pending_order_id = await db.create_order(
              userId,
              pendingPayment.product,
              pendingPayment.package_name,
              Number(session.data.api_price || 0),
              Number(charged_price || 0),
              "pending_payment",
              reference
            );
          }
          await db.create_pending_payment(pendingPayment);
          const maskLogUserId = (value) => {
            const id = String(value || "");
            if (id.length <= 6) return id;
            return `${id.slice(0, 3)}****${id.slice(-3)}`;
          };
          const maskLogOrderCode = (value) => {
            const code = String(value || "");
            if (code.length <= 5) return code;
            return `${code.slice(0, 3)}***${code.slice(-2)}`;
          };
          const logProductName = pendingPayment.package_name || pendingPayment.product || "Product";
          const logOrderCode = pendingOrderId || reference || "";
          await report_event(bot,
            `{emoji:PENDING_PAYMENT} <b>New Pending Order!</b>\n\n` +
            `{emoji:${getProductEmojiKey(session)}} <b>Product:</b> ${logProductName}\n\n` +
            `       {emoji:USER} <b>By:</b> <code>${maskLogUserId(userId)}</code>\n` +
            `       {emoji:ORDERS} <b>Order Code:</b> <code>${maskLogOrderCode(logOrderCode)}</code>\n` +
            `       {emoji:MONEY} <b>Total:</b> ${Number(charged_price || 0).toFixed(2)} ETB\n\n` +
            `{emoji:STATUS} <b>Status:</b> Pending Payment`
          );
        } catch (e) { logger.warn(`Could not create pending payment: ${e.message}`); }
        await sendOrEdit(ctx, `{emoji:PENDING_PAYMENT} Submitting receipt to Tikur Pay and checking the official payment status...`);
        try {
          const paymentNumber = session.data.tikur_payment_number;
          if (!paymentNumber) throw new Error("Tikur Pay payment number is missing. Please create a new checkout.");
          const receipt = await verifyTikurPayTransfer(paymentNumber, reference, ["telebirr", "cbe"].includes(method) ? method : "");
          // Always fetch the authoritative checkout status after receipt verification.
          const statusBody = await getTikurPayCheckoutStatus(paymentNumber);
          const paymentStatus = normalizeTikurPayStatus(statusBody);
          const orderId = session.data.pending_order_id;
          if (paymentStatus === "completed") {
            const verifiedAmount = Number(statusBody.amount ?? statusBody.data?.amount ?? receipt.amount ?? charged_price);
            if (!Number.isFinite(verifiedAmount) || verifiedAmount < charged_price) {
              await db.update_order(orderId, { status: "rejected", payment_stage: "payment_rejected", tikur_pay_status: "amount_mismatch", payment_error: "Verified amount is below order total." });
              await sendOrEdit(ctx, `{emoji:FAIL} <b>Order rejected.</b> The verified payment amount does not cover this order.`, { reply_markup: get_main_keyboard() });
              clearUserSession(userId);
              return;
            }
            await db.update_order(orderId, {
              reference, status: "processing", payment_stage: "payment_completed", tikur_pay_status: "completed",
              verified_amount: verifiedAmount, verified_at: new Date().toISOString(),
              tikur_pay_bank: statusBody.bank || statusBody.bankName || statusBody.data?.bank || statusBody.data?.bankName || receipt.bankName || receipt.bank || null,
              tikur_pay_payer: statusBody.payer || statusBody.payerName || statusBody.data?.payer || statusBody.data?.payerName || receipt.payerName || receipt.senderName || null,
              tikur_pay_verification_id: statusBody.verification_id || statusBody.verificationId || statusBody.data?.verification_id || statusBody.data?.verificationId || receipt.verificationId || reference,
              tikur_pay_verified_at: statusBody.verified_at || statusBody.verifiedAt || statusBody.data?.verified_at || statusBody.data?.verifiedAt || receipt.verified_at || receipt.date || new Date().toISOString(),
              tikur_pay_payment_number: statusBody.payment_number || statusBody.paymentNumber || paymentNumber
            });
            await db.record_transaction_use(reference, userId, verifiedAmount, { payment_number: paymentNumber, payment_provider: "Tikur Pay" });
            await sendOrEdit(ctx, `{emoji:SUCCESS} <b>Payment completed!</b> Tikur Pay confirmed your payment. Your order is being processed.`);
            await place_order_flow(ctx, session, db, api_client, bot, "tikur_pay", reference, verifiedAmount);
            return;
          }
          if (paymentStatus === "rejected") {
            const rawStatus = String(statusBody.status ?? statusBody.data?.status ?? "rejected").toLowerCase();
            await db.update_order(orderId, { reference, status: "rejected", payment_stage: "payment_rejected", tikur_pay_status: rawStatus, payment_error: `Tikur Pay status: ${rawStatus}` });
            try { await db.update_pending_payment(reference, "rejected", { error: `Tikur Pay status: ${rawStatus}` }); } catch (_) {}
            await sendOrEdit(ctx, `{emoji:FAIL} <b>Order rejected.</b> Tikur Pay status: <b>${rawStatus}</b>. Please create a new order if you still want to purchase.`, { reply_markup: get_main_keyboard() });
            clearUserSession(userId);
            return;
          }
          await db.update_order(orderId, { reference, status: "pending_payment", payment_stage: "awaiting_payment", tikur_pay_status: "pending" });
          await sendOrEdit(ctx, `{emoji:CLOCK} Tikur Pay has not confirmed this payment yet. Your order remains pending. Use Check Payment Status to check again.`, { reply_markup: { inline_keyboard: [[{ text: "Check Payment Status", callback_data: "tikur_check_status" }], [{ text: "Cancel", callback_data: "order_cancel" }]] } });
          return;
        } catch (e) {
          logger.error(`[TIKUR PAY VERIFY/STATUS] ${e.message}`);
          await db.update_order(session.data.pending_order_id, { status: "pending_payment", payment_stage: "verification_error", payment_error: e.message });
          await sendOrEdit(ctx, `{emoji:FAIL} Tikur Pay could not verify this receipt yet: ${String(e.message).replace(/</g, "&lt;")}\n\nYour order remains pending; no delivery has been triggered. Try Check Payment Status again.`, { reply_markup: { inline_keyboard: [[{ text: "Check Payment Status", callback_data: "tikur_check_status" }], [{ text: "Cancel", callback_data: "order_cancel" }]] } });
          return;
        }
      }

      if (session.state === STATE_DEPOSIT_AMOUNT) {
        const amount = parseFloat(text);
        if (isNaN(amount) || amount < MIN_DEPOSIT_BIRR) {
          await sendOrEdit(ctx, `{emoji:FAIL} Minimum deposit is ${MIN_DEPOSIT_BIRR} ETB.`);
          return;
        }
        if (amount > appSettings.MAX_DEPOSIT_LIMIT) {
          await sendOrEdit(ctx, `{emoji:FAIL} Maximum deposit is ${appSettings.MAX_DEPOSIT_LIMIT} ETB.`);
          return;
        }
        session.data.intended_amount = amount;
        const method = session.data.dep_method || "telebirr";
        const methodInfo = PAYMENT_METHODS[method];
        let caption;
        if (method === "telebirr") {
          caption =
            `{emoji:TELEBIRR} <b>Send ${Math.floor(amount)} ETB to:</b>\n` +
            `Name: <b>${methodInfo.name}</b>\n` +
            `Number: <code>${methodInfo.account}</code>\n\n` +
            "After the payment, reply with the <b>Transaction ID</b>.\n" +
            "Example: <code>DG56K96NIK</code>";
        } else if (method === "cbe") {
          caption =
            `{emoji:CBE} <b>Send ${Math.floor(amount)} ETB to:</b>\n` +
            `Name: <b>${methodInfo.name}</b>\n` +
            `Account: <code>${methodInfo.account}</code>\n\n` +
            "After the payment, reply with the <b>Transaction ID</b>.\n" +
            "If you have a link that looks like https://mbreceipt.cbe.com.et/... paste the link and send your last 8 digits of your CBE account.";
          caption =
            `{emoji:${method.toUpperCase()}} <b>Send ${Math.floor(amount)} ETB to:</b>\n` +
            `Name: <b>${methodInfo.name}</b>\n` +
            `Account: <code>${methodInfo.account}</code>\n\n` +
            "After the payment, reply with the <b>Transaction ID</b>.\n" +
            "Your deposit will be manually confirmed by admin.";
        }
        const image_to_send = IMG_TRANSACTION_ID;
        session.state = STATE_DEPOSIT_TRANSACTION_ID;
        const cancel_kb = { inline_keyboard: [[{ text: `{emoji:CANCEL} Cancel`, callback_data: "cancel_action", style: "danger" }]] };
        await clear_last_photo(ctx, session);
        await sendOrEditPhoto(ctx, image_to_send, caption, { reply_markup: cancel_kb });
        return;
      }

      if (session.state === STATE_DEPOSIT_TRANSACTION_ID || session.state === STATE_DEPOSIT_CBE_SUFFIX) {
        const method = session.data.dep_method || "telebirr";
        let reference;
        let accountSuffix = null;
        if (session.state === STATE_DEPOSIT_CBE_SUFFIX) {
          reference = String(session.data.cbe_reference || "").trim();
          accountSuffix = text.trim();
          if (!/^\d{8}$/.test(accountSuffix)) {
            await sendOrEdit(ctx, `{emoji:FAIL} Please enter exactly the last 8 digits of your CBE account number.`);
            return;
          }
        } else {
          reference = text.trim();
          if (!reference) { await sendOrEdit(ctx, `{emoji:FAIL} Please enter a valid transaction ID.`); return; }
          if (method === "cbe") {
            session.data.cbe_reference = reference;
            session.state = STATE_DEPOSIT_CBE_SUFFIX;
            await sendOrEdit(ctx, `{emoji:CBE} <b>CBE account verification</b>\n\nIf you have a link that looks like https://mbreceipt.cbe.com.et/... paste the link and send your last 8 digits of your CBE account.`, { reply_markup: { inline_keyboard: [[{ text: `{emoji:CANCEL} Cancel`, callback_data: "cancel_action", style: "danger" }]] } });
            return;
          }
        }
        if (await db.is_transaction_used(reference)) {
          await sendOrEdit(ctx, `{emoji:FAIL} This reference has already been used.`);
          clearUserSession(userId);
          return;
        }
        await sendOrEdit(ctx, `{emoji:PENDING_PAYMENT} Verifying your payment...`);
        const intended = session.data.intended_amount;
        let result;
        if (["telebirr", "cbe"].includes(method)) {
          result = await verify_payment(reference, method, intended, { exactAmount: true, ...(method === "cbe" ? { accountSuffix } : {}) });
        } else {
          result = { success: true, data: { amount: intended } };
        }
        if (result && result.success) {
          const amount = result.data.amount || intended;
          if (amount < MIN_DEPOSIT_BIRR) {
            await sendOrEdit(ctx, `{emoji:FAIL} Amount too low.`, { reply_markup: get_main_keyboard() });
            clearUserSession(userId);
            return;
          }
          const deposit_id = await db.create_deposit(userId, method, amount, "ETB", reference);
          if (["telebirr", "cbe"].includes(method)) {
            await db.approve_deposit(deposit_id, `Auto-approved Ref: ${reference}`);
          } else {
            for (const admin_id of ADMIN_CHAT_IDS) {
              try {
                await bot.telegram.sendMessage(
                  admin_id,
                  `{emoji:MONEY} <b>New Deposit (Manual)</b>\n` +
                  `👤 User: <a href="tg://user?id=${userId}">${ctx.from.first_name || "User"}</a> (ID: <code>${userId}</code>)\n` +
                  `{emoji:MONEY} Amount: <b>${Math.floor(amount)} ETB</b>\n` +
                  ` Method: ${method}\n Ref: <code>${reference}</code>\n` +
                  `📅 ${new Date().toISOString().replace("T", " ").slice(0, 19)} UTC`,
                  { parse_mode: "HTML" }
                );
              } catch (_) {}
            }
            await sendOrEdit(ctx, `{emoji:INFO} Deposit request submitted for manual review. You will be notified once approved.`, { reply_markup: get_main_keyboard() });
          }
          await db.record_transaction_use(reference, userId, amount);
          delete verify_attempts[userId];
          if (["telebirr", "cbe"].includes(method)) {
            await sendOrEdit(ctx, `{emoji:SUCCESS} Payment verified! <b>${Math.floor(amount)} ETB</b> added.`);
          }
          clearUserSession(userId);
          return;
        } else {
          if (result && result.payment_too_old) {
            delete verify_attempts[userId];
            clearUserSession(userId);
            await sendOrEdit(ctx, `{emoji:FAIL} <b>Payment rejected.</b>\n\nThe payment is older than 15 minutes. Please make a new payment and submit a new transaction reference.`, { reply_markup: get_main_keyboard() });
            return;
          }
          if (result && result.server_error) {
            const apiErrorMsg = result.error ? `\n<b>Reason:</b> ${result.error}` : "";

            // If automatic verification is unavailable, create a pending deposit
            // and send it to admins for manual approval. The admin can then
            // approve/decline it using the existing deposit workflow.
            try {
              const pendingDeposit = await db.create_deposit(
                userId,
                method,
                intended,
                "ETB",
                reference
              );

              for (const admin_id of ADMIN_CHAT_IDS) {
                try {
                  await bot.telegram.sendMessage(
                    admin_id,
                    `💰 <b>Manual Deposit Approval Required</b>\n` +
                    `👤 User: <a href="tg://user?id=${userId}">${ctx.from.first_name || "User"}</a> (ID: <code>${userId}</code>)\n` +
                    `💰 Amount: <b>${Math.floor(intended)} ETB</b>\n` +
                    ` Method: ${method}\n` +
                    ` Ref: <code>${reference}</code>\n` +
                    `⚠️ Automatic verification failed because the verification API returned a server error (502).\n` +
                    `📅 ${new Date().toISOString().replace("T", " ").slice(0, 19)} UTC`,
                    {
                      parse_mode: "HTML",
                      reply_markup: { inline_keyboard: [
                        [
                          { text: "✅ Approve", callback_data: `admin_approve_dep:${pendingDeposit}` },
                          { text: "❌ Decline", callback_data: `admin_decline_dep:${pendingDeposit}` }
                        ]
                      ] }
                    }
                  );
                } catch (adminErr) {
                  logger.error(`[DEPOSIT] Failed to send manual approval to admin ${admin_id}: ${adminErr.message}`);
                }
              }

              clearUserSession(userId);
              delete verify_attempts[userId];
              await sendOrEdit(ctx, `{emoji:WARNING} The payment API is currently down.${apiErrorMsg}\n\n<b>Your deposit has been sent for manual approval.</b> You will be notified after an admin reviews it.`, {
                reply_markup: get_main_keyboard()
              });
            } catch (manualErr) {
              logger.error(`[DEPOSIT] Failed to create manual deposit after verification API failure | user=${userId} | reference=${reference} | error=${manualErr.stack || manualErr.message}`);
              await sendOrEdit(ctx, `{emoji:WARNING} The payment API is currently down.${apiErrorMsg}\n\nPlease try again in a few minutes.`, {
                reply_markup: { inline_keyboard: [[{ text: `{emoji:CANCEL} Cancel`, callback_data: "cancel_action" }]] }
              });
            }
            return;
          }
          const attempts = (verify_attempts[userId] || 0) + 1;
          verify_attempts[userId] = attempts;
          const apiErrorMsg = result && result.error ? `\n<b>Reason:</b> ${result.error}` : "";
          if (attempts >= 3) {
            delete verify_attempts[userId];
            clearUserSession(userId);
            await sendOrEdit(ctx, `{emoji:FAIL} Could not verify automatically after 3 tries.${apiErrorMsg}\nPlease double‑check the reference and try again later, or contact support.`, { reply_markup: get_main_keyboard() });
          } else {
            await sendOrEdit(ctx, `{emoji:FAIL} Verification failed.${apiErrorMsg}\n\n${3 - attempts} tries left. Re‑enter the reference.`, {
              reply_markup: { inline_keyboard: [[{ text: `{emoji:CANCEL} Cancel`, callback_data: "cancel_action" }]] }
            });
          }
          return;
        }
      }

      // Cancel if no state
      if (text.toLowerCase() === "cancel" || text.toLowerCase() === "❌ cancel") {
        clearUserSession(userId);
        await sendMainMenu(ctx, db);
        return;
      }

    } catch (err) {
      logger.error("CRASH IN MESSAGE HANDLER: " + err.stack);
      try { await ctx.reply(" An internal error occurred. Please try again."); } catch (e) {}
    }
  });

  // Skill installation (run manually in your project terminal):
// curl -sL https://tikurpays.et/mcp.js | node - install-skill

// ---- Launch ----
  // Telegram command menu: all main-menu buttons except Bot Logs and Channel.
  await bot.telegram.setMyCommands([
    { command: "start", description: "Open YABTOPUP main menu" },
    { command: "shop", description: "Open Shop" },
    { command: "profile", description: "View My Profile" },
    { command: "orders", description: "View My Orders" },
    { command: "support", description: "Contact support / admin" },
    { command: "pending", description: "View Pending Payments" },
    { command: "terms", description: "View YABTOPUP Rules & Terms" },
    { command: "cancel", description: "Cancel current action" }
  ]).catch(e => logger.warn(`Could not set bot commands: ${e.message}`));

  // ---- Render webhook launch ----
  // Render requires an HTTP server. Telegram sends updates to this endpoint.
  const PORT = Number(process.env.PORT || 10000);
  const WEBHOOK_PATH = process.env.TELEGRAM_WEBHOOK_PATH || "/telegram/webhook";
  const externalUrl = String(
    process.env.RENDER_EXTERNAL_URL ||
    (process.env.RENDER_EXTERNAL_HOSTNAME ? `https://${process.env.RENDER_EXTERNAL_HOSTNAME}` : "") ||
    process.env.WEBHOOK_URL ||
    ""
  ).replace(/\/$/, "");

  if (!externalUrl) {
    throw new Error("Missing RENDER_EXTERNAL_URL, RENDER_EXTERNAL_HOSTNAME, or WEBHOOK_URL for webhook setup.");
  }

  const webhookUrl = `${externalUrl}${WEBHOOK_PATH}`;
  const webhookHandler = bot.webhookCallback(WEBHOOK_PATH);

  const server = http.createServer((req, res) => {
    if (req.method === "GET" && (req.url === "/" || req.url === "/health")) {
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("YABTOPUP bot is running.");
      return;
    }

    if (req.method === "POST" && req.url === WEBHOOK_PATH) {
      Promise.resolve(webhookHandler(req, res)).catch((err) => {
        logger.error(`[WEBHOOK HANDLER ERROR] ${err?.stack || err?.message || err}`);
        if (!res.headersSent) {
          res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("Webhook processing failed");
        }
      });
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(PORT, "0.0.0.0", resolve);
  });

  await bot.telegram.deleteWebhook({ drop_pending_updates: false }).catch(() => {});
  // Explicitly subscribe to both messages (commands) and inline-button callbacks.
  // If allowed_updates is omitted, Telegram may retain an older setting that excludes callbacks.
  await bot.telegram.setWebhook(webhookUrl, {
    drop_pending_updates: false,
    allowed_updates: ["message", "callback_query"]
  });

  const webhookInfo = await bot.telegram.getWebhookInfo();
  logger.info(`Telegram webhook configured url=${webhookInfo.url} allowed_updates=${JSON.stringify(webhookInfo.allowed_updates || [])} pending_update_count=${webhookInfo.pending_update_count || 0}`);
  logger.info(`Telegram bot started in webhook mode at ${webhookUrl}`);
  // Remove unpaid pending orders after 10 minutes. Run every minute so cleanup is automatic.
  const pendingCleanupInterval = setInterval(async () => {
    try {
      const removed = await db.cleanup_expired_pending_payment_orders();
      if (removed) logger.info(`Automatically deleted ${removed} expired pending payment order${removed === 1 ? '' : 's'}.`);
    } catch (e) {
      logger.warn(`Pending payment cleanup failed: ${e.message}`);
    }
  }, 60 * 1000);
  pendingCleanupInterval.unref?.();

  const shutdown = async () => {
    logger.info("Shutting down...");
    clearInterval(pendingCleanupInterval);
    setTimeout(() => process.exit(0), 1000).unref();
    try { await bot.telegram.deleteWebhook({ drop_pending_updates: false }); } catch (e) {}
    try { server.close(); } catch (e) {}
    try { bot.stop(); } catch (e) {}
    process.exit(0);
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

// ---- Start ----
if (require.main === module) {
  main().catch((err) => {
    logger.error(`Fatal crash: ${err.message}`, err);
    process.exit(1);
  });
}
