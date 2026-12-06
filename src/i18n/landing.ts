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
  nav: {
    label: "Main",
    home: "Leverage home",
    how: "How it works",
    why: "Why",
    trust: "Trust",
    signIn: "Sign in",
    start: "Start free",
  },
  hero: {
    title: "Your business is leaking profit.",
    titleAccent: "Leverage finds it.",
    lead: "See where to grow, keep customers and stop losing money, in one simple view.",
    cta: "Find my hidden profit",
    secondary: "See how it works",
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
    eyebrow: "How it works",
    title: "From scattered files to money back, in four steps.",
    steps: [
      { title: "Connect", body: "Demo data, CSV or Excel files, or Gmail." },
      { title: "Analyze", body: "Sales, ads, stock and finance, side by side." },
      { title: "Act", body: "Accept a fix and follow the steps." },
      { title: "Verify", body: "See what each change really earned." },
    ],
  },
  why: {
    eyebrow: "Why losses stay hidden",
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
    insight: {
      eyebrow: "Example insight",
      title: "The ad channel with a 4x return that actually loses money.",
      more: "More details",
      body: `On the ad dashboard, every ${usd(1)} brings ${usd(4)} in sales. But many orders come back, and products cost money to make and ship. Put side by side, the channel loses money.`,
      rows: ["Sales from ads (4.0x ROAS)", "Returned orders", "Product and shipping cost", "Ad spend"],
      total: "Real result each month",
    },
  },
  opps: {
    eyebrow: "What you get",
    title: "Clear opportunities, priced in dollars.",
    introBefore: "Three findings from our example business, worth ",
    introAfter: " a month together.",
    estimated: "Estimated gain",
    perMonth: "/mo",
    risk: { low: "Low risk", medium: "Medium risk" },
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
    eyebrow: "Trust",
    title: "AI never invents numbers.",
    body: "Plain calculations do the math. AI only explains it.",
    quote: ["“Moving ", " from your weakest campaign to your best one should add about ", " profit a month.”"],
    check: "2 of 2 numbers match the calculation",
    items: [
      {
        title: "Every figure is calculated",
        body: "Every number traces back to your own data.",
      },
      {
        title: "AI writes words, not numbers",
        body: "Each number in the text is checked against the math.",
      },
      {
        title: "Demo data is labelled",
        body: "Sample data is always marked “Simulated”.",
      },
      {
        title: "Estimates stay estimates",
        body: "Expected and verified gains never mix.",
      },
    ],
  },
  cta: {
    title: "Find out how much profit you could keep.",
    body: "Start with demo data. It takes a minute.",
  },
};

const he: typeof en = {
  cur: "₪",
  money: ils,
  arrow: "←",
  nav: {
    label: "ראשי",
    home: "Leverage – דף הבית",
    how: "איך זה עובד",
    why: "למה",
    trust: "אמינות",
    signIn: "כניסה",
    start: "להתחיל בחינם",
  },
  hero: {
    title: "הרווח של העסק שלך דולף.",
    titleAccent: "Leverage מוצא איפה.",
    lead: "רואים איפה לצמוח, איך לשמור על לקוחות ואיפה עוצרים הפסדים, במבט אחד פשוט.",
    cta: "לגלות את הרווח החבוי",
    secondary: "איך זה עובד",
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
    eyebrow: "איך זה עובד",
    title: "מקבצים מפוזרים לכסף שחוזר לעסק, בארבעה צעדים.",
    steps: [
      { title: "מתחברים", body: "נתוני הדגמה, קובצי CSV או Excel, או Gmail." },
      { title: "מנתחים", body: "מכירות, פרסום, מלאי וכספים – יחד." },
      { title: "פועלים", body: "מאשרים הזדמנות ומיישמים צעד אחר צעד." },
      { title: "מוודאים", body: "רואים כמה כל שינוי הרוויח בפועל." },
    ],
  },
  why: {
    eyebrow: "למה ההפסדים נשארים מוסתרים",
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
    insight: {
      eyebrow: "דוגמה לתובנה",
      title: "ערוץ הפרסום שמחזיר פי 4 – ובפועל מפסיד כסף.",
      more: "פרטים נוספים",
      body: `בלוח הבקרה של הפרסום, כל ${ils(1)} מביא ${ils(4)} במכירות. אבל הרבה הזמנות חוזרות, וגם המוצרים והמשלוח עולים כסף. כשמסתכלים על הכול יחד, הערוץ מפסיד.`,
      rows: ["מכירות מפרסום (פי 4)", "הזמנות שהוחזרו", "עלות מוצרים ומשלוח", "הוצאות פרסום"],
      total: "התוצאה האמיתית בכל חודש",
    },
  },
  opps: {
    eyebrow: "מה מקבלים",
    title: "הזדמנויות ברורות, עם סכום בשקלים.",
    introBefore: "שלוש תובנות מהעסק לדוגמה, ששוות יחד ",
    introAfter: " בחודש.",
    estimated: "רווח צפוי",
    perMonth: " לחודש",
    risk: { low: "סיכון נמוך", medium: "סיכון בינוני" },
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
    eyebrow: "אמינות",
    title: "ה־AI אף פעם לא ממציא מספרים.",
    body: "את החישובים עושות נוסחאות פשוטות. ה־AI רק מסביר.",
    quote: ['"העברה של ', " מהקמפיין החלש ביותר לחזק ביותר צפויה להוסיף כ־", ' רווח בחודש."'],
    check: "2 מתוך 2 מספרים תואמים לחישוב",
    items: [
      {
        title: "כל מספר מחושב",
        body: "כל מספר מגיע מהנתונים שלך, ואפשר לבדוק מאיפה.",
      },
      {
        title: "ה־AI כותב מילים, לא מספרים",
        body: "כל מספר בטקסט נבדק מול החישוב.",
      },
      {
        title: "נתוני הדגמה מסומנים",
        body: 'נתונים לדוגמה תמיד מסומנים "נתוני הדגמה".',
      },
      {
        title: "הערכה נשארת הערכה",
        body: "רווח צפוי ורווח מאומת לא מתערבבים.",
      },
    ],
  },
  cta: {
    title: "בואו לגלות כמה רווח אפשר להשאיר בעסק.",
    body: "מתחילים עם נתוני הדגמה. זה לוקח דקה.",
  },
};

export const landing = { en, he };
