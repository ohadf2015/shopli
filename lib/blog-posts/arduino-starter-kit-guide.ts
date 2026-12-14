import type { BlogPost } from '../blog';

export const post: BlogPost = {
    slug: 'arduino-starter-kit-guide',
    title: {
      he: 'ערכת אלקטרוניקה ראשונה: מה שווה לקנות ומה סתם ממלא את הקופסה',
      en: 'Your First Electronics Kit: What Is Worth Buying, What Just Fills the Box',
      fr: 'Premier Kit Électronique : Ce Qui Vaut le Coup et Ce Qui Remplit la Boîte',
      de: 'Das erste Elektronik-Set: Was sich lohnt und was nur die Schachtel füllt',
      es: 'Tu Primer Kit de Electrónica: Qué Vale la Pena y Qué Solo Rellena la Caja',
      it: 'Il Primo Kit di Elettronica: Cosa Vale e Cosa Riempie Solo la Scatola',
    },
    metaDesc: {
      he: 'ESP32 או Uno? כמה חיישנים באמת צריך? מה מבדיל ערכה ב-15$ מערכה ב-50$, ואיזה חלקים תשתמשו בהם בפועל.',
      en: 'ESP32 or Uno? How many sensors do you actually need? What separates a $15 kit from a $50 one, and which parts you will genuinely use.',
      fr: 'ESP32 ou Uno ? Combien de capteurs faut-il vraiment ? Ce qui distingue un kit à 15$ d\'un kit à 50$.',
      de: 'ESP32 oder Uno? Wie viele Sensoren braucht man wirklich? Was ein 15-Dollar-Set von einem 50-Dollar-Set unterscheidet.',
      es: '¿ESP32 o Uno? ¿Cuántos sensores necesitas de verdad? Qué diferencia un kit de 15$ de uno de 50$.',
      it: 'ESP32 o Uno? Quanti sensori servono davvero? Cosa distingue un kit da 15$ da uno da 50$.',
    },
    intro: {
      he: 'ערכות "37 חיישנים" נראות כמו מציאה, ובפועל משתמשים בערך בשישה מהם. מה שקובע אם תסיימו פרויקט ראשון זה לא מספר החלקים אלא הלוח שבחרתם, איכות חוטי הגישור, ואם יש לכם ספק כוח יציב. הנה איך לבחור.',
      en: 'A "37 sensors" kit looks like a bargain, and in practice you use about six of them. What decides whether you finish a first project is not the part count — it is which board you picked, the quality of the jumper wires, and whether you have a stable power supply. Here is how to choose.',
      fr: 'Les kits « 37 capteurs » semblent avantageux ; en pratique on en utilise six. Ce qui compte, c\'est la carte, les fils et l\'alimentation.',
      de: '„37 Sensoren"-Sets wirken günstig; genutzt werden etwa sechs. Entscheidend sind Board, Jumper-Kabel und Stromversorgung.',
      es: 'Los kits de «37 sensores» parecen una ganga; en la práctica usas seis. Lo decisivo es la placa, los cables y la alimentación.',
      it: 'I kit «37 sensori» sembrano un affare; in pratica ne usi sei. Ciò che conta è la scheda, i cavi e l\'alimentazione.',
    },
    sections: [
      {
        heading: { he: 'הלוח: ESP32 כמעט תמיד', en: 'The board: ESP32, nearly always' },
        body: {
          he: 'Arduino Uno תואם ($4-8) הוא הקלאסיקה ויש לו הכי הרבה מדריכים. אבל ESP32 ($4-9) עולה אותו דבר ומגיע עם Wi-Fi ו-Bluetooth מובנים, יותר זיכרון ומעבד דו-ליבתי — כלומר הפרויקט השני שלכם יכול להיות מחובר לרשת בלי לקנות שום דבר נוסף. הוא עובד באותה סביבת Arduino IDE. הסיבה היחידה להתחיל ב-Uno היא אם אתם עוקבים אחרי קורס ספציפי שדורש אותו.',
          en: 'A compatible Arduino Uno ($4-8) is the classic and has the most tutorials. But an ESP32 ($4-9) costs the same and arrives with Wi-Fi and Bluetooth built in, more memory and a dual-core processor — meaning your second project can be networked without buying anything else. It runs in the same Arduino IDE. The one reason to start on a Uno is if you are following a course that requires it.',
        },
      },
      {
        heading: { he: 'החיישנים שבאמת בשימוש', en: 'The sensors people actually use' },
        body: {
          he: 'מתוך ערכת 37 החלקים, אלה שחוזרים בפרויקטים אמיתיים: DHT22 לטמפרטורה ולחות (מדויק יותר מ-DHT11 שנמצא בערכות הזולות), HC-SR04 למרחק אולטרסוני, PIR לגילוי תנועה, LDR לעוצמת אור, ומודול ממסר להפעלת מכשירי 220V. השאר — חיישן להבה, חיישן דופק, מקלדת ממברנה — כמעט אף פעם לא מגיעים לפרויקט שני.',
          en: 'Out of a 37-piece kit, these are the ones that recur in real projects: a DHT22 for temperature and humidity (more accurate than the DHT11 that ships in cheap kits), an HC-SR04 for ultrasonic distance, a PIR for motion, an LDR for light level, and a relay module for switching mains devices. The rest — flame sensor, pulse sensor, membrane keypad — rarely make it into a second project.',
        },
      },
      {
        heading: { he: 'איפה ערכות זולות חוסכות', en: 'Where cheap kits cut corners' },
        body: {
          he: 'חוטי גישור זולים הם הבעיה הכי נפוצה — הליבה נשברת בתוך הבידוד ומקבלים תקלה שנראית כמו באג בקוד. חוטים איכותיים ($3-6 ל-120 יחידות) חוסכים שעות. בעיה שנייה: לוח מטריצה עם קפיצים חלשים שלא מחזיקים רגלי רכיבים. שלישית: ספק כוח. הזנת מנועים או רצועת LED מיציאת ה-5V של הלוח מפילה אותו — ספק חיצוני ($3-8) פותר את זה.',
          en: 'Cheap jumper wires are the most common problem — the core snaps inside the insulation and you get a fault that looks exactly like a bug in your code. Decent wires ($3-6 for 120) save hours. Second: a breadboard with weak springs that will not grip component legs. Third: power. Driving motors or an LED strip from the board\'s 5V pin browns it out — an external supply ($3-8) fixes it.',
        },
      },
      {
        heading: { he: 'מה להוסיף אחרי הפרויקט הראשון', en: 'What to add after the first project' },
        body: {
          he: 'מולטימטר ($8-15) הוא הכלי שהופך ניחושים לבדיקה — בלעדיו מנפים תקלות בעיניים. מלחם עם בקרת טמפרטורה ($15-30) נדרש ברגע שרוצים משהו קבוע ולא על לוח מטריצה. וצג OLED קטן ב-I2C ($2-5) הופך כל פרויקט למשהו שאפשר להראות, כי רואים את הפלט בלי מחשב מחובר.',
          en: 'A multimeter ($8-15) is the tool that turns guessing into measuring — without one you debug by eye. A temperature-controlled soldering iron ($15-30) becomes necessary the moment you want something permanent rather than on a breadboard. And a small I2C OLED display ($2-5) makes any project demonstrable, because the output is visible with no computer attached.',
        },
      },
    ],
    faq: [
      {
        q: { he: 'ESP32 או Raspberry Pi?', en: 'ESP32 or Raspberry Pi?' },
        a: {
          he: 'הם לא מתחרים. ESP32 הוא מיקרו-בקר: מתעורר מיד, אוכל מעט חשמל, מריץ לולאה אחת אמינה — מושלם לחיישנים ולאוטומציה. Raspberry Pi הוא מחשב עם לינוקס — צריך אותו למצלמה, לשרת או לעיבוד וידאו. לפרויקט חיישנים ראשון, ESP32, ובעשירית המחיר.',
          en: 'They are not competitors. An ESP32 is a microcontroller: instant boot, tiny power draw, one reliable loop — ideal for sensors and automation. A Raspberry Pi is a Linux computer, which you need for a camera, a server or video processing. For a first sensor project, the ESP32, at a tenth of the price.',
        },
      },
      {
        q: { he: 'למה הלוח לא מזוהה במחשב?', en: 'Why is my board not detected?' },
        a: {
          he: 'כמעט תמיד אחת משתיים: כבל USB לטעינה בלבד בלי חוטי נתונים (תחליפו כבל), או שחסר דרייבר ל-CH340/CP2102 — השבב שלוחות תואמים משתמשים בו במקום ה-FTDI המקורי. את הדרייבר מתקינים ידנית והלוח מופיע מיד.',
          en: 'Almost always one of two things: a charge-only USB cable with no data lines (swap the cable), or a missing CH340/CP2102 driver — the chip compatible boards use instead of the original FTDI. Install the driver manually and the port appears immediately.',
        },
      },
      {
        q: { he: 'האם כדאי לקנות ערכה או חלקים בנפרד?', en: 'Kit or individual parts?' },
        a: {
          he: 'ערכה משתלמת בפעם הראשונה כי היא כוללת לוח מטריצה, נגדים, נורות LED וחוטים במחיר שקשה להרכיב לבד. מהפרויקט השני והלאה עדיף לקנות ספציפית — תשלמו פחות ותקבלו רכיבים טובים יותר.',
          en: 'A kit is worth it the first time, because it bundles a breadboard, resistors, LEDs and wires for less than assembling them separately. From the second project on, buy specifically — you pay less and get better parts.',
        },
      },
    ],
    keywords: ['arduino starter kit beginner', 'esp32 vs arduino uno', 'best sensors arduino kit', 'electronics kit worth buying', 'ערכת ארדואינו', 'ESP32 למתחילים'],
    relatedProducts: [
      { name: 'ESP32 Board', keyword: 'esp32 development board wifi bluetooth' },
      { name: 'Sensor Kit', keyword: 'arduino sensor kit dht22 ultrasonic' },
      { name: 'Jumper Wires', keyword: 'dupont jumper wires 120pcs' },
      { name: 'Breadboard', keyword: 'solderless breadboard 830 tie points' },
      { name: 'OLED Display', keyword: 'oled display i2c 0.96 inch' },
    ],
    publishDate: '2026-08-08',
    category: 'buying-guide',
  };
