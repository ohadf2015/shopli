import type { SlotRule } from './slot-match';
import { NAV_LABELS } from './nav-labels';

export type WinterKey = 'hands' | 'feet' | 'body' | 'bed' | 'room' | 'drinks';

export const WINTER_SLOTS: (SlotRule & { key: WinterKey; keywords: string[] })[] = [
  { key: 'hands', keywords: ['rechargeable hand warmer', 'heated gloves rechargeable'], match: ['hand warmer', 'handwarmer', 'heated glove', 'heating glove', 'electric glove'], not: ['sticker', 'toy', 'cover only', 'accessory', 'accessories', 'water bag', 'hot water', 'belt', 'waist', 'uterus'] },
  { key: 'feet', keywords: ['plush warm slippers', 'thermal socks winter'], match: ['slipper', 'thermal sock', 'heated sock', 'foot warmer', 'heated insole', 'heating insole'], not: ['summer', 'sandal', 'flip flop', 'dog', 'pet', 'baby', 'bathroom'] },
  { key: 'body', keywords: ['heated vest usb', 'heated jacket'], match: ['heated vest', 'heating vest', 'heated jacket', 'heating jacket', 'electric vest', 'usb vest'], not: ['dog', 'pet', 'toy', 'cooling'] },
  { key: 'bed', keywords: ['electric heated blanket', 'electric heating pad blanket'], match: ['electric blanket', 'heated blanket', 'heating blanket', 'electric heating blanket', 'heated mattress', 'electric heated blanket'], not: ['3d print', 'car seat', 'repair', 'dog', 'pet', 'controller only', 'sauna', '12v', 'car', 'rv'] },
  { key: 'room', keywords: ['mini desk heater', 'small portable heater', 'desk fan heater'], match: ['space heater', 'fan heater', 'mini heater', 'electric heater', 'desk heater', 'portable heater', 'room heater'], not: ['water', 'aquarium', 'car', '3d', 'element', 'module', 'soldering', 'gun', 'shrink', 'mosquito', 'replacement', '1500w', '2000w', '2500w', '3000w'] },
  { key: 'drinks', keywords: ['coffee mug warmer', 'vacuum insulated thermos mug'], match: ['mug warmer', 'cup warmer', 'heated mug', 'heating coaster', 'thermos', 'vacuum flask', 'thermal mug', 'insulated mug'], not: ['lunch', 'food', 'sticker', 'lid only', 'brush'] },
];

/** One card per listing family: sellers relist the same pack under near-identical titles. */
export function distinct<T extends { title: string }>(products: T[], limit = 4): T[] {
  const seen = new Set<string>();
  return products
    .filter((p) => {
      const head = p.title.toLowerCase().split(/\s+/).slice(0, 3).join(' ');
      if (seen.has(head)) return false;
      seen.add(head);
      return true;
    })
    .slice(0, limit);
}

/** Typical power draw in watts; the page tells readers to check the listing. */
export const WINTER_WATTS: { key: WinterKey; watts: number }[] = [
  { key: 'hands', watts: 5 },
  { key: 'body', watts: 10 },
  { key: 'bed', watts: 100 },
  { key: 'room', watts: 1000 },
];

export const kwh = (watts: number, hours: number) => (watts * hours) / 1000;

interface Copy {
  title: string; metaDesc: string; h1: string; intro: string; pick: string; cta: string;
  power: string; powerBody: string; hours: (n: number) => string; typical: string;
  check: string; nav: string; empty: string; retry: string; home: string; more: string;
  names: Record<WinterKey, string>;
  lines: Record<WinterKey, string>;
  tips: Record<WinterKey, string>;
}

export const WINTER_COPY: Record<string, Copy> = {
  en: {
    title: 'Stay Warm This Winter: Heated Gadgets and Cosy Gear',
    metaDesc: 'Hand warmers, heated vests, electric blankets, desk heaters and mug warmers from AliExpress, sorted by what is cold.',
    h1: 'What’s cold?', intro: 'Pick the part of you that is freezing and jump to the gear that warms it.', pick: 'Choose what to warm', cta: 'Start with your hands',
    power: 'Heat yourself or the whole room?', powerBody: 'Electricity used in one evening. Move the slider.', hours: (n) => `${n} hours`, typical: 'Typical power ratings. Check the number on the listing.',
    check: 'Check before you order', nav: NAV_LABELS.winter.en, empty: 'Prices did not load for this one.', retry: 'Reload the page', home: 'Home', more: 'Browse all heated gear',
    names: { hands: 'Hands', feet: 'Feet', body: 'Body', bed: 'Bed', room: 'Desk and room', drinks: 'Hot drinks' },
    lines: { hands: 'Pocket warmers and heated gloves for the walk and the bus stop.', feet: 'Slippers, thick socks and warm insoles for cold floors.', body: 'Heated vests and jackets that fit under a coat.', bed: 'Electric blankets that warm the bed before you get in.', room: 'Small heaters for the spot where you actually sit.', drinks: 'Keep the coffee warm at the desk or on the road.' },
    tips: { hands: 'Runtime depends on battery capacity (mAh), and many listings quote the lowest heat level.', feet: 'Slipper sizes often run small. Compare the insole length in cm.', body: 'Most heated vests need a USB power bank, and it is often not included.', bed: 'Check the plug type and voltage match your country.', room: 'Check the wattage, plug and voltage, and look for tip-over and overheat cut-off.', drinks: 'A mug warmer keeps a drink warm. It will not boil water, and it works best with flat-bottomed mugs.' },
  },
  he: {
    title: 'להתחמם בחורף: גאדג׳טים מחממים וציוד נעים',
    metaDesc: 'מחממי ידיים, אפודים מחוממים, שמיכות חשמליות, תנורים קטנים ומחממי ספלים מאליאקספרס, לפי מה שקר לכם.',
    h1: 'איפה קר לכם?', intro: 'בוחרים מה קפוא ועוברים ישר לציוד שמחמם אותו.', pick: 'בחרו מה לחמם', cta: 'מתחילים בידיים',
    power: 'לחמם את עצמכם או את כל החדר?', powerBody: 'צריכת החשמל בערב אחד. הזיזו את הסרגל.', hours: (n) => `${n} שעות`, typical: 'הספקים טיפוסיים. בדקו את המספר בדף המוצר.',
    check: 'לבדוק לפני שמזמינים', nav: NAV_LABELS.winter.he, empty: 'המחירים כאן לא נטענו.', retry: 'טענו את העמוד מחדש', home: 'דף הבית', more: 'לכל הציוד המחמם',
    names: { hands: 'ידיים', feet: 'רגליים', body: 'גוף', bed: 'מיטה', room: 'שולחן וחדר', drinks: 'שתייה חמה' },
    lines: { hands: 'מחממי כיס וכפפות מחוממות להליכה ולתחנה.', feet: 'נעלי בית, גרביים עבות ומדרסים חמים לרצפה קרה.', body: 'אפודים ומעילים מחוממים שנכנסים מתחת למעיל.', bed: 'שמיכות חשמליות שמחממות את המיטה לפני שנכנסים.', room: 'תנורים קטנים לפינה שבה אתם באמת יושבים.', drinks: 'שהקפה יישאר חם ליד המחשב או בדרך.' },
    tips: { hands: 'זמן הפעולה תלוי בקיבולת הסוללה (mAh), והרבה מוכרים מציינים את עוצמת החום הנמוכה.', feet: 'מידות נעלי הבית יוצאות לא פעם קטנות. השוו את אורך המדרס בס״מ.', body: 'רוב האפודים המחוממים צריכים סוללה ניידת (USB), ולרוב היא לא כלולה.', bed: 'בדקו שהתקע והמתח מתאימים לישראל (230V).', room: 'בדקו הספק, תקע ומתח, וחפשו ניתוק בנפילה ובהתחממות יתר.', drinks: 'מחמם ספלים שומר על החום. הוא לא מרתיח, ועובד הכי טוב עם ספל שטוח בתחתית.' },
  },
  fr: {
    title: 'Se réchauffer cet hiver : gadgets chauffants et affaires douillettes',
    metaDesc: 'Chauffe-mains, gilets chauffants, couvertures électriques, petits radiateurs et chauffe-tasses d’AliExpress, classés selon ce qui a froid.',
    h1: 'Où avez-vous froid ?', intro: 'Choisissez ce qui gèle et allez droit au matériel qui le réchauffe.', pick: 'Choisir quoi réchauffer', cta: 'Commencer par les mains',
    power: 'Vous chauffer ou chauffer la pièce ?', powerBody: 'Électricité utilisée en une soirée. Déplacez le curseur.', hours: (n) => `${n} heures`, typical: 'Puissances typiques. Vérifiez le chiffre sur la fiche.',
    check: 'À vérifier avant de commander', nav: NAV_LABELS.winter.fr, empty: 'Les prix ne se sont pas chargés ici.', retry: 'Recharger la page', home: 'Accueil', more: 'Voir tout l’équipement chauffant',
    names: { hands: 'Mains', feet: 'Pieds', body: 'Corps', bed: 'Lit', room: 'Bureau et pièce', drinks: 'Boissons chaudes' },
    lines: { hands: 'Chauffe-mains de poche et gants chauffants pour le trajet.', feet: 'Chaussons, grosses chaussettes et semelles pour les sols froids.', body: 'Gilets et vestes chauffants à porter sous un manteau.', bed: 'Des couvertures électriques qui tiédissent le lit avant le coucher.', room: 'De petits chauffages pour l’endroit où vous êtes assis.', drinks: 'Un café qui reste chaud au bureau ou en route.' },
    tips: { hands: 'L’autonomie dépend de la capacité (mAh), souvent annoncée au niveau le plus bas.', feet: 'Les chaussons taillent souvent petit. Comparez la longueur de semelle en cm.', body: 'La plupart des gilets demandent une batterie externe USB, souvent non fournie.', bed: 'Vérifiez que la prise et la tension conviennent à votre pays.', room: 'Vérifiez puissance, prise et tension, et la coupure en cas de chute ou de surchauffe.', drinks: 'Un chauffe-tasse maintient au chaud, il ne fait pas bouillir. Mieux avec une tasse à fond plat.' },
  },
  de: {
    title: 'Warm durch den Winter: beheizte Gadgets und Kuscheliges',
    metaDesc: 'Handwärmer, Heizwesten, Heizdecken, kleine Heizlüfter und Tassenwärmer von AliExpress, sortiert danach, wo es kalt ist.',
    h1: 'Wo ist dir kalt?', intro: 'Wähl, was friert, und spring direkt zu dem, was wärmt.', pick: 'Was soll warm werden?', cta: 'Mit den Händen anfangen',
    power: 'Dich heizen oder das ganze Zimmer?', powerBody: 'Stromverbrauch an einem Abend. Schieb den Regler.', hours: (n) => `${n} Stunden`, typical: 'Typische Leistungswerte. Prüf die Angabe im Angebot.',
    check: 'Vor dem Bestellen prüfen', nav: NAV_LABELS.winter.de, empty: 'Hier wurden keine Preise geladen.', retry: 'Seite neu laden', home: 'Start', more: 'Alle beheizten Sachen ansehen',
    names: { hands: 'Hände', feet: 'Füße', body: 'Körper', bed: 'Bett', room: 'Schreibtisch und Zimmer', drinks: 'Heiße Getränke' },
    lines: { hands: 'Taschenwärmer und Heizhandschuhe für den Weg und die Haltestelle.', feet: 'Hausschuhe, dicke Socken und Einlagen gegen kalte Böden.', body: 'Heizwesten und -jacken, die unter den Mantel passen.', bed: 'Heizdecken, die das Bett vorwärmen.', room: 'Kleine Heizer für den Platz, an dem du wirklich sitzt.', drinks: 'Der Kaffee bleibt warm, am Schreibtisch oder unterwegs.' },
    tips: { hands: 'Die Laufzeit hängt von der Akkukapazität (mAh) ab und gilt oft nur für die niedrigste Stufe.', feet: 'Hausschuhe fallen oft klein aus. Vergleich die Sohlenlänge in cm.', body: 'Die meisten Heizwesten brauchen eine USB-Powerbank, die oft fehlt.', bed: 'Prüf, ob Stecker und Spannung zu deinem Land passen.', room: 'Prüf Watt, Stecker und Spannung sowie Kipp- und Überhitzungsschutz.', drinks: 'Ein Tassenwärmer hält warm, er kocht nicht. Am besten mit flachem Tassenboden.' },
  },
  es: {
    title: 'No pases frío este invierno: aparatos con calor y ropa acogedora',
    metaDesc: 'Calentadores de manos, chalecos con calefacción, mantas eléctricas, estufas pequeñas y calientatazas de AliExpress, según dónde tengas frío.',
    h1: '¿Dónde tienes frío?', intro: 'Elige lo que se te congela y ve directo a lo que lo calienta.', pick: 'Elige qué calentar', cta: 'Empezar por las manos',
    power: '¿Calentarte tú o toda la habitación?', powerBody: 'Electricidad gastada en una tarde. Mueve el control.', hours: (n) => `${n} horas`, typical: 'Potencias típicas. Comprueba la cifra en el anuncio.',
    check: 'Comprueba antes de pedir', nav: NAV_LABELS.winter.es, empty: 'Aquí no se cargaron los precios.', retry: 'Recargar la página', home: 'Inicio', more: 'Ver todo el equipo con calefacción',
    names: { hands: 'Manos', feet: 'Pies', body: 'Cuerpo', bed: 'Cama', room: 'Mesa y habitación', drinks: 'Bebidas calientes' },
    lines: { hands: 'Calentadores de bolsillo y guantes con calor para la calle.', feet: 'Zapatillas, calcetines gruesos y plantillas para suelos fríos.', body: 'Chalecos y chaquetas con calor que caben bajo el abrigo.', bed: 'Mantas eléctricas que templan la cama antes de acostarte.', room: 'Estufas pequeñas para el sitio donde de verdad te sientas.', drinks: 'El café sigue caliente en la mesa o de camino.' },
    tips: { hands: 'La duración depende de la batería (mAh) y a menudo se anuncia con el nivel más bajo.', feet: 'Las zapatillas suelen tallar pequeño. Compara el largo de la plantilla en cm.', body: 'La mayoría de chalecos necesita una batería externa USB, que a menudo no viene.', bed: 'Comprueba que el enchufe y el voltaje sirvan en tu país.', room: 'Mira vatios, enchufe y voltaje, y busca corte por vuelco y sobrecalentamiento.', drinks: 'Un calientatazas mantiene el calor, no hierve. Va mejor con tazas de base plana.' },
  },
  it: {
    title: 'Al caldo quest’inverno: gadget riscaldati e cose accoglienti',
    metaDesc: 'Scaldamani, gilet riscaldati, coperte elettriche, stufette e scaldatazze da AliExpress, in base a dove senti freddo.',
    h1: 'Dove hai freddo?', intro: 'Scegli cosa si congela e vai dritto a ciò che lo scalda.', pick: 'Scegli cosa scaldare', cta: 'Parti dalle mani',
    power: 'Scaldare te o tutta la stanza?', powerBody: 'Elettricità consumata in una sera. Muovi il cursore.', hours: (n) => `${n} ore`, typical: 'Potenze tipiche. Controlla il dato sull’annuncio.',
    check: 'Controlla prima di ordinare', nav: NAV_LABELS.winter.it, empty: 'Qui i prezzi non si sono caricati.', retry: 'Ricarica la pagina', home: 'Home', more: 'Tutta l’attrezzatura riscaldata',
    names: { hands: 'Mani', feet: 'Piedi', body: 'Corpo', bed: 'Letto', room: 'Scrivania e stanza', drinks: 'Bevande calde' },
    lines: { hands: 'Scaldamani tascabili e guanti riscaldati per uscire.', feet: 'Pantofole, calze pesanti e solette per i pavimenti freddi.', body: 'Gilet e giacche riscaldate che stanno sotto il cappotto.', bed: 'Coperte elettriche che intiepidiscono il letto.', room: 'Piccole stufe per il posto dove stai seduto davvero.', drinks: 'Il caffè resta caldo alla scrivania o in viaggio.' },
    tips: { hands: 'L’autonomia dipende dalla batteria (mAh), spesso dichiarata al livello minimo.', feet: 'Le pantofole vestono spesso piccole. Confronta la lunghezza della soletta in cm.', body: 'Quasi tutti i gilet vogliono un power bank USB, spesso non incluso.', bed: 'Controlla che spina e tensione vadano bene nel tuo paese.', room: 'Controlla watt, spina e tensione, e lo spegnimento per ribaltamento e surriscaldamento.', drinks: 'Lo scaldatazze mantiene il calore, non fa bollire. Meglio con tazze a fondo piatto.' },
  },
  ru: {
    title: 'Тепло этой зимой: гаджеты с подогревом и уютные вещи',
    metaDesc: 'Грелки для рук, жилеты с подогревом, электроодеяла, мини-обогреватели и подогреватели кружек с AliExpress: по тому, что мёрзнет.',
    h1: 'Что мёрзнет?', intro: 'Выберите, что замерзает, и перейдите сразу к тому, что греет.', pick: 'Что согреть', cta: 'Начать с рук',
    power: 'Греть себя или всю комнату?', powerBody: 'Расход электричества за вечер. Подвигайте ползунок.', hours: (n) => `${n} ч`, typical: 'Типичная мощность. Проверьте цифру в описании товара.',
    check: 'Проверьте перед заказом', nav: NAV_LABELS.winter.ru, empty: 'Здесь цены не загрузились.', retry: 'Обновить страницу', home: 'Главная', more: 'Все вещи с подогревом',
    names: { hands: 'Руки', feet: 'Ноги', body: 'Тело', bed: 'Кровать', room: 'Стол и комната', drinks: 'Горячие напитки' },
    lines: { hands: 'Карманные грелки и перчатки с подогревом для улицы.', feet: 'Тапочки, тёплые носки и стельки против холодного пола.', body: 'Жилеты и куртки с подогревом под верхнюю одежду.', bed: 'Электроодеяла, которые согревают постель заранее.', room: 'Маленькие обогреватели для места, где вы сидите.', drinks: 'Кофе остаётся тёплым за столом и в дороге.' },
    tips: { hands: 'Время работы зависит от ёмкости (мА·ч), часто указано для минимального нагрева.', feet: 'Тапочки часто маломерят. Сравните длину стельки в см.', body: 'Большинству жилетов нужен USB-аккумулятор, и его часто нет в комплекте.', bed: 'Проверьте, подходят ли вилка и напряжение для вашей страны.', room: 'Проверьте мощность, вилку, напряжение и отключение при падении и перегреве.', drinks: 'Подогреватель держит тепло, но не кипятит. Лучше с плоским дном кружки.' },
  },
};

export const winterCopy = (lang: string): Copy => WINTER_COPY[lang] || WINTER_COPY.en;
