/** Landing page text. `he` must match the shape of `en`. */

/** Example-business money: whole units with the currency symbol, "−" for negatives, optional "+". */
const moneyIn = (cur: string) => (n: number, plus = false) =>
  (n < 0 ? "−" : plus ? "+" : "") + cur + Math.abs(n).toLocaleString("en-US");
const usd = moneyIn("$");
const ils = moneyIn("₪");

const en = {
  cur: "$",
  money: usd,
  arrow: "→",
  nav: { label: "Main", home: "Leverage home", cta: "Get early access" },
  hero: {
    title: "Your business is leaking profit.",
    titleAccent: "Leverage finds it.",
    lead: "One view of your sales, ads, stock and finance that shows where money is lost, and how much you can get back.",
    cta: "Get early access",
    secondary: "See how it works",
    note: "Two weeks free for selected companies.",
    video: "A short video about Leverage",
  },
  preview: {
    business: "Example business",
    context: "Online store · last 30 days",
    simulated: "Simulated",
    revenue: "Monthly revenue",
    profit: "Operating profit",
    margin: "Profit margin",
    recoverable: "Recoverable each month",
    bridgeTitle: "Profit bridge",
    bridgeCaption: "Monthly operating profit, today → possible",
    bars: {
      today: "Profit today",
      ads: "Ad budget",
      inventory: "Inventory",
      smallOrders: "Small orders",
      potential: "Potential",
    },
  },
  how: {
    title: "How it works",
    steps: [
      { title: "Connect", body: "Your sales, ads, stock and finance files. No setup project." },
      { title: "See", body: "Clear opportunities, each with what it is worth per month." },
      { title: "Verify", body: "Act on one, then see what it really earned." },
    ],
  },
  why: {
    title: "Each system looks fine.",
    titleAccent: "Together, they don’t.",
    body: "Losses hide in the gaps between your systems. Leverage joins them up.",
    silos: {
      sales: { name: "Sales", note: "Shopify, POS" },
      marketing: { name: "Marketing", note: "Meta, Google Ads" },
      inventory: { name: "Inventory", note: "Stock sheets" },
      finance: { name: "Finance", note: "Accounting, bank" },
    },
    hub: "One view",
    hubNote: "True profit per order",
  },
  trust: {
    title: "Leverage never invents numbers.",
    body: "Plain calculations do the math. AI only explains it.",
    items: ["Every figure comes from your own data", "Each number in the text is checked against the math", "Estimates and verified results never mix"],
  },
  access: {
    title: "Get early access",
    body: "Leverage is still in development. We are opening it to a small group of online businesses first.",
    points: ["Two weeks free for selected companies", "A short call to see if it fits your business", "Your feedback shapes what we build next"],
    emailLead: "Prefer email?",
    form: {
      email: "Email",
      phone: "Phone",
      submit: "Request early access",
      sending: "Sending…",
      privacy: "We use your details only to contact you about Leverage.",
      doneTitle: "Thank you. We got your request.",
      doneBody: "We will be in touch soon to set up a short call.",
    },
  },
};

const he: typeof en = {
  cur: "₪",
  money: ils,
  arrow: "←",
  nav: { label: "ראשי", home: "Leverage – דף הבית", cta: "לגישה מוקדמת" },
  hero: {
    title: "הרווח של העסק שלך דולף.",
    titleAccent: "Leverage מוצא איפה.",
    lead: "מבט אחד על המכירות, הפרסום, המלאי והכספים, שמראה איפה הולך כסף לאיבוד וכמה אפשר להחזיר.",
    cta: "לגישה מוקדמת",
    secondary: "איך זה עובד",
    note: "שבועיים בחינם לחברות נבחרות.",
    video: "סרטון קצר על Leverage",
  },
  preview: {
    business: "עסק לדוגמה",
    context: "חנות אונליין · 30 הימים האחרונים",
    simulated: "נתוני הדגמה",
    revenue: "הכנסות בחודש",
    profit: "רווח תפעולי",
    margin: "שיעור רווח",
    recoverable: "אפשר להחזיר בכל חודש",
    bridgeTitle: "גשר הרווח",
    bridgeCaption: "רווח תפעולי חודשי, מהיום ← לפוטנציאל",
    bars: {
      today: "רווח היום",
      ads: "תקציב פרסום",
      inventory: "מלאי",
      smallOrders: "הזמנות קטנות",
      potential: "פוטנציאל",
    },
  },
  how: {
    title: "איך זה עובד",
    steps: [
      { title: "מתחברים", body: "קובצי המכירות, הפרסום, המלאי והכספים. בלי פרויקט הטמעה." },
      { title: "רואים", body: "הזדמנויות ברורות, ולכל אחת כמה היא שווה בחודש." },
      { title: "מוודאים", body: "מיישמים אחת, ורואים כמה היא הרוויחה בפועל." },
    ],
  },
  why: {
    title: "כל מערכת נראית בסדר.",
    titleAccent: "ביחד\u00a0– ממש\u00a0לא.",
    body: "ההפסדים מסתתרים בפערים בין המערכות. Leverage מחבר ביניהן.",
    silos: {
      sales: { name: "מכירות", note: "Shopify, קופה" },
      marketing: { name: "שיווק", note: "Meta, Google Ads" },
      inventory: { name: "מלאי", note: "גיליונות מלאי" },
      finance: { name: "כספים", note: "הנהלת חשבונות, בנק" },
    },
    hub: "תמונה אחת",
    hubNote: "הרווח האמיתי בכל הזמנה",
  },
  trust: {
    title: "Leverage אף פעם לא ממציא מספרים.",
    body: "את החישובים עושות נוסחאות פשוטות. ה־AI רק מסביר.",
    items: ["כל מספר מגיע מהנתונים שלך", "כל מספר בטקסט נבדק מול החישוב", "הערכות ותוצאות מאומתות לא מתערבבות"],
  },
  access: {
    title: "הרשמה לגישה מוקדמת",
    body: "Leverage עדיין בפיתוח. אנחנו פותחים אותה קודם לקבוצה קטנה של עסקים שמוכרים אונליין.",
    points: ["שבועיים בחינם לחברות נבחרות", "שיחה קצרה כדי לראות אם זה מתאים לעסק שלך", "המשוב שלך קובע מה נבנה בהמשך"],
    emailLead: "מעדיפים מייל?",
    form: {
      email: "אימייל",
      phone: "טלפון",
      submit: "לבקש גישה מוקדמת",
      sending: "שולחים…",
      privacy: "הפרטים משמשים רק כדי ליצור איתך קשר בנוגע ל־Leverage.",
      doneTitle: "תודה, הבקשה התקבלה.",
      doneBody: "ניצור קשר בקרוב כדי לתאם שיחה קצרה.",
    },
  },
};

export const landing = { en, he };
