export type FaqTopic =
  | 'fit' | 'size' | 'battery' | 'charging' | 'sound' | 'noise' | 'sturdy' | 'fabric' | 'warm' | 'setup' | 'fitsOn' | 'comfort'
  | 'water' | 'light' | 'smell' | 'color' | 'sharp' | 'hold' | 'complaints' | 'price' | 'customs';

/** Topics answered with buyers' own sentences. */
export type ReviewTopic = Exclude<FaqTopic, 'complaints' | 'price' | 'customs'>;

export interface FaqCopy {
  title: string;
  q: Record<Exclude<FaqTopic, 'customs'>, string>;
  /** How many of the reviews on hand speak to the question. */
  said: (n: number, of: number) => string;
  /** AliExpress's own fit poll. */
  fit: (ok: number, small: number, large: number, count: string) => string;
  tags: (list: string) => string;
  priceLow: (low: string, day: string, days: number, now: string) => string;
  priceLowest: (now: string, days: number, high: string) => string;
  priceFlat: (now: string, days: number, since: string) => string;
}

export const FAQ_COPY: Record<string, FaqCopy> = {
  en: {
    title: 'Questions about this item',
    q: {
      fit: 'Does it run true to size?', size: 'How big is it in real life?', battery: 'How is the battery?', charging: 'How well does it charge?',
      sound: 'How does it sound?', noise: 'Is it noisy?', sturdy: 'How sturdy is it?', fabric: 'What is the material like?', warm: 'How well does it keep warm?',
      setup: 'Is it easy to set up and use?', fitsOn: 'Does it fit properly?', comfort: 'Is it comfortable?', water: 'Does it keep water out?',
      light: 'How bright is it?', smell: 'Does it smell?', color: 'What is the colour like in person?', sharp: 'Is it sharp?', hold: 'Does it stay in place?',
      complaints: 'What do buyers complain about?', price: 'When was it cheapest?',
    },
    said: (n, of) => `${n} of the ${of} reviews we read mention this.`,
    fit: (ok, small, large, count) => `${ok}% of the ${count} buyers who rated the fit say it is true to size, ${small}% say it runs small and ${large}% say it runs large.`,
    tags: (list) => `Complaints buyers picked on AliExpress, with how many picked each: ${list}.`,
    priceLow: (low, day, days, now) => `On ${day}, at ${low}. That is the lowest price on the last ${days} days we checked. It costs ${now} now.`,
    priceLowest: (now, days, high) => `Now. ${now} is the lowest price on the last ${days} days we checked. The highest was ${high}.`,
    priceFlat: (now, days, since) => `The price has barely moved. It was about ${now} on each of the ${days} days we checked since ${since}.`,
  },
  he: {
    title: 'שאלות על המוצר הזה',
    q: {
      fit: 'המידה מדויקת?', size: 'מה הגודל במציאות?', battery: 'איך הסוללה?', charging: 'איך הטעינה?',
      sound: 'איך הסאונד?', noise: 'זה מרעיש?', sturdy: 'כמה זה חזק ועמיד?', fabric: 'איך החומר?', warm: 'זה מחמם?',
      setup: 'קל להתקין ולהשתמש?', fitsOn: 'זה מתאים בול?', comfort: 'זה נוח?', water: 'זה עמיד במים?',
      light: 'כמה זה מאיר?', smell: 'יש לזה ריח?', color: 'איך הצבע נראה במציאות?', sharp: 'זה חד?', hold: 'זה נשאר במקום?',
      complaints: 'על מה הקונים מתלוננים?', price: 'מתי זה היה הכי זול?',
    },
    said: (n, of) => `${n} מתוך ${of} הביקורות שקראנו מזכירות את זה.`,
    fit: (ok, small, large, count) => `${ok}% מתוך ${count} קונים שדירגו את המידה אומרים שהיא מדויקת, ${small}% אומרים שהיא קטנה ו-${large}% אומרים שהיא גדולה.`,
    tags: (list) => `תלונות שקונים סימנו באליאקספרס, ולידן כמה סימנו כל אחת: ${list}.`,
    priceLow: (low, day, days, now) => `ב-${day}, במחיר ${low}. זה המחיר הנמוך ביותר ב-${days} הימים האחרונים שבדקנו. עכשיו הוא עולה ${now}.`,
    priceLowest: (now, days, high) => `עכשיו. ${now} הוא המחיר הנמוך ביותר ב-${days} הימים האחרונים שבדקנו. המחיר הגבוה ביותר היה ${high}.`,
    priceFlat: (now, days, since) => `המחיר כמעט לא זז. הוא היה בערך ${now} בכל ${days} הימים שבדקנו מאז ${since}.`,
  },
  fr: {
    title: 'Questions sur cet article',
    q: {
      fit: 'Ça taille normalement ?', size: 'Quelle taille ça fait en vrai ?', battery: 'Que vaut la batterie ?', charging: 'Est-ce que la charge fonctionne bien ?',
      sound: 'Que vaut le son ?', noise: 'Est-ce bruyant ?', sturdy: 'Est-ce solide ?', fabric: 'Comment est la matière ?', warm: 'Est-ce que ça tient chaud ?',
      setup: 'Est-ce facile à installer et à utiliser ?', fitsOn: 'Est-ce que ça s’adapte bien ?', comfort: 'Est-ce confortable ?', water: 'Est-ce que ça résiste à l’eau ?',
      light: 'Est-ce que ça éclaire bien ?', smell: 'Y a-t-il une odeur ?', color: 'Comment est la couleur en vrai ?', sharp: 'Est-ce que ça coupe bien ?', hold: 'Est-ce que ça tient bien en place ?',
      complaints: 'De quoi les acheteurs se plaignent-ils ?', price: 'Quand le prix était-il le plus bas ?',
    },
    said: (n, of) => `${n} des ${of} avis que nous avons lus en parlent.`,
    fit: (ok, small, large, count) => `Sur ${count} acheteurs qui ont noté la taille, ${ok} % disent qu’elle est juste, ${small} % qu’il taille petit et ${large} % qu’il taille grand.`,
    tags: (list) => `Reproches choisis par les acheteurs sur AliExpress, avec leur nombre : ${list}.`,
    priceLow: (low, day, days, now) => `Le ${day}, à ${low}. C’est le prix le plus bas des ${days} derniers jours vérifiés. Il coûte ${now} maintenant.`,
    priceLowest: (now, days, high) => `Maintenant. ${now} est le prix le plus bas des ${days} derniers jours vérifiés. Le plus haut était de ${high}.`,
    priceFlat: (now, days, since) => `Le prix n’a presque pas bougé : environ ${now} sur les ${days} jours vérifiés depuis le ${since}.`,
  },
  de: {
    title: 'Fragen zu diesem Artikel',
    q: {
      fit: 'Fällt die Größe normal aus?', size: 'Wie groß ist es in echt?', battery: 'Wie gut ist der Akku?', charging: 'Wie gut lädt es?',
      sound: 'Wie ist der Klang?', noise: 'Ist es laut?', sturdy: 'Wie stabil ist es?', fabric: 'Wie ist das Material?', warm: 'Hält es warm?',
      setup: 'Ist es leicht anzubringen und zu bedienen?', fitsOn: 'Passt es richtig?', comfort: 'Ist es bequem?', water: 'Hält es Wasser ab?',
      light: 'Wie hell ist es?', smell: 'Riecht es?', color: 'Wie ist die Farbe in echt?', sharp: 'Ist es scharf?', hold: 'Hält es gut?',
      complaints: 'Worüber beschweren sich Käufer?', price: 'Wann war es am günstigsten?',
    },
    said: (n, of) => `${n} der ${of} Rezensionen, die wir gelesen haben, erwähnen das.`,
    fit: (ok, small, large, count) => `Von ${count} Käufern, die die Passform bewertet haben, sagen ${ok} %, sie passt genau, ${small} %, sie fällt klein aus, und ${large} %, sie fällt groß aus.`,
    tags: (list) => `Kritikpunkte, die Käufer auf AliExpress gewählt haben, mit Anzahl: ${list}.`,
    priceLow: (low, day, days, now) => `Am ${day} für ${low}. Das ist der niedrigste Preis an den letzten ${days} geprüften Tagen. Jetzt kostet es ${now}.`,
    priceLowest: (now, days, high) => `Jetzt. ${now} ist der niedrigste Preis an den letzten ${days} geprüften Tagen. Der höchste war ${high}.`,
    priceFlat: (now, days, since) => `Der Preis hat sich kaum bewegt. Er lag an allen ${days} geprüften Tagen seit dem ${since} bei etwa ${now}.`,
  },
  es: {
    title: 'Preguntas sobre este artículo',
    q: {
      fit: '¿La talla es la correcta?', size: '¿Qué tamaño tiene en realidad?', battery: '¿Qué tal la batería?', charging: '¿Qué tal carga?',
      sound: '¿Qué tal suena?', noise: '¿Hace ruido?', sturdy: '¿Es resistente?', fabric: '¿Cómo es el material?', warm: '¿Mantiene el calor?',
      setup: '¿Es fácil de instalar y usar?', fitsOn: '¿Encaja bien?', comfort: '¿Es cómodo?', water: '¿Resiste el agua?',
      light: '¿Ilumina bien?', smell: '¿Huele?', color: '¿Cómo es el color en persona?', sharp: '¿Corta bien?', hold: '¿Se queda en su sitio?',
      complaints: '¿De qué se quejan los compradores?', price: '¿Cuándo estuvo más barato?',
    },
    said: (n, of) => `Lo mencionan ${n} de las ${of} reseñas que hemos leído.`,
    fit: (ok, small, large, count) => `De ${count} compradores que valoraron la talla, el ${ok} % dice que es correcta, el ${small} % que queda pequeña y el ${large} % que queda grande.`,
    tags: (list) => `Quejas que eligieron los compradores en AliExpress, con cuántos eligieron cada una: ${list}.`,
    priceLow: (low, day, days, now) => `El ${day}, a ${low}. Es el precio más bajo de los últimos ${days} días que revisamos. Ahora cuesta ${now}.`,
    priceLowest: (now, days, high) => `Ahora. ${now} es el precio más bajo de los últimos ${days} días que revisamos. El más alto fue ${high}.`,
    priceFlat: (now, days, since) => `El precio apenas se ha movido. Rondó ${now} en los ${days} días que revisamos desde el ${since}.`,
  },
  it: {
    title: 'Domande su questo articolo',
    q: {
      fit: 'La taglia è giusta?', size: 'Quanto è grande dal vivo?', battery: 'Com’è la batteria?', charging: 'Come ricarica?',
      sound: 'Come suona?', noise: 'È rumoroso?', sturdy: 'È robusto?', fabric: 'Com’è il materiale?', warm: 'Tiene caldo?',
      setup: 'È facile da montare e usare?', fitsOn: 'Si adatta bene?', comfort: 'È comodo?', water: 'Resiste all’acqua?',
      light: 'Quanta luce fa?', smell: 'Ha odore?', color: 'Com’è il colore dal vivo?', sharp: 'Taglia bene?', hold: 'Resta fermo al suo posto?',
      complaints: 'Di cosa si lamentano gli acquirenti?', price: 'Quando costava meno?',
    },
    said: (n, of) => `Ne parlano ${n} delle ${of} recensioni che abbiamo letto.`,
    fit: (ok, small, large, count) => `Su ${count} acquirenti che hanno valutato la taglia, il ${ok}% dice che è giusta, il ${small}% che veste piccolo e il ${large}% che veste grande.`,
    tags: (list) => `Critiche scelte dagli acquirenti su AliExpress, con quanti le hanno scelte: ${list}.`,
    priceLow: (low, day, days, now) => `Il ${day}, a ${low}. È il prezzo più basso degli ultimi ${days} giorni controllati. Ora costa ${now}.`,
    priceLowest: (now, days, high) => `Adesso. ${now} è il prezzo più basso degli ultimi ${days} giorni controllati. Il più alto è stato ${high}.`,
    priceFlat: (now, days, since) => `Il prezzo si è mosso appena: circa ${now} in tutti i ${days} giorni controllati dal ${since}.`,
  },
  ru: {
    title: 'Вопросы об этом товаре',
    q: {
      fit: 'Соответствует ли размер?', size: 'Какой размер на самом деле?', battery: 'Как держит батарея?', charging: 'Как идёт зарядка?',
      sound: 'Какой звук?', noise: 'Сильно ли шумит?', sturdy: 'Насколько это прочно?', fabric: 'Какой материал?', warm: 'Хорошо ли греет?',
      setup: 'Легко ли установить и пользоваться?', fitsOn: 'Подходит ли как надо?', comfort: 'Удобно ли это?', water: 'Защищает ли от воды?',
      light: 'Насколько ярко светит?', smell: 'Есть ли запах?', color: 'Какой цвет в жизни?', sharp: 'Хорошо ли режет?', hold: 'Хорошо ли держится?',
      complaints: 'На что жалуются покупатели?', price: 'Когда цена была самой низкой?',
    },
    said: (n, of) => `Об этом говорится в отзывах: ${n} из ${of} прочитанных.`,
    fit: (ok, small, large, count) => `Размер оценили покупателей: ${count}. Из них ${ok}% говорят, что он соответствует, ${small}% что маломерит, ${large}% что большемерит.`,
    tags: (list) => `Претензии, которые покупатели выбрали на AliExpress, и сколько раз: ${list}.`,
    priceLow: (low, day, days, now) => `${day}, за ${low}. Это самая низкая цена за последние проверенные дни (${days}). Сейчас товар стоит ${now}.`,
    priceLowest: (now, days, high) => `Сейчас. Цена ${now} самая низкая за последние проверенные дни (${days}). Самая высокая была ${high}.`,
    priceFlat: (now, days, since) => `Цена почти не менялась. С ${since} она держалась около ${now} во все проверенные дни (${days}).`,
  },
};

/** Import tax on this one item for readers in Israel whose page has no customs box. */
export const CUSTOMS_COPY = {
  ru: {
    q: 'Нужно ли платить налог при ввозе в Израиль?',
    free: (usd: string, limit: number) => `Нет. Товар стоит около ${usd}, это меньше $${limit}, поэтому НДС и пошлины нет. Считается вся посылка: если заказать вместе несколько вещей, их цены складываются.`,
    vat: (usd: string, limit: number, pct: number, vat: string, total: string) => `Да. Товар стоит около ${usd}, это больше $${limit}, поэтому добавляется НДС ${pct}%, примерно ${vat}. Вместе с налогом выходит около ${total} без учёта доставки.`,
  },
};

type Lang = 'en' | 'he' | 'fr' | 'de' | 'es' | 'it' | 'ru';

/**
 * Words that show a buyer's sentence speaks to a topic, one line per language. "~" ends a stem, so
 * any ending matches; the rest are whole words.
 */
export const TOPIC_WORDS: Record<ReviewTopic, Record<Lang, string>> = {
  fit: {
    en: 'true to size|usual size|normal size|my size|right size|size up|size down|sizing|runs small|runs large|runs big|fits perfectly|fits well|fits great|fit perfectly|fits me|perfect fit|too tight',
    he: 'המידה|מידות|מידה|במידה|יושב עליי|יושב~ בול|קטן עליי|גדול עליי',
    fr: 'taille normalement|taille petit|taille grand|bonne taille|ma taille|la taille|taille habituelle|trop serré~',
    de: 'größe|fällt klein aus|fällt groß aus|passt perfekt|passt gut|sitzt|passform|zu eng',
    es: 'talla|tallas|tallaje|me queda|muy ajustad~',
    it: 'taglia|taglie|veste|calza|troppo strett~',
    ru: 'размер~|маломер~|большемер~|в пору|сел~ идеально',
  },
  size: {
    en: 'smaller than|bigger than|larger than|good size|perfect size|great size|nice size|right size|the size is|size is|compact|spacious|roomy|too small|too big|quite small|quite big|very small|very big|tiny',
    he: 'הגודל|בגודל|גודל~ מושלם|גודל~ טוב|קטן מדי|קטן מאוד|קטנה מאוד|גדול מדי|קטן יותר ממה|גדול יותר ממה|קומפקטי~|מרווח~',
    fr: 'la taille est|bonne taille|taille parfaite|taille idéale|plus petite? que|plus grande? que|trop petit~|trop grand~|assez grand~|compact~|spacieu~',
    de: 'die größe|gute größe|perfekte größe|kleiner als|größer als|kompakt~|geräumig~|zu klein|zu groß',
    es: 'el tamaño|buen tamaño|tamaño perfecto|tamaño ideal|más pequeñ~ de|más grande de|muy pequeñ~|demasiado grande|compact~|espacios~',
    it: 'la dimensione|le dimensioni|buona dimensione|dimensioni perfett~|più piccol~ di|più grand~ di|troppo piccol~|troppo grand~|compatt~|spazios~',
    ru: 'размер идеальн~|размер хорош~|хороший размер|идеальный размер|маленький|маленькая|маленькое|небольш~|компактн~|вместительн~|меньше, чем|больше, чем',
  },
  battery: {
    en: 'battery life|the battery|battery lasts|battery is|batteries last', he: 'הסוללה|חיי סוללה|סוללה מחזיקה', fr: 'la batterie|autonomie', de: 'der akku|akkulaufzeit|die batterie|batterielaufzeit|akku hält',
    es: 'la batería|duración de batería|autonomía', it: 'la batteria|durata della batteria|autonomia', ru: 'батарея|батареи|аккумулятор~|автономност~',
  },
  charging: {
    en: 'charges|charging speed|fast charging|charges fast|recharges', he: 'הטעינה|טעינה מהירה|טוען|נטען', fr: 'la charge|charge rapide~|charge vite|charge bien|recharge vite|se recharge', de: 'lädt|schnellladen|ladegeschwindigkeit|ladezeit|aufgeladen',
    es: 'carga rápid~|carga bien|carga muy|la carga|se carga', it: 'ricarica veloce|ricarica rapida|la ricarica|si ricarica|carica veloce~|carica bene', ru: 'заряжает|заряжают|заряжается|зарядка происходит|быстрая зарядка|быстро заряжа~',
  },
  sound: {
    en: 'sound|sounds|sound quality|bass|audio|volume', he: 'סאונד|הסאונד|צליל|הצליל|באס', fr: 'le son|du son|qualité sonore|basses|l\'audio', de: 'klang~|sound|bass|ton|tonqualität',
    es: 'sonido|suena|suenan|bajos|audio', it: 'suono|suona|suonano|bassi|audio', ru: 'звук~|звуч~|бас|басы',
  },
  noise: {
    en: 'noisy|quiet|silent|quietly|silently|the noise|makes noise', he: 'שקט|שקטה|שקטים|רועש~|מרעיש~|הרעש', fr: 'bruit|bruyant~|silencieu~', de: 'leise|geräusch|geräusche|lärm|geräuschlos~',
    es: 'ruido|ruidos~|silencios~', it: 'rumore|rumoros~|silenzios~', ru: 'шумит|шума|шумный|шумная|бесшумн~|тихо работает|тихий',
  },
  sturdy: {
    en: 'sturdy|durable|flimsy|robust|well made|well-made|well built|fragile|broke|fell apart', he: 'חזק ועמיד|עמיד|עמידה|עמידים|יציב|יציבה|יציבים|שביר~|נשבר~|מרגיש~ חזק',
    fr: 'solides?|robustes?|fragiles?|résistante?s?|s\'est cassé~|bien finie?s?', de: 'stabil|stabile|stabiler|stabiles|robust~|solide|solides|zerbrechlich|kaputt|gut verarbeitet|verarbeitung',
    es: 'resistentes?|robust~|sólid~|frágil~|duradero~|se rompió|bien hech~', it: 'robust~|resistenti?|solid~|fragil~|si è rotto|ben fatt~', ru: 'прочн~|крепкий|крепкая|крепкое|хрупк~|сломал~|надежн~|надёжн~',
  },
  fabric: {
    en: 'soft|fabric|the material|material is|cotton|silky|fluffy', he: 'הבד|בד נעים|רך|רכה|רכים|נעים למגע|נעימה למגע|החומר', fr: 'doux|douce|tissu|la matière|le matériau|coton|moelleu~', de: 'weich~|stoff|das material|baumwolle|flauschig~',
    es: 'suave|suaves|suavecit~|la tela|tejido|el material|algodón', it: 'morbid~|tessuto|il materiale|stoffa|cotone', ru: 'мягкий|мягкая|мягкие|мягкое|ткань|ткани|материал~|хлопок|приятн~ на ощупь',
  },
  warm: {
    en: 'warm|warmth|warms|cozy|toasty|heats up', he: 'חם|חמה|חמים|מחמם~|מתחמם', fr: 'chaude?s?|chaleur|chauffe', de: 'warm|warme|wärme|wärmt|kuschelig~|heizt',
    es: 'calentit~|abrig~|calienta~|calor', it: 'cald~|calore|scalda~', ru: 'тепл~|тёпл~|греет|греют|согрева~|нагрева~',
  },
  setup: {
    en: 'easy to install|easy to assemble|easy to set up|easy to use|easy to put|easy to attach|easy to connect|easy to mount|installation|assembly|instructions|setup', he: 'התקנה|להתקין|קל להתקנה|קלה להתקנה|קל לשימוש|קלה לשימוש|להרכיב|הרכבה|הוראות',
    fr: 'facile à (?:installer|monter|utiliser|poser|brancher|connecter|mettre)|installation|le montage|la notice', de: 'einfach zu (?:bedienen|installieren|montieren|benutzen)|leicht zu (?:bedienen|installieren|montieren|benutzen)|montage|installation|aufbau|anleitung|einrichtung',
    es: 'fácil(?:es)? de (?:instalar|montar|usar|colocar|conectar|poner)|instalación|montaje|instrucciones', it: 'facil[ei] da (?:installare|montare|usare|utilizzare|collegare)|installazione|montaggio|istruzioni', ru: 'легко (?:устан|собир|крепит|подключ|использ)~|просто устан~|установка|сборка|инструкци~|прост~ в использовании',
  },
  fitsOn: {
    en: 'fits perfectly|fits well|fits great|fits my|fits the|fits on|fit perfectly|perfect fit|compatible|works with my|does not fit|doesn\'t fit|didn\'t fit', he: 'מתאים בול|מתאימה בול|מתאים בדיוק|תואם ל(?!תיאור|תמונ|חלוטין|הגדר)~|לא מתאים|יושב~ בול|התאים בדיוק|התאים בול',
    fr: 's\'adapte~|s’adapte~|compatible avec|va parfaitement|s\'ajuste|ne va pas', de: 'passt perfekt|passt genau|passt gut|passen perfekt|passt nicht|passen nicht|passgenau~|kompatibel', es: 'encaja~|compatible con|queda perfect~|se ajusta~|se adapta~|no encaja',
    it: 'si adatta~|compatibile con|calza perfett~|calzano|non entra', ru: 'подошл~ идеально|идеально подошл~|подошло|подошли|подошел|подошёл|подходит к|совместим~|встал~ идеально|не подош~',
  },
  comfort: {
    en: 'comfortable|comfy|uncomfortable', he: 'נוח|נוחה|נוחים|נוחות', fr: 'confortables?|inconfortable~|agréable à porter', de: 'bequem~|unbequem~|angenehm zu tragen', es: 'cómod~|incómod~', it: 'comod[oaie]|scomod~|confortevol~', ru: 'удобн~|неудобн~|комфортн~',
  },
  water: {
    en: 'waterproof|water resistant|water-resistant|leaks?|leaking|leaked|in the rain', he: 'עמיד~ במים|אטום~ למים|נוזלת|דולף|דולפת|דליפ~|בגשם', fr: 'étanche~|imperméable~|fuites?|fuit|sous la pluie', de: 'wasserdicht~|wasserabweisend~|undicht|läuft aus|im regen',
    es: 'impermeable~|resistente al agua|gotea~|fugas?|bajo la lluvia', it: 'impermeabil~|resistente all\'acqua|perde acqua|perdite|sotto la pioggia', ru: 'водонепроницаем~|водостойк~|протека~|подтека~|под дождем|под дождём|непромока~',
  },
  light: {
    en: 'bright|brighter|brightness|dim|lights up', he: 'מאיר~|בהיר|בהירה|בהירות|עוצמת האור|האור', fr: 'éclaire|éclairent|éclairage|lumineu~|luminosité|la lumière', de: 'hell|helle|heller|helligkeit|leuchtet|leuchten|das licht', es: 'ilumina|iluminan|iluminación|brillo|luminos~|alumbra~|la luz', it: 'luminos~|illumina|illuminano|la luce', ru: 'ярк~|светит|светят|освеща~',
  },
  smell: {
    en: 'smell|smells|odor|odour|scent|smelled', he: 'ריח|הריח|מריח~', fr: 'odeurs?|sent bon|sent mauvais', de: 'geruch|riecht|riechen|duft|duftet', es: 'olor|olores|huele~|aroma', it: 'odore|odori|profumo|puzza', ru: 'запах~|пахнет|пахнут|аромат',
  },
  color: {
    en: 'the colou?rs?|colou?rs? (?:is|are|was|were)|(?:beautiful|pretty|nice|great|lovely|vibrant|gorgeous) colou?rs?', he: 'הצבע|הצבעים|צבע יפה|צבעים יפים|צבע מהמם', fr: 'la couleur|les couleurs|(?:belles?|jolies?) couleurs?', de: 'die farben?|(?:schöne|tolle|kräftige) farben?', es: 'el color|los colores|color(?:es)? (?:precios|hermos|bonit|lind)~|(?:bonito|lindo|hermoso) color', it: 'il colore|i colori|bel colore|bei colori|colori vivaci', ru: 'цвет~ (?:красив|ярк|как|соответ|отлич|точн)~|(?:красив|прекрасн|приятн)\\p{L}* цвет~',
  },
  sharp: {
    en: 'sharp|cuts well|cuts great|blunt|dull', he: 'חד מאוד|חדה מאוד|חדים מאוד|חותך~|קהה', fr: 'coupe bien|coupent bien|tranchant~|aiguisé~|affûté~', de: 'scharf|scharfe|schneidet|schneiden gut|stumpf', es: 'afilad~|corta bien|cortan bien|sin filo', it: 'affilat~|taglia bene|tagliano bene|tagliente', ru: 'острый|острая|острые|острое|режет|режут|тупой|тупые',
  },
  hold: {
    en: 'stays in place|stay in place|holds well|holds my|holds firmly|adhesive|sticks|suction cup|falls off|fell off|does not slip|doesn\'t slip|non-slip|magnet|magnets|securely', he: 'מחזיק חזק|מחזיק היטב|מחזיק טוב|נצמד~|הדבק|הדבקה|נופל~|המגנט~|מגנט חזק|לא מחליק',
    fr: 'tient bien|tiennent bien|adhésif|colle bien|ventouse|aimants?|se décolle|antidérapant~', de: 'hält gut|hält fest|halten gut|hält sehr gut|klebt|kleber|saugnapf|magnete?|rutscht|rutschfest', es: 'se sujeta~|sujeta bien|sujeta mi|adhesivo|pega bien|ventosa|imán|imanes|se cae|antideslizante',
    it: 'tiene bene|tengono bene|adesivo|ventosa|magnet[ei]|calamita|si stacca|antiscivolo', ru: 'хорошо держит~|крепко держит~|клей|приклеи~|присоск~|магнит|магниты|отвалил~|не скользит',
  },
};

/** What shows a sentence only sounds like the topic: "warm white light", "bright colours", "strong suction". */
export const TOPIC_NOT: Partial<Record<ReviewTopic, RegExp>> = {
  warm: /warm(es|e)? (white|light|glow|colou?r|weiß|licht|water)|warmwei|lumière chaude|luz cálida|luce calda|acqua calda|agua caliente|eau chaude|горяч|т[её]пл\p{L}* (свет|бел)|אור חם|מים חמים/iu,
  light: /bright(ly)? colou?r|colou?rs? (is|are|was|were) (very |so |really )?bright|(couleur|farben?|color(es|i|e)?|цвет\p{L}*).{0,20}(lumineu|hell|luminos|ярк)|ярк\p{L}* (цвет|крас)|צבע.{0,12}בהיר/iu,
  battery: /power ?bank|batterie externe|externe?r? akku|bater[ií]a externa|batteria esterna|внешн\p{L}* аккум|סוללה חיצונית|סוללת גיבוי/iu,
  noise: /noise.?cancel|cancel\w*.{0,12}noise|\banc\b|réduction de bruit|geräuschunterdrück|cancelación de ruido|cancellazione del rumore|шумоподав|סינון רעש|ביטול רעש/iu,
  charging: /charging (cable|cord|line)|free of charge|extra charge|en charge de|carga (de trabajo|máxima)|sans la charge/iu,
  sturdy: /(магазин|продав)|durable? (battery|batterie)|(suction|יניקה|aspiration|saugkraft|succión)/iu,
  hold: /secure(ly)? (pack|wrap)|well.?pack|מחזיק\p{L}* מעמד|sticky/iu,
  sharp: /(image|picture|photo|screen|display|bild|imagen|immagine)/iu,
  fabric: /(?<!\p{L})(skin|hair|peau|cheveux|haut|haare|piel|pelo|pelle|capelli|кож\p{L}*|волос\p{L}*|עור|העור|שיער|השיער)(?!\p{L})/iu,
  size: /(different|various|all|which|what|other) sizes?|(diferentes|varios|distintos) tamaños|(diverse|varie|differenti) (dimensioni|misure)|next time|prochaine fois|nächstes mal|próxima vez|prossima volta|в следующий раз|בפעם הבאה/iu,
  color: /(what|which|other|another|different|wrong|mixing) colou?r/iu,
};

/** A buyer who has not tried it yet has no answer to give. */
export const UNTRIED =
  /haven[’']t (tested|tried|used|checked)|not (tested|tried) (it )?yet|still need to|i[’']ll see|not sure|don[’']t know|noch nicht|noch nichts|nicht sicher|pas encore|ne sais pas|aún no|todavía no|no sé|non ho ancora|ancora non|non so|ещ[её] не|пока не|не знаю|עדיין לא|עוד לא|לא יודע/iu;

/** A topic is asked only of a product whose own title or category is about it. */
export const TOPIC_ONLY: Partial<Record<ReviewTopic, RegExp>> = {
  light: /(?<!\p{L})(lights?|lighting|lamps?|led|leds|bulbs?|flashlight|torch|lantern|projector|chandelier|lampen?|lampes?|lumière|lumières|éclairage|veilleuse|ampoule|projecteur|licht|beleuchtung|leuchte|lichterkette\p{L}*|nachtlicht|taschenlampe|projektor|beamer|luz|luces|lámparas?|iluminación|linterna|proyector|luce|luci|lampada|lampade|illuminazione|torcia|proiettore|ламп\p{L}*|освещени\p{L}*|светодиод\p{L}*|фонар\p{L}*|светильник\p{L}*|гирлянд\p{L}*|проектор\p{L}*|תאורה|אורות|מנור\p{L}*|נור\p{L}*|פנס\p{L}*|לד|מקרן)(?!\p{L})/iu,
  warm: /warm|winter|therm|heat|heiz|wärm|fleece|plush|blanket|decke|chaud|hiver|chauff|polaire|couverture|inv[ie]ern|t[ée]rmic|caldo|calient|calef|manta|riscald|coperta|зим|тепл|тёпл|термо|обогрев|грелк|флис|плед|одеял|חורף|תרמ|מחמם|חימום|פליז|שמיכ/iu,
  sound: /head(phone|set)|ear(phone|bud)|speaker|soundbar|audio|music|microphone|projector|monitor|bluetooth|\btv\b|radio|écouteur|casque|enceinte|haut-parleur|projecteur|moniteur|kopfhörer|ohrhörer|lautsprecher|mikrofon|projektor|aud[ií]fono|auricular|altavoz|micrófono|proyector|auricolar|cuffi|altoparlant|cassa|microfono|proiettor|наушник|колонк|динамик|микрофон|проектор|монитор|אוזני|רמקול|מיקרופון|מקרן|מסך/iu,
  charging: /charg|\busb\b|type.?c|magsafe|recharge|\blade|auflad|ladeg|carga|ricaric|caricab|заряд|кабел|טעינ|מטען|נטענ|כבל/iu,
  battery: /^(?!.*(\bbag\b|pouch|\bcable\b|organi[sz]er|\bsac\b|câble|rangement|tasche|kabel|bolsa|funda|borsa|cavo|сумк|кабель|чехол|תיק|כבל)).*(?:)/iu,
};
