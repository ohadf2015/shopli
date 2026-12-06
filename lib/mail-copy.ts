import { getRegion } from './regions';

export type MailLang = 'he' | 'en' | 'de' | 'fr' | 'es' | 'it' | 'ru';

export interface MailCopy {
  /** Shown next to the deal-alerts button: the only sign-up that consents to marketing mail. */
  consentDeals: string;
  /** Shown next to price-alert and wishlist buttons: alerts on saved items, nothing else. */
  consentAlerts: string;
  form: { heading: string; sub: string; placeholder: string; button: string; done: string; error: string };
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
      done: 'Almost done. Check your inbox and confirm your address.',
      error: 'Could not save that. Try again?',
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
  },
  he: {
    consentDeals: 'נשלח לכם במייל דילים חדשים וירידות מחיר, ואפשר להסיר את עצמכם בלחיצה אחת.',
    consentAlerts: 'נשלח לכם מייל כשהמחיר יורד על מה ששמרתם, ואפשר להסיר את עצמכם בלחיצה אחת.',
    form: {
      heading: 'קבלו התראה על דילים חדשים',
      sub: 'מייל קצר כשעולה ערכה חדשה או כשמחיר צונח.',
      placeholder: 'האימייל שלך',
      button: 'עדכנו אותי',
      done: 'כמעט סיימנו. שלחנו לכם מייל, אשרו בו את הכתובת.',
      error: 'לא הצלחנו לשמור, נסו שוב.',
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
  },
  de: {
    consentDeals: 'Wir schicken Ihnen neue Angebote und Preissenkungen per E-Mail, und Sie können sich mit einem Klick abmelden.',
    consentAlerts: 'Wir schicken Ihnen eine E-Mail, wenn der Preis Ihrer gespeicherten Artikel sinkt, und Sie können sich mit einem Klick abmelden.',
    form: {
      heading: 'Benachrichtigung bei neuen Angeboten',
      sub: 'Eine kurze E-Mail, wenn eine neue Kollektion erscheint oder ein Preis deutlich fällt.',
      placeholder: 'ihre@email.de',
      button: 'Benachrichtigen',
      done: 'Fast geschafft. Bitte bestätigen Sie Ihre Adresse in der E-Mail, die wir gerade geschickt haben.',
      error: 'Das hat nicht geklappt. Bitte versuchen Sie es noch einmal.',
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
  },
  fr: {
    consentDeals: 'Nous vous enverrons par e-mail les nouvelles offres et les baisses de prix, et vous pourrez vous désabonner en un clic.',
    consentAlerts: 'Nous vous enverrons un e-mail quand le prix de vos articles enregistrés baisse, et vous pourrez vous désabonner en un clic.',
    form: {
      heading: 'Recevez les nouvelles offres',
      sub: "Un e-mail court quand une nouvelle sélection sort ou qu'un prix baisse nettement.",
      placeholder: 'votre@email.fr',
      button: 'Me prévenir',
      done: "Presque fini. Confirmez votre adresse dans l'e-mail que nous venons d'envoyer.",
      error: "L'enregistrement a échoué. Vous pouvez réessayer.",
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
  },
  es: {
    consentDeals: 'Te enviaremos por email nuevas ofertas y bajadas de precio, y puedes darte de baja con un clic.',
    consentAlerts: 'Te enviaremos un email cuando baje el precio de lo que guardaste, y puedes darte de baja con un clic.',
    form: {
      heading: 'Recibe avisos de nuevas ofertas',
      sub: 'Un email corto cuando sale una colección nueva o un precio baja mucho.',
      placeholder: 'tu@email.com',
      button: 'Avísame',
      done: 'Casi listo. Confirma tu dirección en el email que te acabamos de enviar.',
      error: 'No se pudo guardar. Inténtalo de nuevo.',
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
  },
  it: {
    consentDeals: 'Ti invieremo via email nuove offerte e ribassi di prezzo, e puoi disiscriverti con un clic.',
    consentAlerts: "Ti invieremo un'email quando scende il prezzo di ciò che hai salvato, e puoi disiscriverti con un clic.",
    form: {
      heading: 'Ricevi avvisi sulle nuove offerte',
      sub: 'Una breve email quando esce una nuova collezione o un prezzo scende molto.',
      placeholder: 'tua@email.it',
      button: 'Avvisami',
      done: "Quasi fatto. Conferma il tuo indirizzo nell'email che ti abbiamo appena inviato.",
      error: 'Non siamo riusciti a salvare. Riprova.',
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
  },
  ru: {
    consentDeals: 'Мы будем присылать вам на почту новые скидки и снижения цен, а отписаться можно в один клик.',
    consentAlerts: 'Мы напишем вам, когда подешевеет то, что вы сохранили, а отписаться можно в один клик.',
    form: {
      heading: 'Узнавайте о новых скидках',
      sub: 'Короткое письмо, когда выходит новая подборка или цена заметно падает.',
      placeholder: 'you@email.com',
      button: 'Подписаться',
      done: 'Почти готово. Подтвердите адрес в письме, которое мы только что отправили.',
      error: 'Не получилось сохранить. Попробуйте ещё раз.',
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
  },
};

export function mailCopy(region: string): MailCopy {
  return MAIL_COPY[getRegion(region).lang];
}

/** Which consent a sentence grants, or null when it is not one the site shows. */
export function consentScope(text: unknown): 'deals' | 'alerts' | null {
  for (const c of Object.values(MAIL_COPY)) {
    if (text === c.consentDeals) return 'deals';
    if (text === c.consentAlerts) return 'alerts';
  }
  return null;
}
