import { getRegion } from './regions';

export type MailLang = 'he' | 'en' | 'de' | 'fr' | 'es' | 'it' | 'ru';

export interface MailCopy {
  /** Shown next to the deal-alerts button: the only sign-up that consents to marketing mail. */
  consentDeals: string;
  /** Shown next to price-alert and wishlist buttons: alerts on saved items, nothing else. */
  consentAlerts: string;
  form: {
    heading: string;
    sub: string;
    placeholder: string;
    button: string;
    done: string;
    error: string;
    notSent: string;
    already: string;
    alertSaved: string;
  };
  /** The price alert on a product page. `{price}` in tooHigh is today's price. */
  alert: {
    heading: string;
    body: string;
    target: string;
    off: (pct: number) => string;
    tooHigh: string;
    button: string;
    label: string;
    link: string;
  };
  confirmSubject: string;
  confirmIntro: string;
  confirmButton: string;
  confirmIgnore: string;
  footerWhy: string;
  footerUnsubscribe: string;
  footerSender: (address: string, contact: string) => string;
  confirmedTitle: string;
  confirmedBody: string;
  invalidTitle: string;
  invalidBody: string;
  unsubAsk: (email: string) => string;
  unsubBody: string;
  unsubButton: string;
  unsubDoneTitle: string;
  unsubDoneBody: string;
  backToSite: string;
  /** n is the number of items in the email; pct the biggest drop among them. */
  digestSubject: (n: number, pct: number) => string;
  digestLine: (was: string, now: string, pct: number) => string;
  digestButton: string;
  /** The small line above the price-drop heading. */
  digestKicker: string;
  digestHeading: (n: number, pct: number) => string;
  digestLess: (pct: number) => string;
  /** `{price}` is the price we recorded before the drop. */
  digestWas: string;
  digestCheck: string;
  /** The affiliate disclosure in every email that shows products. */
  disclosure: string;
  /** The confirm email for a price alert, when we know the item. `{price}` is the price the alert fires below. */
  confirmAlertTitle: string;
  confirmAlertItem: string;
  /** The same line when the shopper picked `{price}` themselves. */
  confirmAlertTarget: string;
  confirmAlertButton: string;
  picksSubject: (seed: string) => string;
  popularSubject: string;
  picksHeading: string;
  popularHeading: string;
  because: (kind: 'bought' | 'clicked' | 'saved', title: string) => string;
  picksButton: string;
  /** Asks the owner of a known address to approve a change; the deal-alerts change shows `consentDeals` itself. */
  change: {
    title: string;
    intro: string;
    added: string;
    dropped: string;
    /** Added when the address was never confirmed and has saved items. */
    alsoConfirms: string;
    button: string;
    ignore: string;
    done: string;
    /** An item whose name we do not know. */
    item: (id: string) => string;
  };
}

export const MAIL_COPY: Record<MailLang, MailCopy> = {
  en: {
    consentDeals: "We'll email you new deals and price drops, and you can unsubscribe in one click.",
    consentAlerts: "We'll email you when the price drops on what you saved, and you can unsubscribe in one click.",
    form: {
      heading: 'Get alerts for new deals',
      sub: 'One short email when a new collection is out or a price drops sharply.',
      placeholder: 'your@email.com',
      button: 'Notify me',
      done: 'Almost done. Check your inbox and confirm your address. If you confirmed it before, you may not get an email.',
      error: 'Could not save that. Try again?',
      notSent: 'We could not send the confirmation email right now. Please try again later.',
      already: 'This address is already signed up.',
      alertSaved: "Saved. We'll email you when the price drops.",
    },
    alert: {
      heading: "Not buying today?",
      body: "Pick the price you want to pay. We check it every day and email you when it gets there.",
      target: "Your price",
      off: (pct) => `${pct}% less`,
      tooHigh: "Pick a price under today's {price}.",
      button: "Email me",
      label: "Email for the price alert",
      link: "Alert me if the price drops",
    },
    confirmSubject: 'Confirm your email for Shopli',
    confirmIntro: 'Tap the button to confirm this is your address.',
    confirmButton: 'Confirm my email',
    confirmIgnore: "If this wasn't you, the unsubscribe link below stops every email to this address.",
    footerWhy: 'You got this email because this address signed up on tryshopli.com.',
    footerUnsubscribe: 'Unsubscribe in one click',
    footerSender: (a, c) => `Sent by Shopli, ${a}. Questions: ${c}`,
    confirmedTitle: 'Your email is confirmed',
    confirmedBody: 'Thanks. You can close this page.',
    invalidTitle: "This link doesn't work",
    invalidBody: 'It may have been cut off, or it is out of date.',
    unsubAsk: (e) => `Unsubscribe ${e}?`,
    unsubBody: "We'll stop every email to this address, price alerts included.",
    unsubButton: 'Unsubscribe',
    unsubDoneTitle: "You're unsubscribed",
    unsubDoneBody: "We won't email this address again unless you sign up again.",
    backToSite: 'Back to Shopli',
    digestSubject: (n, pct) => (n === 1 ? `A saved item is ${pct}% cheaper` : `${n} saved items are cheaper`),
    digestLine: (was, now, pct) => `We recorded ${was}. Now ${now}, ${pct}% less.`,
    digestButton: "See today's price",
    digestKicker: 'The price dropped on what you saved',
    digestHeading: (n, pct) => (n === 1 ? `It's ${pct}% cheaper now` : `${n} saved items are cheaper`),
    digestLess: (pct) => `${pct}% less`,
    digestWas: 'We recorded {price} before this drop.',
    digestCheck: 'Prices on AliExpress change during the day, so check it before you buy.',
    disclosure: "Shopli earns a commission when you buy through these links, at no extra cost to you.",
    confirmAlertTitle: 'One tap to start your price alert',
    confirmAlertItem: "We'll email you if it drops below {price}.",
    confirmAlertTarget: "We'll email you when it costs {price} or less.",
    confirmAlertButton: 'Confirm and start the alert',
    picksSubject: (t) => `More like ${t}`,
    popularSubject: 'Popular on Shopli',
    picksHeading: 'Picked for you',
    popularHeading: 'Popular on Shopli',
    because: (k, t) => (k === 'bought' ? `Because you bought ${t}.` : k === 'clicked' ? `Because you looked at ${t}.` : `Because you saved ${t}.`),
    picksButton: 'See it on Shopli',
    change: {
      title: 'Approve a change to your Shopli emails',
      intro: 'Someone asked to change what this address gets from Shopli. Nothing changes until you press the button.',
      added: 'These items will be added to your price alerts:',
      dropped: 'The list holds 50 items, so these will be removed:',
      alsoConfirms: 'It also confirms your address and starts the price alerts already saved for it.',
      button: 'Approve the change',
      ignore: "If you didn't ask for this, you can ignore this email.",
      done: 'The change is saved',
      item: (id) => `Item ${id}`,
    },
  },
  he: {
    consentDeals: 'נשלח לכם במייל דילים חדשים וירידות מחיר, ואפשר להסיר את עצמכם בלחיצה אחת.',
    consentAlerts: 'נשלח לכם מייל כשהמחיר יורד על מה ששמרתם, ואפשר להסיר את עצמכם בלחיצה אחת.',
    form: {
      heading: 'קבלו התראה על דילים חדשים',
      sub: 'מייל קצר כשעולה ערכה חדשה או כשמחיר צונח.',
      placeholder: 'האימייל שלך',
      button: 'עדכנו אותי',
      done: 'כמעט סיימנו. חפשו את המייל שלנו ואשרו בו את הכתובת. אם כבר אישרתם אותה בעבר, ייתכן שלא יגיע מייל.',
      error: 'לא הצלחנו לשמור, נסו שוב.',
      notSent: 'לא הצלחנו לשלוח כרגע את מייל האישור. נסו שוב מאוחר יותר.',
      already: 'הכתובת הזו כבר רשומה.',
      alertSaved: 'נשמר. נשלח לכם מייל כשהמחיר יורד.',
    },
    alert: {
      heading: "לא קונים היום?",
      body: "בחרו כמה תרצו לשלם. אנחנו בודקים את המחיר כל יום ונכתוב לכם כשהוא יגיע לשם.",
      target: "המחיר שלכם",
      off: (pct) => `${pct}% פחות`,
      tooHigh: "בחרו מחיר נמוך מהמחיר של היום, {price}.",
      button: "שלחו לי",
      label: "אימייל להתראת מחיר",
      link: "התראה כשהמחיר יורד",
    },
    confirmSubject: 'אישור כתובת המייל שלכם בשופלי',
    confirmIntro: 'לחצו על הכפתור כדי לאשר שזו הכתובת שלכם.',
    confirmButton: 'אישור הכתובת',
    confirmIgnore: 'אם לא נרשמתם, הקישור להסרה למטה עוצר כל מייל לכתובת הזו.',
    footerWhy: 'קיבלתם את המייל הזה כי הכתובת נרשמה ב-tryshopli.com.',
    footerUnsubscribe: 'להסרה מהרשימה בלחיצה אחת',
    footerSender: (a, c) => `נשלח על ידי שופלי, ${a}. לשאלות: ${c}`,
    confirmedTitle: 'הכתובת אושרה',
    confirmedBody: 'תודה, אפשר לסגור את הדף.',
    invalidTitle: 'הקישור הזה לא עובד',
    invalidBody: 'ייתכן שהוא נחתך או שכבר לא בתוקף.',
    unsubAsk: (e) => `להסיר את ${e} מהרשימה?`,
    unsubBody: 'לא נשלח יותר שום מייל לכתובת הזו, כולל התראות מחיר.',
    unsubButton: 'הסירו אותי',
    unsubDoneTitle: 'הוסרתם מהרשימה',
    unsubDoneBody: 'לא נשלח יותר מיילים לכתובת הזו, אלא אם תירשמו שוב.',
    backToSite: 'חזרה לשופלי',
    digestSubject: (n, pct) => (n === 1 ? `מוצר ששמרתם זול עכשיו ב־${pct}%` : `${n} מוצרים ששמרתם ירדו במחיר`),
    digestLine: (was, now, pct) => `נרשם אצלנו ${was}. עכשיו ${now}, ${pct}% פחות.`,
    digestButton: 'למחיר של היום',
    digestKicker: 'המחיר ירד על מה ששמרתם',
    digestHeading: (n, pct) => (n === 1 ? `עכשיו ${pct}% פחות` : `${n} מוצרים ששמרתם ירדו במחיר`),
    digestLess: (pct) => `${pct}% פחות`,
    digestWas: 'רשמנו {price} לפני הירידה הזו.',
    digestCheck: 'המחירים ב־AliExpress משתנים במהלך היום, אז כדאי לבדוק לפני הקנייה.',
    disclosure: "שופלי מרוויחה עמלה כשקונים דרך הקישורים האלה, בלי עלות נוספת לכם.",
    confirmAlertTitle: 'לחיצה אחת כדי להפעיל את התראת המחיר',
    confirmAlertItem: 'נשלח לכם מייל אם המחיר יירד מתחת ל־{price}.',
    confirmAlertTarget: "נשלח לכם מייל כשהמחיר יהיה {price} או פחות.",
    confirmAlertButton: 'אישור והפעלת ההתראה',
    picksSubject: (t) => `עוד מוצרים כמו ${t}`,
    popularSubject: 'מה פופולרי בשופלי',
    picksHeading: 'בחרנו בשבילכם',
    popularHeading: 'פופולרי בשופלי',
    because: (k, t) => (k === 'bought' ? `כי קניתם ${t}.` : k === 'clicked' ? `כי הסתכלתם על ${t}.` : `כי שמרתם את ${t}.`),
    picksButton: 'לצפייה בשופלי',
    change: {
      title: 'אישור שינוי במיילים שלכם משופלי',
      intro: 'קיבלנו בקשה לשנות את המיילים ששופלי שולחת לכתובת הזו. שום דבר לא ישתנה עד שתלחצו על הכפתור.',
      added: 'המוצרים האלה יתווספו להתראות המחיר שלכם:',
      dropped: 'ברשימה יש מקום ל־50 מוצרים, ולכן המוצרים האלה יוסרו ממנה:',
      alsoConfirms: 'הלחיצה גם מאשרת את הכתובת ומפעילה את התראות המחיר שכבר נשמרו עבורה.',
      button: 'אישור השינוי',
      ignore: 'אם לא ביקשתם את השינוי, אפשר להתעלם מהמייל הזה.',
      done: 'השינוי נשמר',
      item: (id) => `מוצר ${id}`,
    },
  },
  de: {
    consentDeals: 'Wir schicken Ihnen neue Angebote und Preissenkungen per E-Mail, und Sie können sich mit einem Klick abmelden.',
    consentAlerts: 'Wir schicken dir eine E-Mail, wenn der Preis deiner gespeicherten Artikel sinkt, und du kannst dich mit einem Klick abmelden.',
    form: {
      heading: 'Benachrichtigung bei neuen Angeboten',
      sub: 'Eine kurze E-Mail, wenn eine neue Kollektion erscheint oder ein Preis deutlich fällt.',
      placeholder: 'deine@email.de',
      button: 'Benachrichtigen',
      done: 'Fast geschafft. Bitte bestätige deine Adresse in unserer E-Mail. Wenn du sie früher schon bestätigt hast, kommt vielleicht keine.',
      error: 'Das hat nicht geklappt. Bitte versuche es noch einmal.',
      notSent: 'Wir konnten die Bestätigungs-E-Mail gerade nicht verschicken. Bitte versuche es später noch einmal.',
      already: 'Diese Adresse ist bereits angemeldet.',
      alertSaved: 'Gespeichert. Wir schreiben dir, wenn der Preis sinkt.',
    },
    alert: {
      heading: "Heute nicht kaufen?",
      body: "Wähle deinen Wunschpreis. Wir prüfen den Preis jeden Tag und schreiben dir, sobald er erreicht ist.",
      target: "Dein Preis",
      off: (pct) => `${pct} % weniger`,
      tooHigh: "Wähle einen Preis unter dem heutigen von {price}.",
      button: "Benachrichtigen",
      label: "E-Mail für den Preisalarm",
      link: "Benachrichtigen, wenn der Preis fällt",
    },
    confirmSubject: 'Bitte bestätigen Sie Ihre E-Mail-Adresse für Shopli',
    confirmIntro: 'Klicken Sie auf den Button, um zu bestätigen, dass dies Ihre Adresse ist.',
    confirmButton: 'Adresse bestätigen',
    confirmIgnore: 'Wenn Sie das nicht waren, stoppt der Abmeldelink unten alle E-Mails an diese Adresse.',
    footerWhy: 'Sie erhalten diese E-Mail, weil sich diese Adresse auf tryshopli.com angemeldet hat.',
    footerUnsubscribe: 'Mit einem Klick abmelden',
    footerSender: (a, c) => `Absender: Shopli, ${a}. Fragen: ${c}`,
    confirmedTitle: 'Ihre Adresse ist bestätigt',
    confirmedBody: 'Danke. Sie können diese Seite schließen.',
    invalidTitle: 'Dieser Link funktioniert nicht',
    invalidBody: 'Er ist vielleicht unvollständig oder nicht mehr gültig.',
    unsubAsk: (e) => `${e} abmelden?`,
    unsubBody: 'Wir schicken keine E-Mails mehr an diese Adresse, auch keine Preisalarme.',
    unsubButton: 'Abmelden',
    unsubDoneTitle: 'Sie sind abgemeldet',
    unsubDoneBody: 'Wir schreiben dieser Adresse nicht mehr, außer Sie melden sich erneut an.',
    backToSite: 'Zurück zu Shopli',
    digestSubject: (n, pct) => (n === 1 ? `Ein gespeicherter Artikel ist ${pct} % günstiger` : `${n} gespeicherte Artikel sind günstiger`),
    digestLine: (was, now, pct) => `Von uns erfasst: ${was}. Jetzt ${now}, ${pct} % weniger.`,
    digestButton: 'Heutigen Preis ansehen',
    digestKicker: 'Der Preis ist gefallen',
    digestHeading: (n, pct) => (n === 1 ? `Jetzt ${pct} % günstiger` : `${n} gespeicherte Artikel sind günstiger`),
    digestLess: (pct) => `${pct} % weniger`,
    digestWas: 'Vor diesem Rückgang haben wir {price} erfasst.',
    digestCheck: 'Preise auf AliExpress ändern sich im Laufe des Tages. Prüfen Sie den Preis vor dem Kauf.',
    disclosure: "Shopli erhält eine Provision, wenn Sie über diese Links kaufen. Für Sie entstehen keine Mehrkosten.",
    confirmAlertTitle: 'Ein Klick, und Ihr Preisalarm ist aktiv',
    confirmAlertItem: 'Wir schreiben Ihnen, wenn der Preis unter {price} fällt.',
    confirmAlertTarget: "Wir schreiben Ihnen, wenn der Artikel {price} oder weniger kostet.",
    confirmAlertButton: 'Bestätigen und Alarm starten',
    picksSubject: (t) => `Mehr wie ${t}`,
    popularSubject: 'Beliebt bei Shopli',
    picksHeading: 'Für Sie ausgewählt',
    popularHeading: 'Beliebt bei Shopli',
    because: (k, t) => (k === 'bought' ? `Weil Sie ${t} gekauft haben.` : k === 'clicked' ? `Weil Sie sich ${t} angesehen haben.` : `Weil Sie ${t} gespeichert haben.`),
    picksButton: 'Bei Shopli ansehen',
    change: {
      title: 'Bitte bestätigen Sie eine Änderung Ihrer Shopli-E-Mails',
      intro: 'Jemand möchte ändern, was diese Adresse von Shopli erhält. Es ändert sich nichts, bis Sie auf den Button klicken.',
      added: 'Diese Artikel kommen zu Ihren Preisalarmen hinzu:',
      dropped: 'Die Liste fasst 50 Artikel, deshalb werden diese entfernt:',
      alsoConfirms: 'Damit bestätigen Sie auch Ihre Adresse und starten die Preisalarme, die dafür schon gespeichert sind.',
      button: 'Änderung bestätigen',
      ignore: 'Wenn Sie das nicht angefordert haben, können Sie diese E-Mail ignorieren.',
      done: 'Die Änderung ist gespeichert',
      item: (id) => `Artikel ${id}`,
    },
  },
  fr: {
    consentDeals: 'Nous vous enverrons par e-mail les nouvelles offres et les baisses de prix, et vous pourrez vous désabonner en un clic.',
    consentAlerts: 'Nous vous enverrons un e-mail quand le prix de vos articles enregistrés baisse, et vous pourrez vous désabonner en un clic.',
    form: {
      heading: 'Recevez les nouvelles offres',
      sub: "Un e-mail court quand une nouvelle sélection sort ou qu'un prix baisse nettement.",
      placeholder: 'votre@email.fr',
      button: 'Me prévenir',
      done: "Presque fini. Confirmez votre adresse dans notre e-mail. Si vous l'avez déjà confirmée, vous n'en recevrez peut-être pas.",
      error: "L'enregistrement a échoué. Vous pouvez réessayer.",
      notSent: "Nous n'avons pas pu envoyer l'e-mail de confirmation pour le moment. Réessayez plus tard.",
      already: 'Cette adresse est déjà inscrite.',
      alertSaved: 'Enregistré. Nous vous écrirons quand le prix baissera.',
    },
    alert: {
      heading: "Vous n'achetez pas aujourd'hui ?",
      body: "Choisissez le prix que vous voulez payer. Nous le vérifions chaque jour et vous écrivons dès qu'il est atteint.",
      target: "Votre prix",
      off: (pct) => `${pct} % de moins`,
      tooHigh: "Choisissez un prix inférieur à celui d'aujourd'hui, {price}.",
      button: "M'avertir",
      label: "E-mail pour l'alerte de prix",
      link: "M'alerter si le prix baisse",
    },
    confirmSubject: 'Confirmez votre adresse e-mail pour Shopli',
    confirmIntro: 'Cliquez sur le bouton pour confirmer que cette adresse est la vôtre.',
    confirmButton: 'Confirmer mon adresse',
    confirmIgnore: "Si ce n'était pas vous, le lien de désabonnement ci-dessous arrête tous les e-mails vers cette adresse.",
    footerWhy: "Vous recevez cet e-mail car cette adresse s'est inscrite sur tryshopli.com.",
    footerUnsubscribe: 'Se désabonner en un clic',
    footerSender: (a, c) => `Envoyé par Shopli, ${a}. Questions : ${c}`,
    confirmedTitle: 'Votre adresse est confirmée',
    confirmedBody: 'Merci. Vous pouvez fermer cette page.',
    invalidTitle: 'Ce lien ne fonctionne pas',
    invalidBody: 'Il est peut-être incomplet ou expiré.',
    unsubAsk: (e) => `Désabonner ${e} ?`,
    unsubBody: "Nous n'enverrons plus aucun e-mail à cette adresse, alertes de prix comprises.",
    unsubButton: 'Me désabonner',
    unsubDoneTitle: 'Désabonnement effectué',
    unsubDoneBody: "Nous n'écrirons plus à cette adresse, sauf si vous vous réinscrivez.",
    backToSite: 'Retour sur Shopli',
    digestSubject: (n, pct) => (n === 1 ? `Un article enregistré est ${pct} % moins cher` : `${n} articles enregistrés ont baissé`),
    digestLine: (was, now, pct) => `Nous avons relevé ${was}. Maintenant ${now}, soit ${pct} % de moins.`,
    digestButton: 'Voir le prix du jour',
    digestKicker: 'Le prix a baissé',
    digestHeading: (n, pct) => (n === 1 ? `${pct} % moins cher aujourd'hui` : `${n} articles enregistrés ont baissé`),
    digestLess: (pct) => `${pct} % de moins`,
    digestWas: 'Nous avions relevé {price} avant cette baisse.',
    digestCheck: "Les prix sur AliExpress changent dans la journée, vérifiez-le avant d'acheter.",
    disclosure: "Shopli touche une commission si vous achetez via ces liens, sans surcoût pour vous.",
    confirmAlertTitle: 'Un clic pour activer votre alerte prix',
    confirmAlertItem: 'Nous vous écrirons si le prix passe sous {price}.',
    confirmAlertTarget: "Nous vous écrirons quand l'article coûtera {price} ou moins.",
    confirmAlertButton: "Confirmer et activer l'alerte",
    picksSubject: (t) => `D'autres produits comme ${t}`,
    popularSubject: 'Populaire sur Shopli',
    picksHeading: 'Choisis pour vous',
    popularHeading: 'Populaire sur Shopli',
    because: (k, t) => (k === 'bought' ? `Parce que vous avez acheté ${t}.` : k === 'clicked' ? `Parce que vous avez regardé ${t}.` : `Parce que vous avez enregistré ${t}.`),
    picksButton: 'Voir sur Shopli',
    change: {
      title: 'Approuvez un changement dans vos e-mails Shopli',
      intro: "Quelqu'un a demandé à changer ce que cette adresse reçoit de Shopli. Rien ne change tant que vous n'avez pas cliqué sur le bouton.",
      added: 'Ces articles seront ajoutés à vos alertes prix :',
      dropped: 'La liste contient 50 articles au maximum, ceux-ci seront donc retirés :',
      alsoConfirms: 'Cela confirme aussi votre adresse et active les alertes prix déjà enregistrées pour elle.',
      button: 'Approuver le changement',
      ignore: "Si vous n'avez rien demandé, vous pouvez ignorer cet e-mail.",
      done: 'Le changement est enregistré',
      item: (id) => `Article ${id}`,
    },
  },
  es: {
    consentDeals: 'Te enviaremos por email nuevas ofertas y bajadas de precio, y puedes darte de baja con un clic.',
    consentAlerts: 'Te enviaremos un email cuando baje el precio de lo que guardaste, y puedes darte de baja con un clic.',
    form: {
      heading: 'Recibe avisos de nuevas ofertas',
      sub: 'Un email corto cuando sale una colección nueva o un precio baja mucho.',
      placeholder: 'tu@email.com',
      button: 'Avísame',
      done: 'Casi listo. Confirma tu dirección en nuestro email. Si ya la confirmaste antes, puede que no recibas ninguno.',
      error: 'No se pudo guardar. Inténtalo de nuevo.',
      notSent: 'Ahora mismo no podemos enviar el email de confirmación. Inténtalo de nuevo más tarde.',
      already: 'Esta dirección ya está registrada.',
      alertSaved: 'Guardado. Te escribiremos cuando baje el precio.',
    },
    alert: {
      heading: "¿No lo compras hoy?",
      body: "Elige cuánto quieres pagar. Comprobamos el precio cada día y te escribimos cuando llegue.",
      target: "Tu precio",
      off: (pct) => `${pct} % menos`,
      tooHigh: "Elige un precio por debajo del de hoy, {price}.",
      button: "Avísame",
      label: "Email para la alerta de precio",
      link: "Avísame si baja el precio",
    },
    confirmSubject: 'Confirma tu email en Shopli',
    confirmIntro: 'Pulsa el botón para confirmar que esta dirección es tuya.',
    confirmButton: 'Confirmar mi email',
    confirmIgnore: 'Si no fuiste tú, el enlace para darte de baja que verás abajo detiene todos los emails a esta dirección.',
    footerWhy: 'Recibes este email porque esta dirección se registró en tryshopli.com.',
    footerUnsubscribe: 'Darse de baja con un clic',
    footerSender: (a, c) => `Enviado por Shopli, ${a}. Preguntas: ${c}`,
    confirmedTitle: 'Tu email está confirmado',
    confirmedBody: 'Gracias. Ya puedes cerrar esta página.',
    invalidTitle: 'Este enlace no funciona',
    invalidBody: 'Puede que esté incompleto o caducado.',
    unsubAsk: (e) => `¿Dar de baja ${e}?`,
    unsubBody: 'Dejaremos de enviar emails a esta dirección, también los avisos de precio.',
    unsubButton: 'Darme de baja',
    unsubDoneTitle: 'Te has dado de baja',
    unsubDoneBody: 'No volveremos a escribir a esta dirección salvo que te registres de nuevo.',
    backToSite: 'Volver a Shopli',
    digestSubject: (n, pct) => (n === 1 ? `Un artículo guardado está un ${pct}% más barato` : `${n} artículos guardados han bajado de precio`),
    digestLine: (was, now, pct) => `Lo registramos a ${was}. Ahora ${now}, un ${pct}% menos.`,
    digestButton: 'Ver el precio de hoy',
    digestKicker: 'El precio ha bajado',
    digestHeading: (n, pct) => (n === 1 ? `Ahora un ${pct}% más barato` : `${n} artículos guardados han bajado de precio`),
    digestLess: (pct) => `${pct}% menos`,
    digestWas: 'Lo registramos a {price} antes de esta bajada.',
    digestCheck: 'Los precios en AliExpress cambian durante el día, así que compruébalo antes de comprar.',
    disclosure: "Shopli recibe una comisión si compras a través de estos enlaces, sin coste adicional para ti.",
    confirmAlertTitle: 'Un toque para activar tu alerta de precio',
    confirmAlertItem: 'Te escribiremos si baja de {price}.',
    confirmAlertTarget: "Te escribiremos cuando cueste {price} o menos.",
    confirmAlertButton: 'Confirmar y activar la alerta',
    picksSubject: (t) => `Más como ${t}`,
    popularSubject: 'Popular en Shopli',
    picksHeading: 'Elegidos para ti',
    popularHeading: 'Popular en Shopli',
    because: (k, t) => (k === 'bought' ? `Porque compraste ${t}.` : k === 'clicked' ? `Porque viste ${t}.` : `Porque guardaste ${t}.`),
    picksButton: 'Verlo en Shopli',
    change: {
      title: 'Aprueba un cambio en tus emails de Shopli',
      intro: 'Alguien ha pedido cambiar lo que esta dirección recibe de Shopli. No cambia nada hasta que pulses el botón.',
      added: 'Estos artículos se añadirán a tus alertas de precio:',
      dropped: 'En la lista caben 50 artículos, así que se quitarán estos:',
      alsoConfirms: 'También confirma tu dirección y activa las alertas de precio que ya tiene guardadas.',
      button: 'Aprobar el cambio',
      ignore: 'Si no lo has pedido tú, puedes ignorar este email.',
      done: 'El cambio está guardado',
      item: (id) => `Artículo ${id}`,
    },
  },
  it: {
    consentDeals: 'Ti invieremo via email nuove offerte e ribassi di prezzo, e puoi disiscriverti con un clic.',
    consentAlerts: "Ti invieremo un'email quando scende il prezzo di ciò che hai salvato, e puoi disiscriverti con un clic.",
    form: {
      heading: 'Ricevi avvisi sulle nuove offerte',
      sub: 'Una breve email quando esce una nuova collezione o un prezzo scende molto.',
      placeholder: 'tua@email.it',
      button: 'Avvisami',
      done: 'Quasi fatto. Conferma il tuo indirizzo nella nostra email. Se lo hai già confermato, potresti non riceverla.',
      error: 'Non siamo riusciti a salvare. Riprova.',
      notSent: "Al momento non riusciamo a inviare l'email di conferma. Riprova più tardi.",
      already: 'Questo indirizzo è già iscritto.',
      alertSaved: 'Salvato. Ti scriveremo quando il prezzo scende.',
    },
    alert: {
      heading: "Non lo compri oggi?",
      body: "Scegli quanto vuoi pagare. Controlliamo il prezzo ogni giorno e ti scriviamo quando ci arriva.",
      target: "Il tuo prezzo",
      off: (pct) => `${pct}% in meno`,
      tooHigh: "Scegli un prezzo sotto quello di oggi, {price}.",
      button: "Avvisami",
      label: "Email per l'avviso di prezzo",
      link: "Avvisami se il prezzo scende",
    },
    confirmSubject: 'Conferma la tua email su Shopli',
    confirmIntro: 'Premi il pulsante per confermare che questo indirizzo è tuo.',
    confirmButton: 'Conferma la mia email',
    confirmIgnore: 'Se non eri tu, il link di disiscrizione qui sotto ferma tutte le email a questo indirizzo.',
    footerWhy: 'Ricevi questa email perché questo indirizzo si è iscritto su tryshopli.com.',
    footerUnsubscribe: 'Disiscriviti con un clic',
    footerSender: (a, c) => `Inviata da Shopli, ${a}. Domande: ${c}`,
    confirmedTitle: 'La tua email è confermata',
    confirmedBody: 'Grazie. Puoi chiudere questa pagina.',
    invalidTitle: 'Questo link non funziona',
    invalidBody: 'Forse è incompleto o scaduto.',
    unsubAsk: (e) => `Disiscrivere ${e}?`,
    unsubBody: 'Non invieremo più email a questo indirizzo, avvisi di prezzo compresi.',
    unsubButton: 'Disiscrivimi',
    unsubDoneTitle: 'Disiscrizione completata',
    unsubDoneBody: 'Non scriveremo più a questo indirizzo, a meno che tu non ti iscriva di nuovo.',
    backToSite: 'Torna su Shopli',
    digestSubject: (n, pct) => (n === 1 ? `Un articolo salvato costa il ${pct}% in meno` : `${n} articoli salvati costano meno`),
    digestLine: (was, now, pct) => `L'abbiamo registrato a ${was}. Ora ${now}, il ${pct}% in meno.`,
    digestButton: 'Vedi il prezzo di oggi',
    digestKicker: 'Il prezzo è sceso',
    digestHeading: (n, pct) => (n === 1 ? `Ora costa il ${pct}% in meno` : `${n} articoli salvati costano meno`),
    digestLess: (pct) => `${pct}% in meno`,
    digestWas: 'Lo avevamo registrato a {price} prima di questo calo.',
    digestCheck: 'I prezzi su AliExpress cambiano durante il giorno, quindi controllalo prima di comprare.',
    disclosure: "Shopli riceve una commissione se acquisti tramite questi link, senza costi aggiuntivi per te.",
    confirmAlertTitle: 'Un tocco per attivare il tuo avviso di prezzo',
    confirmAlertItem: 'Ti scriveremo se scende sotto {price}.',
    confirmAlertTarget: "Ti scriveremo quando costerà {price} o meno.",
    confirmAlertButton: "Conferma e attiva l'avviso",
    picksSubject: (t) => `Altri come ${t}`,
    popularSubject: 'Popolari su Shopli',
    picksHeading: 'Scelti per te',
    popularHeading: 'Popolari su Shopli',
    because: (k, t) => (k === 'bought' ? `Perché hai comprato ${t}.` : k === 'clicked' ? `Perché hai guardato ${t}.` : `Perché hai salvato ${t}.`),
    picksButton: 'Vedi su Shopli',
    change: {
      title: 'Approva una modifica alle tue email di Shopli',
      intro: 'Qualcuno ha chiesto di cambiare ciò che questo indirizzo riceve da Shopli. Non cambia nulla finché non premi il pulsante.',
      added: 'Questi articoli si aggiungeranno ai tuoi avvisi di prezzo:',
      dropped: 'La lista contiene al massimo 50 articoli, quindi questi verranno tolti:',
      alsoConfirms: 'Conferma anche il tuo indirizzo e attiva gli avvisi di prezzo già salvati.',
      button: 'Approva la modifica',
      ignore: "Se non l'hai chiesto tu, puoi ignorare questa email.",
      done: 'La modifica è salvata',
      item: (id) => `Articolo ${id}`,
    },
  },
  ru: {
    consentDeals: 'Мы будем присылать вам на почту новые скидки и снижения цен, а отписаться можно в один клик.',
    consentAlerts: 'Мы напишем вам, когда подешевеет то, что вы сохранили, а отписаться можно в один клик.',
    form: {
      heading: 'Узнавайте о новых скидках',
      sub: 'Короткое письмо, когда выходит новая подборка или цена заметно падает.',
      placeholder: 'you@email.com',
      button: 'Подписаться',
      done: 'Почти готово. Подтвердите адрес в нашем письме. Если вы уже подтверждали его раньше, письмо может не прийти.',
      error: 'Не получилось сохранить. Попробуйте ещё раз.',
      notSent: 'Сейчас не получается отправить письмо для подтверждения. Попробуйте позже.',
      already: 'Этот адрес уже подписан.',
      alertSaved: 'Сохранено. Напишем, когда цена снизится.',
    },
    alert: {
      heading: "Не покупаете сегодня?",
      body: "Укажите, сколько вы готовы заплатить. Мы проверяем цену каждый день и напишем, когда она до этого дойдёт.",
      target: "Ваша цена",
      off: (pct) => `На ${pct}% меньше`,
      tooHigh: "Укажите цену ниже сегодняшней: {price}.",
      button: "Сообщить мне",
      label: "Email для уведомления о цене",
      link: "Сообщить, если цена снизится",
    },
    confirmSubject: 'Подтвердите почту для Shopli',
    confirmIntro: 'Нажмите кнопку, чтобы подтвердить, что это ваш адрес.',
    confirmButton: 'Подтвердить адрес',
    confirmIgnore: 'Если это были не вы, ссылка для отписки ниже остановит все письма на этот адрес.',
    footerWhy: 'Вы получили это письмо, потому что этот адрес подписался на tryshopli.com.',
    footerUnsubscribe: 'Отписаться в один клик',
    footerSender: (a, c) => `Отправитель: Shopli, ${a}. Вопросы: ${c}`,
    confirmedTitle: 'Адрес подтверждён',
    confirmedBody: 'Спасибо. Эту страницу можно закрыть.',
    invalidTitle: 'Ссылка не работает',
    invalidBody: 'Возможно, она обрезана или устарела.',
    unsubAsk: (e) => `Отписать ${e}?`,
    unsubBody: 'Мы перестанем присылать письма на этот адрес, включая уведомления о ценах.',
    unsubButton: 'Отписаться',
    unsubDoneTitle: 'Вы отписались',
    unsubDoneBody: 'Мы больше не напишем на этот адрес, если вы не подпишетесь снова.',
    backToSite: 'Вернуться на Shopli',
    digestSubject: (n, pct) => (n === 1 ? `Сохранённый товар подешевел на ${pct}%` : `Подешевели сохранённые товары: ${n}`),
    digestLine: (was, now, pct) => `Мы записали цену ${was}. Сейчас ${now}, на ${pct}% меньше.`,
    digestButton: 'Посмотреть цену сегодня',
    digestKicker: 'Цена снизилась',
    digestHeading: (n, pct) => (n === 1 ? `Сейчас на ${pct}% дешевле` : `Подешевели сохранённые товары: ${n}`),
    digestLess: (pct) => `на ${pct}% меньше`,
    digestWas: 'До этого снижения мы записали цену {price}.',
    digestCheck: 'Цены на AliExpress меняются в течение дня, проверьте цену перед покупкой.',
    disclosure: "Shopli получает комиссию, если вы покупаете по этим ссылкам. Для вас цена не меняется.",
    confirmAlertTitle: 'Одно нажатие, и уведомление о цене включено',
    confirmAlertItem: 'Мы напишем, если цена опустится ниже {price}.',
    confirmAlertTarget: "Мы напишем, когда товар будет стоить {price} или меньше.",
    confirmAlertButton: 'Подтвердить и включить уведомление',
    picksSubject: (t) => `Похожее на ${t}`,
    popularSubject: 'Популярное на Shopli',
    picksHeading: 'Подобрали для вас',
    popularHeading: 'Популярное на Shopli',
    because: (k, t) => (k === 'bought' ? `Потому что вы купили ${t}.` : k === 'clicked' ? `Потому что вы смотрели ${t}.` : `Потому что вы сохранили ${t}.`),
    picksButton: 'Смотреть на Shopli',
    change: {
      title: 'Подтвердите изменение писем от Shopli',
      intro: 'Кто-то попросил изменить то, что этот адрес получает от Shopli. Ничего не изменится, пока вы не нажмёте кнопку.',
      added: 'Эти товары добавятся к вашим уведомлениям о цене:',
      dropped: 'В списке помещается 50 товаров, поэтому эти будут удалены:',
      alsoConfirms: 'Это также подтвердит ваш адрес и включит уже сохранённые для него уведомления о цене.',
      button: 'Подтвердить изменение',
      ignore: 'Если вы этого не просили, просто не обращайте внимания на это письмо.',
      done: 'Изменение сохранено',
      item: (id) => `Товар ${id}`,
    },
  },
};

export function mailCopy(region: string): MailCopy {
  return MAIL_COPY[getRegion(region).lang];
}

export type Confirmation = 'sent' | 'pending' | 'confirmed' | 'not_sent';

/** What a sign-up form tells the visitor, given whether a confirmation email went out. */
export function signupMessage(copy: MailCopy, confirmation: Confirmation, scope: 'deals' | 'alerts'): string {
  if (confirmation === 'not_sent') return copy.form.notSent;
  if (confirmation === 'confirmed') return scope === 'alerts' ? copy.form.alertSaved : copy.form.already;
  return copy.form.done;
}

/** Alert consents worded differently before; a page opened back then still sends them. */
export const EARLIER_ALERT_CONSENTS: unknown[] = [
  'Wir schicken Ihnen eine E-Mail, wenn der Preis Ihrer gespeicherten Artikel sinkt, und Sie können sich mit einem Klick abmelden.',
];

/** Which consent a sentence grants, or null when it is not one the site shows. */
export function consentScope(text: unknown): 'deals' | 'alerts' | null {
  for (const c of Object.values(MAIL_COPY)) {
    if (text === c.consentDeals) return 'deals';
    if (text === c.consentAlerts) return 'alerts';
  }
  return EARLIER_ALERT_CONSENTS.includes(text) ? 'alerts' : null;
}
