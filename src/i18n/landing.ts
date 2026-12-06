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
    lead: "We connect your sales, marketing, inventory and finance numbers, show where money slips away, and tell you how much you can win back every month.",
    cta: "Find my hidden profit",
    secondary: "See how it works",
    note: "Try it on demo data first. No setup needed.",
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
      { title: "Connect", body: "Start with demo data, upload CSV or Excel exports, or pull attachments straight from Gmail." },
      { title: "Analyze", body: "Clear rules and calculations run across your sales, marketing, inventory and finance together." },
      { title: "Act", body: "Accept an opportunity, follow the steps to put it in place, and track it as you go." },
      { title: "Verify", body: "See what each change really earned. Estimated and verified results always stay separate." },
    ],
  },
  why: {
    eyebrow: "Why losses stay hidden",
    title: "Each system looks fine.",
    titleAccent: "Together, they don’t.",
    body: "Your ad dashboard shows sales. Your store shows orders. Your stock sheet and your books each tell part of the story. Losses live in the gaps between them, and nobody has time to join them up by hand. Leverage does it for you.",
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
      body: `On the ad dashboard, every ${usd(1)} spent brings ${usd(4)} in sales. But many of those orders come back, and the products cost money to make and ship. Only when sales, returns and costs sit side by side does the real result show up.`,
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
    body: "Money decisions need numbers you can stand behind. So the math is done by plain calculations, and AI is only allowed to explain it.",
    quote: ["“Moving ", " from your weakest campaign to your best one should add about ", " profit a month.”"],
    check: "2 of 2 numbers match the calculation",
    items: [
      {
        title: "Every figure is calculated",
        body: "Each number comes from a calculation on your own data, and you can trace where it came from.",
      },
      {
        title: "AI writes words, not numbers",
        body: "AI only writes the explanation. Every number in it is checked against the calculation, one by one.",
      },
      {
        title: "Demo data is labelled",
        body: "Anything built on sample data carries a clear “Simulated” label, everywhere it appears.",
      },
      {
        title: "Estimates stay estimates",
        body: "Expected gains and verified results are kept apart, so you always know what is real money.",
      },
    ],
  },
  cta: {
    title: "Find out how much profit you could keep.",
    body: "Start with demo data in a minute, then bring in your own files when you’re ready.",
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
    lead: "אנחנו מחברים את נתוני המכירות, השיווק, המלאי והכספים שלך, מראים איפה הכסף בורח, ואומרים לך כמה אפשר להחזיר בכל חודש.",
    cta: "לגלות את הרווח החבוי",
    secondary: "איך זה עובד",
    note: "אפשר להתחיל עם נתוני הדגמה. בלי שום הגדרות.",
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
      { title: "מתחברים", body: "מתחילים עם נתוני הדגמה, מעלים קובצי CSV או Excel, או מושכים קבצים מצורפים ישר מ־Gmail." },
      { title: "מנתחים", body: "חוקים וחישובים ברורים עוברים על המכירות, השיווק, המלאי והכספים שלך – הכול יחד." },
      { title: "פועלים", body: "מאשרים הזדמנות, עוברים צעד אחר צעד על היישום שלה, ועוקבים אחרי ההתקדמות." },
      { title: "מוודאים", body: "רואים כמה כל שינוי הכניס בפועל. הערכות ותוצאות מאומתות תמיד נשמרות בנפרד." },
    ],
  },
  why: {
    eyebrow: "למה ההפסדים נשארים מוסתרים",
    title: "כל מערכת נראית בסדר.",
    titleAccent: "ביחד\u00a0– ממש\u00a0לא.",
    body: "לוח הבקרה של הפרסום מראה מכירות. החנות מראה הזמנות. גיליון המלאי והנהלת החשבונות מספרים כל אחד רק חלק מהסיפור. ההפסדים מסתתרים בפערים ביניהם, ולאף אחד אין זמן לחבר את הכול ידנית. Leverage עושה את זה בשבילך.",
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
      body: `בלוח הבקרה של הפרסום, כל ${ils(1)} שמושקע מביא ${ils(4)} במכירות. אבל הרבה מההזמנות האלה חוזרות, וגם ייצור המוצרים והמשלוח עולים כסף. רק כשהמכירות, ההחזרות והעלויות עומדות זו לצד זו, התוצאה האמיתית מתגלה.`,
      rows: ["מכירות מפרסום (החזר של פי 4)", "הזמנות שהוחזרו", "עלות מוצרים ומשלוח", "הוצאות פרסום"],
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
    body: "החלטות על כסף צריכות מספרים שאפשר לסמוך עליהם. לכן את החישובים עושות נוסחאות פשוטות, וה־AI רק מסביר אותם.",
    quote: ['"העברה של ', " מהקמפיין החלש ביותר לחזק ביותר צפויה להוסיף כ־", ' רווח בחודש."'],
    check: "2 מתוך 2 מספרים תואמים לחישוב",
    items: [
      {
        title: "כל מספר מחושב",
        body: "כל מספר מגיע מחישוב על הנתונים שלך, ואפשר לראות בדיוק מאיפה הוא הגיע.",
      },
      {
        title: "ה־AI כותב מילים, לא מספרים",
        body: "ה־AI רק מנסח את ההסבר. כל מספר בו נבדק מול החישוב, אחד אחד.",
      },
      {
        title: "נתוני הדגמה מסומנים",
        body: 'כל מה שמבוסס על נתונים לדוגמה מקבל תווית "נתוני הדגמה" ברורה, בכל מקום שהוא מופיע.',
      },
      {
        title: "הערכה נשארת הערכה",
        body: "רווח צפוי ותוצאות מאומתות נשמרים בנפרד, כך שתמיד ברור מה כסף אמיתי.",
      },
    ],
  },
  cta: {
    title: "בואו לגלות כמה רווח אפשר להשאיר בעסק.",
    body: "מתחילים עם נתוני הדגמה תוך דקה, ומעלים את הקבצים שלך כשנוח לך.",
  },
};

export const landing = { en, he };
