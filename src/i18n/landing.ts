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
  nav: { label: "Main", home: "Leverage home", signIn: "Sign in", cta: "Get early access" },
  hero: {
    badge: "In development · early access is open",
    title: "Your business is leaking profit.",
    titleAccent: "Leverage finds it.",
    lead: "One view of your sales, ads, stock and finance that shows where money is lost, and how much you can get back.",
    cta: "Get early access",
    secondary: "See how it works",
    note: "Two weeks free for selected companies.",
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
  opps: {
    title: "Clear opportunities, priced in dollars.",
    introBefore: "Three findings from our example business, worth ",
    introAfter: " a month together.",
    perMonth: "/mo",
    items: [
      {
        title: "Rebalance Meta Ads spend",
        problem: "Part of the ad budget goes to campaigns whose orders mostly come back as returns.",
      },
      {
        title: "Free cash from overstock and stop stockouts",
        problem: "Cash sits in slow sellers on the shelf while best sellers keep running out.",
      },
      {
        title: "Make small orders pay their way",
        problem: `Orders under ${usd(25)} cost more to pick, pack and ship than they bring in.`,
      },
    ],
  },
  trust: {
    title: "AI never invents numbers.",
    body: "Plain calculations do the math. AI only explains it.",
    items: ["Every figure comes from your own data", "Each number in the text is checked against the math", "Estimates and verified results never mix"],
  },
  access: {
    title: "Get early access",
    body: "Leverage is still in development. We are opening it to a small group of online businesses first.",
    points: ["Two weeks free for selected companies", "A short call to see if it fits your business", "Your feedback shapes what we build next"],
    emailLead: "Prefer email?",
    form: {
      name: "Full name",
      email: "Work email",
      company: "Business name",
      website: "Store website",
      phone: "Phone",
      optional: "optional",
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
  nav: { label: "ראשי", home: "Leverage – דף הבית", signIn: "כניסה", cta: "לגישה מוקדמת" },
  hero: {
    badge: "בפיתוח · ההרשמה לגישה מוקדמת פתוחה",
    title: "הרווח של העסק שלך דולף.",
    titleAccent: "Leverage מוצא איפה.",
    lead: "מבט אחד על המכירות, הפרסום, המלאי והכספים, שמראה איפה הולך כסף לאיבוד וכמה אפשר להחזיר.",
    cta: "לגישה מוקדמת",
    secondary: "איך זה עובד",
    note: "שבועיים בחינם לחברות נבחרות.",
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
  opps: {
    title: "הזדמנויות ברורות, עם סכום בשקלים.",
    introBefore: "שלוש תובנות מהעסק לדוגמה, ששוות יחד ",
    introAfter: " בחודש.",
    perMonth: " לחודש",
    items: [
      {
        title: "לאזן מחדש את התקציב ב־Meta Ads",
        problem: "חלק מתקציב הפרסום הולך לקמפיינים שרוב ההזמנות מהם חוזרות.",
      },
      {
        title: "לשחרר כסף ממלאי עודף ולהפסיק חוסרים",
        problem: "כסף תקוע במוצרים שזזים לאט על המדף, בזמן שהלהיטים שוב ושוב אוזלים.",
      },
      {
        title: "לגרום להזמנות קטנות להשתלם",
        problem: `ליקוט, אריזה ומשלוח של הזמנות מתחת ל־${ils(25)} עולים יותר ממה שהן מכניסות.`,
      },
    ],
  },
  trust: {
    title: "ה־AI אף פעם לא ממציא מספרים.",
    body: "את החישובים עושות נוסחאות פשוטות. ה־AI רק מסביר.",
    items: ["כל מספר מגיע מהנתונים שלך", "כל מספר בטקסט נבדק מול החישוב", "הערכות ותוצאות מאומתות לא מתערבבות"],
  },
  access: {
    title: "הרשמה לגישה מוקדמת",
    body: "Leverage עדיין בפיתוח. אנחנו פותחים אותה קודם לקבוצה קטנה של עסקים שמוכרים אונליין.",
    points: ["שבועיים בחינם לחברות נבחרות", "שיחה קצרה כדי לראות אם זה מתאים לעסק שלך", "המשוב שלך קובע מה נבנה בהמשך"],
    emailLead: "מעדיפים מייל?",
    form: {
      name: "שם מלא",
      email: "אימייל בעבודה",
      company: "שם העסק",
      website: "אתר החנות",
      phone: "טלפון",
      optional: "לא חובה",
      submit: "לבקש גישה מוקדמת",
      sending: "שולחים…",
      privacy: "הפרטים משמשים רק כדי ליצור איתך קשר בנוגע ל־Leverage.",
      doneTitle: "תודה, הבקשה התקבלה.",
      doneBody: "ניצור קשר בקרוב כדי לתאם שיחה קצרה.",
    },
  },
};

export const landing = { en, he };
