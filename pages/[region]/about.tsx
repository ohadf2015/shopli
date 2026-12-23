import { GetServerSideProps } from 'next';
import Header from '../../components/Header';
import FeaturedOn from '../../components/FeaturedOn';
import { getRegion, isValidRegion, RegionCode, RegionConfig } from '../../lib/regions';
import SeoHead from '../../components/SeoHead';
import { SITE_URL } from '../../lib/seo';

interface AboutPageProps {
  region: RegionCode;
  config: RegionConfig;
  rtl: boolean;
}

const CONTENT: Record<string, { title: string; heading: string; sections: Array<{ title: string; text: string }> }> = {
  en: {
    title: 'About Shopli',
    heading: 'About Shopli',
    sections: [
      {
        title: 'What is Shopli?',
        text: 'Shopli is an independent deal-curation website. It records AliExpress prices every day and shows whether a discount is genuine, by comparing the price now with what the same product usually costs. Prices are in euros for Europe, pounds for the UK, dollars for the US and shekels for Israel. Paste an AliExpress link into the search box to check it, or leave your email on a product page to hear when its price drops. It is free to use and there is no account to open.',
      },
      {
        title: 'We are not AliExpress',
        text: 'Shopli is not owned by, affiliated with (except through the public affiliate program), or endorsed by Alibaba Group or AliExpress beyond the affiliate commission structure. You buy on AliExpress, under its buyer protection, so if an order goes wrong you open a dispute there. Shopli cannot see or change it. Our price history covers AliExpress listings only. We do not test products ourselves: prices and order counts are what we record on AliExpress every day, and ratings come from its buyers. All product images, trademarks, and product listings belong to their respective owners.',
      },
      {
        title: 'How we make money',
        text: 'Shopli earns a commission on qualifying purchases made through our affiliate links. This commission comes from AliExpress at no extra cost to you. The commission we earn does not influence which products we show or how we rank them. Rankings come from price, rating and order data, plus which products visitors to Shopli open.',
      },
      {
        title: 'Operator',
        text: 'Shopli is operated by Ohad Fisher, based in Israel. Contact: ohadf2015@gmail.com',
      },
    ],
  },
  he: {
    title: 'על שופלי',
    heading: 'על שופלי',
    sections: [
      {
        title: 'מה זה שופלי?',
        text: 'שופלי היא אתר עצמאי שמתעד כל יום מחירים באליאקספרס ומראה אם ההנחה אמיתית: אנחנו משווים את המחיר עכשיו למחיר הרגיל של אותו מוצר. המחירים בישראל מוצגים בשקלים. אפשר להדביק קישור מאליאקספרס בשורת החיפוש ולבדוק אותו, או להשאיר מייל בדף המוצר ולקבל הודעה כשהמחיר יורד. האתר חינמי ולא צריך לפתוח חשבון.',
      },
      {
        title: 'אנחנו לא אליאקספרס',
        text: 'שופלי אינה שייכת לאליאקספרס או ל-Alibaba Group ואינה פועלת מטעמן. הקשר היחיד בינינו הוא תוכנית השותפים הפתוחה לציבור. הקנייה נעשית באליאקספרס ובכפוף להגנת הקונה שלה, ולכן אם יש בעיה בהזמנה פותחים מחלוקת שם. לנו אין גישה להזמנות. היסטוריית המחירים שלנו היא של מוצרים באליאקספרס בלבד. אנחנו גם לא בודקים את המוצרים בעצמנו: את המחירים ואת מספר ההזמנות אנחנו מתעדים באליאקספרס כל יום, והדירוגים הם של הקונים שם. תמונות המוצרים, הסימנים המסחריים ותיאורי המוצרים שייכים לבעליהם.',
      },
      {
        title: 'איך אנחנו מרוויחים כסף',
        text: 'שופלי מקבלת עמלה מאליאקספרס על קניות שנעשות דרך הקישורים באתר, בלי שום עלות נוספת לכם. העמלה לא משפיעה על המוצרים שאנחנו מציגים ולא על הדירוג שלהם. הדירוג נקבע לפי נתוני המחיר, הביקורות וההזמנות, ולפי המוצרים שגולשים בשופלי פותחים.',
      },
      {
        title: 'מפעיל',
        text: 'שופלי מופעלת על ידי אוהד פישר, תושב ישראל. יצירת קשר: ohadf2015@gmail.com',
      },
    ],
  },
  fr: {
    title: 'À propos de Shopli',
    heading: 'À propos de Shopli',
    sections: [
      {
        title: 'Qu\'est-ce que Shopli ?',
        text: 'Shopli est un site indépendant de curation d\'offres. Il relève chaque jour les prix d\'AliExpress et montre si une remise est réelle, en comparant le prix du moment au prix habituel du même produit. Pour la France, les prix sont en euros. Collez un lien AliExpress dans la recherche pour le vérifier, ou laissez votre e-mail sur la page d’un produit pour être prévenu quand son prix baisse. Le site est gratuit et il n\'y a pas de compte à créer.',
      },
      {
        title: 'Nous ne sommes pas AliExpress',
        text: 'Shopli n\'est pas détenue par AliExpress, n\'est pas associée (sauf par le programme d\'affiliation public) et n\'est pas approuvée par le groupe Alibaba ou AliExpress au-delà de la structure de commission d\'affiliation. Vous achetez sur AliExpress, avec sa protection acheteur : en cas de problème, c\'est là que vous ouvrez un litige. Shopli ne peut ni voir ni modifier votre commande. Notre historique de prix ne couvre que les annonces d\'AliExpress. Nous ne testons pas les produits : les prix et les nombres de commandes sont ceux que nous relevons chaque jour sur AliExpress, et les notes viennent de ses acheteurs. Toutes les images de produits, marques et listes de produits appartiennent à leurs propriétaires respectifs.',
      },
      {
        title: 'Comment nous gagnons de l\'argent',
        text: 'Shopli gagne une commission sur les achats qualifiants effectués via nos liens d\'affiliation. Cette commission provient d\'AliExpress à aucun coût supplémentaire pour vous. La commission que nous gagnons n\'influence pas les produits que nous montrons ni leur classement. Le classement repose sur les données de prix, de notes et de commandes, et sur les produits que les visiteurs de Shopli ouvrent.',
      },
      {
        title: 'Opérateur',
        text: 'Shopli est exploitée par Ohad Fisher, basée en Israël. Contact : ohadf2015@gmail.com',
      },
    ],
  },
  de: {
    title: 'Über Shopli',
    heading: 'Über Shopli',
    sections: [
      {
        title: 'Was ist Shopli?',
        text: 'Shopli ist eine unabhängige Deal-Kuratierungswebsite. Wir erfassen täglich Preise auf AliExpress und zeigen, ob ein Rabatt echt ist: Wir vergleichen den aktuellen Preis mit dem, was dasselbe Produkt sonst kostet. Für Deutschland stehen die Preise in Euro. Fügen Sie einen AliExpress-Link in die Suche ein, um ihn zu prüfen, oder hinterlassen Sie auf einer Produktseite Ihre E-Mail-Adresse und erfahren Sie, wenn der Preis sinkt. Die Seite ist kostenlos, ein Konto brauchen Sie nicht.',
      },
      {
        title: 'Wir sind nicht AliExpress',
        text: 'Shopli ist weder Eigentum von noch verbunden mit (außer durch das öffentliche Partnerprogramm) noch von der Alibaba-Gruppe oder AliExpress gebilligt, außer für die Provisionsstruktur des Partners. Sie kaufen bei AliExpress und mit dessen Käuferschutz. Geht bei einer Bestellung etwas schief, eröffnen Sie dort einen Streitfall; Shopli kann Bestellungen weder einsehen noch ändern. Unser Preisverlauf umfasst nur Angebote auf AliExpress. Wir testen die Produkte nicht selbst: Preise und Bestellzahlen erfassen wir täglich auf AliExpress, die Bewertungen stammen von den Käufern dort. Alle Produktbilder, Marken und Produktlisten gehören ihren jeweiligen Eigentümern.',
      },
      {
        title: 'Wie wir Geld verdienen',
        text: 'Shopli verdient eine Provision auf qualifizierende Käufe über unsere Affiliate-Links. Diese Provision kommt von AliExpress ohne zusätzliche Kosten für Sie. Die Provision, die wir verdienen, beeinflusst nicht, welche Produkte wir anzeigen oder wie wir sie reihen. Die Reihenfolge ergibt sich aus Preis-, Bewertungs- und Bestelldaten sowie daraus, welche Produkte Besucher auf Shopli öffnen.',
      },
      {
        title: 'Betreiber',
        text: 'Shopli wird von Ohad Fisher mit Sitz in Israel betrieben. Kontakt: ohadf2015@gmail.com',
      },
    ],
  },
  es: {
    title: 'Acerca de Shopli',
    heading: 'Acerca de Shopli',
    sections: [
      {
        title: '¿Qué es Shopli?',
        text: 'Shopli es un sitio independiente de curación de ofertas. Registra cada día los precios de AliExpress y muestra si un descuento es real, comparando el precio actual con lo que suele costar el mismo producto. Para España, los precios están en euros. Pega un enlace de AliExpress en el buscador para comprobarlo, o deja tu correo en la página de un producto para saber cuándo baja de precio. Es gratis y no hay que crear una cuenta.',
      },
      {
        title: 'No somos AliExpress',
        text: 'Shopli no es propiedad de AliExpress, no está afiliada (excepto a través del programa de afiliados público) ni está respaldada por el grupo Alibaba o AliExpress más allá de la estructura de comisión de afiliados. Compras en AliExpress, con su protección al comprador, así que si hay un problema con el pedido abres una disputa allí. Shopli no puede verlo ni cambiarlo. Nuestro historial de precios solo cubre los anuncios de AliExpress. Tampoco probamos los productos: los precios y el número de pedidos son los que registramos cada día en AliExpress, y las valoraciones son de sus compradores. Todas las imágenes de productos, marcas comerciales y listados de productos pertenecen a sus respectivos propietarios.',
      },
      {
        title: 'Cómo ganamos dinero',
        text: 'Shopli gana una comisión en compras calificadas realizadas a través de nuestros enlaces de afiliados. Esta comisión proviene de AliExpress sin costo adicional para ti. La comisión que ganamos no influye en qué productos mostramos ni cómo los ordenamos. El orden se basa en datos de precio, valoraciones y pedidos, y en los productos que abren los visitantes de Shopli.',
      },
      {
        title: 'Operador',
        text: 'Shopli es operada por Ohad Fisher, con sede en Israel. Contacto: ohadf2015@gmail.com',
      },
    ],
  },
  it: {
    title: 'Chi siamo',
    heading: 'Chi siamo',
    sections: [
      {
        title: 'Cos\'è Shopli?',
        text: 'Shopli è un sito indipendente di cura delle offerte. Registra ogni giorno i prezzi di AliExpress e mostra se uno sconto è reale, confrontando il prezzo di adesso con quanto costa di solito lo stesso prodotto. Per l\'Italia i prezzi sono in euro. Incolla un link di AliExpress nella ricerca per controllarlo, oppure lascia la tua email nella pagina di un prodotto per sapere quando il prezzo scende. È gratis e non serve creare un account.',
      },
      {
        title: 'Non siamo AliExpress',
        text: 'Shopli non è di proprietà di AliExpress, non è affiliata (se non attraverso il programma di affiliazione pubblico) e non è approvata dal gruppo Alibaba o AliExpress al di là della struttura delle commissioni di affiliazione. Compri su AliExpress, con la sua protezione acquirenti: se qualcosa va storto con l\'ordine, apri lì una controversia. Shopli non può vederlo né modificarlo. Il nostro storico dei prezzi copre solo gli annunci di AliExpress. Non proviamo i prodotti: prezzi e numero di ordini sono quelli che registriamo ogni giorno su AliExpress, e le valutazioni sono dei suoi acquirenti. Tutte le immagini dei prodotti, i marchi e gli elenchi dei prodotti appartengono ai rispettivi proprietari.',
      },
      {
        title: 'Come guadagniamo',
        text: 'Shopli guadagna una commissione sugli acquisti idonei effettuati attraverso i nostri link di affiliazione. Questa commissione viene da AliExpress senza costi aggiuntivi per te. La commissione che guadagniamo non influenza quali prodotti mostriamo o come li ordiniamo. L\'ordine si basa su dati di prezzo, valutazioni e ordini, e sui prodotti che i visitatori di Shopli aprono.',
      },
      {
        title: 'Operatore',
        text: 'Shopli è gestita da Ohad Fisher, con sede in Israele. Contatti: ohadf2015@gmail.com',
      },
    ],
  },
  ru: {
    title: 'О Shopli',
    heading: 'О Shopli',
    sections: [
      {
        title: 'Что такое Shopli?',
        text: 'Shopli — это независимый сайт по кураторству предложений. Мы каждый день записываем цены на AliExpress и показываем, настоящая ли скидка: сравниваем цену сейчас с обычной ценой того же товара. Цены указаны в шекелях. Вставьте ссылку с AliExpress в строку поиска, чтобы проверить товар, или оставьте почту на странице товара, чтобы узнать, когда цена упадёт. Сайт бесплатный, аккаунт не нужен.',
      },
      {
        title: 'Мы не AliExpress',
        text: 'Shopli не принадлежит AliExpress, не аффилирована с ней (кроме публичной партнёрской программы) и не одобрена группой Alibaba или AliExpress за пределами структуры комиссии аффилиата. Вы покупаете на AliExpress, и там же действует защита покупателя: если с заказом что-то не так, откройте спор на AliExpress. Shopli не видит заказы и не может их изменить. История цен у нас есть только по товарам с AliExpress. Сами товары мы не тестируем: цены и число заказов мы каждый день записываем с AliExpress, а оценки ставят его покупатели. Все изображения товаров, торговые марки и списки товаров принадлежат их владельцам.',
      },
      {
        title: 'Как мы зарабатываем',
        text: 'Shopli получает комиссию за квалифицирующие покупки, совершённые по нашим партнёрским ссылкам. Эта комиссия поступает от AliExpress без дополнительных затрат для вас. Комиссия, которую мы зарабатываем, не влияет на то, какие товары мы показываем, и на их порядок. Порядок определяется данными о цене, оценках и заказах, а также тем, какие товары открывают посетители Shopli.',
      },
      {
        title: 'Оператор',
        text: 'Shopli управляется Охадом Фишером, базируется в Израиле. Контакты: ohadf2015@gmail.com',
      },
    ],
  },
};

export default function AboutPage({ region, config, rtl }: AboutPageProps) {
  const lang = (config.lang || 'en') as keyof typeof CONTENT;
  const content = CONTENT[lang] || CONTENT.en;
  const pageUrl = `${SITE_URL}/${region}/about`;

  return (
    <>
      <SeoHead
        region={region}
        path="/about"
        title={content.title}
        description={content.sections[0].text}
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
              <p
                className="text-base leading-relaxed"
                style={{ color: 'var(--shopli-warm-gray)' }}
              >
                {section.text}
              </p>
            </section>
          ))}
        </div>
      </main>
      <FeaturedOn lang={config.lang} />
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
