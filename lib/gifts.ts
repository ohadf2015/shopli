import type { SlotRule } from './slot-match';
import { inWindow } from './trend-calendar';
import { NAV_LABELS } from './nav-labels';

/** Gift edits are written in all seven site languages, so every region gets the pages. */
export type GiftLang = 'en' | 'he' | 'fr' | 'de' | 'es' | 'it' | 'ru';
export const GIFT_LANGS: GiftLang[] = ['en', 'he', 'fr', 'de', 'es', 'it', 'ru'];
export const GIFT_REGIONS = ['il', 'eu', 'us', 'uk', 'fr', 'de', 'es', 'it', 'ru'] as const;

export const isGiftLang = (lang: string): lang is GiftLang => (GIFT_LANGS as string[]).includes(lang);

type L = Record<GiftLang, string>;

export interface GiftSlot extends SlotRule {
  key: string;
  keywords: string[];
  caption: L;
  line: L;
  /** What to check on the listing before ordering. */
  tip: L;
}

export interface GiftTheme {
  slug: string;
  glyph: string;
  /** Two colours for the page's hero and tiles. */
  tones: [string, string];
  /** Light text on the tones. */
  title: L;
  metaTitle: L;
  metaDesc: L;
  hub: L;
  h1: L;
  intro: L;
  slots: GiftSlot[];
  /** Highest price a card may show, in each region's currency. */
  priceCap?: Record<string, number>;
  /** Month/day window the page is open each year; outside it the page is not served or linked. */
  window?: { from: [number, number]; to: [number, number] };
  /** Put listings we hold a daily order rate for (lib/trending-pages.ts ratesFor) ahead of the rest. */
  recordedFirst?: boolean;
}

export const FIDGET_CAP: Record<string, number> = { il: 35, eu: 9, us: 10, uk: 8, fr: 9, de: 9, es: 9, it: 9, ru: 35 };

export const GIFT_THEMES: GiftTheme[] = [
  {
    slug: 'retro-cameras',
    glyph: '📷',
    tones: ['#2b1d3a', '#7a3b52'],
    title: { en: 'Retro and mini cameras', he: 'מצלמות רטרו ומיני', fr: 'Appareils photo rétro et mini', de: 'Retro- und Minikameras', es: 'Cámaras retro y mini', it: 'Fotocamere retrò e mini', ru: 'Ретро- и мини-камеры' },
    metaTitle: { en: 'Retro and mini digital cameras from AliExpress', he: 'מצלמות רטרו ומצלמות דיגיטליות קטנות מאליאקספרס', fr: 'Appareils photo rétro et mini appareils numériques sur AliExpress', de: 'Retro- und Mini-Digitalkameras von AliExpress', es: 'Cámaras retro y minicámaras digitales de AliExpress', it: 'Fotocamere retrò e mini fotocamere digitali da AliExpress', ru: 'Ретро-камеры и маленькие цифровые камеры с AliExpress' },
    metaDesc: {
      en: 'Compact digital cameras, kids cameras and instant-print cameras from AliExpress, with the daily price record on each listing.',
      he: 'מצלמות דיגיטליות קטנות, מצלמות לילדים ומצלמות הדפסה מיידית מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
      fr: 'Petits appareils photo numériques, appareils pour enfants et appareils à impression instantanée sur AliExpress, avec l’historique des prix relevé chaque jour.',
      de: 'Kompakte Digitalkameras, Kinderkameras und Sofortdruckkameras von AliExpress, mit dem täglich erfassten Preisverlauf zu jedem Angebot.',
      es: 'Cámaras digitales compactas, cámaras para niños y cámaras de impresión instantánea de AliExpress, con el historial de precios registrado cada día.',
      it: 'Fotocamere digitali compatte, fotocamere per bambini e fotocamere a stampa istantanea da AliExpress, con lo storico dei prezzi registrato ogni giorno.',
      ru: 'Компактные цифровые камеры, детские камеры и камеры с мгновенной печатью с AliExpress, с историей цен, которую мы записываем каждый день.',
    },
    hub: { en: 'Pocket cameras for photos without the phone', he: 'מצלמות כיס לתמונות בלי הטלפון', fr: 'Des appareils de poche pour photographier sans le téléphone', de: 'Taschenkameras für Fotos ohne Handy', es: 'Cámaras de bolsillo para hacer fotos sin el móvil', it: 'Fotocamere tascabili per foto senza il telefono', ru: 'Карманные камеры для снимков без телефона' },
    h1: { en: 'A camera that is only a camera', he: 'מצלמה שהיא רק מצלמה', fr: 'Un appareil qui ne fait que des photos', de: 'Eine Kamera, die nur eine Kamera ist', es: 'Una cámara que solo es una cámara', it: 'Una fotocamera che è solo una fotocamera', ru: 'Камера, которая просто камера' },
    intro: {
      en: 'Small digital cameras and instant printers for kids, teens and anyone who wants pictures without a screen full of notifications.',
      he: 'מצלמות דיגיטליות קטנות ומדפסות תמונה מיידיות לילדים, לנוער ולכל מי שרוצה לצלם בלי מסך מלא התראות.',
      fr: 'De petits appareils numériques et des imprimantes instantanées pour les enfants, les ados et tous ceux qui veulent des photos sans un écran plein de notifications.',
      de: 'Kleine Digitalkameras und Sofortdrucker für Kinder, Jugendliche und alle, die Fotos ohne einen Bildschirm voller Benachrichtigungen wollen.',
      es: 'Pequeñas cámaras digitales e impresoras instantáneas para niños, adolescentes y cualquiera que quiera fotos sin una pantalla llena de notificaciones.',
      it: 'Piccole fotocamere digitali e stampanti istantanee per bambini, ragazzi e chiunque voglia foto senza uno schermo pieno di notifiche.',
      ru: 'Маленькие цифровые камеры и принтеры мгновенной печати для детей, подростков и всех, кто хочет снимать без экрана, полного уведомлений.',
    },
    slots: [
      {
        key: 'digital',
        keywords: ['retro digital camera vintage', 'mini digital camera for kids', 'ccd compact camera'],
        match: ['digital camera', 'compact camera', 'retro camera', 'vintage camera', 'kids camera', 'children camera', 'point and shoot', 'ccd camera', 'mini camera'],
        not: ['security', 'cctv', 'ip camera', 'dash', 'car', 'drone', 'action', 'webcam', 'surveillance', 'lens', 'tripod', 'case', 'bag', 'strap', 'cover', 'doorbell', 'wifi', 'spy', 'hidden', 'baby', 'endoscope', 'borescope', 'thermal paper'],
        caption: { en: 'Digital cameras', he: 'מצלמות דיגיטליות', fr: 'Appareils numériques', de: 'Digitalkameras', es: 'Cámaras digitales', it: 'Fotocamere digitali', ru: 'Цифровые камеры' },
        line: { en: 'Pocket-size cameras with a small screen and a memory card slot.', he: 'מצלמות בגודל כף יד עם מסך קטן וחריץ לכרטיס זיכרון.', fr: 'Des appareils de poche avec un petit écran et un emplacement pour carte mémoire.', de: 'Taschenkameras mit kleinem Bildschirm und Steckplatz für eine Speicherkarte.', es: 'Cámaras de bolsillo con una pantalla pequeña y ranura para tarjeta de memoria.', it: 'Fotocamere tascabili con un piccolo schermo e uno slot per la scheda di memoria.', ru: 'Карманные камеры с маленьким экраном и слотом для карты памяти.' },
        tip: { en: 'Check the megapixel figure: many listings state the interpolated number, not the sensor. A memory card is usually sold separately.', he: 'בדקו את מספר המגה-פיקסלים: ברוב המודעות זה המספר המחושב ולא של החיישן. כרטיס זיכרון בדרך כלל נמכר בנפרד.', fr: 'Vérifiez le nombre de mégapixels : beaucoup d’annonces indiquent le chiffre interpolé, pas celui du capteur. La carte mémoire est souvent vendue séparément.', de: 'Prüfe die Megapixel-Angabe: Viele Angebote nennen den hochgerechneten Wert, nicht den des Sensors. Eine Speicherkarte wird meist separat verkauft.', es: 'Revisa la cifra de megapíxeles: muchos anuncios indican el número interpolado, no el del sensor. La tarjeta de memoria suele venderse aparte.', it: 'Controlla il valore in megapixel: molti annunci indicano il numero interpolato, non quello del sensore. La scheda di memoria di solito si vende a parte.', ru: 'Проверьте число мегапикселей: многие объявления указывают интерполированное значение, а не характеристики сенсора. Карта памяти обычно продаётся отдельно.' },
      },
      {
        key: 'instant',
        keywords: ['instant print camera for kids', 'mini instant photo printer', 'thermal print camera'],
        match: ['instant camera', 'instant print', 'print camera', 'photo printer', 'thermal printer'],
        not: ['security', 'cctv', 'drone', 'lens', 'case', 'bag', 'label', 'receipt', 'sticker paper', 'thermal paper', 'refill'],
        caption: { en: 'Instant-print cameras', he: 'מצלמות הדפסה מיידית', fr: 'Appareils à impression instantanée', de: 'Sofortdruckkameras', es: 'Cámaras de impresión instantánea', it: 'Fotocamere a stampa istantanea', ru: 'Камеры с мгновенной печатью' },
        line: { en: 'Take a picture, get a paper print a few seconds later.', he: 'מצלמים ומקבלים הדפסה על נייר כעבור כמה שניות.', fr: 'Prenez une photo et recevez un tirage papier quelques secondes plus tard.', de: 'Foto machen, ein paar Sekunden später kommt ein Papierabzug heraus.', es: 'Haz una foto y obtén una copia en papel unos segundos después.', it: 'Scatta una foto e ottieni una stampa su carta pochi secondi dopo.', ru: 'Сделайте снимок и через несколько секунд получите отпечаток на бумаге.' },
        tip: { en: 'Thermal paper rolls are a running cost. Check which rolls fit and whether any come in the box.', he: 'גלילי נייר תרמי הם הוצאה שוטפת. בדקו איזה נייר מתאים והאם מגיע גליל בקופסה.', fr: 'Les rouleaux de papier thermique sont une dépense récurrente. Vérifiez quels rouleaux conviennent et si l’un d’eux est fourni dans la boîte.', de: 'Thermopapierrollen sind laufende Kosten. Prüfe, welche Rollen passen und ob eine in der Box liegt.', es: 'Los rollos de papel térmico son un gasto continuo. Revisa qué rollos encajan y si alguno viene en la caja.', it: 'I rotoli di carta termica sono una spesa ricorrente. Controlla quali rotoli sono compatibili e se ce n’è uno nella confezione.', ru: 'Рулоны термобумаги — постоянный расход. Проверьте, какие рулоны подходят и есть ли рулон в коробке.' },
      },
      {
        key: 'keepsakes',
        keywords: ['photo album mini pocket', 'instant photo album 3 inch', 'hanging photo frame clips'],
        match: ['photo album', 'photo frame', 'photo holder', 'photo clip', 'picture frame'],
        not: ['wedding dress', 'baby book', 'car', 'digital frame', 'ai', 'hook'],
        caption: { en: 'Albums and frames', he: 'אלבומים ומסגרות', fr: 'Albums et cadres', de: 'Alben und Rahmen', es: 'Álbumes y marcos', it: 'Album e cornici', ru: 'Альбомы и рамки' },
        line: { en: 'A place for the prints, which makes the camera a complete gift.', he: 'מקום להדפסות, ככה המצלמה הופכת למתנה שלמה.', fr: 'Un endroit pour les tirages, qui fait de l’appareil un cadeau complet.', de: 'Ein Platz für die Abzüge, der die Kamera zum kompletten Geschenk macht.', es: 'Un sitio para las copias, que convierte la cámara en un regalo completo.', it: 'Un posto per le stampe, che rende la fotocamera un regalo completo.', ru: 'Место для отпечатков, благодаря которому камера становится полноценным подарком.' },
        tip: { en: 'Match the sleeve size to the print size in centimetres.', he: 'התאימו את גודל הכיס לגודל ההדפסה בסנטימטרים.', fr: 'Faites correspondre la taille des pochettes à celle des tirages, en centimètres.', de: 'Stimme die Größe der Einsteckhüllen in Zentimetern auf die Größe der Abzüge ab.', es: 'Haz coincidir el tamaño de las fundas con el de las copias, en centímetros.', it: 'Abbina la misura delle tasche a quella delle stampe, in centimetri.', ru: 'Подберите размер кармашков под размер отпечатков в сантиметрах.' },
      },
    ],
  },
  {
    slug: 'projectors',
    glyph: '🎬',
    tones: ['#10203f', '#3a2f7a'],
    title: { en: 'Mini and star projectors', he: 'מקרנים קטנים ומקרני כוכבים', fr: 'Mini-projecteurs et projecteurs d’étoiles', de: 'Mini- und Sternenprojektoren', es: 'Miniproyectores y proyectores de estrellas', it: 'Mini proiettori e proiettori di stelle', ru: 'Мини-проекторы и звёздные проекторы' },
    metaTitle: { en: 'Mini projectors and star projector night lights', he: 'מקרנים קטנים ומנורות לילה מקרינות כוכבים', fr: 'Mini-projecteurs et veilleuses projecteurs d’étoiles', de: 'Mini-Projektoren und Sternenprojektor-Nachtlichter', es: 'Miniproyectores y luces nocturnas de proyector de estrellas', it: 'Mini proiettori e luci notturne a proiezione di stelle', ru: 'Мини-проекторы и ночники-проекторы звёздного неба' },
    metaDesc: {
      en: 'Portable home-cinema projectors and galaxy night lights from AliExpress, with the daily price record on each listing.',
      he: 'מקרנים ניידים לקולנוע ביתי ומנורות לילה בצורת גלקסיה מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
      fr: 'Projecteurs portables de home cinéma et veilleuses galaxie sur AliExpress, avec l’historique des prix relevé chaque jour.',
      de: 'Tragbare Heimkino-Projektoren und Galaxie-Nachtlichter von AliExpress, mit dem täglich erfassten Preisverlauf zu jedem Angebot.',
      es: 'Proyectores portátiles de cine en casa y luces nocturnas de galaxia de AliExpress, con el historial de precios registrado cada día.',
      it: 'Proiettori portatili per home cinema e luci notturne galassia da AliExpress, con lo storico dei prezzi registrato ogni giorno.',
      ru: 'Портативные проекторы для домашнего кинотеатра и ночники «галактика» с AliExpress, с историей цен, которую мы записываем каждый день.',
    },
    hub: { en: 'A cinema on the wall, or the stars on the ceiling', he: 'קולנוע על הקיר או כוכבים על התקרה', fr: 'Un cinéma sur le mur, ou les étoiles au plafond', de: 'Ein Kino an der Wand oder Sterne an der Decke', es: 'Un cine en la pared o las estrellas en el techo', it: 'Un cinema sul muro, o le stelle sul soffitto', ru: 'Кино на стене или звёзды на потолке' },
    h1: { en: 'Turn any wall into a screen', he: 'כל קיר הופך למסך', fr: 'Transformez n’importe quel mur en écran', de: 'Mach jede Wand zur Leinwand', es: 'Convierte cualquier pared en una pantalla', it: 'Trasforma qualsiasi parete in uno schermo', ru: 'Превратите любую стену в экран' },
    intro: {
      en: 'Small projectors for movie nights, and galaxy projectors for a child\'s room. Compare the listed brightness and resolution before you pick one.',
      he: 'מקרנים קטנים לערבי סרט ומקרני גלקסיה לחדר ילדים. השוו את הבהירות והרזולוציה שבמודעה לפני שבוחרים.',
      fr: 'De petits projecteurs pour les soirées cinéma et des projecteurs galaxie pour une chambre d’enfant. Comparez la luminosité et la résolution indiquées avant de choisir.',
      de: 'Kleine Projektoren für Filmabende und Galaxie-Projektoren fürs Kinderzimmer. Vergleiche die angegebene Helligkeit und Auflösung, bevor du einen auswählst.',
      es: 'Pequeños proyectores para noches de cine y proyectores de galaxia para la habitación de un niño. Compara el brillo y la resolución indicados antes de elegir.',
      it: 'Piccoli proiettori per le serate cinema e proiettori galassia per la cameretta. Confronta luminosità e risoluzione indicate prima di scegliere.',
      ru: 'Маленькие проекторы для кино вечером и проекторы «галактика» для детской. Сравните указанную яркость и разрешение, прежде чем выбрать.',
    },
    slots: [
      {
        key: 'mini',
        keywords: ['mini portable projector 1080p', 'android wifi bluetooth projector', 'home cinema projector'],
        match: ['projector', 'projetor'],
        not: ['star', 'galaxy', 'aurora', 'night light', 'lamp', 'nebula', 'astronaut', 'screen', 'mount', 'bracket', 'lens', 'bulb', 'remote', 'cable', 'case', 'bag', 'holder', 'stand', 'tripod', 'stage', 'dj', 'disco', 'car', 'logo', 'door', 'ceiling', 'christmas', 'hologram', 'hud', 'spare', 'replacement', 'keychain', 'pen', 'torch', 'flashlight', 'cartoon'],
        caption: { en: 'Mini projectors', he: 'מקרנים קטנים', fr: 'Mini-projecteurs', de: 'Mini-Projektoren', es: 'Miniproyectores', it: 'Mini proiettori', ru: 'Мини-проекторы' },
        line: { en: 'Pocket and shelf projectors for movies, games and slides.', he: 'מקרנים למדף ולתיק לסרטים, משחקים ומצגות.', fr: 'Des projecteurs de poche et d’étagère pour les films, les jeux et les diaporamas.', de: 'Projektoren für Tasche und Regal, für Filme, Spiele und Folien.', es: 'Proyectores de bolsillo y de estantería para películas, juegos y presentaciones.', it: 'Proiettori tascabili e da mensola per film, giochi e presentazioni.', ru: 'Карманные и настольные проекторы для фильмов, игр и презентаций.' },
        tip: { en: 'Lumens on the listing are often "supported" figures. Look for ANSI lumens, and plan for a dark room.', he: 'הלומנים במודעה הם לרוב נתון "נתמך". חפשו ANSI lumens ותכננו חדר חשוך.', fr: 'Les lumens indiqués dans l’annonce sont souvent des valeurs « prises en charge ». Cherchez les lumens ANSI et prévoyez une pièce sombre.', de: 'Die Lumen-Angabe im Angebot ist oft ein „unterstützter“ Wert. Achte auf ANSI-Lumen und plane einen dunklen Raum ein.', es: 'Los lúmenes del anuncio suelen ser cifras «compatibles». Busca lúmenes ANSI y prevé una habitación oscura.', it: 'I lumen indicati nell’annuncio sono spesso valori «supportati». Cerca i lumen ANSI e prevedi una stanza buia.', ru: 'Люмены в объявлении часто означают «поддерживаемое» значение. Ищите люмены ANSI и рассчитывайте на тёмную комнату.' },
      },
      {
        key: 'star',
        keywords: ['galaxy star projector night light', 'astronaut projector lamp', 'aurora projector light'],
        match: ['star projector', 'galaxy projector', 'astronaut projector', 'nebula projector', 'starry projector', 'sky projector', 'galaxy night light', 'aurora projector', 'starry sky'],
        also: ['projector', 'light', 'lamp'],
        not: ['screen', 'mount', 'replacement', 'car'],
        caption: { en: 'Star and galaxy projectors', he: 'מקרני כוכבים וגלקסיה', fr: 'Projecteurs d’étoiles et de galaxie', de: 'Sternen- und Galaxie-Projektoren', es: 'Proyectores de estrellas y galaxia', it: 'Proiettori di stelle e galassia', ru: 'Проекторы звёзд и галактики' },
        line: { en: 'A night light that fills the ceiling with moving stars.', he: 'מנורת לילה שממלאת את התקרה בכוכבים נעים.', fr: 'Une veilleuse qui remplit le plafond d’étoiles en mouvement.', de: 'Ein Nachtlicht, das die Decke mit bewegten Sternen füllt.', es: 'Una luz nocturna que llena el techo de estrellas en movimiento.', it: 'Una luce notturna che riempie il soffitto di stelle in movimento.', ru: 'Ночник, который заполняет потолок движущимися звёздами.' },
        tip: { en: 'Check the power source (USB or battery) and whether the remote or a speaker is included.', he: 'בדקו את מקור המתח (USB או סוללה) והאם שלט או רמקול כלולים.', fr: 'Vérifiez l’alimentation (USB ou piles) et si la télécommande ou une enceinte est incluse.', de: 'Prüfe die Stromversorgung (USB oder Batterie) und ob Fernbedienung oder Lautsprecher dabei sind.', es: 'Revisa la alimentación (USB o pilas) y si incluye mando a distancia o altavoz.', it: 'Controlla l’alimentazione (USB o batterie) e se sono inclusi il telecomando o un altoparlante.', ru: 'Проверьте питание (USB или батарейки) и есть ли в комплекте пульт или динамик.' },
      },
      {
        key: 'screens',
        keywords: ['projector screen portable foldable', 'projector tripod stand'],
        match: ['projector screen', 'projection screen', 'projector stand', 'projector tripod'],
        not: ['replacement', 'car'],
        caption: { en: 'Screens and stands', he: 'מסכים ומעמדים', fr: 'Écrans et supports', de: 'Leinwände und Stative', es: 'Pantallas y soportes', it: 'Schermi e supporti', ru: 'Экраны и подставки' },
        line: { en: 'A fold-up screen or a stand to aim the picture where you want it.', he: 'מסך מתקפל או מעמד שמכוון את התמונה לאן שרוצים.', fr: 'Un écran pliable ou un support pour orienter l’image où vous le souhaitez.', de: 'Eine faltbare Leinwand oder ein Stativ, um das Bild dorthin zu richten, wo du es willst.', es: 'Una pantalla plegable o un soporte para dirigir la imagen donde quieras.', it: 'Uno schermo pieghevole o un supporto per orientare l’immagine dove vuoi.', ru: 'Складной экран или подставка, чтобы направить изображение туда, куда нужно.' },
        tip: { en: 'Match the screen\'s diagonal in inches to how far the projector sits from the wall.', he: 'התאימו את אלכסון המסך באינצ\'ים למרחק המקרן מהקיר.', fr: 'Adaptez la diagonale de l’écran, en pouces, à la distance entre le projecteur et le mur.', de: 'Stimme die Bilddiagonale der Leinwand in Zoll auf den Abstand zwischen Projektor und Wand ab.', es: 'Ajusta la diagonal de la pantalla, en pulgadas, a la distancia entre el proyector y la pared.', it: 'Abbina la diagonale dello schermo, in pollici, alla distanza tra il proiettore e la parete.', ru: 'Сопоставьте диагональ экрана в дюймах с расстоянием от проектора до стены.' },
      },
    ],
  },
  {
    slug: 'cozy-winter',
    glyph: '🧣',
    tones: ['#3a2417', '#8a4b2d'],
    title: { en: 'Cozy winter and draft-proofing', he: 'חורף חם ואטימת חללים', fr: 'Hiver cocooning et anti-courants d’air', de: 'Gemütlicher Winter und Zugluftschutz', es: 'Invierno acogedor y protección contra corrientes', it: 'Inverno accogliente e protezione dagli spifferi', ru: 'Уютная зима и защита от сквозняков' },
    metaTitle: { en: 'Draft-proofing, blankets and warm socks for winter', he: 'אטימת חלונות ודלתות, שמיכות וגרבי חורף', fr: 'Anti-courants d’air, plaids et chaussettes chaudes pour l’hiver', de: 'Zugluftstopper, Decken und warme Socken für den Winter', es: 'Burletes, mantas y calcetines calientes para el invierno', it: 'Paraspifferi, coperte e calze calde per l’inverno', ru: 'Уплотнители от сквозняков, пледы и тёплые носки на зиму' },
    metaDesc: {
      en: 'Weather stripping, door draft stoppers, heated blankets and warm slippers from AliExpress, with the daily price record on each listing.',
      he: 'סרטי איטום, מגיני רוח לדלת, שמיכות חימום ונעלי בית חמות מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
      fr: 'Joints d’étanchéité, bas de porte anti-courant d’air, couvertures chauffantes et chaussons chauds sur AliExpress, avec l’historique des prix relevé chaque jour.',
      de: 'Dichtungsbänder, Tür-Zugluftstopper, Heizdecken und warme Hausschuhe von AliExpress, mit dem täglich erfassten Preisverlauf zu jedem Angebot.',
      es: 'Burletes, protectores de corriente para puertas, mantas eléctricas y zapatillas calientes de AliExpress, con el historial de precios registrado cada día.',
      it: 'Guarnizioni, paraspifferi per porte, coperte elettriche e pantofole calde da AliExpress, con lo storico dei prezzi registrato ogni giorno.',
      ru: 'Уплотнители для окон, защита от сквозняков под дверью, электроодеяла и тёплые тапочки с AliExpress, с историей цен, которую мы записываем каждый день.',
    },
    hub: { en: 'Keep the cold out, then keep the warmth in', he: 'להשאיר את הקור בחוץ ואת החום בפנים', fr: 'Garder le froid dehors, puis garder la chaleur dedans', de: 'Die Kälte draußen lassen und die Wärme drinnen halten', es: 'Dejar el frío fuera y conservar el calor dentro', it: 'Tenere fuori il freddo e dentro il calore', ru: 'Не пустить холод внутрь и сохранить тепло' },
    h1: { en: 'Stop the draft before you turn up the heat', he: 'לאטום את הרוח לפני שמגבירים את החימום', fr: 'Coupez les courants d’air avant de monter le chauffage', de: 'Stopp die Zugluft, bevor du die Heizung hochdrehst', es: 'Corta la corriente de aire antes de subir la calefacción', it: 'Ferma lo spiffero prima di alzare il riscaldamento', ru: 'Уберите сквозняк, прежде чем прибавлять отопление' },
    intro: {
      en: 'Seals for gaps around doors and windows, blankets for the sofa and slippers for the floor. Cheap fixes that make a room feel warmer.',
      he: 'איטום לפערים סביב דלתות וחלונות, שמיכות לספה ונעלי בית לרצפה. פתרונות זולים שגורמים לחדר להרגיש חם יותר.',
      fr: 'Des joints pour les espaces autour des portes et des fenêtres, des plaids pour le canapé et des chaussons pour le sol. Des solutions peu chères qui rendent une pièce plus chaleureuse.',
      de: 'Dichtungen für Spalten an Türen und Fenstern, Decken fürs Sofa und Hausschuhe für den Boden. Günstige Lösungen, die einen Raum wärmer wirken lassen.',
      es: 'Sellos para los huecos alrededor de puertas y ventanas, mantas para el sofá y zapatillas para el suelo. Soluciones baratas que hacen que una habitación se sienta más cálida.',
      it: 'Guarnizioni per le fessure intorno a porte e finestre, coperte per il divano e pantofole per il pavimento. Soluzioni economiche che fanno sentire una stanza più calda.',
      ru: 'Уплотнители для щелей вокруг дверей и окон, пледы для дивана и тапочки для пола. Недорогие решения, от которых в комнате становится теплее.',
    },
    slots: [
      {
        key: 'draft',
        keywords: ['door draft stopper under door', 'window weather stripping seal tape', 'door bottom seal strip'],
        match: ['draft stopper', 'draught', 'weather strip', 'weatherstrip', 'window seal', 'door seal', 'sealing strip', 'insulation tape', 'door bottom', 'foam tape', 'window insulation'],
        not: ['car', 'auto', 'vehicle', 'truck', 'refrigerator', 'fridge', 'oven', 'rv', 'boat', 'pet', 'dog', 'cat', 'baby'],
        caption: { en: 'Doors and windows', he: 'דלתות וחלונות', fr: 'Portes et fenêtres', de: 'Türen und Fenster', es: 'Puertas y ventanas', it: 'Porte e finestre', ru: 'Двери и окна' },
        line: { en: 'Self-adhesive strips and door-bottom seals for the gaps you can feel.', he: 'סרטים דביקים ואיטום לתחתית הדלת לפערים שאפשר להרגיש.', fr: 'Des bandes autocollantes et des joints de bas de porte pour les espaces que vous sentez.', de: 'Selbstklebende Streifen und Türbodendichtungen für die Spalten, die du spürst.', es: 'Tiras autoadhesivas y sellos para la parte inferior de la puerta, para los huecos que notas.', it: 'Strisce adesive e guarnizioni per il fondo della porta, per le fessure che senti.', ru: 'Самоклеящиеся ленты и уплотнители для низа двери для щелей, которые вы чувствуете.' },
        tip: { en: 'Measure the gap first. Strips come in different thicknesses, and a thick one can stop the door closing.', he: 'מדדו את הפער קודם. לסרטים יש עוביים שונים, וסרט עבה מדי יכול למנוע מהדלת להיסגר.', fr: 'Mesurez d’abord l’espace. Les bandes existent en plusieurs épaisseurs, et une bande trop épaisse peut empêcher la porte de se fermer.', de: 'Miss zuerst die Spalte. Streifen gibt es in verschiedenen Stärken, und ein dicker Streifen kann verhindern, dass die Tür schließt.', es: 'Mide primero el hueco. Las tiras vienen en varios grosores, y una gruesa puede impedir que la puerta se cierre.', it: 'Misura prima la fessura. Le strisce hanno spessori diversi, e una troppo spessa può impedire alla porta di chiudersi.', ru: 'Сначала измерьте щель. Ленты бывают разной толщины, и слишком толстая может помешать двери закрыться.' },
      },
      {
        key: 'blankets',
        keywords: ['electric heated blanket throw', 'flannel fleece throw blanket', 'sherpa blanket winter'],
        match: ['heated blanket', 'electric blanket', 'fleece blanket', 'flannel blanket', 'throw blanket', 'sherpa blanket', 'weighted blanket', 'wearable blanket'],
        not: ['pet', 'dog', 'cat', 'baby', 'newborn', 'car', 'printer', 'travel', 'swaddle'],
        caption: { en: 'Blankets', he: 'שמיכות', fr: 'Plaids et couvertures', de: 'Decken', es: 'Mantas', it: 'Coperte', ru: 'Пледы и одеяла' },
        line: { en: 'Fleece, sherpa and electric throws for the sofa.', he: 'שמיכות פליז, שרפה וחשמליות לספה.', fr: 'Des plaids en polaire, en sherpa et chauffants pour le canapé.', de: 'Fleece-, Sherpa- und Heizdecken fürs Sofa.', es: 'Mantas de forro polar, sherpa y eléctricas para el sofá.', it: 'Coperte in pile, sherpa ed elettriche per il divano.', ru: 'Флисовые, шерпа и электрические пледы для дивана.' },
        tip: { en: 'For an electric blanket, check the plug type and the voltage for your country before ordering.', he: 'בשמיכה חשמלית בדקו את סוג התקע והמתח למדינה שלכם לפני ההזמנה.', fr: 'Pour une couverture chauffante, vérifiez le type de prise et la tension de votre pays avant de commander.', de: 'Prüfe bei einer Heizdecke vor der Bestellung Steckertyp und Spannung für dein Land.', es: 'En una manta eléctrica, revisa el tipo de enchufe y el voltaje de tu país antes de pedir.', it: 'Per una coperta elettrica, controlla il tipo di spina e il voltaggio del tuo paese prima di ordinare.', ru: 'Для электроодеяла перед заказом проверьте тип вилки и напряжение для вашей страны.' },
      },
      {
        key: 'feet',
        keywords: ['plush warm house slippers', 'thermal wool socks winter', 'fuzzy fleece socks'],
        match: ['slipper', 'thermal sock', 'wool sock', 'fuzzy sock', 'fleece sock', 'heated sock'],
        not: ['summer', 'sandal', 'bathroom', 'shower', 'baby', 'pet', 'dog', 'cat', 'toddler'],
        caption: { en: 'Slippers and socks', he: 'נעלי בית וגרביים', fr: 'Chaussons et chaussettes', de: 'Hausschuhe und Socken', es: 'Zapatillas y calcetines', it: 'Pantofole e calze', ru: 'Тапочки и носки' },
        line: { en: 'Warm feet make the whole body feel warmer.', he: 'כפות רגליים חמות גורמות לכל הגוף להרגיש חם יותר.', fr: 'Des pieds au chaud réchauffent tout le corps.', de: 'Warme Füße lassen den ganzen Körper wärmer fühlen.', es: 'Con los pies calientes, todo el cuerpo se siente más cálido.', it: 'I piedi caldi fanno sentire più caldo tutto il corpo.', ru: 'Тёплые ноги делают тёплым всё тело.' },
        tip: { en: 'Slippers often run small. Compare the insole length in centimetres with your own foot.', he: 'נעלי בית נוטות להיות קטנות. השוו את אורך הסוליה בסנטימטרים לכף הרגל שלכם.', fr: 'Les chaussons taillent souvent petit. Comparez la longueur de la semelle intérieure, en centimètres, avec votre propre pied.', de: 'Hausschuhe fallen oft klein aus. Vergleiche die Länge der Einlegesohle in Zentimetern mit deinem eigenen Fuß.', es: 'Las zapatillas suelen quedar pequeñas. Compara la longitud de la plantilla, en centímetros, con tu propio pie.', it: 'Le pantofole vestono spesso piccole. Confronta la lunghezza della soletta, in centimetri, con il tuo piede.', ru: 'Тапочки часто маломерят. Сравните длину стельки в сантиметрах со своей стопой.' },
      },
    ],
  },
  {
    slug: 'fidget-toys',
    glyph: '🫧',
    tones: ['#143a3a', '#2d7a6a'],
    title: { en: 'Fidget and squishy toys at small prices', he: 'צעצועי פידג\'ט וסקווישי במחירים קטנים', fr: 'Jouets sensoriels et squishies à petits prix', de: 'Fidget- und Squishy-Spielzeug für wenig Geld', es: 'Juguetes antiestrés y squishies a precios pequeños', it: 'Giochi fidget e squishy a piccoli prezzi', ru: 'Игрушки-антистресс и сквиши по небольшой цене' },
    metaTitle: { en: 'Fidget toys and squishies: small gifts and stocking fillers', he: 'צעצועי פידג\'ט וסקווישי: מתנות קטנות לילדים', fr: 'Jouets sensoriels et squishies : petits cadeaux et surprises', de: 'Fidget-Spielzeug und Squishies: kleine Geschenke und Überraschungen', es: 'Juguetes antiestrés y squishies: pequeños regalos y detalles', it: 'Giochi fidget e squishy: piccoli regali e pensierini', ru: 'Игрушки-антистресс и сквиши: маленькие подарки и сюрпризы' },
    metaDesc: {
      en: 'Squishies, fidget toys and thinking putty from AliExpress, every pick at a small price, with the daily price record on each listing.',
      he: 'סקווישי, צעצועי פידג\'ט ופוטי מאליאקספרס, כל הבחירות במחיר קטן, עם היסטוריית המחיר היומית של כל מוצר.',
      fr: 'Squishies, jouets sensoriels et pâte à modeler sur AliExpress, chaque sélection à petit prix, avec l’historique des prix relevé chaque jour.',
      de: 'Squishies, Fidget-Spielzeug und Knete von AliExpress, jede Auswahl zu einem kleinen Preis, mit dem täglich erfassten Preisverlauf zu jedem Angebot.',
      es: 'Squishies, juguetes antiestrés y masilla de AliExpress, cada elección a un precio pequeño, con el historial de precios registrado cada día.',
      it: 'Squishy, giochi fidget e pasta modellabile da AliExpress, ogni scelta a un piccolo prezzo, con lo storico dei prezzi registrato ogni giorno.',
      ru: 'Сквиши, игрушки-антистресс и пластилин с AliExpress, каждая подборка по небольшой цене, с историей цен, которую мы записываем каждый день.',
    },
    hub: { en: 'Small gifts for kids, party bags and gift swaps', he: 'מתנות קטנות לילדים, לשקיות הפתעה ולהחלפת מתנות', fr: 'De petits cadeaux pour les enfants, les pochettes surprises et les échanges de cadeaux', de: 'Kleine Geschenke für Kinder, Mitgebseltüten und Wichtelrunden', es: 'Pequeños regalos para niños, bolsas de fiesta e intercambios de regalos', it: 'Piccoli regali per bambini, sacchetti per feste e scambi di regali', ru: 'Маленькие подарки детям, в подарочные пакетики и для обмена подарками' },
    h1: { en: 'Little gifts that fit in a pocket', he: 'מתנות קטנות שנכנסות לכיס', fr: 'De petits cadeaux qui tiennent dans une poche', de: 'Kleine Geschenke, die in eine Tasche passen', es: 'Pequeños regalos que caben en un bolsillo', it: 'Piccoli regali che stanno in tasca', ru: 'Маленькие подарки, которые помещаются в карман' },
    intro: {
      en: 'Squeezable, clickable and stretchy toys that cost little. Good for party bags, classroom swaps and the small present that completes a bigger one.',
      he: 'צעצועים ללחיצה, למתיחה ולקליקים שעולים מעט. מתאימים לשקיות הפתעה, להחלפת מתנות בכיתה ולמתנה הקטנה שמשלימה מתנה גדולה.',
      fr: 'Des jouets à presser, à cliquer et à étirer qui coûtent peu. Parfaits pour les pochettes surprises, les échanges en classe et le petit présent qui complète un plus gros.',
      de: 'Quetschbare, klickende und dehnbare Spielzeuge, die wenig kosten. Gut für Mitgebseltüten, Wichteln in der Klasse und das kleine Geschenk, das ein größeres ergänzt.',
      es: 'Juguetes para apretar, hacer clic y estirar que cuestan poco. Buenos para bolsas de fiesta, intercambios en clase y el pequeño regalo que completa uno más grande.',
      it: 'Giochi da schiacciare, da cliccare e da allungare che costano poco. Ottimi per i sacchetti delle feste, gli scambi in classe e il piccolo pensiero che completa un regalo più grande.',
      ru: 'Игрушки, которые можно сжимать, щёлкать и растягивать, и которые стоят немного. Хороши для подарочных пакетиков, обмена в классе и маленького подарка в дополнение к большому.',
    },
    priceCap: FIDGET_CAP,
    slots: [
      {
        key: 'squishy',
        keywords: ['squishy toy slow rising', 'mochi squishy stress ball', 'squeeze cube toy'],
        match: ['squishy', 'squish', 'mochi', 'stress ball', 'squeeze toy', 'squeeze cube'],
        not: ['case', 'sticker', 'bag', 'phone', 'keyboard', 'adult', 'sex'],
        caption: { en: 'Squishies', he: 'סקווישי', fr: 'Squishies', de: 'Squishies', es: 'Squishies', it: 'Squishy', ru: 'Сквиши' },
        line: { en: 'Soft toys that squash and slowly spring back.', he: 'צעצועים רכים שנלחצים וחוזרים לצורה לאט.', fr: 'Des jouets mous qui s’écrasent et reprennent lentement leur forme.', de: 'Weiche Spielzeuge, die sich zusammendrücken lassen und langsam zurückfedern.', es: 'Juguetes blandos que se aplastan y recuperan su forma poco a poco.', it: 'Giochi morbidi che si schiacciano e tornano lentamente alla forma.', ru: 'Мягкие игрушки, которые сжимаются и медленно возвращают форму.' },
        tip: { en: 'These are not for children under three. Look for an age mark on the listing.', he: 'לא מתאימים לילדים מתחת לגיל שלוש. חפשו סימון גיל במודעה.', fr: 'Ils ne conviennent pas aux enfants de moins de trois ans. Cherchez l’indication d’âge dans l’annonce.', de: 'Sie sind nicht für Kinder unter drei Jahren geeignet. Achte auf eine Altersangabe im Angebot.', es: 'No son aptos para menores de tres años. Busca la indicación de edad en el anuncio.', it: 'Non sono adatti ai bambini sotto i tre anni. Cerca l’indicazione dell’età nell’annuncio.', ru: 'Не подходят детям до трёх лет. Ищите возрастную маркировку в объявлении.' },
      },
      {
        key: 'fidget',
        keywords: ['fidget toy pack sensory', 'infinity cube fidget', 'push pop bubble fidget'],
        match: ['fidget', 'pop it', 'popit', 'pop tube', 'infinity cube', 'sensory toy', 'push pop', 'click toy'],
        not: ['spinner ring', 'fishing', 'car', 'adult', 'sex', 'case'],
        caption: { en: 'Fidget toys', he: 'צעצועי פידג\'ט', fr: 'Jouets sensoriels', de: 'Fidget-Spielzeug', es: 'Juguetes antiestrés', it: 'Giochi fidget', ru: 'Игрушки-антистресс' },
        line: { en: 'Clicks, pops and spins for restless hands.', he: 'קליקים, פופים וסיבובים לידיים שלא נחות.', fr: 'Des clics, des pops et des rotations pour les mains qui ne tiennent pas en place.', de: 'Klicken, Poppen und Drehen für unruhige Hände.', es: 'Clics, pops y giros para manos inquietas.', it: 'Clic, pop e rotazioni per mani irrequiete.', ru: 'Щелчки, лопающиеся пузырьки и вращения для беспокойных рук.' },
        tip: { en: 'Packs vary in how many pieces you get. Count them against the price.', he: 'בין המארזים יש הבדל בכמות החלקים. חשבו כמה חלקים מקבלים לפי המחיר.', fr: 'Le nombre de pièces varie selon les lots. Comparez-le au prix.', de: 'Sets unterscheiden sich in der Anzahl der Teile. Rechne die Anzahl gegen den Preis.', es: 'Los packs varían en el número de piezas. Compara cuántas vienen según el precio.', it: 'I pacchi variano nel numero di pezzi. Confronta quanti ne ricevi rispetto al prezzo.', ru: 'В наборах разное количество деталей. Сравните количество с ценой.' },
      },
      {
        key: 'putty',
        keywords: ['thinking putty magnetic', 'slime kit for kids', 'fluffy slime'],
        match: ['putty', 'slime', 'dough', 'stretchy'],
        not: ['clay oven', 'cutter', 'bread', 'pizza', 'adult', 'sex', 'case', 'dispenser'],
        caption: { en: 'Putty and slime', he: 'פוטי וסלים', fr: 'Pâte et slime', de: 'Knete und Slime', es: 'Masilla y slime', it: 'Pasta modellabile e slime', ru: 'Пластилин и слайм' },
        line: { en: 'Stretch it, fold it, press it flat. A quiet desk toy.', he: 'למתוח, לקפל, ללחוץ. צעצוע שקט לשולחן.', fr: 'Étirez, pliez, aplatissez. Un jouet de bureau silencieux.', de: 'Dehnen, falten, flach drücken. Ein leises Spielzeug für den Schreibtisch.', es: 'Estírala, dóblala, aplástala. Un juguete silencioso para el escritorio.', it: 'Allungala, piegala, schiacciala. Un gioco silenzioso da scrivania.', ru: 'Растяните, сложите, расплющите. Тихая игрушка для стола.' },
        tip: { en: 'Slime dries out if left open. Check that the tub has a lid that closes.', he: 'סלים מתייבש כשהוא נשאר פתוח. בדקו שלמיכל יש מכסה שנסגר.', fr: 'Le slime sèche s’il reste ouvert. Vérifiez que le pot a un couvercle qui ferme bien.', de: 'Slime trocknet aus, wenn er offen liegt. Prüfe, ob die Dose einen Deckel hat, der schließt.', es: 'El slime se seca si se deja abierto. Revisa que el bote tenga una tapa que cierre.', it: 'Lo slime si secca se resta aperto. Controlla che il barattolo abbia un coperchio che chiude.', ru: 'Слайм высыхает, если его оставить открытым. Проверьте, что у баночки есть закрывающаяся крышка.' },
      },
    ],
  },
  {
    slug: 'christmas-lights',
    glyph: '✨',
    tones: ['#3a1018', '#7a2b2b'],
    title: { en: 'Christmas and New Year lights and decor', he: 'תאורה ועיצוב לכריסמס ולראש השנה האזרחית', fr: 'Lumières et déco de Noël et du Nouvel An', de: 'Lichter und Deko für Weihnachten und Silvester', es: 'Luces y decoración de Navidad y Año Nuevo', it: 'Luci e decorazioni di Natale e Capodanno', ru: 'Огни и декор к Рождеству и Новому году' },
    metaTitle: { en: 'Christmas and New Year lights, ornaments and party decor', he: 'אורות, קישוטים ועיצוב למסיבת סילבסטר וכריסמס', fr: 'Lumières, décorations et déco de fête de Noël et du Nouvel An', de: 'Lichter, Schmuck und Partydeko für Weihnachten und Silvester', es: 'Luces, adornos y decoración de fiesta de Navidad y Año Nuevo', it: 'Luci, addobbi e decorazioni per feste di Natale e Capodanno', ru: 'Огни, украшения и праздничный декор к Рождеству и Новому году' },
    metaDesc: {
      en: 'String lights, tree ornaments and New Year party decor from AliExpress, with the daily price record on each listing.',
      he: 'שרשראות אורות, קישוטים לעץ ועיצוב למסיבת סילבסטר מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
      fr: 'Guirlandes lumineuses, décorations de sapin et déco de fête du Nouvel An sur AliExpress, avec l’historique des prix relevé chaque jour.',
      de: 'Lichterketten, Christbaumschmuck und Silvesterdeko von AliExpress, mit dem täglich erfassten Preisverlauf zu jedem Angebot.',
      es: 'Luces de cadena, adornos para el árbol y decoración de fiesta de Año Nuevo de AliExpress, con el historial de precios registrado cada día.',
      it: 'Catene luminose, addobbi per l’albero e decorazioni per la festa di Capodanno da AliExpress, con lo storico dei prezzi registrato ogni giorno.',
      ru: 'Гирлянды, ёлочные игрушки и декор для новогодней вечеринки с AliExpress, с историей цен, которую мы записываем каждый день.',
    },
    hub: { en: 'String lights, ornaments and party decor', he: 'שרשראות אורות, קישוטים ועיצוב למסיבה', fr: 'Guirlandes lumineuses, décorations et déco de fête', de: 'Lichterketten, Schmuck und Partydeko', es: 'Luces de cadena, adornos y decoración de fiesta', it: 'Catene luminose, addobbi e decorazioni per feste', ru: 'Гирлянды, украшения и праздничный декор' },
    h1: { en: 'Light up the room for the holidays', he: 'להאיר את החדר לחגים', fr: 'Illuminez la pièce pour les fêtes', de: 'Bring den Raum für die Feiertage zum Leuchten', es: 'Ilumina la habitación para las fiestas', it: 'Illumina la stanza per le feste', ru: 'Украсьте комнату огнями к праздникам' },
    intro: {
      en: 'String lights, ornaments and party decor for the end of the year. Delivery from AliExpress takes time, so check the estimate at checkout before you rely on a date.',
      he: 'שרשראות אורות, קישוטים ועיצוב למסיבות סוף השנה. משלוח מאליאקספרס לוקח זמן, ולכן בדקו את מועד ההגעה בקופה לפני שאתם סומכים על תאריך.',
      fr: 'Guirlandes lumineuses, décorations et déco de fête pour la fin de l’année. La livraison depuis AliExpress prend du temps : vérifiez l’estimation au moment du paiement avant de compter sur une date.',
      de: 'Lichterketten, Schmuck und Partydeko für das Jahresende. Die Lieferung von AliExpress braucht Zeit, prüfe deshalb die Schätzung an der Kasse, bevor du dich auf ein Datum verlässt.',
      es: 'Luces de cadena, adornos y decoración de fiesta para el final del año. El envío desde AliExpress lleva tiempo, así que revisa la estimación al pagar antes de contar con una fecha.',
      it: 'Catene luminose, addobbi e decorazioni per la fine dell’anno. La spedizione da AliExpress richiede tempo, quindi controlla la stima al momento del pagamento prima di fare affidamento su una data.',
      ru: 'Гирлянды, украшения и праздничный декор к концу года. Доставка с AliExpress занимает время, поэтому проверьте оценку на этапе оформления заказа, прежде чем рассчитывать на дату.',
    },
    slots: [
      {
        key: 'lights',
        keywords: ['christmas string lights led', 'fairy lights battery operated copper wire', 'led curtain lights'],
        match: ['string light', 'fairy light', 'christmas light', 'led string', 'cluster light', 'curtain light', 'icicle light', 'garland light', 'twinkle light'],
        not: ['car', 'strobe', 'laser', 'projector', 'spare', 'bulb only', 'neon', 'sunset', 'pet', 'grow'],
        caption: { en: 'String lights', he: 'שרשראות אורות', fr: 'Guirlandes lumineuses', de: 'Lichterketten', es: 'Luces de cadena', it: 'Catene luminose', ru: 'Гирлянды' },
        line: { en: 'Fairy, curtain and cluster lights for windows, shelves and the tree.', he: 'אורות פיות, וילון וצרור לחלונות, למדפים ולעץ.', fr: 'Des guirlandes féeriques, rideaux et grappes pour les fenêtres, les étagères et le sapin.', de: 'Lichterketten, Lichtvorhänge und Cluster-Lichter für Fenster, Regale und den Baum.', es: 'Luces de hadas, de cortina y de racimo para ventanas, estanterías y el árbol.', it: 'Luci fatate, a tenda e a grappolo per finestre, mensole e l’albero.', ru: 'Гирлянды, световые занавесы и кластерные огни для окон, полок и ёлки.' },
        tip: { en: 'Check the power source (USB, battery or mains plug) and the length in metres.', he: 'בדקו את מקור המתח (USB, סוללות או תקע) ואת האורך במטרים.', fr: 'Vérifiez l’alimentation (USB, piles ou prise secteur) et la longueur en mètres.', de: 'Prüfe die Stromversorgung (USB, Batterie oder Netzstecker) und die Länge in Metern.', es: 'Revisa la alimentación (USB, pilas o enchufe) y la longitud en metros.', it: 'Controlla l’alimentazione (USB, batterie o presa di corrente) e la lunghezza in metri.', ru: 'Проверьте питание (USB, батарейки или розетка) и длину в метрах.' },
      },
      {
        key: 'ornaments',
        keywords: ['christmas ornaments set baubles', 'christmas tree topper star', 'christmas wreath door'],
        match: ['ornament', 'tree topper', 'baubles', 'bauble', 'hanging decoration', 'wreath', 'garland', 'christmas decoration'],
        not: ['string light', 'fairy light', 'led light', 'sticker', 'wedding', 'halloween', 'easter', 'birthday'],
        caption: { en: 'Ornaments and wreaths', he: 'קישוטים וזרים', fr: 'Décorations et couronnes', de: 'Schmuck und Kränze', es: 'Adornos y coronas', it: 'Addobbi e ghirlande', ru: 'Украшения и венки' },
        line: { en: 'Baubles, toppers and wreaths for the tree and the door.', he: 'כדורים, כוכבים לפסגה וזרים לעץ ולדלת.', fr: 'Boules, cimes et couronnes pour le sapin et la porte.', de: 'Kugeln, Baumspitzen und Kränze für den Baum und die Tür.', es: 'Bolas, puntas de árbol y coronas para el árbol y la puerta.', it: 'Palline, punte e ghirlande per l’albero e la porta.', ru: 'Шары, верхушки и венки для ёлки и двери.' },
        tip: { en: 'Glass looks better but breaks in the post. Plastic and wood travel safer.', he: 'זכוכית נראית יפה יותר אבל נשברת בדרך. פלסטיק ועץ מגיעים בטוח יותר.', fr: 'Le verre est plus joli mais casse pendant le transport. Le plastique et le bois voyagent plus sûrement.', de: 'Glas sieht schöner aus, bricht aber auf dem Postweg. Kunststoff und Holz kommen sicherer an.', es: 'El cristal queda más bonito, pero se rompe en el envío. El plástico y la madera viajan más seguros.', it: 'Il vetro è più bello ma si rompe durante la spedizione. Plastica e legno viaggiano più sicuri.', ru: 'Стекло выглядит красивее, но бьётся в пути. Пластик и дерево доезжают надёжнее.' },
      },
      {
        key: 'party',
        keywords: ['new year party decoration', 'confetti party popper', 'party photo booth props banner'],
        match: ['new year', 'nye', 'party popper', 'confetti', 'balloon', 'photo booth', 'banner', 'tinsel', 'fringe curtain', 'party hat', 'party glasses'],
        not: ['wedding', 'birthday', 'baby shower', 'halloween', 'easter', 'graduation', 'gender'],
        caption: { en: 'New Year party', he: 'מסיבת סילבסטר', fr: 'Fête du Nouvel An', de: 'Silvesterparty', es: 'Fiesta de Año Nuevo', it: 'Festa di Capodanno', ru: 'Новогодняя вечеринка' },
        line: { en: 'Poppers, banners, balloons and props for midnight.', he: 'פופרים, באנרים, בלונים ואביזרים לחצות.', fr: 'Cotillons, banderoles, ballons et accessoires pour minuit.', de: 'Konfettikanonen, Banner, Luftballons und Requisiten für Mitternacht.', es: 'Confetis, pancartas, globos y accesorios para la medianoche.', it: 'Stelle filanti, striscioni, palloncini e accessori per la mezzanotte.', ru: 'Хлопушки, баннеры, шары и аксессуары для полуночи.' },
        tip: { en: 'Confetti poppers and some balloons may be restricted in post to some countries. Read the listing\'s shipping note.', he: 'פופרים ובלונים מסוימים עשויים להיות מוגבלים במשלוח לחלק מהמדינות. קראו את הערת המשלוח במודעה.', fr: 'Les cotillons et certains ballons peuvent être interdits à l’envoi vers certains pays. Lisez la note d’expédition de l’annonce.', de: 'Konfettikanonen und manche Luftballons dürfen in manche Länder nicht per Post verschickt werden. Lies den Versandhinweis im Angebot.', es: 'Los confetis de presión y algunos globos pueden estar restringidos en el envío postal a ciertos países. Lee la nota de envío del anuncio.', it: 'I cannoni di coriandoli e alcuni palloncini possono essere vietati nella spedizione postale verso alcuni paesi. Leggi la nota di spedizione dell’annuncio.', ru: 'Хлопушки с конфетти и некоторые шары могут быть запрещены к почтовой отправке в некоторые страны. Прочитайте примечание о доставке в объявлении.' },
      },
    ],
  },
  {
    slug: 'beauty-tools',
    glyph: '🪞',
    tones: ['#3a1f33', '#8a4a6a'],
    title: { en: 'At-home beauty and spa tools', he: 'כלי יופי וספא לבית', fr: 'Outils beauté et spa à la maison', de: 'Beauty- und Spa-Tools für zu Hause', es: 'Herramientas de belleza y spa en casa', it: 'Strumenti di bellezza e spa a casa', ru: 'Бьюти-гаджеты и спа-принадлежности для дома' },
    metaTitle: { en: 'At-home beauty tools: face sculpting, eye masks, nails', he: 'כלי יופי לבית: עיסוי פנים, מסכות עיניים וציפורניים', fr: 'Outils beauté à la maison : visage, masques pour les yeux, ongles', de: 'Beauty-Tools für zu Hause: Gesichtsmassage, Augenmasken, Nägel', es: 'Herramientas de belleza en casa: masaje facial, antifaces, uñas', it: 'Strumenti di bellezza a casa: massaggio viso, maschere occhi, unghie', ru: 'Бьюти-гаджеты для дома: массаж лица, маски для глаз, ногти' },
    metaDesc: {
      en: 'Gua sha and facial massagers, eye and hand masks, scalp and nail tools from AliExpress, with the daily price record on each listing.',
      he: 'גואה שה ומסאז\'רים לפנים, מסכות עיניים וידיים, כלים לקרקפת ולציפורניים מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
      fr: 'Gua sha et masseurs pour le visage, masques pour les yeux et les mains, outils pour le cuir chevelu et les ongles sur AliExpress, avec l’historique quotidien des prix.',
      de: 'Gua Sha und Gesichtsmassagegeräte, Augen- und Handmasken sowie Tools für Kopfhaut und Nägel von AliExpress, mit dem täglich erfassten Preisverlauf zu jedem Angebot.',
      es: 'Gua sha y masajeadores faciales, mascarillas para ojos y manos, y herramientas para el cuero cabelludo y las uñas de AliExpress, con el historial diario de precios.',
      it: 'Gua sha e massaggiatori per il viso, maschere per occhi e mani, strumenti per cuoio capelluto e unghie da AliExpress, con lo storico dei prezzi registrato ogni giorno.',
      ru: 'Гуаша и массажёры для лица, маски для глаз и рук, инструменты для кожи головы и ногтей с AliExpress, с историей цен, которую мы записываем каждый день.',
    },
    hub: { en: 'Spa evening, home edition', he: 'ערב ספא בבית', fr: 'Soirée spa, version maison', de: 'Spa-Abend, Ausgabe für zu Hause', es: 'Noche de spa, edición en casa', it: 'Serata spa, versione casalinga', ru: 'Спа-вечер, домашняя версия' },
    h1: { en: 'A spa evening that costs less than the spa', he: 'ערב ספא שעולה פחות מהספא', fr: 'Une soirée spa qui coûte moins cher que le spa', de: 'Ein Spa-Abend, der weniger kostet als das Spa', es: 'Una noche de spa que cuesta menos que el spa', it: 'Una serata spa che costa meno della spa', ru: 'Спа-вечер, который стоит дешевле спа' },
    intro: {
      en: 'Face massagers, eye masks and nail kits for a night in. These are comfort tools, not treatments, so read what each listing actually claims.',
      he: 'מסאז\'רים לפנים, מסכות עיניים וערכות ציפורניים לערב בבית. אלה כלי פינוק ולא טיפולים, אז קראו מה כל מודעה באמת מבטיחה.',
      fr: 'Masseurs pour le visage, masques pour les yeux et kits pour les ongles pour une soirée à la maison. Ce sont des outils de confort, pas des traitements : lisez ce que chaque annonce promet réellement.',
      de: 'Gesichtsmassagegeräte, Augenmasken und Nagelsets für einen Abend zu Hause. Das sind Wohlfühl-Tools, keine Behandlungen, lies deshalb, was jedes Angebot tatsächlich verspricht.',
      es: 'Masajeadores faciales, antifaces y kits de uñas para una noche en casa. Son herramientas de confort, no tratamientos, así que lee lo que promete realmente cada anuncio.',
      it: 'Massaggiatori per il viso, maschere per gli occhi e kit per le unghie per una serata a casa. Sono strumenti di benessere, non trattamenti, quindi leggi cosa promette davvero ogni annuncio.',
      ru: 'Массажёры для лица, маски для глаз и наборы для ногтей для вечера дома. Это средства для комфорта, а не лечение, поэтому прочитайте, что на самом деле обещает каждое объявление.',
    },
    slots: [
      {
        key: 'face',
        keywords: ['gua sha jade facial roller', 'face sculpting massager lifting', 'ems facial massager'],
        match: ['gua sha', 'jade roller', 'face roller', 'facial roller', 'face massager', 'facial massager', 'ems facial', 'face lift', 'sculpting', 'ice roller', 'face brush'],
        not: ['body', 'car', 'pet', 'dog', 'cat', 'hair removal', 'foot'],
        caption: { en: 'Face massagers', he: 'מסאז\'רים לפנים', fr: 'Masseurs pour le visage', de: 'Gesichtsmassagegeräte', es: 'Masajeadores faciales', it: 'Massaggiatori per il viso', ru: 'Массажёры для лица' },
        line: { en: 'Stone rollers, gua sha and small electric massagers.', he: 'גלילי אבן, גואה שה ומסאז\'רים חשמליים קטנים.', fr: 'Rouleaux en pierre, gua sha et petits masseurs électriques.', de: 'Steinroller, Gua Sha und kleine elektrische Massagegeräte.', es: 'Rodillos de piedra, gua sha y pequeños masajeadores eléctricos.', it: 'Rulli in pietra, gua sha e piccoli massaggiatori elettrici.', ru: 'Каменные ролики, гуаша и небольшие электрические массажёры.' },
        tip: { en: 'Electric ones should list a charging method and a skin-contact material. Skip any that promise medical results.', he: 'במכשירים חשמליים צריכים להופיע אופן הטעינה וחומר המגע בעור. דלגו על כאלה שמבטיחים תוצאות רפואיות.', fr: 'Les modèles électriques doivent indiquer leur mode de recharge et la matière en contact avec la peau. Évitez ceux qui promettent des résultats médicaux.', de: 'Bei elektrischen Geräten sollten Ladeart und Hautkontaktmaterial angegeben sein. Überspringe Angebote, die medizinische Ergebnisse versprechen.', es: 'Los eléctricos deben indicar cómo se cargan y el material que toca la piel. Evita los que prometen resultados médicos.', it: 'Quelli elettrici dovrebbero indicare il metodo di ricarica e il materiale a contatto con la pelle. Evita quelli che promettono risultati medici.', ru: 'У электрических моделей должны быть указаны способ зарядки и материал, который касается кожи. Пропускайте те, что обещают медицинский результат.' },
      },
      {
        key: 'comfort',
        keywords: ['heated eye mask usb', 'hand mask moisturizing gloves', 'eye massager'],
        match: ['eye mask', 'eye massager', 'hand mask', 'moisturizing glove', 'spa glove', 'paraffin'],
        not: ['costume', 'halloween', 'cosplay', 'party', 'carnival', 'dog', 'pet'],
        caption: { en: 'Eye and hand comfort', he: 'פינוק לעיניים ולידיים', fr: 'Confort des yeux et des mains', de: 'Wohlfühlen für Augen und Hände', es: 'Confort para ojos y manos', it: 'Benessere per occhi e mani', ru: 'Комфорт для глаз и рук' },
        line: { en: 'Warm eye masks and moisturising gloves for a tired day.', he: 'מסכות עיניים חמות וכפפות לחות ליום עמוס.', fr: 'Des masques chauffants pour les yeux et des gants hydratants pour les journées fatigantes.', de: 'Wärmende Augenmasken und feuchtigkeitsspendende Handschuhe für einen anstrengenden Tag.', es: 'Antifaces térmicos y guantes hidratantes para un día cansado.', it: 'Maschere riscaldanti per gli occhi e guanti idratanti per una giornata stancante.', ru: 'Тёплые маски для глаз и увлажняющие перчатки для усталого дня.' },
        tip: { en: 'Heated masks run on USB or on a single-use pack. Check which, and the heat time.', he: 'מסכות מחוממות פועלות על USB או על שקית חד-פעמית. בדקו איזה סוג וכמה זמן החימום נמשך.', fr: 'Les masques chauffants fonctionnent sur USB ou avec un sachet à usage unique. Vérifiez lequel, et la durée de chaleur.', de: 'Wärmende Masken laufen über USB oder mit einer Einwegpackung. Prüfe, welche Variante, und wie lange die Wärme hält.', es: 'Los antifaces térmicos funcionan por USB o con un sobre de un solo uso. Revisa cuál, y cuánto dura el calor.', it: 'Le maschere riscaldanti funzionano via USB o con una bustina monouso. Controlla quale, e quanto dura il calore.', ru: 'Тёплые маски работают от USB или от одноразового пакета. Проверьте, какой вариант, и сколько держится тепло.' },
      },
      {
        key: 'hair-nails',
        keywords: ['scalp massager shampoo brush', 'heatless hair curlers overnight', 'gel nail polish kit with lamp'],
        match: ['scalp massager', 'heatless curl', 'hair curler', 'nail kit', 'gel polish', 'nail lamp', 'nail art', 'manicure set'],
        not: ['dog', 'pet', 'cat', 'car', 'cutter', 'clipper', 'drill bit'],
        caption: { en: 'Hair and nails', he: 'שיער וציפורניים', fr: 'Cheveux et ongles', de: 'Haare und Nägel', es: 'Cabello y uñas', it: 'Capelli e unghie', ru: 'Волосы и ногти' },
        line: { en: 'Scalp brushes, overnight curlers and manicure kits.', he: 'מברשות קרקפת, רולרים ללילה וערכות מניקור.', fr: 'Brosses pour le cuir chevelu, bigoudis de nuit et kits de manucure.', de: 'Kopfhautbürsten, Lockenwickler für die Nacht und Maniküre-Sets.', es: 'Cepillos para el cuero cabelludo, rulos para dormir y kits de manicura.', it: 'Spazzole per il cuoio capelluto, bigodini per la notte e kit per manicure.', ru: 'Щётки для кожи головы, бигуди на ночь и наборы для маникюра.' },
        tip: { en: 'A gel kit needs a UV or LED lamp. Check that one is in the box and that the plug fits.', he: 'ערכת ג\'ל צריכה מנורת UV או LED. בדקו שהיא בקופסה ושהתקע מתאים.', fr: 'Un kit gel nécessite une lampe UV ou LED. Vérifiez qu’elle est dans la boîte et que la prise convient.', de: 'Ein Gel-Set braucht eine UV- oder LED-Lampe. Prüfe, ob eine in der Box liegt und ob der Stecker passt.', es: 'Un kit de gel necesita una lámpara UV o LED. Revisa que venga en la caja y que el enchufe encaje.', it: 'Un kit gel richiede una lampada UV o LED. Controlla che sia nella confezione e che la spina sia adatta.', ru: 'Для гелевого набора нужна UV- или LED-лампа. Проверьте, что она есть в коробке и что вилка подходит.' },
      },
    ],
  },
  {
    slug: 'pet-toys',
    glyph: '🐾',
    tones: ['#16303f', '#3b6f8a'],
    title: { en: 'Smart pet toys', he: 'צעצועים חכמים לחיות מחמד', fr: 'Jouets intelligents pour animaux', de: 'Intelligentes Spielzeug für Haustiere', es: 'Juguetes inteligentes para mascotas', it: 'Giochi intelligenti per animali', ru: 'Умные игрушки для питомцев' },
    metaTitle: { en: 'Smart cat and dog toys, automatic and interactive', he: 'צעצועים חכמים לחתולים ולכלבים, אוטומטיים ואינטראקטיביים', fr: 'Jouets intelligents pour chats et chiens, automatiques et interactifs', de: 'Intelligentes Katzenspielzeug und Hundespielzeug, automatisch', es: 'Juguetes inteligentes para gatos y perros, automáticos e interactivos', it: 'Giochi intelligenti per gatti e cani, automatici e interattivi', ru: 'Умные игрушки для кошек и собак, автоматические и интерактивные' },
    metaDesc: {
      en: 'Self-moving cat toys, interactive dog toys and warm pet beds from AliExpress, with the daily price record on each listing.',
      he: 'צעצועי חתולים שזזים לבד, צעצועי כלבים אינטראקטיביים ומיטות חמות לחיות מחמד מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
      fr: 'Jouets pour chats qui bougent seuls, jouets interactifs pour chiens et couchages chauds sur AliExpress, avec l’historique des prix relevé chaque jour.',
      de: 'Katzenspielzeug, das sich selbst bewegt, interaktives Hundespielzeug und warme Tierbetten von AliExpress, mit dem täglich erfassten Preisverlauf zu jedem Angebot.',
      es: 'Juguetes para gatos que se mueven solos, juguetes interactivos para perros y camas calientes para mascotas de AliExpress, con el historial de precios registrado cada día.',
      it: 'Giochi per gatti che si muovono da soli, giochi interattivi per cani e cucce calde da AliExpress, con lo storico dei prezzi registrato ogni giorno.',
      ru: 'Игрушки для кошек, которые двигаются сами, интерактивные игрушки для собак и тёплые лежанки с AliExpress, с историей цен, которую мы записываем каждый день.',
    },
    hub: { en: 'Toys that keep a pet busy while you are out', he: 'צעצועים שמעסיקים חיית מחמד כשאתם בחוץ', fr: 'Des jouets qui occupent votre animal pendant votre absence', de: 'Spielzeug, das ein Haustier beschäftigt, während du weg bist', es: 'Juguetes que mantienen ocupada a tu mascota mientras no estás', it: 'Giochi che tengono occupato l’animale mentre sei fuori', ru: 'Игрушки, которые занимают питомца, пока вас нет' },
    h1: { en: 'Toys that play back', he: 'צעצועים שמשחקים בחזרה', fr: 'Des jouets qui répondent au jeu', de: 'Spielzeug, das mitspielt', es: 'Juguetes que juegan contigo', it: 'Giochi che giocano con loro', ru: 'Игрушки, которые играют в ответ' },
    intro: {
      en: 'Rolling balls, moving tails and puzzle toys for cats and dogs, plus a warm bed to nap on afterwards. Supervise new toys at first.',
      he: 'כדורים מתגלגלים, זנבות זזים וצעצועי חשיבה לחתולים ולכלבים, ומיטה חמה לנמנום אחר כך. השגיחו על צעצוע חדש בהתחלה.',
      fr: 'Balles roulantes, queues qui bougent et jouets puzzle pour chats et chiens, plus un couchage chaud pour la sieste ensuite. Surveillez les nouveaux jouets au début.',
      de: 'Rollende Bälle, bewegliche Schwänze und Denkspielzeug für Katzen und Hunde, dazu ein warmes Bett für das Nickerchen danach. Beaufsichtige neues Spielzeug am Anfang.',
      es: 'Pelotas rodantes, colas que se mueven y juguetes de ingenio para gatos y perros, además de una cama caliente para la siesta después. Supervisa los juguetes nuevos al principio.',
      it: 'Palline che rotolano, code che si muovono e giochi rompicapo per gatti e cani, più una cuccia calda per il pisolino dopo. Sorveglia i giochi nuovi all’inizio.',
      ru: 'Катающиеся мячики, двигающиеся хвостики и игрушки-головоломки для кошек и собак, а также тёплая лежанка для сна после игры. Поначалу присматривайте за новыми игрушками.',
    },
    slots: [
      {
        key: 'cat',
        keywords: ['smart cat toy automatic rolling ball', 'interactive cat toy electric tail', 'automatic cat laser toy'],
        match: ['cat toy', 'cat ball', 'interactive cat', 'cat teaser', 'cat laser', 'kitten toy', 'cat tail'],
        also: ['electric', 'automatic', 'usb', 'rechargeable', 'smart', 'interactive', 'motion', 'laser', 'self-playing', 'rolling', 'battery'],
        not: ['dog', 'litter', 'food', 'bowl', 'collar', 'harness', 'tree', 'tower', 'clothes', 'costume'],
        caption: { en: 'Cat toys', he: 'צעצועי חתולים', fr: 'Jouets pour chats', de: 'Katzenspielzeug', es: 'Juguetes para gatos', it: 'Giochi per gatti', ru: 'Игрушки для кошек' },
        line: { en: 'Self-moving balls, tails and lasers that start a chase.', he: 'כדורים, זנבות ולייזרים שזזים לבד ומתחילים מרדף.', fr: 'Balles, queues et lasers qui bougent seuls et déclenchent une course-poursuite.', de: 'Selbst bewegende Bälle, Schwänze und Laser, die eine Jagd auslösen.', es: 'Pelotas, colas y láseres que se mueven solos y provocan una persecución.', it: 'Palline, code e laser che si muovono da soli e fanno partire un inseguimento.', ru: 'Мячики, хвостики и лазеры, которые двигаются сами и запускают погоню.' },
        tip: { en: 'Check how the battery charges and whether it shuts off by itself. Laser toys should not be left running unattended.', he: 'בדקו איך הסוללה נטענת והאם המכשיר נכבה לבד. לא משאירים צעצוע לייזר פועל ללא השגחה.', fr: 'Vérifiez comment la batterie se recharge et si l’appareil s’éteint tout seul. Ne laissez pas un jouet laser fonctionner sans surveillance.', de: 'Prüfe, wie der Akku geladen wird und ob sich das Gerät selbst abschaltet. Laserspielzeug sollte nicht unbeaufsichtigt laufen.', es: 'Revisa cómo se carga la batería y si se apaga sola. No dejes un juguete láser funcionando sin supervisión.', it: 'Controlla come si ricarica la batteria e se si spegne da solo. Non lasciare un gioco laser acceso senza sorveglianza.', ru: 'Проверьте, как заряжается батарея и выключается ли устройство само. Лазерную игрушку не оставляют включённой без присмотра.' },
      },
      {
        key: 'dog',
        keywords: ['interactive dog toy puzzle', 'dog treat dispenser toy', 'dog squeaky chew toy'],
        match: ['dog toy', 'dog ball', 'dog puzzle', 'dog chew', 'treat dispenser', 'dog feeder toy', 'dog squeaky'],
        not: ['cat', 'collar', 'harness', 'leash', 'bed', 'clothes', 'coat', 'bowl', 'car seat', 'costume'],
        caption: { en: 'Dog toys', he: 'צעצועי כלבים', fr: 'Jouets pour chiens', de: 'Hundespielzeug', es: 'Juguetes para perros', it: 'Giochi per cani', ru: 'Игрушки для собак' },
        line: { en: 'Puzzle feeders and chew toys that use the nose as well as the teeth.', he: 'צעצועי חשיבה ללעיסה שמפעילים גם את האף ולא רק את השיניים.', fr: 'Distributeurs de friandises et jouets à mâcher qui sollicitent le flair autant que les dents.', de: 'Futterpuzzles und Kauspielzeug, die neben den Zähnen auch die Nase fordern.', es: 'Comederos de ingenio y juguetes para morder que usan el olfato además de los dientes.', it: 'Distributori di premietti e giochi da masticare che impegnano il fiuto oltre ai denti.', ru: 'Игрушки-кормушки и жевательные игрушки, которые нагружают не только зубы, но и нюх.' },
        tip: { en: 'Match the size to the dog. A toy that is too small is a choking risk.', he: 'התאימו את הגודל לכלב. צעצוע קטן מדי הוא סכנת חנק.', fr: 'Adaptez la taille au chien. Un jouet trop petit présente un risque d’étouffement.', de: 'Passe die Größe an den Hund an. Ein zu kleines Spielzeug ist ein Erstickungsrisiko.', es: 'Ajusta el tamaño al perro. Un juguete demasiado pequeño es un riesgo de atragantamiento.', it: 'Abbina la taglia al cane. Un gioco troppo piccolo è un rischio di soffocamento.', ru: 'Подберите размер под собаку. Слишком маленькая игрушка — риск подавиться.' },
      },
      {
        key: 'beds',
        keywords: ['cute pet bed warm', 'self-heating cat pad', 'cat nest bed winter'],
        match: ['pet bed', 'cat bed', 'dog bed', 'pet mat', 'pet blanket', 'cat house', 'pet heating pad', 'heated pet pad', 'cat nest', 'cat cave'],
        not: ['car', 'seat', 'travel', 'carrier', 'crate', 'costume'],
        caption: { en: 'Warm beds', he: 'מיטות חמות', fr: 'Couchages chauds', de: 'Warme Betten', es: 'Camas calientes', it: 'Cucce calde', ru: 'Тёплые лежанки' },
        line: { en: 'Soft nests and warming pads for the cold months.', he: 'קני נמנום רכים ומשטחי חימום לחודשי הקור.', fr: 'Des nids moelleux et des tapis chauffants pour les mois froids.', de: 'Weiche Nester und wärmende Unterlagen für die kalten Monate.', es: 'Nidos suaves y almohadillas térmicas para los meses fríos.', it: 'Nidi morbidi e tappetini riscaldanti per i mesi freddi.', ru: 'Мягкие гнёздышки и согревающие коврики на холодные месяцы.' },
        tip: { en: 'Measure your pet curled up and stretched out, then compare to the bed in centimetres.', he: 'מדדו את החיה כשהיא מקופלת וכשהיא נמתחת, והשוו למיטה בסנטימטרים.', fr: 'Mesurez votre animal en boule puis étiré, et comparez au couchage en centimètres.', de: 'Miss dein Haustier zusammengerollt und ausgestreckt und vergleiche dann mit dem Bett in Zentimetern.', es: 'Mide a tu mascota acurrucada y estirada, y compara con la cama en centímetros.', it: 'Misura il tuo animale raggomitolato e disteso, poi confronta con la cuccia in centimetri.', ru: 'Измерьте питомца в свернувшемся и вытянутом виде, затем сравните с лежанкой в сантиметрах.' },
      },
    ],
  },
  {
    slug: 'creator-gear',
    glyph: '🎙️',
    tones: ['#1c1c3a', '#4b3b8a'],
    title: { en: 'Creator gear for phone video', he: 'ציוד יוצרים לסרטוני טלפון', fr: 'Matériel de créateur pour la vidéo au téléphone', de: 'Creator-Ausrüstung für Handyvideos', es: 'Equipo de creador para vídeo con el móvil', it: 'Attrezzatura da creator per video con il telefono', ru: 'Оборудование для съёмки видео на телефон' },
    metaTitle: { en: 'Creator gear: lights, microphones and tripods', he: 'ציוד יוצרים: תאורה, מיקרופונים וחצובות', fr: 'Matériel de créateur : lumières, microphones et trépieds', de: 'Creator-Ausrüstung: Licht, Mikrofone und Stative', es: 'Equipo de creador: luces, micrófonos y trípodes', it: 'Attrezzatura da creator: luci, microfoni e treppiedi', ru: 'Оборудование для блогеров: свет, микрофоны и штативы' },
    metaDesc: {
      en: 'Video lights, USB and lavalier microphones, tripods and phone stands from AliExpress, with the daily price record on each listing.',
      he: 'תאורת וידאו, מיקרופוני USB וגימבל, חצובות ומעמדי טלפון מאליאקספרס, עם היסטוריית המחיר היומית של כל מוצר.',
      fr: 'Lumières vidéo, microphones USB et cravate, trépieds et supports de téléphone sur AliExpress, avec l’historique des prix relevé chaque jour.',
      de: 'Videoleuchten, USB- und Ansteckmikrofone, Stative und Handyhalterungen von AliExpress, mit dem täglich erfassten Preisverlauf zu jedem Angebot.',
      es: 'Luces de vídeo, micrófonos USB y de solapa, trípodes y soportes para móvil de AliExpress, con el historial de precios registrado cada día.',
      it: 'Luci video, microfoni USB e lavalier, treppiedi e supporti per telefono da AliExpress, con lo storico dei prezzi registrato ogni giorno.',
      ru: 'Видеосвет, USB- и петличные микрофоны, штативы и держатели для телефона с AliExpress, с историей цен, которую мы записываем каждый день.',
    },
    hub: { en: 'Light, sound and a steady shot', he: 'אור, סאונד ותמונה יציבה', fr: 'Lumière, son et une image stable', de: 'Licht, Ton und ein ruhiges Bild', es: 'Luz, sonido y una toma estable', it: 'Luce, suono e un’inquadratura stabile', ru: 'Свет, звук и стабильный кадр' },
    h1: { en: 'Light, sound and a steady shot', he: 'אור, סאונד ותמונה יציבה', fr: 'Lumière, son et une image stable', de: 'Licht, Ton und ein ruhiges Bild', es: 'Luz, sonido y una toma estable', it: 'Luce, suono e un’inquadratura stabile', ru: 'Свет, звук и стабильный кадр' },
    intro: {
      en: 'The three upgrades that matter most for phone video, for the creator on your list: a better light, a better microphone and a tripod.',
      he: 'שלושת השדרוגים החשובים ביותר לוידאו בטלפון, ליוצר ברשימה שלכם: תאורה טובה יותר, מיקרופון טוב יותר וחצובה.',
      fr: 'Les trois améliorations qui comptent le plus pour la vidéo au téléphone, pour le créateur de votre liste : une meilleure lumière, un meilleur micro et un trépied.',
      de: 'Die drei Upgrades, die für Handyvideos am meisten zählen, für den Creator auf deiner Liste: besseres Licht, ein besseres Mikrofon und ein Stativ.',
      es: 'Las tres mejoras que más cuentan para el vídeo con el móvil, para el creador de tu lista: mejor luz, mejor micrófono y un trípode.',
      it: 'I tre miglioramenti che contano di più per i video con il telefono, per il creator della tua lista: una luce migliore, un microfono migliore e un treppiede.',
      ru: 'Три улучшения, которые важнее всего для видео на телефон, для блогера из вашего списка: лучший свет, лучший микрофон и штатив.',
    },
    slots: [
      {
        key: 'light',
        keywords: ['led video light tripod kit', 'selfie ring light tripod', 'rgb photography light'],
        match: ['video light', 'ring light', 'led light kit', 'photography light', 'fill light', 'softbox', 'led panel', 'studio light'],
        not: ['car', 'aquarium', 'plant', 'grow', 'bike', 'headlight', 'flashlight', 'neon sign', 'christmas', 'string', 'bulb only'],
        caption: { en: 'Lights', he: 'תאורה', fr: 'Lumières', de: 'Licht', es: 'Luces', it: 'Luci', ru: 'Свет' },
        line: { en: 'Ring lights and LED panels that light a face evenly.', he: 'טבעות אור ופאנלי LED שמאירים פנים באופן אחיד.', fr: 'Des anneaux lumineux et des panneaux LED qui éclairent un visage de façon uniforme.', de: 'Ringlichter und LED-Panels, die ein Gesicht gleichmäßig ausleuchten.', es: 'Aros de luz y paneles LED que iluminan la cara de forma uniforme.', it: 'Ring light e pannelli LED che illuminano il viso in modo uniforme.', ru: 'Кольцевые лампы и LED-панели, которые равномерно освещают лицо.' },
        tip: { en: 'Look for adjustable colour temperature and a stand in the box. Battery or USB power makes a light easier to move.', he: 'חפשו טמפרטורת צבע מתכווננת ומעמד בקופסה. סוללה או USB מקלים על הזזת התאורה.', fr: 'Cherchez une température de couleur réglable et un support dans la boîte. Une alimentation par batterie ou USB rend une lumière plus facile à déplacer.', de: 'Achte auf eine einstellbare Farbtemperatur und ein Stativ in der Box. Akku- oder USB-Betrieb macht ein Licht leichter beweglich.', es: 'Busca una temperatura de color ajustable y un soporte en la caja. La alimentación por batería o USB facilita mover una luz.', it: 'Cerca una temperatura di colore regolabile e un supporto nella confezione. L’alimentazione a batteria o USB rende una luce più facile da spostare.', ru: 'Ищите регулируемую цветовую температуру и стойку в коробке. Питание от аккумулятора или USB упрощает перемещение света.' },
      },
      {
        key: 'audio',
        keywords: ['usb podcast microphone condenser', 'lavalier wireless microphone phone', 'lapel microphone type c'],
        match: ['microphone', 'lavalier', 'lapel mic'],
        not: ['karaoke', 'speaker', 'car', 'stand only', 'toy', 'kid', 'headset', 'earphone', 'earbud', 'headphone', 'bracket', 'windscreen only', 'wired speaker'],
        caption: { en: 'Microphones', he: 'מיקרופונים', fr: 'Microphones', de: 'Mikrofone', es: 'Micrófonos', it: 'Microfoni', ru: 'Микрофоны' },
        line: { en: 'Clip-on and desktop microphones for clear voice.', he: 'מיקרופונים להצמדה ולשולחן לקול ברור.', fr: 'Des microphones à pince et de bureau pour une voix claire.', de: 'Ansteck- und Tischmikrofone für eine klare Stimme.', es: 'Micrófonos de solapa y de escritorio para una voz clara.', it: 'Microfoni a clip e da scrivania per una voce chiara.', ru: 'Петличные и настольные микрофоны для чистого голоса.' },
        tip: { en: 'Check the connector: USB-C, Lightning or 3.5 mm. A phone needs the matching one.', he: 'בדקו את המחבר: USB-C, Lightning או 3.5 מ"מ. הטלפון צריך את המחבר המתאים.', fr: 'Vérifiez le connecteur : USB-C, Lightning ou 3,5 mm. Un téléphone a besoin du connecteur correspondant.', de: 'Prüfe den Anschluss: USB-C, Lightning oder 3,5 mm. Ein Handy braucht den passenden.', es: 'Revisa el conector: USB-C, Lightning o 3,5 mm. Un móvil necesita el que corresponda.', it: 'Controlla il connettore: USB-C, Lightning o 3,5 mm. Un telefono ha bisogno di quello corrispondente.', ru: 'Проверьте разъём: USB-C, Lightning или 3,5 мм. Телефону нужен подходящий.' },
      },
      {
        key: 'support',
        keywords: ['phone tripod stand bluetooth selfie stick', 'phone gimbal stabilizer', 'overhead phone holder desk'],
        match: ['tripod', 'gimbal', 'stabilizer', 'selfie stick', 'phone holder', 'overhead', 'phone stand'],
        not: ['car', 'bike', 'motorcycle', 'bicycle', 'dash', 'telescope', 'binocular', 'gun', 'bag', 'speaker', 'floor lamp', 'camera bag', 'wall mount'],
        caption: { en: 'Tripods and stands', he: 'חצובות ומעמדים', fr: 'Trépieds et supports', de: 'Stative und Halterungen', es: 'Trípodes y soportes', it: 'Treppiedi e supporti', ru: 'Штативы и держатели' },
        line: { en: 'Tripods, stabilisers and desk arms that hold the phone still.', he: 'חצובות, מייצבים וזרועות שולחן שמחזיקים את הטלפון יציב.', fr: 'Trépieds, stabilisateurs et bras de bureau qui maintiennent le téléphone immobile.', de: 'Stative, Stabilisatoren und Schreibtischarme, die das Handy ruhig halten.', es: 'Trípodes, estabilizadores y brazos de escritorio que mantienen el móvil quieto.', it: 'Treppiedi, stabilizzatori e bracci da scrivania che tengono fermo il telefono.', ru: 'Штативы, стабилизаторы и настольные кронштейны, которые держат телефон неподвижно.' },
        tip: { en: 'Check the maximum load and the height range. A tall tripod folds big, a short one fits a bag.', he: 'בדקו את העומס המרבי וטווח הגובה. חצובה גבוהה מתקפלת גדול, נמוכה נכנסת לתיק.', fr: 'Vérifiez la charge maximale et la plage de hauteur. Un grand trépied se replie en grand, un petit tient dans un sac.', de: 'Prüfe die maximale Traglast und den Höhenbereich. Ein hohes Stativ ist zusammengeklappt groß, ein kurzes passt in eine Tasche.', es: 'Revisa la carga máxima y el rango de altura. Un trípode alto se pliega grande, uno corto cabe en un bolso.', it: 'Controlla il carico massimo e l’intervallo di altezza. Un treppiede alto, piegato, è ingombrante, uno corto sta in una borsa.', ru: 'Проверьте максимальную нагрузку и диапазон высоты. Высокий штатив в сложенном виде большой, короткий помещается в сумку.' },
      },
    ],
  },
  {
    slug: 'valentines',
    glyph: '💝',
    tones: ['#4a1426', '#a33a55'],
    window: { from: [1, 5], to: [2, 14] },
    recordedFirst: true,
    title: { en: "Valentine's gifts", he: 'מתנות לוולנטיין', fr: 'Cadeaux de Saint-Valentin', de: 'Geschenke zum Valentinstag', es: 'Regalos de San Valentín', it: 'Regali di San Valentino', ru: 'Подарки на День святого Валентина' },
    metaTitle: { en: "Valentine's gifts: name necklaces, couple bracelets and roses", he: 'מתנות לוולנטיין: שרשראות שם, צמידי זוג וורדים', fr: 'Saint-Valentin : colliers prénom, bracelets de couple et roses', de: 'Geschenke zum Valentinstag: Namensketten, Partnerarmbänder und Rosen', es: 'San Valentín: collares con nombre, pulseras de pareja y rosas', it: 'San Valentino: collane con nome, braccialetti di coppia e rose', ru: 'Ко Дню святого Валентина: кулоны с именем, парные браслеты, розы' },
    metaDesc: {
      en: "Name necklaces, matching couple bracelets and roses that last, from AliExpress, with what to check in each listing before you order.",
      he: 'שרשראות עם שם, צמידי זוג תואמים וורדים שנשמרים, מאליאקספרס, עם מה שכדאי לבדוק בכל מוצר לפני שמזמינים.',
      fr: 'Colliers prénom, bracelets de couple et roses éternelles sur AliExpress, avec ce qu’il faut vérifier dans chaque annonce avant de commander.',
      de: 'Namensketten, passende Partnerarmbänder und konservierte Rosen von AliExpress, und worauf du bei jedem Angebot vor der Bestellung achten solltest.',
      es: 'Collares con nombre, pulseras de pareja a juego y rosas preservadas de AliExpress, con lo que conviene comprobar en cada anuncio antes de pedir.',
      it: 'Collane con nome, braccialetti di coppia abbinati e rose stabilizzate da AliExpress, con cosa controllare in ogni annuncio prima di ordinare.',
      ru: 'Кулоны с именем, парные браслеты и стабилизированные розы с AliExpress и что проверить в каждом объявлении перед заказом.',
    },
    hub: { en: 'Personal gifts that need time to arrive', he: 'מתנות אישיות שצריכות זמן להגיע', fr: 'Des cadeaux personnels qui demandent du temps pour arriver', de: 'Persönliche Geschenke, die Zeit für den Versand brauchen', es: 'Regalos personales que necesitan tiempo para llegar', it: 'Regali personali che hanno bisogno di tempo per arrivare', ru: 'Личные подарки, которым нужно время на доставку' },
    h1: { en: "Valentine's gifts to order early", he: 'מתנות לוולנטיין שכדאי להזמין מוקדם', fr: 'Des cadeaux de Saint-Valentin à commander tôt', de: 'Valentinsgeschenke, die man früh bestellen sollte', es: 'Regalos de San Valentín para pedir con tiempo', it: 'Regali di San Valentino da ordinare per tempo', ru: 'Подарки ко Дню святого Валентина, которые лучше заказать заранее' },
    intro: {
      en: 'A necklace with a name on it, bracelets for two and a rose that lasts. Engraved pieces are made after you order, and shipping slows around Chinese New Year, so order these well before the 14th.',
      he: 'שרשרת עם שם, צמידים לשניים וורד שנשמר לאורך זמן. תכשיטים עם חריטה מיוצרים אחרי ההזמנה, והמשלוחים מאטים סביב השנה הסינית החדשה, אז כדאי להזמין הרבה לפני ה־14 בחודש.',
      fr: 'Un collier avec un prénom, des bracelets pour deux et une rose qui dure. Les bijoux gravés sont fabriqués après la commande et les livraisons ralentissent autour du Nouvel An chinois, alors commandez bien avant le 14.',
      de: 'Eine Kette mit einem Namen, Armbänder für zwei und eine Rose, die hält. Gravierter Schmuck wird erst nach der Bestellung gefertigt, und rund um das chinesische Neujahr wird der Versand langsamer. Bestelle also lange vor dem 14.',
      es: 'Un collar con un nombre, pulseras para dos y una rosa que dura. Las piezas grabadas se fabrican después del pedido y los envíos se ralentizan alrededor del Año Nuevo chino, así que pide mucho antes del 14.',
      it: 'Una collana con un nome, braccialetti per due e una rosa che dura. I gioielli incisi vengono realizzati dopo l’ordine e le spedizioni rallentano intorno al Capodanno cinese, quindi ordina molto prima del 14.',
      ru: 'Кулон с именем, браслеты на двоих и роза, которая не вянет. Украшения с гравировкой делают после заказа, а доставка замедляется в период китайского Нового года, поэтому заказывайте задолго до 14-го.',
    },
    slots: [
      {
        key: 'name',
        keywords: ['custom name necklace', 'personalized initial necklace', 'custom name bracelet'],
        match: ['name necklace', 'custom name', 'custom necklace', 'personalized necklace', 'personalised necklace', 'initial necklace', 'letter necklace', 'name bracelet'],
        not: ['pet', 'dog', 'cat', 'collar', 'tag', 'keychain'],
        caption: { en: 'Name and initial necklaces', he: 'שרשראות שם ואות', fr: 'Colliers prénom et initiale', de: 'Namens- und Initialenketten', es: 'Collares con nombre e inicial', it: 'Collane con nome e iniziale', ru: 'Кулоны с именем и буквой' },
        line: { en: 'A name, an initial or a date, cut or engraved to order.', he: 'שם, אות או תאריך, בחיתוך או בחריטה לפי הזמנה.', fr: 'Un prénom, une initiale ou une date, découpés ou gravés sur commande.', de: 'Ein Name, ein Buchstabe oder ein Datum, ausgeschnitten oder graviert auf Bestellung.', es: 'Un nombre, una inicial o una fecha, cortados o grabados por encargo.', it: 'Un nome, un’iniziale o una data, tagliati o incisi su ordinazione.', ru: 'Имя, буква или дата, вырезанные или выгравированные на заказ.' },
        tip: { en: 'Write the name in the order note exactly as it should appear, and check whether the chain is stainless steel or plated.', he: 'כתבו את השם בהערה להזמנה בדיוק כפי שהוא צריך להופיע, ובדקו אם השרשרת מפלדת אל־חלד או מצופה.', fr: 'Écrivez le prénom dans la note de commande exactement comme il doit apparaître, et vérifiez si la chaîne est en acier inoxydable ou plaquée.', de: 'Schreib den Namen genau so in die Bestellnotiz, wie er erscheinen soll, und prüfe, ob die Kette aus Edelstahl oder nur beschichtet ist.', es: 'Escribe el nombre en la nota del pedido tal como debe aparecer y comprueba si la cadena es de acero inoxidable o chapada.', it: 'Scrivi il nome nella nota dell’ordine esattamente come deve apparire e controlla se la catena è in acciaio inossidabile o placcata.', ru: 'Напишите имя в комментарии к заказу точно так, как оно должно выглядеть, и проверьте, из нержавеющей стали цепочка или с покрытием.' },
      },
      {
        key: 'couple',
        keywords: ['couple bracelets matching', 'couple rings set', 'matching couple necklace'],
        match: ['couple', 'couples', 'matching', 'his and hers', 'distance bracelet'],
        also: ['bracelet', 'ring', 'necklace', 'pendant'],
        not: ['pet', 'dog', 'cat', 'phone case', 'shirt', 'pajama', 'pyjama', 'sock'],
        caption: { en: 'For two', he: 'לזוג', fr: 'Pour deux', de: 'Für zwei', es: 'Para dos', it: 'Per due', ru: 'Для двоих' },
        line: { en: 'Matching bracelets, rings and pendants sold as a pair.', he: 'צמידים, טבעות ותליונים תואמים שנמכרים בזוג.', fr: 'Des bracelets, bagues et pendentifs assortis vendus par paire.', de: 'Passende Armbänder, Ringe und Anhänger, die als Paar verkauft werden.', es: 'Pulseras, anillos y colgantes a juego que se venden en pareja.', it: 'Braccialetti, anelli e ciondoli abbinati venduti in coppia.', ru: 'Парные браслеты, кольца и кулоны, которые продаются вдвоём.' },
        tip: { en: 'Check that the price is for the pair and not for one piece, and read the ring sizes in millimetres.', he: 'בדקו שהמחיר הוא לזוג ולא לפריט אחד, וקראו את מידות הטבעות במילימטרים.', fr: 'Vérifiez que le prix concerne la paire et non une seule pièce, et lisez la taille des bagues en millimètres.', de: 'Prüfe, ob der Preis für das Paar oder nur für ein Stück gilt, und lies die Ringgrößen in Millimetern.', es: 'Comprueba que el precio sea por la pareja y no por una pieza, y mira la talla de los anillos en milímetros.', it: 'Controlla che il prezzo sia per la coppia e non per un solo pezzo, e leggi le misure degli anelli in millimetri.', ru: 'Проверьте, что цена указана за пару, а не за одну вещь, и смотрите размер колец в миллиметрах.' },
      },
      {
        key: 'rose',
        keywords: ['eternal rose gift box', 'preserved rose glass dome', 'led rose lamp'],
        match: ['rose'],
        also: ['eternal', 'preserved', 'forever', 'galaxy', 'glass dome', 'gift box', 'lamp', 'led', 'bear', 'flower'],
        not: ['rose gold', 'seed', 'plant', 'perfume', 'oil', 'shampoo', 'lipstick', 'soap', 'tea'],
        caption: { en: 'Roses that last', he: 'ורדים שנשמרים', fr: 'Des roses qui durent', de: 'Rosen, die halten', es: 'Rosas que duran', it: 'Rose che durano', ru: 'Розы, которые не вянут' },
        line: { en: 'Preserved roses in a box or dome, and rose-shaped lamps.', he: 'ורדים משומרים בקופסה או בכיפת זכוכית, ומנורות בצורת ורד.', fr: 'Des roses éternelles en boîte ou sous cloche, et des lampes en forme de rose.', de: 'Konservierte Rosen in der Box oder unter der Glasglocke und Lampen in Rosenform.', es: 'Rosas preservadas en caja o en cúpula, y lámparas con forma de rosa.', it: 'Rose stabilizzate in scatola o sotto campana, e lampade a forma di rosa.', ru: 'Стабилизированные розы в коробке или под колпаком и лампы в форме розы.' },
        tip: { en: 'Look at buyer photos for the real size: many domes are smaller than the listing pictures suggest.', he: 'הסתכלו בתמונות של קונים כדי לראות את הגודל האמיתי: הרבה כיפות קטנות ממה שנראה בתמונות המוצר.', fr: 'Regardez les photos des acheteurs pour la vraie taille : beaucoup de cloches sont plus petites que sur les images de l’annonce.', de: 'Schau dir Käuferfotos für die echte Größe an: Viele Glasglocken sind kleiner, als die Bilder im Angebot vermuten lassen.', es: 'Mira las fotos de los compradores para ver el tamaño real: muchas cúpulas son más pequeñas de lo que parecen en las fotos del anuncio.', it: 'Guarda le foto degli acquirenti per la misura reale: molte campane sono più piccole di quanto sembrino nelle immagini dell’annuncio.', ru: 'Смотрите фото покупателей, чтобы понять реальный размер: многие колпаки меньше, чем кажется на снимках в объявлении.' },
      },
    ],
  },
];

export const giftThemeBySlug = (slug: string): GiftTheme | undefined => GIFT_THEMES.find((t) => t.slug === slug);

export const giftThemeOpen = (theme: GiftTheme, date: Date = new Date()): boolean =>
  !theme.window || inWindow(date, theme.window.from, theme.window.to);

/** The themes to serve and link on `date`, the one in season first. */
export const liveGiftThemes = (date: Date = new Date()): GiftTheme[] =>
  GIFT_THEMES.filter((t) => giftThemeOpen(t, date)).sort((a, b) => Number(!!b.window) - Number(!!a.window));

export const giftThemesBySlugs = (slugs: string[]): GiftTheme[] => slugs.flatMap((s) => giftThemeBySlug(s) ?? []);

/** Cards we hold a daily order rate for come first; the order is otherwise kept, so an empty `rates` changes nothing. */
export function recordedFirst<T extends { id: string }>(products: T[], rates: Map<string, number>): T[] {
  return [...products.filter((p) => rates.has(p.id)), ...products.filter((p) => !rates.has(p.id))];
}

/** Copy the visitor reads on the gift pages. Written once so the hub, theme pages and footer agree. */
export const GIFT_COPY: Record<GiftLang, {
  nav: string; hubTitle: string; hubMeta: string; hubH1: string; hubIntro: string; open: string; home: string;
  start: string; mostOrdered: (n: string) => string; orders: string; empty: string; retry: string; more: string;
  check: string; sections: string; note: string; capNote: (amount: string) => string; winter: string; collections: string;
  homeRow: string; homeRowSub: string;
}> = {
  en: {
    nav: NAV_LABELS.gifts.en,
    hubTitle: 'Gift edits by theme, with real AliExpress prices | Shopli',
    hubMeta: 'Cameras, projectors, winter comfort, small toys, lights, beauty tools, pet toys and creator gear. Every pick links to AliExpress with the price record Shopli keeps.',
    hubH1: 'Gift edits',
    hubIntro: 'Gift themes, each with a few live AliExpress picks. Prices are recorded every day, so you can see whether a deal is real before you buy.',
    open: 'See the picks',
    home: 'Home',
    start: 'Start here',
    mostOrdered: (n) => `Most ordered of these picks: ${n} sold`,
    orders: 'sold',
    empty: 'Prices did not load here.',
    retry: 'Reload the page',
    more: 'More gift edits',
    check: 'Check before ordering',
    sections: 'Jump to',
    note: 'Buy buttons open AliExpress, and we may earn a commission at no extra cost to you. AliExpress ships from overseas, so check the delivery estimate at checkout before you rely on a date.',
    capNote: (a) => `Every pick on this page costs ${a} or less.`,
    winter: 'Heated winter gear',
    collections: 'All collections',
    homeRow: 'Gift edits',
    homeRowSub: 'Themed pages with live AliExpress picks',
  },
  he: {
    nav: NAV_LABELS.gifts.he,
    hubTitle: 'מתנות לפי נושא, עם מחירים אמיתיים מאליאקספרס | שופלי',
    hubMeta: 'מצלמות, מקרנים, חורף חם, צעצועים קטנים, אורות, כלי יופי, צעצועי חיות וציוד יוצרים. כל בחירה מקשרת לאליאקספרס עם היסטוריית המחיר ששופלי שומרת.',
    hubH1: 'מתנות לפי נושא',
    hubIntro: 'נושאים למתנות, ובכל אחד כמה בחירות חיות מאליאקספרס. המחירים נרשמים כל יום, כך שאפשר לראות אם המבצע אמיתי לפני שקונים.',
    open: 'לבחירות',
    home: 'בית',
    start: 'מתחילים כאן',
    mostOrdered: (n) => `הנמכר ביותר מבין הבחירות: ${n} הזמנות`,
    orders: 'הזמנות',
    empty: 'המחירים לא נטענו כאן.',
    retry: 'לרענן את הדף',
    more: 'עוד נושאים',
    check: 'לבדוק לפני שמזמינים',
    sections: 'לדלג אל',
    note: 'כפתורי הקנייה פותחים את אליאקספרס, ויכול להיות ששופלי תקבל עמלה ללא עלות נוספת עבורכם. אליאקספרס שולחת מחו"ל, ולכן בדקו את מועד ההגעה בקופה לפני שסומכים על תאריך.',
    capNote: (a) => `כל מוצר בדף עולה ${a} או פחות.`,
    winter: 'ציוד חימום לחורף',
    collections: 'כל הקולקציות',
    homeRow: 'מתנות לפי נושא',
    homeRowSub: 'דפי נושא עם בחירות חיות מאליאקספרס',
  },
  fr: {
    nav: NAV_LABELS.gifts.fr,
    hubTitle: 'Idées cadeaux par thème, aux prix réels AliExpress | Shopli',
    hubMeta: 'Appareils photo, projecteurs, confort d’hiver, petits jouets, lumières, outils beauté, jouets pour animaux et matériel de créateur. Chaque sélection renvoie vers AliExpress avec l’historique de prix que Shopli conserve.',
    hubH1: 'Idées cadeaux par thème',
    hubIntro: 'Des thèmes de cadeaux, chacun avec quelques sélections AliExpress en direct. Les prix sont relevés chaque jour, pour voir si une offre est réelle avant d’acheter.',
    open: 'Voir les sélections',
    home: 'Accueil',
    start: 'Commencez ici',
    mostOrdered: (n) => `La plus commandée de ces sélections : ${n} vendus`,
    orders: 'vendus',
    empty: 'Les prix ne se sont pas chargés ici.',
    retry: 'Recharger la page',
    more: 'Autres idées cadeaux',
    check: 'À vérifier avant de commander',
    sections: 'Aller à',
    note: 'Les boutons d’achat ouvrent AliExpress, et nous pouvons percevoir une commission sans coût supplémentaire pour vous. AliExpress expédie depuis l’étranger : vérifiez l’estimation de livraison au moment du paiement avant de compter sur une date.',
    capNote: (a) => `Chaque sélection de cette page coûte ${a} ou moins.`,
    winter: 'Équipement chauffant d’hiver',
    collections: 'Toutes les collections',
    homeRow: 'Idées cadeaux par thème',
    homeRowSub: 'Des pages thématiques avec des sélections AliExpress en direct',
  },
  de: {
    nav: NAV_LABELS.gifts.de,
    hubTitle: 'Geschenkideen nach Thema, mit echten AliExpress-Preisen | Shopli',
    hubMeta: 'Kameras, Projektoren, Winterkomfort, kleines Spielzeug, Lichter, Beauty-Tools, Tierspielzeug und Creator-Ausrüstung. Jede Auswahl verlinkt zu AliExpress mit dem Preisverlauf, den Shopli führt.',
    hubH1: 'Geschenkideen',
    hubIntro: 'Geschenkthemen, jedes mit ein paar aktuellen AliExpress-Auswahlen. Die Preise werden jeden Tag erfasst, so siehst du vor dem Kauf, ob ein Angebot echt ist.',
    open: 'Zu den Auswahlen',
    home: 'Start',
    start: 'Hier anfangen',
    mostOrdered: (n) => `Am häufigsten bestellt von diesen Auswahlen: ${n} verkauft`,
    orders: 'verkauft',
    empty: 'Die Preise wurden hier nicht geladen.',
    retry: 'Seite neu laden',
    more: 'Weitere Geschenkideen',
    check: 'Vor dem Bestellen prüfen',
    sections: 'Springen zu',
    note: 'Die Kauf-Buttons öffnen AliExpress, und wir erhalten möglicherweise eine Provision, ohne Mehrkosten für dich. AliExpress versendet aus dem Ausland, prüfe deshalb die Lieferzeit-Schätzung an der Kasse, bevor du dich auf ein Datum verlässt.',
    capNote: (a) => `Jede Auswahl auf dieser Seite kostet ${a} oder weniger.`,
    winter: 'Beheizte Wintersachen',
    collections: 'Alle Kollektionen',
    homeRow: 'Geschenkideen',
    homeRowSub: 'Themenseiten mit aktuellen AliExpress-Auswahlen',
  },
  es: {
    nav: NAV_LABELS.gifts.es,
    hubTitle: 'Ideas de regalo por tema, con precios reales de AliExpress | Shopli',
    hubMeta: 'Cámaras, proyectores, confort de invierno, juguetes pequeños, luces, herramientas de belleza, juguetes para mascotas y equipo de creador. Cada elección enlaza a AliExpress con el historial de precios que guarda Shopli.',
    hubH1: 'Ideas de regalo',
    hubIntro: 'Temas de regalo, cada uno con unas cuantas elecciones en directo de AliExpress. Los precios se registran cada día, así puedes ver si una oferta es real antes de comprar.',
    open: 'Ver las elecciones',
    home: 'Inicio',
    start: 'Empieza aquí',
    mostOrdered: (n) => `La más pedida de estas elecciones: ${n} vendidos`,
    orders: 'vendidos',
    empty: 'Aquí no se cargaron los precios.',
    retry: 'Recargar la página',
    more: 'Más ideas de regalo',
    check: 'Comprueba antes de pedir',
    sections: 'Ir a',
    note: 'Los botones de compra abren AliExpress, y podemos recibir una comisión sin coste adicional para ti. AliExpress envía desde el extranjero, así que revisa la estimación de entrega al pagar antes de contar con una fecha.',
    capNote: (a) => `Cada elección de esta página cuesta ${a} o menos.`,
    winter: 'Equipo con calefacción para el invierno',
    collections: 'Todas las colecciones',
    homeRow: 'Ideas de regalo',
    homeRowSub: 'Páginas temáticas con elecciones en directo de AliExpress',
  },
  it: {
    nav: NAV_LABELS.gifts.it,
    hubTitle: 'Idee regalo per tema, con prezzi reali di AliExpress | Shopli',
    hubMeta: 'Fotocamere, proiettori, comfort invernale, piccoli giochi, luci, strumenti di bellezza, giochi per animali e attrezzatura da creator. Ogni scelta rimanda ad AliExpress con lo storico dei prezzi che Shopli conserva.',
    hubH1: 'Idee regalo',
    hubIntro: 'Temi regalo, ognuno con alcune scelte live da AliExpress. I prezzi vengono registrati ogni giorno, così puoi vedere se un’offerta è reale prima di acquistare.',
    open: 'Vedi le scelte',
    home: 'Home',
    start: 'Inizia qui',
    mostOrdered: (n) => `La più ordinata di queste scelte: ${n} venduti`,
    orders: 'venduti',
    empty: 'Qui i prezzi non si sono caricati.',
    retry: 'Ricarica la pagina',
    more: 'Altre idee regalo',
    check: 'Controlla prima di ordinare',
    sections: 'Vai a',
    note: 'I pulsanti di acquisto aprono AliExpress e potremmo ricevere una commissione senza costi aggiuntivi per te. AliExpress spedisce dall’estero, quindi controlla la stima di consegna al momento del pagamento prima di fare affidamento su una data.',
    capNote: (a) => `Ogni scelta in questa pagina costa ${a} o meno.`,
    winter: 'Attrezzatura riscaldata per l’inverno',
    collections: 'Tutte le collezioni',
    homeRow: 'Idee regalo',
    homeRowSub: 'Pagine tematiche con scelte live da AliExpress',
  },
  ru: {
    nav: NAV_LABELS.gifts.ru,
    hubTitle: 'Идеи подарков по темам, с реальными ценами AliExpress | Shopli',
    hubMeta: 'Камеры, проекторы, уют на зиму, маленькие игрушки, огни, бьюти-гаджеты, игрушки для питомцев и оборудование для блогеров. Каждая подборка ведёт на AliExpress с историей цен, которую ведёт Shopli.',
    hubH1: 'Идеи подарков',
    hubIntro: 'Темы подарков, в каждой несколько актуальных подборок с AliExpress. Цены записываются каждый день, поэтому можно увидеть, настоящая ли скидка, до покупки.',
    open: 'Смотреть подборку',
    home: 'Главная',
    start: 'Начните здесь',
    mostOrdered: (n) => `Больше всего заказов среди этих подборок: ${n} продано`,
    orders: 'продано',
    empty: 'Цены здесь не загрузились.',
    retry: 'Обновить страницу',
    more: 'Другие идеи подарков',
    check: 'Проверьте перед заказом',
    sections: 'Перейти к',
    note: 'Кнопки покупки открывают AliExpress, и мы можем получить комиссию без дополнительных расходов для вас. AliExpress отправляет из-за рубежа, поэтому проверьте оценку срока доставки на этапе оформления заказа, прежде чем рассчитывать на дату.',
    capNote: (a) => `Каждая подборка на этой странице стоит ${a} или меньше.`,
    winter: 'Вещи с подогревом на зиму',
    collections: 'Все коллекции',
    homeRow: 'Идеи подарков',
    homeRowSub: 'Тематические страницы с актуальными подборками AliExpress',
  },
};

export const giftCopy = (lang: string) => GIFT_COPY[isGiftLang(lang) ? lang : 'en'];

/** The theme's text in the page language, English where a string has no translation. */
export const gt = (l: L, lang: string): string => l[isGiftLang(lang) ? lang : 'en'] || l.en;

/** Highest price for a themed page in this region, or undefined when the theme has no cap. */
export function priceCapFor(theme: GiftTheme, region: string): number | undefined {
  return theme.priceCap?.[region];
}

/** Drops cards above the theme's cap; with no cap, keeps them all. */
export function withinCap<T extends { price: number }>(products: T[], cap: number | undefined): T[] {
  return cap === undefined ? products : products.filter((p) => p.price > 0 && p.price <= cap);
}

/** The most-ordered product across the sections, or null when none reports orders. */
export function mostOrdered<T extends { volume?: number }>(products: T[]): T | null {
  const best = [...products].sort((a, b) => (b.volume || 0) - (a.volume || 0))[0];
  return best && (best.volume || 0) > 0 ? best : null;
}
