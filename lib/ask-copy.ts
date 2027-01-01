import type { PageLang } from './page-format';

export interface AskCopy {
  /** The button on a product page, before and after the first question. */
  ask: string;
  askAgain: string;
  /** Under the button once the link is out and nobody has answered. */
  sent: string;
  copied: string;
  /** Above the count of answers. */
  friends: string;
  none: string;
  /** The question a friend sees, and the message they get. */
  question: string;
  intro: string;
  buy: string;
  skip: string;
  oneTap: string;
  saved: string;
  change: string;
  failed: string;
  details: string;
  popular: string;
}

const ASK_COPY: Record<PageLang, AskCopy> = {
  en: {
    ask: 'Not sure? Ask a friend', askAgain: 'Ask another friend',
    sent: 'The answers will show up here and on the link you sent.', copied: 'Link copied. Paste it in a chat with a friend.',
    friends: 'What your friends say', none: 'No answers yet.',
    question: 'Should I buy this?', intro: 'A friend is deciding and wants your opinion.',
    buy: 'Buy it', skip: 'Skip it', oneTap: 'One tap, no sign-up.',
    saved: 'Thanks, your answer is in.', change: 'Change my answer', failed: 'Your answer was not saved. Please try again.',
    details: 'See reviews and price history', popular: 'Choosing something too? See what is popular now',
  },
  he: {
    ask: 'לא בטוחים? שאלו חברים', askAgain: 'לשאול עוד חברים',
    sent: 'התשובות יופיעו כאן וגם בקישור ששלחתם.', copied: 'הקישור הועתק. הדביקו אותו בצ׳אט עם חברים.',
    friends: 'מה החברים אומרים', none: 'עדיין אין תשובות.',
    question: 'לקנות את זה?', intro: 'חבר או חברה מתלבטים ורוצים לשמוע מה דעתכם.',
    buy: 'לקנות', skip: 'לוותר', oneTap: 'לחיצה אחת, בלי הרשמה.',
    saved: 'תודה, התשובה נשמרה.', change: 'לשנות את התשובה', failed: 'התשובה לא נשמרה. נסו שוב.',
    details: 'לביקורות ולהיסטוריית המחיר', popular: 'גם אתם מתלבטים על משהו? ראו מה פופולרי עכשיו',
  },
  fr: {
    ask: 'Vous hésitez ? Demandez à un ami', askAgain: 'Demander à un autre ami',
    sent: 'Les réponses s’afficheront ici et sur le lien envoyé.', copied: 'Lien copié. Collez-le dans une conversation avec un ami.',
    friends: 'L’avis de vos amis', none: 'Pas encore de réponse.',
    question: 'Je l’achète ou pas ?', intro: 'Quelqu’un hésite et aimerait votre avis.',
    buy: 'Achète', skip: 'Laisse tomber', oneTap: 'Un seul clic, sans inscription.',
    saved: 'Merci, votre réponse est enregistrée.', change: 'Changer ma réponse', failed: 'Votre réponse n’a pas été enregistrée. Réessayez.',
    details: 'Voir les avis et l’historique du prix', popular: 'Vous hésitez aussi ? Voyez ce qui est populaire en ce moment',
  },
  de: {
    ask: 'Unsicher? Frag deine Freunde', askAgain: 'Noch jemanden fragen',
    sent: 'Die Antworten erscheinen hier und unter dem Link, den du verschickt hast.', copied: 'Link kopiert. Füge ihn in einen Chat mit Freunden ein.',
    friends: 'Das sagen deine Freunde', none: 'Noch keine Antworten.',
    question: 'Soll ich das kaufen?', intro: 'Jemand überlegt noch und möchte deine Meinung hören.',
    buy: 'Kaufen', skip: 'Lieber nicht', oneTap: 'Ein Tipp genügt, ohne Anmeldung.',
    saved: 'Danke, deine Antwort ist gespeichert.', change: 'Antwort ändern', failed: 'Deine Antwort wurde nicht gespeichert. Versuch es noch einmal.',
    details: 'Bewertungen und Preisverlauf ansehen', popular: 'Du überlegst auch gerade? Sieh dir an, was jetzt beliebt ist',
  },
  es: {
    ask: '¿Tienes dudas? Pregunta a tus amigos', askAgain: 'Preguntar a alguien más',
    sent: 'Las respuestas aparecerán aquí y en el enlace que enviaste.', copied: 'Enlace copiado. Pégalo en un chat con tus amigos.',
    friends: 'Lo que dicen tus amigos', none: 'Todavía no hay respuestas.',
    question: '¿Me lo compro?', intro: 'Alguien tiene dudas y quiere saber tu opinión.',
    buy: 'Cómpralo', skip: 'Mejor no', oneTap: 'Un solo toque, sin registro.',
    saved: 'Gracias, tu respuesta está guardada.', change: 'Cambiar mi respuesta', failed: 'Tu respuesta no se guardó. Inténtalo de nuevo.',
    details: 'Ver opiniones e historial de precios', popular: '¿Tú también tienes dudas? Mira lo que es popular ahora',
  },
  it: {
    ask: 'Hai dubbi? Chiedi agli amici', askAgain: 'Chiedi a qualcun altro',
    sent: 'Le risposte appariranno qui e sul link che hai inviato.', copied: 'Link copiato. Incollalo in una chat con gli amici.',
    friends: 'Cosa dicono i tuoi amici', none: 'Ancora nessuna risposta.',
    question: 'Lo compro o no?', intro: 'Qualcuno è indeciso e vuole sapere cosa ne pensi.',
    buy: 'Compralo', skip: 'Lascia perdere', oneTap: 'Basta un tocco, senza registrarsi.',
    saved: 'Grazie, la tua risposta è salvata.', change: 'Cambia risposta', failed: 'La tua risposta non è stata salvata. Riprova.',
    details: 'Vedi recensioni e storico del prezzo', popular: 'Anche tu sei in dubbio su qualcosa? Guarda cosa è popolare adesso',
  },
  ru: {
    ask: 'Сомневаетесь? Спросите друзей', askAgain: 'Спросить ещё кого-нибудь',
    sent: 'Ответы появятся здесь и по отправленной ссылке.', copied: 'Ссылка скопирована. Вставьте её в чат с друзьями.',
    friends: 'Что говорят друзья', none: 'Ответов пока нет.',
    question: 'Покупать или нет?', intro: 'Ваш друг сомневается и хочет узнать ваше мнение.',
    buy: 'Покупать', skip: 'Не стоит', oneTap: 'Одно нажатие, без регистрации.',
    saved: 'Спасибо, ответ сохранён.', change: 'Изменить ответ', failed: 'Ответ не сохранился. Попробуйте ещё раз.',
    details: 'Отзывы и история цены', popular: 'Тоже выбираете? Посмотрите, что сейчас популярно',
  },
};

export const askCopy = (lang: PageLang): AskCopy => ASK_COPY[lang];
