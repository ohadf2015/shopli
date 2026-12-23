import { GetServerSideProps } from 'next';
import Header from '../../components/Header';
import { getRegion, isValidRegion, RegionCode, RegionConfig } from '../../lib/regions';
import SeoHead from '../../components/SeoHead';
import { SITE_URL } from '../../lib/seo';

interface ContactPageProps {
  region: RegionCode;
  config: RegionConfig;
  rtl: boolean;
}

interface ContactCopy {
  /** <title> and heading. */
  title: string;
  meta: string;
  heading: string;
  intro: string;
  topicsTitle: string;
  topics: string[];
  notTitle: string;
  not: string;
  helpTitle: string;
  help: string[];
  emailLabel: string;
}

const EMAIL = 'ohadf2015@gmail.com';

const CONTENT: Record<string, ContactCopy> = {
  en: {
    title: 'Contact Shopli',
    meta: 'Write to Shopli about a wrong price, a broken link, a product to add or a press question. Orders and refunds are handled by AliExpress.',
    heading: 'Contact Shopli',
    intro: 'Shopli is a small site that tracks AliExpress prices.',
    topicsTitle: 'Write to us about',
    topics: [
      'A price or deal verdict that looks wrong, with the product link.',
      'A link that does not open, or a product that has left AliExpress.',
      'A product or category you would like us to track.',
      'A press, partnership or data question.',
    ],
    notTitle: 'Orders and refunds',
    not: 'You buy on AliExpress, so your order, delivery and refund are handled by AliExpress and the seller. We cannot see or change them. Shopli earns a small commission if you buy through our links, and the price you pay is the same. If an order goes wrong, open a dispute on AliExpress under its buyer protection.',
    helpTitle: 'Before you write',
    help: [
      'To check a price yourself, paste an AliExpress link into the search box on the home page. It opens the product page, and once we have enough price history you will see today\'s price against the usual one.',
      'To hear when a price drops, leave your email in the price alert box on the product page. The site is free and needs no account.',
      'We record prices and order counts every day, and ratings come from AliExpress buyers. We do not test the products.',
    ],
    emailLabel: 'Email',
  },
  he: {
    title: 'יצירת קשר עם Shopli',
    meta: 'כתבו ל־Shopli על מחיר שגוי, קישור שבור, מוצר להוספה או שאלת עיתונות. הזמנות והחזרים מטופלים באליאקספרס.',
    heading: 'יצירת קשר',
    intro: 'Shopli הוא אתר קטן שמתעד מחירים באליאקספרס.',
    topicsTitle: 'כתבו לנו על',
    topics: [
      'מחיר או הערכת דיל שנראים לא נכונים, עם קישור למוצר.',
      'קישור שלא נפתח, או מוצר שירד מאליאקספרס.',
      'מוצר או קטגוריה שתרצו שנעקוב אחריהם.',
      'שאלה של עיתונות, שיתוף פעולה או נתונים.',
    ],
    notTitle: 'הזמנות והחזרים',
    not: 'הקנייה מתבצעת באליאקספרס, ולכן ההזמנה, המשלוח וההחזר מטופלים על ידי אליאקספרס והמוכר. אין לנו גישה אליהם ואנחנו לא יכולים לשנות אותם. Shopli מקבל עמלה קטנה אם קונים דרך הקישורים שלנו, והמחיר שלכם זהה. אם משהו משתבש בהזמנה, פותחים מחלוקת באליאקספרס לפי הגנת הקונה שלה.',
    helpTitle: 'לפני שכותבים',
    help: [
      'רוצים לבדוק מחיר? הדביקו קישור מאליאקספרס בשורת החיפוש שבדף הבית, ייפתח דף המוצר, וכשיש לנו מספיק היסטוריית מחירים תראו שם את המחיר של עכשיו מול המחיר הרגיל.',
      'רוצים לדעת כשהמחיר יורד? השאירו מייל בתיבת ההתראה שבדף המוצר. האתר חינמי ולא צריך לפתוח חשבון.',
      'את המחירים ואת מספר ההזמנות אנחנו מתעדים בכל יום, והדירוגים הם של הקונים באליאקספרס. את המוצרים עצמם אנחנו לא בודקים. מחיר יכול להשתנות בכל רגע, אז לפני שקונים כדאי לוודא אותו באליאקספרס.',
    ],
    emailLabel: 'דוא"ל',
  },
  fr: {
    title: 'Contacter Shopli',
    meta: 'Écrivez à Shopli pour un prix erroné, un lien cassé, un produit à ajouter ou une question presse. Commandes et remboursements relèvent d’AliExpress.',
    heading: 'Contacter Shopli',
    intro: 'Shopli est un petit site qui relève les prix d’AliExpress.',
    topicsTitle: 'Écrivez-nous pour',
    topics: [
      'Un prix ou un verdict qui semble faux, avec le lien du produit.',
      'Un lien qui ne s’ouvre pas, ou un produit retiré d’AliExpress.',
      'Un produit ou une catégorie que vous aimeriez voir suivi.',
      'Une question presse, partenariat ou données.',
    ],
    notTitle: 'Commandes et remboursements',
    not: 'Vous achetez sur AliExpress : la commande, la livraison et le remboursement sont gérés par AliExpress et le vendeur. Nous ne pouvons ni les voir ni les modifier. Shopli touche une petite commission si vous achetez via nos liens, et votre prix reste le même. En cas de problème avec une commande, ouvrez un litige sur AliExpress au titre de sa protection acheteur.',
    helpTitle: 'Avant d’écrire',
    help: [
      'Pour vérifier un prix vous-même, collez un lien AliExpress dans la barre de recherche de la page d’accueil. La fiche du produit s’ouvre et, quand nous avons assez d’historique, vous y voyez le prix du jour face au prix habituel.',
      'Pour être prévenu d’une baisse, laissez votre e-mail dans l’encadré d’alerte de la page produit. Le site est gratuit, sans compte.',
      'Nous relevons chaque jour les prix et le nombre de commandes, et les notes viennent des acheteurs d’AliExpress. Nous ne testons pas les produits.',
    ],
    emailLabel: 'E-mail',
  },
  de: {
    title: 'Shopli kontaktieren',
    meta: 'Schreib Shopli bei falschem Preis, defektem Link, Produktwunsch oder Presseanfrage. Bestellungen und Erstattungen laufen über AliExpress.',
    heading: 'Shopli kontaktieren',
    intro: 'Shopli ist eine kleine Seite, die AliExpress-Preise aufzeichnet.',
    topicsTitle: 'Schreib uns bei',
    topics: [
      'Einem Preis oder Urteil, das falsch aussieht, mit dem Produktlink.',
      'Einem Link, der nicht öffnet, oder einem Produkt, das bei AliExpress verschwunden ist.',
      'Einem Produkt oder einer Kategorie, die wir beobachten sollen.',
      'Einer Presse-, Partner- oder Datenfrage.',
    ],
    notTitle: 'Bestellungen und Erstattungen',
    not: 'Du kaufst bei AliExpress, daher übernehmen AliExpress und der Verkäufer Bestellung, Lieferung und Erstattung. Wir können sie weder einsehen noch ändern. Shopli erhält eine kleine Provision, wenn du über unsere Links kaufst, und dein Preis bleibt gleich. Läuft bei einer Bestellung etwas schief, eröffne bei AliExpress einen Streitfall im Rahmen des Käuferschutzes.',
    helpTitle: 'Bevor du schreibst',
    help: [
      'Du willst einen Preis selbst prüfen? Füge einen AliExpress-Link in das Suchfeld auf der Startseite ein. Die Produktseite öffnet sich, und sobald wir genug Preisverlauf haben, siehst du dort den heutigen Preis neben dem üblichen.',
      'Du willst von Preissenkungen erfahren? Trag deine E-Mail-Adresse in den Preisalarm auf der Produktseite ein. Die Seite ist kostenlos und braucht kein Konto.',
      'Wir erfassen täglich Preise und Bestellzahlen, die Bewertungen stammen von AliExpress-Käufern. Die Produkte selbst testen wir nicht.',
    ],
    emailLabel: 'E-Mail',
  },
  es: {
    title: 'Contactar con Shopli',
    meta: 'Escribe a Shopli por un precio erróneo, un enlace roto, un producto que añadir o una consulta de prensa. Pedidos y reembolsos los gestiona AliExpress.',
    heading: 'Contactar con Shopli',
    intro: 'Shopli es un sitio pequeño que registra precios de AliExpress.',
    topicsTitle: 'Escríbenos sobre',
    topics: [
      'Un precio o veredicto que parece erróneo, con el enlace del producto.',
      'Un enlace que no abre, o un producto que ya no está en AliExpress.',
      'Un producto o categoría que quieras que sigamos.',
      'Una consulta de prensa, colaboración o datos.',
    ],
    notTitle: 'Pedidos y reembolsos',
    not: 'Compras en AliExpress, así que el pedido, el envío y el reembolso los gestionan AliExpress y el vendedor. No podemos verlos ni cambiarlos. Shopli recibe una pequeña comisión si compras con nuestros enlaces, y tu precio no cambia. Si un pedido sale mal, abre una disputa en AliExpress dentro de su protección al comprador.',
    helpTitle: 'Antes de escribir',
    help: [
      'Para comprobar un precio, pega un enlace de AliExpress en el buscador de la página de inicio. Se abre la página del producto y, cuando tenemos suficiente historial, verás el precio de hoy frente al habitual.',
      'Para saber cuándo baja, deja tu correo en el aviso de precio de la página del producto. El sitio es gratis y no necesita cuenta.',
      'Registramos cada día los precios y el número de pedidos, y las valoraciones son de compradores de AliExpress. No probamos los productos.',
    ],
    emailLabel: 'Correo electrónico',
  },
  it: {
    title: 'Contatta Shopli',
    meta: 'Scrivi a Shopli per un prezzo sbagliato, un link rotto, un prodotto da aggiungere o una richiesta stampa. Ordini e rimborsi dipendono da AliExpress.',
    heading: 'Contatta Shopli',
    intro: 'Shopli è un piccolo sito che registra i prezzi di AliExpress.',
    topicsTitle: 'Scrivici per',
    topics: [
      'Un prezzo o un verdetto che sembra sbagliato, con il link del prodotto.',
      'Un link che non si apre, o un prodotto non più su AliExpress.',
      'Un prodotto o una categoria che vorresti seguissimo.',
      'Una domanda di stampa, collaborazione o dati.',
    ],
    notTitle: 'Ordini e rimborsi',
    not: 'Acquisti su AliExpress, quindi ordine, consegna e rimborso sono gestiti da AliExpress e dal venditore. Non possiamo vederli né modificarli. Shopli riceve una piccola commissione se acquisti dai nostri link, e il tuo prezzo resta lo stesso. Se un ordine ha problemi, apri una controversia su AliExpress nell’ambito della protezione acquirenti.',
    helpTitle: 'Prima di scrivere',
    help: [
      'Per controllare un prezzo, incolla un link AliExpress nella barra di ricerca della home. Si apre la pagina del prodotto e, quando abbiamo abbastanza storico, vedi il prezzo di oggi rispetto a quello abituale.',
      'Per sapere quando scende, lascia la tua email nell’avviso di prezzo sulla pagina del prodotto. Il sito è gratuito e non serve un account.',
      'Registriamo ogni giorno prezzi e numero di ordini, e le valutazioni sono degli acquirenti di AliExpress. Non testiamo i prodotti.',
    ],
    emailLabel: 'Email',
  },
  ru: {
    title: 'Связаться с Shopli',
    meta: 'Напишите Shopli о неверной цене, нерабочей ссылке, товаре для добавления или вопросе прессы. Заказы и возвраты обрабатывает AliExpress.',
    heading: 'Связаться с Shopli',
    intro: 'Shopli — небольшой сайт, который записывает цены AliExpress.',
    topicsTitle: 'Пишите нам о',
    topics: [
      'Цене или оценке сделки, которая кажется неверной, со ссылкой на товар.',
      'Ссылке, которая не открывается, или товаре, который пропал с AliExpress.',
      'Товаре или категории, за которыми стоит следить.',
      'Вопросе прессы, партнёрства или данных.',
    ],
    notTitle: 'Заказы и возвраты',
    not: 'Вы покупаете на AliExpress, поэтому заказ, доставку и возврат обрабатывают AliExpress и продавец. Мы не видим их и не можем изменить. Shopli получает небольшую комиссию, если вы покупаете по нашим ссылкам, а ваша цена не меняется. Если с заказом что-то не так, откройте спор на AliExpress в рамках защиты покупателя.',
    helpTitle: 'Прежде чем писать',
    help: [
      'Чтобы проверить цену самим, вставьте ссылку AliExpress в строку поиска на главной странице. Откроется страница товара, и когда истории цен достаточно, вы увидите сегодняшнюю цену рядом с обычной.',
      'Чтобы узнать о снижении, оставьте почту в блоке уведомления о цене на странице товара. Сайт бесплатный и не требует регистрации.',
      'Мы каждый день записываем цены и число заказов, а оценки ставят покупатели AliExpress. Сами товары мы не проверяем.',
    ],
    emailLabel: 'Электронная почта',
  },
};

export default function ContactPage({ region, config, rtl }: ContactPageProps) {
  const lang = (config.lang || 'en') as keyof typeof CONTENT;
  const content = CONTENT[lang] || CONTENT.en;
  const pageUrl = `${SITE_URL}/${region}/contact`;

  return (
    <>
      <SeoHead
        region={region}
        path="/contact"
        title={`${content.title} | Shopli`}
        description={content.meta}
        canonical={pageUrl}
      />
      <Header currentRegion={region} dir={config.direction} />

      <main
        className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-16"
        style={{ fontFamily: rtl ? "var(--font-assistant), system-ui, sans-serif" : undefined }}
      >
        <h1
          className="text-3xl md:text-4xl font-extrabold mb-4"
          style={{ color: 'var(--shopli-navy)' }}
        >
          {content.heading}
        </h1>

        <p className="text-base leading-relaxed mb-8" style={{ color: 'var(--shopli-warm-gray)' }}>
          {content.intro}
        </p>

        <section className="mb-8">
          <h2 className="text-lg font-bold mb-3" style={{ color: 'var(--shopli-navy)' }}>
            {content.topicsTitle}
          </h2>
          <ul className="m-0 ps-5 flex flex-col gap-2 text-base leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
            {content.topics.map((topic) => (
              <li key={topic}>{topic}</li>
            ))}
          </ul>
        </section>

        <section className="mb-8">
          <h2 className="text-lg font-bold mb-2" style={{ color: 'var(--shopli-navy)' }}>
            {content.helpTitle}
          </h2>
          <div className="flex flex-col gap-3 text-base leading-relaxed" style={{ color: 'var(--shopli-warm-gray)' }}>
            {content.help.map((line) => (
              <p key={line} className="m-0">{line}</p>
            ))}
          </div>
        </section>

        <section className="p-6 rounded-lg border border-[#141414] mb-8" style={{ backgroundColor: 'var(--shopli-warm-card)' }}>
          <h2 className="text-lg font-bold mb-2" style={{ color: 'var(--shopli-navy)' }}>
            {content.emailLabel}
          </h2>
          <a
            href={`mailto:${EMAIL}`}
            dir="ltr"
            className="inline-block px-4 py-2 rounded-lg font-medium transition-all hover:opacity-90"
            style={{ backgroundColor: 'var(--shopli-orange)', color: 'var(--shopli-ink)' }}
          >
            {EMAIL}
          </a>
        </section>

        <section>
          <h2 className="text-lg font-bold mb-2" style={{ color: 'var(--shopli-navy)' }}>
            {content.notTitle}
          </h2>
          <p className="text-base leading-relaxed m-0" style={{ color: 'var(--shopli-warm-gray)' }}>
            {content.not}
          </p>
        </section>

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
