import { GetServerSideProps } from 'next';
import Header from '../../components/Header';
import { getRegion, isValidRegion, RegionCode, RegionConfig } from '../../lib/regions';
import SeoHead from '../../components/SeoHead';
import { ASK_KEEP_DAYS } from '../../lib/ask-store';
import { SITE_URL } from '../../lib/seo';

interface PrivacyPageProps {
  region: RegionCode;
  config: RegionConfig;
  rtl: boolean;
}

const CONTENT: Record<string, { title: string; description: string; heading: string; sections: Array<{ title: string; content: string[] }> }> = {
  en: {
    title: 'Privacy Policy',
    description: "What Shopli records when you browse and click through to AliExpress, what price alerts keep, and how to ask for your data to be deleted.",
    heading: 'Privacy Policy',
    sections: [
      {
        title: 'Overview',
        content: [
          'Shopli respects your privacy. This page describes what information we collect and how we use it. We do not collect personal information like names, email addresses, or payment details unless you voluntarily provide them.',
        ],
      },
      {
        title: 'Analytics with PostHog',
        content: [
          'We use PostHog (hosted at eu.i.posthog.com) to understand how visitors use Shopli. PostHog tracks:',
          '• Which pages you visit',
          '• How long you stay on pages',
          '• Whether you click on product links or share products',
          '• Your approximate location (by region code, not GPS)',
          '• Information about your browser and device type',
          '• A recording of how you scroll and tap on a page, with anything you type hidden',
          'PostHog does not collect your name, email, or phone number. Data is stored on eu.i.posthog.com servers.',
        ],
      },
      {
        title: 'Visit recordings',
        content: [
          'Growth Radar, an analytics service, records some visits: what is on the page, and how you move, scroll and click. Text shown on the page can appear in the recording. What you type into a form is masked before it leaves your browser, but which boxes or options you choose can show. Words you search for can appear in a recording, in the page address and on the screen.',
          'We may watch a recording while the visit is still going on, a few seconds behind. It is shown with your country, device, browser, the site you came from and the pages you opened. Your IP address is not part of the recording. We use recordings to find where people get stuck. Growth Radar deletes them after 30 days. If your browser sends Do Not Track or Global Privacy Control, Growth Radar does not record.',
          'Growth Radar’s recording leaves out the contents of your wishlist page: it holds only an empty box of the same size, though clicks and their position are still recorded. In the recently viewed and suggested lists on the home page, and in the reply after an email signup, words are replaced with stars before Growth Radar’s recording leaves your browser. Layout and clicks are still recorded.',
          'We don\'t record visits from the EEA, the UK or Switzerland.',
        ],
      },
      {
        title: 'Affiliate Link Tracking',
        content: [
          'When you click on a link to AliExpress, we log:',
          '• The product you clicked (product ID and title)',
          '• The page you were on',
          '• Your approximate region',
          'This information helps us understand which products are genuinely popular. It does not include personal data.',
          'AliExpress affiliate links may also carry your session identifier in the URL. This is controlled by AliExpress, not Shopli, and is necessary for us to earn the affiliate commission.',
        ],
      },
      {
        title: 'AI assistants',
        content: [
          'Assistants such as ChatGPT and Claude can use Shopli\'s MCP server to search products, compare them and prepare an order list. For each request we record which tool was used, the site region, whether it worked, how many products it returned, and the kind of assistant, read from its user agent. We do not record what was searched for, the links that were sent, or anything that identifies the person using the assistant.',
          'When a person opens a buy link an assistant gave them, the click is recorded as described under affiliate link tracking.',
        ],
      },
      {
        title: 'Wishlist and email alerts',
        content: [
          'Your wishlist and your last few searches are kept in your browser\'s localStorage, on your device. Clearing your browser data clears them, and Clear in the search box removes the searches.',
          'If you give us your email for deal or price alerts, we store the address, your site region, the country your connection came from, the products you asked us to watch and the price you want for them, the consent sentence you saw and when you agreed, and your PostHog ID so we can tell which emails lead to visits.',
          'We first send one email to confirm the address. Every email has a one-click unsubscribe link. Unsubscribing stops all email to that address and deletes its price watch. Emails are sent through Resend.',
          `If you ask a friend about a product, your browser remembers the question. For each answer we store the product, the site region, the time, whether it was buy or skip, and a random number from the friend's browser. We do not ask for a name. Answers are deleted after ${ASK_KEEP_DAYS} days.`,
        ],
      },
      {
        title: 'Cookies',
        content: [
          'Shopli sets one cookie of its own: a random visitor id, kept for a year, so our analytics count a returning visit once. It holds no name, email or payment details. PostHog and AliExpress may set their own cookies for analytics and tracking purposes. See their privacy policies for details. If you visit from the EU, Iceland, Liechtenstein, Norway, the UK or Switzerland, neither Shopli nor PostHog keeps an analytics id on your device: it lasts only while the page is open. We also make no recording of your visit.',
        ],
      },
      {
        title: 'Data Requests',
        content: [
          'If you have questions about what data Shopli has collected about you, or to request deletion of data, contact: ohadf2015@gmail.com',
        ],
      },
      {
        title: 'External Links',
        content: [
          'Shopli is not responsible for the privacy practices of AliExpress, PostHog, or other third-party services. Please review their privacy policies for details on how they handle your data.',
        ],
      },
    ],
  },
  he: {
    title: 'מדיניות פרטיות',
    description: "מה שופלי שומר כשאתם גולשים ועוברים לאליאקספרס, מה נשמר כשנרשמים להתראות מחיר, ואיך מבקשים למחוק את המידע שלכם.",
    heading: 'מדיניות פרטיות',
    sections: [
      {
        title: 'סקירה כללית',
        content: [
          'שופלי מוערכת את הפרטיות שלכם. דף זה מתאר אילו מידע אנחנו אוספים וכיצד אנחנו משתמשים בו. אנחנו לא אוספים מידע אישי כמו שמות, כתובות דוא"ל או פרטי תשלום אלא אם תספקו אותם בהתנדבות.',
        ],
      },
      {
        title: 'ניתוחי שימוש עם PostHog',
        content: [
          'אנחנו משתמשים ב-PostHog (מתוכנן ב-eu.i.posthog.com) כדי להבין כיצד מבקרים משתמשים בשופלי. PostHog עוקב אחר:',
          '• עמודים אותם אתם מבקרים',
          '• כמה זמן אתם שוהים בעמודים',
          '• האם אתם לוחצים על קישורי מוצרים או משתפים מוצרים',
          '• המיקום המשוער שלכם (לפי קוד אזור, לא GPS)',
          '• מידע על דפדפן וסוג ההתקן שלכם',
          '• הקלטה של הגלילה והלחיצות שלכם בעמוד, כשכל מה שאתם מקלידים מוסתר',
          'PostHog לא אוסף את שמכם, דוא"ל או מספר טלפון. נתונים מאוחסנים בשרתי eu.i.posthog.com.',
        ],
      },
      {
        title: 'הקלטת ביקורים',
        content: [
          'Growth Radar, שירות אנליטיקה, מקליט חלק מהביקורים: מה מופיע בעמוד, ואיך זזים בו, גוללים ולוחצים. טקסט שמוצג בעמוד יכול להופיע בהקלטה. מה שמקלידים בטופס מוסתר עוד לפני שהוא יוצא מהדפדפן, אבל אפשר לראות אילו תיבות או אפשרויות נבחרו. מילים שמחפשים יכולות להופיע בהקלטה, בכתובת העמוד ועל המסך.',
          'לפעמים אנחנו צופים בהקלטה כשהביקור עוד נמשך, בעיכוב של כמה שניות. לצד ההקלטה מוצגים המדינה, סוג המכשיר, הדפדפן, האתר שממנו הגיעו והעמודים שנפתחו. כתובת ה־IP אינה חלק מההקלטה. כך אנחנו מוצאים איפה נתקעים. Growth Radar מוחק את ההקלטות אחרי 30 יום. כשבדפדפן מופעל Do Not Track או Global Privacy Control, Growth Radar לא מקליט.',
          'תוכן עמוד המועדפים לא נכלל בהקלטה של Growth Radar: מופיעה בה רק תיבה ריקה באותו גודל, אבל לחיצות והמיקום שלהן עדיין מוקלטים. ברשימות הנצפים לאחרונה וההצעות בעמוד הבית ובהודעה שאחרי הרשמה למייל, המילים מוחלפות בכוכביות עוד לפני שההקלטה של Growth Radar יוצאת מהדפדפן. מבנה העמוד והלחיצות עדיין מוקלטים.',
          'אנחנו לא מקליטים ביקורים מהאזור הכלכלי האירופי, מבריטניה או משווייץ.',
        ],
      },
      {
        title: 'מעקב קישורים אפיליאט',
        content: [
          'כאשר אתם לוחצים על קישור לאליאקספרס, אנחנו רושמים:',
          '• המוצר שלחצתם עליו (מזהה מוצר וכותרת)',
          '• העמוד בו הייתם',
          '• האזור המשוער שלכם',
          'מידע זה עוזר לנו להבין אילו מוצרים באמת פופולריים. זה לא כולל נתונים אישיים.',
          'קישורי אפיליאט של אליאקספרס עשויים גם לשאת מזהה הפעלה שלכם בכתובת URL. זה שולט על ידי אליאקספרס, לא שופלי, והוא הכרחי כדי שנוכל להרוויח את עמלת האפיליאט.',
        ],
      },
      {
        title: 'עוזרי בינה מלאכותית',
        content: [
          'עוזרים כמו ChatGPT ו-Claude יכולים להשתמש בשרת ה-MCP של שופלי כדי לחפש מוצרים, להשוות ביניהם ולהכין רשימת הזמנה. על כל בקשה אנחנו שומרים באיזה כלי השתמשו, את אזור האתר, אם הבקשה הצליחה, כמה מוצרים חזרו ואת סוג העוזר, לפי הזיהוי שהוא שולח. אנחנו לא שומרים מה חיפשו, אילו קישורים נשלחו או כל פרט שמזהה את מי שמשתמש בעוזר.',
          'כשמישהו פותח קישור קנייה שעוזר נתן לו, הלחיצה נרשמת כמו שמתואר בסעיף על מעקב אחר קישורי שותפים.',
        ],
      },
      {
        title: 'מועדפים והתראות במייל',
        content: [
          'רשימת המועדפים והחיפושים האחרונים נשמרים ב-localStorage של הדפדפן, כלומר במכשיר שלכם. מחיקת נתוני הדפדפן מוחקת אותם, וכפתור הניקוי בתיבת החיפוש מוחק את החיפושים.',
          'אם השארתם מייל לקבלת דילים או התראות מחיר, אנחנו שומרים את הכתובת, את אזור האתר, את המדינה שממנה התחברתם, את המוצרים שביקשתם שנעקוב אחריהם ואת המחיר שביקשתם, את משפט ההסכמה שראיתם ומתי הסכמתם, ואת מזהה ה-PostHog שלכם כדי לדעת אילו מיילים הובילו לביקור באתר.',
          'קודם נשלח מייל אחד לאישור הכתובת. בכל מייל יש קישור להסרה בלחיצה אחת. ההסרה עוצרת את כל המיילים לכתובת ומוחקת את מעקב המחירים שלה. המיילים נשלחים דרך Resend.',
          `אם שאלתם חברים על מוצר, הדפדפן שלכם זוכר את השאלה. מכל תשובה אנחנו שומרים את המוצר, את אזור האתר, את השעה, אם התשובה הייתה לקנות או לוותר, ומספר אקראי מהדפדפן של מי שענה. אנחנו לא מבקשים שם. התשובות נמחקות אחרי ${ASK_KEEP_DAYS} ימים.`,
        ],
      },
      {
        title: ' cookies',
        content: [
          'שופלי מציב cookie אחד משלו: מזהה מבקר אקראי שנשמר לשנה, כדי שהסטטיסטיקה שלנו תספור ביקור חוזר פעם אחת. אין בו שם, אימייל או פרטי תשלום. גם PostHog ואליאקספרס עשויים להגדיר cookies משלהם לצורכי ניתוח וניהול. ראו את מדיניות הפרטיות שלהם לפרטים. למי שגולש מהאיחוד האירופי, איסלנד, ליכטנשטיין, נורווגיה, בריטניה או שווייץ, שופלי ו-PostHog לא שומרים במכשיר מזהה לסטטיסטיקה: הוא קיים רק כל עוד הדף פתוח. אנחנו גם לא מקליטים את הביקור שלכם.',
        ],
      },
      {
        title: 'בקשות נתונים',
        content: [
          'אם יש לכם שאלות לגבי איזה מידע שופלי אספה עליכם, או לבקשת מחיקת נתונים, צרו קשר: ohadf2015@gmail.com',
        ],
      },
      {
        title: 'קישורים חיצוניים',
        content: [
          'שופלי אינה אחראית לנהלי הפרטיות של אליאקספרס, PostHog או שירותי צד שלישי אחרים. אנא בדקו את מדיניות הפרטיות שלהם לפרטים על כיצד הם מטפלים בנתונים שלכם.',
        ],
      },
    ],
  },
  fr: {
    title: 'Politique de confidentialité',
    description: "Ce que Shopli enregistre quand vous naviguez ou cliquez vers AliExpress, ce que gardent les alertes de prix et comment demander la suppression.",
    heading: 'Politique de confidentialité',
    sections: [
      {
        title: 'Aperçu',
        content: [
          'Shopli respecte votre confidentialité. Cette page décrit quelles informations nous collectons et comment nous les utilisons. Nous ne collectons pas d\'informations personnelles telles que les noms, les adresses e-mail ou les détails de paiement à moins que vous ne les fournissiez volontairement.',
        ],
      },
      {
        title: 'Analyses avec PostHog',
        content: [
          'Nous utilisons PostHog (hébergé sur eu.i.posthog.com) pour comprendre comment les visiteurs utilisent Shopli. PostHog suit:',
          '• Les pages que vous visitez',
          '• Combien de temps vous restez sur les pages',
          '• Si vous cliquez sur des liens de produits ou partagez des produits',
          '• Votre emplacement approximatif (par code de région, pas GPS)',
          '• Les informations sur votre navigateur et le type d\'appareil',
          '• Un enregistrement de vos défilements et clics sur la page, sans ce que vous tapez',
          'PostHog ne collecte pas votre nom, e-mail ou numéro de téléphone. Les données sont stockées sur les serveurs eu.i.posthog.com.',
        ],
      },
      {
        title: 'Enregistrement des visites',
        content: [
          'Growth Radar, un service d’analyse, enregistre certaines visites : ce qui est affiché sur la page et la façon dont vous vous déplacez, faites défiler et cliquez. Le texte affiché sur la page peut apparaître dans l’enregistrement. Ce que vous tapez dans un formulaire est masqué avant de quitter votre navigateur, mais les cases ou options choisies peuvent se voir. Les mots que vous cherchez peuvent apparaître dans un enregistrement, dans l’adresse de la page et à l’écran.',
          'Il nous arrive de regarder un enregistrement pendant que la visite est encore en cours, avec quelques secondes de décalage. Il est affiché avec votre pays, votre appareil, votre navigateur, le site d’où vous venez et les pages ouvertes. Votre adresse IP ne fait pas partie de l’enregistrement. Ces enregistrements nous servent à repérer où les gens restent bloqués. Growth Radar les supprime au bout de 30 jours. Si votre navigateur envoie Do Not Track ou Global Privacy Control, Growth Radar n’enregistre rien.',
          'L’enregistrement de Growth Radar ne contient pas le contenu de la page de vos favoris : il n’en garde qu’un cadre vide de même taille, mais les clics et leur position restent enregistrés. Dans les listes de produits récemment consultés et suggérés de la page d’accueil, et dans la réponse après une inscription par e-mail, les mots sont remplacés par des astérisques avant que l’enregistrement de Growth Radar ne quitte votre navigateur. La mise en page et les clics restent enregistrés.',
          'Nous n’enregistrons pas les visites provenant de l’EEE, du Royaume-Uni ou de la Suisse.',
        ],
      },
      {
        title: 'Suivi des liens d\'affiliation',
        content: [
          'Quand vous cliquez sur un lien vers AliExpress, nous enregistrons:',
          '• Le produit sur lequel vous avez cliqué (ID et titre du produit)',
          '• La page sur laquelle vous étiez',
          '• Votre région approximative',
          'Ces informations nous aident à comprendre quels produits sont véritablement populaires. Cela n\'inclut pas de données personnelles.',
          'Les liens d\'affiliation AliExpress peuvent également porter votre identifiant de session dans l\'URL. Ceci est contrôlé par AliExpress, pas Shopli, et est nécessaire pour que nous gagnions la commission d\'affiliation.',
        ],
      },
      {
        title: 'Assistants d\'IA',
        content: [
          'Des assistants comme ChatGPT et Claude peuvent utiliser le serveur MCP de Shopli pour chercher des produits, les comparer et préparer une liste de commande. Pour chaque requête, nous enregistrons l\'outil utilisé, la région du site, si la requête a abouti, le nombre de produits renvoyés et le type d\'assistant, lu dans son user agent. Nous n\'enregistrons ni ce qui a été cherché, ni les liens envoyés, ni rien qui identifie la personne qui utilise l\'assistant.',
          'Quand une personne ouvre un lien d\'achat qu\'un assistant lui a donné, le clic est enregistré comme décrit dans la partie sur le suivi des liens d\'affiliation.',
        ],
      },
      {
        title: 'Liste de souhaits et alertes par e-mail',
        content: [
          'Votre liste de souhaits et vos dernières recherches sont conservées dans le localStorage de votre navigateur, sur votre appareil. Effacer les données du navigateur les efface, et le bouton Effacer du champ de recherche supprime les recherches.',
          'Si vous nous donnez votre e-mail pour des alertes d\'offres ou de prix, nous enregistrons l\'adresse, votre région sur le site, le pays de votre connexion, les produits que vous nous avez demandé de suivre et le prix souhaité, la phrase de consentement affichée et la date de votre accord, ainsi que votre identifiant PostHog pour savoir quels e-mails mènent à une visite.',
          'Nous envoyons d\'abord un e-mail pour confirmer l\'adresse. Chaque e-mail contient un lien de désabonnement en un clic. Le désabonnement arrête tous les e-mails vers cette adresse et supprime son suivi de prix. Les e-mails sont envoyés via Resend.',
          `Si vous demandez l'avis d'un ami sur un produit, votre navigateur garde la question en mémoire. Pour chaque réponse, nous enregistrons le produit, la région du site, l'heure, le choix (acheter ou non) et un numéro aléatoire provenant du navigateur de votre ami. Nous ne demandons pas de nom. Les réponses sont supprimées après ${ASK_KEEP_DAYS} jours.`,
        ],
      },
      {
        title: 'Cookies',
        content: [
          'Shopli dépose un seul cookie : un identifiant de visiteur aléatoire, conservé un an, pour que nos statistiques comptent une visite répétée une seule fois. Il ne contient ni nom, ni e-mail, ni données de paiement. PostHog et AliExpress peuvent définir leurs propres cookies à des fins d\'analyse et de suivi. Consultez leurs politiques de confidentialité pour plus de détails. Si vous visitez le site depuis l’UE, l’Islande, le Liechtenstein, la Norvège, le Royaume-Uni ou la Suisse, ni Shopli ni PostHog ne conservent d’identifiant de mesure sur votre appareil : il ne dure que le temps de la page. Nous n’enregistrons pas non plus votre visite.',
        ],
      },
      {
        title: 'Demandes de données',
        content: [
          'Si vous avez des questions sur les données que Shopli a collectées sur vous, ou pour demander la suppression des données, contactez: ohadf2015@gmail.com',
        ],
      },
      {
        title: 'Liens externes',
        content: [
          'Shopli n\'est pas responsable des pratiques de confidentialité d\'AliExpress, PostHog ou d\'autres services tiers. Veuillez consulter leurs politiques de confidentialité pour des détails sur la façon dont ils gèrent vos données.',
        ],
      },
    ],
  },
  de: {
    title: 'Datenschutzerklärung',
    description: "Was Shopli speichert, wenn Sie surfen oder zu AliExpress weiterklicken, was Preisalarme behalten und wie Sie die Löschung beantragen.",
    heading: 'Datenschutzerklärung',
    sections: [
      {
        title: 'Überblick',
        content: [
          'Shopli respektiert Ihre Privatsphäre. Diese Seite beschreibt, welche Informationen wir sammeln und wie wir sie verwenden. Wir sammeln keine persönlichen Informationen wie Namen, E-Mail-Adressen oder Zahlungsdaten, es sei denn, Sie stellen diese freiwillig bereit.',
        ],
      },
      {
        title: 'Analytics mit PostHog',
        content: [
          'Wir verwenden PostHog (gehostet auf eu.i.posthog.com), um zu verstehen, wie Besucher Shopli nutzen. PostHog verfolgt:',
          '• Welche Seiten Sie besuchen',
          '• Wie lange Sie auf Seiten bleiben',
          '• Ob Sie auf Produktlinks klicken oder Produkte teilen',
          '• Ihren ungefähren Standort (nach Regionscode, nicht GPS)',
          '• Informationen über Ihren Browser und Gerätetyp',
          '• Eine Aufzeichnung, wie Sie auf der Seite scrollen und tippen, ohne das, was Sie eingeben',
          'PostHog erfasst weder Ihren Namen noch Ihre E-Mail oder Telefonnummer. Daten werden auf den Servern von eu.i.posthog.com gespeichert.',
        ],
      },
      {
        title: 'Aufzeichnung von Besuchen',
        content: [
          'Growth Radar, ein Analysedienst, zeichnet einige Besuche auf: was auf der Seite steht und wie Sie sich bewegen, scrollen und klicken. Text, der auf der Seite angezeigt wird, kann in der Aufzeichnung erscheinen. Was Sie in ein Formular tippen, wird unkenntlich gemacht, bevor es Ihren Browser verlässt. Welche Kästchen oder Optionen Sie wählen, kann aber sichtbar sein. Wörter, nach denen Sie suchen, können in einer Aufzeichnung erscheinen, in der Seitenadresse und auf dem Bildschirm.',
          'Manchmal sehen wir eine Aufzeichnung an, während der Besuch noch läuft, mit einigen Sekunden Verzögerung. Dazu werden Ihr Land, Gerät, Browser, die Website, von der Sie kamen, und die geöffneten Seiten angezeigt. Ihre IP-Adresse ist nicht Teil der Aufzeichnung. Mit den Aufzeichnungen finden wir heraus, wo Besucher hängen bleiben. Growth Radar löscht sie nach 30 Tagen. Sendet Ihr Browser Do Not Track oder Global Privacy Control, zeichnet Growth Radar nichts auf.',
          'Den Inhalt Ihrer Wunschlistenseite lässt die Aufzeichnung von Growth Radar aus: Sie enthält nur ein leeres Feld gleicher Größe, Klicks und ihre Position werden aber weiterhin aufgezeichnet. In den Listen zuletzt angesehener und vorgeschlagener Produkte auf der Startseite und in der Antwort nach einer E-Mail-Anmeldung werden Wörter durch Sternchen ersetzt, bevor die Aufzeichnung von Growth Radar Ihren Browser verlässt. Layout und Klicks werden weiterhin aufgezeichnet.',
          'Besuche aus dem EWR, dem Vereinigten Königreich und der Schweiz zeichnen wir nicht auf.',
        ],
      },
      {
        title: 'Tracking von Affiliate-Links',
        content: [
          'Wenn Sie auf einen AliExpress-Link klicken, protokollieren wir:',
          '• Das Produkt, auf das Sie geklickt haben (Produkt-ID und Titel)',
          '• Die Seite, auf der Sie waren',
          '• Ihre ungefähre Region',
          'Diese Informationen helfen uns zu verstehen, welche Produkte wirklich beliebt sind. Es enthält keine persönlichen Daten.',
          'AliExpress-Affiliate-Links können auch Ihre Sitzungskennung in der URL enthalten. Dies wird von AliExpress kontrolliert, nicht von Shopli, und ist erforderlich, damit wir die Affiliate-Provision verdienen.',
        ],
      },
      {
        title: 'KI-Assistenten',
        content: [
          'Assistenten wie ChatGPT und Claude können den MCP-Server von Shopli nutzen, um Produkte zu suchen, zu vergleichen und eine Bestellliste vorzubereiten. Für jede Anfrage speichern wir, welches Werkzeug genutzt wurde, die Region der Seite, ob die Anfrage geklappt hat, wie viele Produkte zurückkamen und die Art des Assistenten, gelesen aus seinem User-Agent. Wir speichern nicht, wonach gesucht wurde, welche Links gesendet wurden oder etwas, das die Person hinter dem Assistenten erkennbar macht.',
          'Öffnet jemand einen Kauflink, den ein Assistent ihm gegeben hat, wird der Klick so erfasst, wie es im Abschnitt zur Verfolgung von Affiliate-Links steht.',
        ],
      },
      {
        title: 'Wunschliste und E-Mail-Benachrichtigungen',
        content: [
          'Ihre Wunschliste und Ihre letzten Suchen liegen im localStorage Ihres Browsers, also auf Ihrem Gerät. Wenn Sie die Browserdaten löschen, sind sie weg. Nur die Suchen entfernt „Löschen“ im Suchfeld.',
          'Wenn Sie uns Ihre E-Mail für Angebots- oder Preisalarme geben, speichern wir die Adresse, Ihre Region auf der Website, das Land Ihrer Verbindung, die Produkte, die wir beobachten sollen, und Ihren Wunschpreis, den Einwilligungssatz, den Sie gesehen haben, mit Zeitpunkt, und Ihre PostHog-ID, damit wir sehen, welche E-Mails zu einem Besuch führen.',
          'Zuerst schicken wir eine E-Mail, mit der Sie die Adresse bestätigen. Jede E-Mail enthält einen Link zum Abmelden mit einem Klick. Die Abmeldung stoppt alle E-Mails an diese Adresse und löscht ihre Preisbeobachtung. Die E-Mails werden über Resend verschickt.',
          `Wenn Sie Freunde zu einem Produkt fragen, merkt sich Ihr Browser die Frage. Zu jeder Antwort speichern wir das Produkt, die Region der Website, den Zeitpunkt, ob sie Kaufen oder Lieber nicht lautete, und eine Zufallszahl aus dem Browser der antwortenden Person. Nach einem Namen fragen wir nicht. Antworten werden nach ${ASK_KEEP_DAYS} Tagen gelöscht.`,
        ],
      },
      {
        title: 'Cookies',
        content: [
          'Shopli setzt ein eigenes Cookie: eine zufällige Besucherkennung, ein Jahr gespeichert, damit unsere Statistik einen wiederholten Besuch nur einmal zählt. Es enthält keinen Namen, keine E-Mail und keine Zahlungsdaten. PostHog und AliExpress können ihre eigenen Cookies zu Analyse- und Tracking-Zwecken setzen. Weitere Details finden Sie in deren Datenschutzrichtlinien. Bei Besuchen aus der EU, Island, Liechtenstein, Norwegen, Großbritannien oder der Schweiz speichern weder Shopli noch PostHog eine Statistik-Kennung auf Ihrem Gerät: Sie gilt nur, solange die Seite offen ist. Wir zeichnen Ihren Besuch auch nicht auf.',
        ],
      },
      {
        title: 'Datenanfragen',
        content: [
          'Wenn Sie Fragen dazu haben, welche Daten Shopli über Sie gesammelt hat, oder um die Löschung von Daten anzufordern, wenden Sie sich bitte an: ohadf2015@gmail.com',
        ],
      },
      {
        title: 'Externe Links',
        content: [
          'Shopli ist nicht verantwortlich für die Datenschutzpraktiken von AliExpress, PostHog oder anderen Drittanbieter-Services. Bitte lesen Sie deren Datenschutzrichtlinien für Details, wie sie mit Ihren Daten umgehen.',
        ],
      },
    ],
  },
  es: {
    title: 'Política de privacidad',
    description: "Qué registra Shopli cuando navegas o haces clic hacia AliExpress, qué guardan las alertas de precio y cómo pedir que se borren tus datos.",
    heading: 'Política de privacidad',
    sections: [
      {
        title: 'Descripción general',
        content: [
          'Shopli respeta tu privacidad. Esta página describe qué información recopilamos y cómo la usamos. No recopilamos información personal como nombres, direcciones de correo electrónico o detalles de pago a menos que los proporciones voluntariamente.',
        ],
      },
      {
        title: 'Análisis con PostHog',
        content: [
          'Usamos PostHog (alojado en eu.i.posthog.com) para entender cómo los visitantes usan Shopli. PostHog rastrea:',
          '• Qué páginas visitas',
          '• Cuánto tiempo permaneces en las páginas',
          '• Si haces clic en enlaces de productos o compartes productos',
          '• Tu ubicación aproximada (por código de región, no GPS)',
          '• Información sobre tu navegador y tipo de dispositivo',
          '• Una grabación de cómo te desplazas y pulsas en la página, sin lo que escribes',
          'PostHog no recopila tu nombre, correo electrónico o número de teléfono. Los datos se almacenan en los servidores eu.i.posthog.com.',
        ],
      },
      {
        title: 'Grabación de visitas',
        content: [
          'Growth Radar, un servicio de analítica, graba algunas visitas: lo que hay en la página y cómo te mueves, te desplazas y haces clic. El texto que se muestra en la página puede aparecer en la grabación. Lo que escribes en un formulario se oculta antes de salir de tu navegador, pero las casillas u opciones que eliges sí pueden verse. Las palabras que buscas pueden aparecer en una grabación, en la dirección de la página y en la pantalla.',
          'A veces vemos una grabación mientras la visita sigue en curso, con unos segundos de retraso. Se muestra junto con tu país, dispositivo, navegador, el sitio del que vienes y las páginas que abriste. Tu dirección IP no forma parte de la grabación. Usamos las grabaciones para ver dónde se atasca la gente. Growth Radar las borra a los 30 días. Si tu navegador envía Do Not Track o Global Privacy Control, Growth Radar no graba nada.',
          'La grabación de Growth Radar no incluye el contenido de tu página de favoritos: solo guarda un recuadro vacío del mismo tamaño, aunque los clics y su posición se siguen grabando. En las listas de vistos recientemente y sugerencias de la página de inicio y en la respuesta tras apuntarte por email, las palabras se sustituyen por asteriscos antes de que la grabación de Growth Radar salga de tu navegador. El diseño y los clics se siguen grabando.',
          'No grabamos las visitas desde el EEE, el Reino Unido ni Suiza.',
        ],
      },
      {
        title: 'Seguimiento de enlaces de afiliación',
        content: [
          'Cuando haces clic en un enlace a AliExpress, registramos:',
          '• El producto en el que hiciste clic (ID y título del producto)',
          '• La página en la que estabas',
          '• Tu región aproximada',
          'Esta información nos ayuda a entender qué productos son genuinamente populares. No incluye datos personales.',
          'Los enlaces de afiliación de AliExpress también pueden llevar tu identificador de sesión en la URL. Esto es controlado por AliExpress, no por Shopli, y es necesario para que ganemos la comisión de afiliación.',
        ],
      },
      {
        title: 'Asistentes de IA',
        content: [
          'Asistentes como ChatGPT y Claude pueden usar el servidor MCP de Shopli para buscar productos, compararlos y preparar una lista de pedido. De cada solicitud guardamos qué herramienta se usó, la región del sitio, si funcionó, cuántos productos devolvió y el tipo de asistente, leído de su user agent. No guardamos lo que se buscó, los enlaces enviados ni nada que identifique a la persona que usa el asistente.',
          'Cuando alguien abre un enlace de compra que le dio un asistente, el clic se registra como se describe en el apartado sobre el seguimiento de enlaces de afiliado.',
        ],
      },
      {
        title: 'Lista de deseos y avisos por email',
        content: [
          'Tu lista de deseos y tus últimas búsquedas se guardan en el localStorage de tu navegador, en tu dispositivo. Si borras los datos del navegador, se borran. El botón Borrar del buscador quita solo las búsquedas.',
          'Si nos das tu email para avisos de ofertas o de precios, guardamos la dirección, tu región en el sitio, el país desde el que te conectaste, los productos que nos pediste vigilar y el precio que quieres, la frase de consentimiento que viste y cuándo aceptaste, y tu ID de PostHog para saber qué emails llevan a una visita.',
          'Primero enviamos un email para confirmar la dirección. Cada email lleva un enlace para darte de baja con un clic. Darte de baja detiene todos los emails a esa dirección y borra su seguimiento de precios. Los emails se envían a través de Resend.',
          `Si preguntas a tus amigos por un producto, tu navegador recuerda la pregunta. De cada respuesta guardamos el producto, la región del sitio, la hora, si era comprar o no, y un número aleatorio del navegador de quien respondió. No pedimos ningún nombre. Las respuestas se borran a los ${ASK_KEEP_DAYS} días.`,
        ],
      },
      {
        title: 'Cookies',
        content: [
          'Shopli guarda una sola cookie propia: un identificador de visitante aleatorio, durante un año, para que nuestras estadísticas cuenten una visita repetida una sola vez. No contiene nombre, correo ni datos de pago. PostHog y AliExpress pueden establecer sus propias cookies para fines de análisis y seguimiento. Consulta sus políticas de privacidad para más detalles. Si visitas desde la UE, Islandia, Liechtenstein, Noruega, el Reino Unido o Suiza, ni Shopli ni PostHog guardan un identificador de estadísticas en tu dispositivo: solo dura mientras la página está abierta. Tampoco grabamos tu visita.',
        ],
      },
      {
        title: 'Solicitudes de datos',
        content: [
          'Si tienes preguntas sobre qué datos ha recopilado Shopli sobre ti, o para solicitar la eliminación de datos, contacta: ohadf2015@gmail.com',
        ],
      },
      {
        title: 'Enlaces externos',
        content: [
          'Shopli no es responsable de las prácticas de privacidad de AliExpress, PostHog u otros servicios de terceros. Consulta sus políticas de privacidad para obtener detalles sobre cómo manejan tus datos.',
        ],
      },
    ],
  },
  it: {
    title: 'Politica sulla privacy',
    description: "Cosa registra Shopli quando navighi o clicchi verso AliExpress, cosa conservano gli avvisi di prezzo e come chiedere la cancellazione.",
    heading: 'Politica sulla privacy',
    sections: [
      {
        title: 'Panoramica',
        content: [
          'Shopli rispetta la tua privacy. Questa pagina descrive quali informazioni raccogliamo e come le utilizziamo. Non raccogliamo informazioni personali come nomi, indirizzi e-mail o dettagli di pagamento a meno che non li fornisci volontariamente.',
        ],
      },
      {
        title: 'Analitiche con PostHog',
        content: [
          'Utilizziamo PostHog (ospitato su eu.i.posthog.com) per capire come i visitatori utilizzano Shopli. PostHog traccia:',
          '• Quali pagine visiti',
          '• Quanto tempo rimani sulle pagine',
          '• Se fai clic su link di prodotti o condividi prodotti',
          '• La tua posizione approssimativa (per codice di regione, non GPS)',
          '• Informazioni sul tuo browser e tipo di dispositivo',
          '• Una registrazione di come scorri e tocchi la pagina, senza ciò che digiti',
          'PostHog non raccoglie il tuo nome, e-mail o numero di telefono. I dati vengono archiviati sui server eu.i.posthog.com.',
        ],
      },
      {
        title: 'Registrazione delle visite',
        content: [
          'Growth Radar, un servizio di analisi, registra alcune visite: cosa c’è nella pagina e come ti muovi, scorri e clicchi. Il testo mostrato nella pagina può comparire nella registrazione. Quello che scrivi in un modulo viene oscurato prima di lasciare il browser, ma le caselle o le opzioni che scegli possono vedersi. Le parole che cerchi possono comparire in una registrazione, nell’indirizzo della pagina e sullo schermo.',
          'A volte guardiamo una registrazione mentre la visita è ancora in corso, con qualche secondo di ritardo. È mostrata con il tuo paese, dispositivo, browser, il sito da cui arrivi e le pagine che hai aperto. Il tuo indirizzo IP non fa parte della registrazione. Usiamo le registrazioni per capire dove le persone si bloccano. Growth Radar le elimina dopo 30 giorni. Se il browser invia Do Not Track o Global Privacy Control, Growth Radar non registra.',
          'La registrazione di Growth Radar lascia fuori il contenuto della pagina dei preferiti: contiene solo un riquadro vuoto della stessa dimensione, ma i clic e la loro posizione vengono comunque registrati. Negli elenchi dei prodotti visti di recente e consigliati in home page e nella risposta dopo l’iscrizione via email, le parole vengono sostituite da asterischi prima che la registrazione di Growth Radar lasci il browser. Impaginazione e clic vengono comunque registrati.',
          'Non registriamo le visite dallo SEE, dal Regno Unito o dalla Svizzera.',
        ],
      },
      {
        title: 'Tracciamento dei link di affiliazione',
        content: [
          'Quando fai clic su un link ad AliExpress, registriamo:',
          '• Il prodotto su cui hai fatto clic (ID e titolo del prodotto)',
          '• La pagina su cui eri',
          '• La tua regione approssimativa',
          'Queste informazioni ci aiutano a capire quali prodotti sono genuinamente popolari. Non include dati personali.',
          'I link di affiliazione di AliExpress potrebbero anche portare il tuo identificatore di sessione nell\'URL. Questo è controllato da AliExpress, non da Shopli, ed è necessario affinché guadagniamo la commissione di affiliazione.',
        ],
      },
      {
        title: 'Assistenti di IA',
        content: [
          'Assistenti come ChatGPT e Claude possono usare il server MCP di Shopli per cercare prodotti, confrontarli e preparare una lista d\'ordine. Per ogni richiesta registriamo quale strumento è stato usato, la regione del sito, se la richiesta è riuscita, quanti prodotti ha restituito e il tipo di assistente, letto dal suo user agent. Non registriamo cosa è stato cercato, i link inviati o qualsiasi cosa che identifichi la persona che usa l\'assistente.',
          'Quando qualcuno apre un link di acquisto che un assistente gli ha dato, il clic viene registrato come descritto nella parte sul tracciamento dei link di affiliazione.',
        ],
      },
      {
        title: 'Lista dei desideri e avvisi via email',
        content: [
          'La tua lista dei desideri e le tue ultime ricerche restano nel localStorage del browser, sul tuo dispositivo. Se cancelli i dati del browser, si cancellano anche loro. Il pulsante Cancella nella ricerca toglie solo le ricerche.',
          'Se ci lasci la tua email per avvisi su offerte o prezzi, salviamo l\'indirizzo, la tua regione sul sito, il paese da cui ti colleghi, i prodotti che ci hai chiesto di seguire e il prezzo che vuoi, la frase di consenso che hai visto e quando hai accettato, e il tuo ID PostHog per capire quali email portano a una visita.',
          'Prima inviamo un\'email per confermare l\'indirizzo. Ogni email ha un link per disiscriversi con un clic. La disiscrizione ferma tutte le email a quell\'indirizzo e cancella il suo monitoraggio dei prezzi. Le email partono tramite Resend.',
          `Se chiedi a un amico un parere su un prodotto, il tuo browser ricorda la domanda. Per ogni risposta salviamo il prodotto, la regione del sito, l'ora, se era compralo o lascia perdere, e un numero casuale dal browser di chi ha risposto. Non chiediamo nomi. Le risposte vengono cancellate dopo ${ASK_KEEP_DAYS} giorni.`,
        ],
      },
      {
        title: 'Cookie',
        content: [
          'Shopli imposta un solo cookie proprio: un identificativo casuale del visitatore, conservato per un anno, così le nostre statistiche contano una sola volta una visita ripetuta. Non contiene nome, email o dati di pagamento. PostHog e AliExpress possono impostare i propri cookie a scopo di analisi e tracciamento. Consulta le loro politiche sulla privacy per ulteriori dettagli. Se visiti dall’UE, Islanda, Liechtenstein, Norvegia, Regno Unito o Svizzera, né Shopli né PostHog conservano un identificativo statistico sul tuo dispositivo: dura solo finché la pagina è aperta. Inoltre non registriamo la tua visita.',
        ],
      },
      {
        title: 'Richieste di dati',
        content: [
          'Se hai domande su quali dati Shopli ha raccolto su di te, o per richiedere l\'eliminazione dei dati, contattami: ohadf2015@gmail.com',
        ],
      },
      {
        title: 'Link esterni',
        content: [
          'Shopli non è responsabile delle pratiche sulla privacy di AliExpress, PostHog o altri servizi di terze parti. Consulta le loro politiche sulla privacy per i dettagli su come gestiscono i tuoi dati.',
        ],
      },
    ],
  },
  ru: {
    title: 'Политика конфиденциальности',
    description: "Что Shopli записывает, когда вы смотрите сайт и переходите на AliExpress, что хранят ценовые оповещения и как попросить удалить данные.",
    heading: 'Политика конфиденциальности',
    sections: [
      {
        title: 'Обзор',
        content: [
          'Shopli уважает вашу конфиденциальность. На этой странице описана информация, которую мы собираем, и способы её использования. Мы не собираем личную информацию, такую ​​как имена, адреса электронной почты или данные платежей, если вы их добровольно не предоставляете.',
        ],
      },
      {
        title: 'Аналитика с PostHog',
        content: [
          'Мы используем PostHog (размещён на eu.i.posthog.com), чтобы понять, как посетители используют Shopli. PostHog отслеживает:',
          '• Какие страницы вы посещаете',
          '• Сколько времени вы проводите на страницах',
          '• Нажимаете ли вы на ссылки продуктов или делитесь продуктами',
          '• Ваше приблизительное местоположение (по коду региона, не GPS)',
          '• Информацию о вашем браузере и типе устройства',
          '• Запись того, как вы прокручиваете и нажимаете на странице, без того, что вы вводите',
          'PostHog не собирает ваше имя, электронную почту или номер телефона. Данные хранятся на серверах eu.i.posthog.com.',
        ],
      },
      {
        title: 'Запись посещений',
        content: [
          'Growth Radar, сервис аналитики, записывает некоторые посещения: что есть на странице и как вы двигаете курсором, прокручиваете и нажимаете. Текст, показанный на странице, может попасть в запись. То, что вы вводите в форму, скрывается до отправки из браузера, но выбранные флажки или варианты могут быть видны. Слова, которые вы ищете, могут попасть в запись: они есть в адресе страницы и на экране.',
          'Иногда мы смотрим запись, пока посещение ещё идёт, с задержкой в несколько секунд. Вместе с ней показаны ваша страна, устройство, браузер, сайт, с которого вы пришли, и открытые страницы. Ваш IP-адрес не входит в запись. По записям мы находим места, где люди застревают. Growth Radar удаляет их через 30 дней. Если браузер отправляет Do Not Track или Global Privacy Control, Growth Radar не ведёт запись.',
          'Содержимое страницы избранного не попадает в запись Growth Radar: в ней остаётся только пустой блок того же размера, но нажатия и их место по-прежнему записываются. В списках недавно просмотренных и предложенных товаров на главной и в ответе после подписки по email слова заменяются звёздочками до того, как запись Growth Radar покинет ваш браузер. Расположение элементов и нажатия по-прежнему записываются.',
          'Мы не записываем посещения из ЕЭЗ, Великобритании и Швейцарии.',
        ],
      },
      {
        title: 'Отслеживание партнёрских ссылок',
        content: [
          'Когда вы нажимаете на ссылку на AliExpress, мы регистрируем:',
          '• Продукт, на который вы нажали (ID и название продукта)',
          '• Страницу, на которой вы находились',
          '• Ваш приблизительный регион',
          'Эта информация помогает нам понять, какие продукты действительно популярны. Она не включает личные данные.',
          'Партнёрские ссылки AliExpress могут также содержать ваш идентификатор сеанса в URL-адресе. Это контролируется AliExpress, а не Shopli, и необходимо для того, чтобы мы получали партнёрскую комиссию.',
        ],
      },
      {
        title: 'ИИ-ассистенты',
        content: [
          'Ассистенты вроде ChatGPT и Claude могут пользоваться MCP-сервером Shopli, чтобы искать товары, сравнивать их и готовить список заказа. По каждому запросу мы записываем, какой инструмент использовался, регион сайта, успешен ли запрос, сколько товаров он вернул и тип ассистента по подписи, которую он присылает. Мы не записываем, что искали, какие ссылки отправили, и ничего, что указывает на человека, который пользуется ассистентом.',
          'Когда человек открывает ссылку на покупку, которую дал ему ассистент, клик записывается так, как описано в разделе об отслеживании партнёрских ссылок.',
        ],
      },
      {
        title: 'Список желаний и уведомления по почте',
        content: [
          'Список желаний и последние запросы хранятся в localStorage вашего браузера, то есть на вашем устройстве. Если очистить данные браузера, они удалятся. Кнопка «Очистить» в поиске удаляет только запросы.',
          'Если вы оставили адрес для уведомлений о скидках или ценах, мы храним адрес, ваш регион на сайте, страну подключения, товары, за которыми вы просили следить, и желаемую цену, текст согласия, который вы видели, и время согласия, а также ваш идентификатор PostHog, чтобы понимать, какие письма приводят на сайт.',
          'Сначала мы присылаем одно письмо для подтверждения адреса. В каждом письме есть ссылка, чтобы отписаться в один клик. Отписка останавливает все письма на этот адрес и удаляет отслеживание цен для него. Письма отправляются через Resend.',
          `Если вы спрашиваете друзей о товаре, ваш браузер запоминает вопрос. Для каждого ответа мы храним товар, регион сайта, время, сам ответ (покупать или нет) и случайное число из браузера того, кто ответил. Имя мы не спрашиваем. Ответы удаляются через ${ASK_KEEP_DAYS} дней.`,
        ],
      },
      {
        title: 'Файлы cookie',
        content: [
          'Shopli сохраняет один собственный файл cookie: случайный идентификатор посетителя на год, чтобы наша статистика считала повторный визит один раз. В нём нет имени, почты или платёжных данных. PostHog и AliExpress могут устанавливать свои собственные файлы cookie в целях аналитики и отслеживания. Подробности см. в их политиках конфиденциальности. Если вы заходите из ЕС, Исландии, Лихтенштейна, Норвегии, Великобритании или Швейцарии, ни Shopli, ни PostHog не хранят на устройстве идентификатор для статистики: он действует, только пока открыта страница. Запись вашего визита мы тоже не ведём.',
        ],
      },
      {
        title: 'Запросы данных',
        content: [
          'Если у вас есть вопросы о том, какие данные Shopli собрала о вас, или для запроса удаления данных, свяжитесь с: ohadf2015@gmail.com',
        ],
      },
      {
        title: 'Внешние ссылки',
        content: [
          'Shopli не несёт ответственность за практику конфиденциальности AliExpress, PostHog или других сторонних сервисов. Пожалуйста, ознакомьтесь с их политиками конфиденциальности для получения информации о том, как они обрабатывают ваши данные.',
        ],
      },
    ],
  },
};

export default function PrivacyPage({ region, config, rtl }: PrivacyPageProps) {
  const lang = (config.lang || 'en') as keyof typeof CONTENT;
  const content = CONTENT[lang] || CONTENT.en;
  const pageUrl = `${SITE_URL}/${region}/privacy`;

  return (
    <>
      <SeoHead
        region={region}
        path="/privacy"
        title={content.title}
        description={content.description}
        canonical={pageUrl}
      />
      <Header currentRegion={region} dir={config.direction} />

      <main
        className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16"
        style={{ fontFamily: rtl ? "var(--font-assistant), system-ui, sans-serif" : undefined }}
      >
        <h1
          className="text-3xl md:text-4xl font-extrabold mb-8"
          style={{ color: 'var(--shopli-navy)' }}
        >
          {content.heading}
        </h1>

        <div className="space-y-8">
          {content.sections.map((section, idx) => (
            <section key={idx}>
              <h2
                className="text-xl font-bold mb-3"
                style={{ color: 'var(--shopli-navy)' }}
              >
                {section.title}
              </h2>
              <div className="space-y-2">
                {section.content.map((line, lineIdx) => (
                  <p
                    key={lineIdx}
                    className="text-base leading-relaxed"
                    style={{ color: line.startsWith('•') ? 'var(--shopli-warm-gray)' : 'var(--shopli-warm-gray)' }}
                  >
                    {line}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = async ({ params, res }) => {
  const region = ((params?.region as string) || 'eu') as RegionCode;
  if (!isValidRegion(region)) return { notFound: true };
  const config = getRegion(region);
  const rtl = config.direction === 'rtl';

  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');

  return {
    props: {
      region,
      config,
      rtl,
    },
  };
};
