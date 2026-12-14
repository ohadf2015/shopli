import type { BlogPost } from '../blog';

export const post: BlogPost = {
  slug: 'arduino-starter-kit-guide',
  title: {
    en: 'Your First Arduino or ESP32 Kit: What to Buy and What to Skip',
    he: 'ערכת Arduino או ESP32 ראשונה: מה לקנות ועל מה לוותר',
  },
  metaDesc: {
    en: 'Uno or ESP32 for a first electronics kit, which sensors are worth having, why 5 V can damage a board, and what to check before you order a 37-in-1 box.',
    he: 'Uno או ESP32 לערכת אלקטרוניקה ראשונה, אילו חיישנים שווה לקבל, למה 5V יכולים לשרוף לוח, ומה לבדוק לפני שמזמינים ערכה של 37 חיישנים.',
  },
  intro: {
    en: "If you are following a beginner course or teaching a child, buy a kit built around an Arduino Uno. If you already know you want something that talks to your phone or your Wi-Fi, buy an ESP32 board and a small set of parts. The number of sensors in the box matters much less than whether the kit has a breadboard, decent wires, plenty of resistors and instructions you can follow. Here is how to tell a useful kit from a box of parts you'll never open.",
    he: 'אם אתם לומדים לפי קורס למתחילים או מלמדים ילד, קנו ערכה עם Arduino Uno. אם כבר ברור לכם שאתם רוצים משהו שמתחבר לטלפון או ל-Wi-Fi, קנו לוח ESP32 וסט קטן של חלקים. מספר החיישנים בקופסה חשוב הרבה פחות מהשאלה אם יש בה לוח מטריצה, חוטים סבירים, מספיק נגדים והוראות שאפשר לעקוב אחריהן. ככה מבדילים בין ערכה שימושית לקופסת חלקים שלא תפתחו.',
  },
  sections: [
    {
      heading: { en: 'Uno or ESP32', he: 'Uno או ESP32' },
      body: {
        en: `Arduino itself calls the Uno the best board to start with, and says it is the most used and documented of its family. It has 14 digital pins, 6 analog inputs and a 16 MHz clock, and the main chip sits in a socket, so a mistake can cost you a chip and not the whole board. [1] Many cheaper copies solder that chip in place, so look at the photo.

The ESP32 is a much stronger part. Its datasheet lists Wi-Fi and Bluetooth on the chip, one or two cores at up to 240 MHz and 520 KB of memory. [2] The Uno has 2 KB. You can program both from the same Arduino software, after adding ESP32 support to it.

The catch is that tutorials written for the Uno don't always work unchanged on an ESP32, because the pins and the voltage differ. For a first month of blinking lights and buttons, the Uno is less frustrating. For a weather station that reports to your phone, start with the ESP32.`,
        he: `ב-Arduino עצמה אומרים שה-Uno הוא הלוח הכי טוב להתחיל איתו, והכי נפוץ ומתועד במשפחה. יש לו 14 פינים דיגיטליים, 6 כניסות אנלוגיות ושעון של 16MHz. השבב הראשי יושב בתושבת, אז טעות יכולה לעלות לכם בשבב ולא בלוח שלם. [1] בהרבה העתקים זולים השבב מולחם, אז הסתכלו בתמונה.

ה-ESP32 חזק בהרבה. בדף הנתונים שלו מופיעים Wi-Fi ו-Bluetooth בתוך השבב, ליבה אחת או שתיים במהירות של עד 240MHz ו-520KB זיכרון. [2] ב-Uno יש 2KB. את שניהם מתכנתים מאותה תוכנה של Arduino, אחרי שמוסיפים לה תמיכה ב-ESP32.

החיסרון הוא שמדריכים שנכתבו ל-Uno לא תמיד עובדים כמו שהם על ESP32, כי הפינים והמתח שונים. בחודש הראשון, עם נורות מהבהבות וכפתורים, ה-Uno פחות מתסכל. לתחנת מזג אוויר ששולחת נתונים לטלפון, התחילו מ-ESP32.`,
      },
    },
    {
      heading: { en: 'What a good kit contains', he: 'מה יש בערכה טובה' },
      body: {
        en: `Use Arduino's own Starter Kit as a checklist, even if you buy a cheaper compatible one. It has a 170-page project book, an Uno, a USB cable, a breadboard, 70 solid jumper wires, buttons, potentiometers, LEDs, a small motor and a servo, a text display and dozens of resistors in several values. There is one temperature sensor and one tilt sensor. [3]

Look at that balance. The basics are there in quantity and the sensors are few. A "37 sensors" box turns it around: lots of little modules, sometimes with no board, no breadboard and no guide at all. Read the parts list line by line, and check that the board itself is included.

Ask the seller where the lessons are before you order. A link to a PDF and code examples in a language you read is worth more than ten extra modules.`,
        he: `הערכה הרשמית של Arduino היא רשימת בדיקה טובה, גם אם אתם קונים ערכה תואמת וזולה יותר. יש בה ספר פרויקטים של 170 עמודים, לוח Uno, כבל USB, לוח מטריצה, 70 חוטי גישור קשיחים, כפתורים, פוטנציומטרים, נורות LED, מנוע קטן וסרוו, צג טקסט ועשרות נגדים בכמה ערכים. חיישן טמפרטורה יש אחד, וחיישן הטיה אחד. [3]

שימו לב ליחס: הרבה חלקים בסיסיים ומעט חיישנים. בקופסה של ״37 חיישנים״ זה הפוך. יש המון מודולים קטנים, ולפעמים אין לוח, אין מטריצה ואין שום מדריך. קראו את רשימת החלקים שורה אחר שורה, ובדקו שהלוח עצמו כלול.

לפני שמזמינים, שאלו את המוכר איפה השיעורים. קישור ל-PDF ולדוגמאות קוד בשפה שאתם קוראים שווה יותר מעוד עשרה מודולים.`,
      },
    },
    {
      heading: { en: 'Sensors worth paying for', he: 'חיישנים ששווים את הכסף' },
      body: {
        en: `Temperature is the classic first project, and kits usually include the cheaper part. According to Adafruit, the DHT11 is accurate to 2°C either way (about 3.6°F) and works from 0 to 50°C. The DHT22 is accurate to half a degree and works from -40 to 80°C. Both are slow: one reading a second for the DHT11, one every two seconds for the DHT22. [4] For anything outdoors, buy the DHT22.

Beyond that, a light sensor, a motion sensor and an ultrasonic distance sensor cover most beginner projects. A small OLED screen is a good extra, because you can see the result without a computer attached. Leave the flame, gas and pulse sensors until a project calls for them. A hobby module is not a smoke alarm or a medical device.`,
        he: `מדידת טמפרטורה היא הפרויקט הראשון הקלאסי, ובערכות מגיע בדרך כלל החלק הזול. לפי Adafruit, ה-DHT11 מדויק עד 2 מעלות לכל כיוון ועובד בין 0 ל-50 מעלות. ה-DHT22 מדויק עד חצי מעלה ועובד בין 40- ל-80 מעלות. שניהם איטיים: קריאה אחת בשנייה ב-DHT11, ואחת לשתי שניות ב-DHT22. [4] לכל דבר שעומד בחוץ, קנו DHT22.

חוץ מזה, חיישן אור, חיישן תנועה וחיישן מרחק אולטרסוני מספיקים לרוב הפרויקטים של מתחילים. מסך OLED קטן הוא תוספת טובה, כי רואים את התוצאה בלי מחשב מחובר. חיישני להבה, גז ודופק יכולים לחכות לפרויקט שצריך אותם. מודול לתחביב הוא לא גלאי עשן ולא מכשיר רפואי.`,
      },
    },
    {
      heading: { en: 'Voltage: the mistake that kills boards', he: 'מתח: הטעות ששורפת לוחות' },
      body: {
        en: `The Uno works with 5 V signals. The ESP32 doesn't. Espressif states that its pins tolerate up to 3.6 V and tells you to add a voltage divider, which is just two resistors, if a signal is higher. [5] Many kit modules are made for the Uno and send back 5 V, so check each one before you connect it to an ESP32.

Power is the other trap. Adafruit's rule for addressable LED strips is to plan for about 20 mA per LED in normal use and 60 mA at full white. For 60 LEDs that means a supply between 1.2 A and 3.6 A. [6] That is too much to pull through a small board. Use a separate 5 V supply for strips and motors, and connect its ground to the board's ground.

Stay away from mains voltage. Kits often include a relay, and the wiring diagrams online make it look easy. Use it to switch a battery-powered lamp and leave anything that plugs into the wall alone.`,
        he: `ה-Uno עובד עם אותות של 5V. ה-ESP32 לא. Espressif כותבת שהפינים שלו עומדים בעד 3.6V, ושאם האות גבוה יותר צריך להוסיף מחלק מתח, כלומר שני נגדים. [5] הרבה מודולים בערכות מיועדים ל-Uno ומחזירים 5V, אז בדקו כל אחד לפני שמחברים אותו ל-ESP32.

המלכודת השנייה היא זרם. הכלל של Adafruit לפסי LED עם שליטה בכל נורה הוא בערך 20mA לנורה בשימוש רגיל ו-60mA בלבן מלא. ל-60 נורות צריך ספק של 1.2 עד 3.6 אמפר. [6] זה יותר מדי בשביל לוח קטן. לפסי LED ולמנועים משתמשים בספק 5V נפרד, ומחברים את האדמה שלו לאדמה של הלוח.

ממתח הרשת מתרחקים. בערכות יש הרבה פעמים ממסר, ובתרשימים באינטרנט החיבור ל-230V נראה פשוט. הפעילו איתו מנורה על סוללות, ואל תיגעו בשום דבר שמתחבר לשקע בקיר.`,
      },
    },
    {
      heading: { en: 'When nothing works: cable, driver, wires', he: 'כשכלום לא עובד: כבל, דרייבר, חוטים' },
      body: {
        en: `If the computer doesn't see the board, try another USB cable first. Many cables that come with gadgets only charge and have no data wires. Next comes the driver. Lots of compatible boards use a CH340 chip for USB. SparkFun says its driver should install by itself on most systems, and has instructions for the cases where it doesn't. [7]

After that, suspect the wires. A thin jumper can break inside its plastic, and the result looks just like a bug in your code. A basic multimeter finds it in seconds: in continuity mode it beeps when two points are connected. SparkFun advises turning the circuit off before that test, and warns that mains AC can be dangerous. [8]

So if your budget allows one addition to the kit, make it a multimeter and not more sensors. A soldering iron can wait until you want to keep a project for good.`,
        he: `אם המחשב לא מזהה את הלוח, נסו קודם כבל USB אחר. הרבה כבלים שמגיעים עם גאדג׳טים רק טוענים, בלי חוטי נתונים. אחר כך הדרייבר. בלוחות תואמים רבים יש שבב CH340 לחיבור ה-USB. לפי SparkFun, הדרייבר אמור להיות מותקן לבד ברוב מערכות ההפעלה, ויש להם הוראות למקרים שזה לא קורה. [7]

אם גם זה לא עזר, חשדו בחוטים. חוט גישור דק יכול להישבר בתוך הפלסטיק, וזה נראה בדיוק כמו באג בקוד. מולטימטר פשוט מוצא את זה תוך שניות: במצב בדיקת רציפות הוא מצפצף כששתי נקודות מחוברות. SparkFun ממליצים לכבות את המעגל לפני הבדיקה, ומזהירים שמתח רשת (AC) מסוכן. [8]

לכן, אם יש תקציב לתוספת אחת, קחו מולטימטר ולא עוד חיישנים. מלחם יכול לחכות עד שתרצו לשמור פרויקט לתמיד.`,
      },
    },
  ],
  faq: [
    {
      q: { en: 'Should I buy a kit or separate parts?', he: 'לקנות ערכה או חלקים בנפרד?' },
      a: {
        en: "A kit for the first time, because you don't yet know which resistors and wires you'll need. From the second project on, buy the exact parts it uses.",
        he: 'בפעם הראשונה ערכה, כי עוד לא יודעים אילו נגדים וחוטים יהיו נחוצים. מהפרויקט השני כבר קונים בדיוק את החלקים שהוא דורש.',
      },
    },
    {
      q: { en: 'Is a compatible Uno as good as the original?', he: 'Uno תואם טוב כמו המקורי?' },
      a: {
        en: "For learning, usually yes. The Uno's design files are published, so others can build the same circuit. You may need to install a USB driver yourself, and the build quality and support vary by seller. Buying the original helps pay for the software and lessons.",
        he: 'ללימוד, בדרך כלל כן. קובצי התכנון של ה-Uno פתוחים לציבור, אז אחרים יכולים לבנות את אותו מעגל. ייתכן שתצטרכו להתקין דרייבר ל-USB לבד, ואיכות הייצור והתמיכה משתנות ממוכר למוכר. קנייה של המקורי עוזרת לממן את התוכנה והשיעורים.',
      },
    },
    {
      q: { en: 'ESP32 or Raspberry Pi?', he: 'ESP32 או Raspberry Pi?' },
      a: {
        en: 'An ESP32 runs one program, starts at once and can live on a battery, so it suits sensors. A Raspberry Pi is a small Linux computer, which you want for a server, a media player or heavier camera work.',
        he: 'ESP32 מריץ תוכנית אחת, נדלק מיד ויכול לעבוד על סוללה, אז הוא מתאים לחיישנים. Raspberry Pi הוא מחשב לינוקס קטן, והוא מתאים לשרת, לנגן מדיה או לעבודה כבדה יותר עם מצלמה.',
      },
    },
    {
      q: { en: 'What age is this suitable for?', he: 'מאיזה גיל זה מתאים?' },
      a: {
        en: "Check the age on the listing. The parts are small, so keep them away from toddlers. A child who reads comfortably can build the first projects with an adult nearby, and younger ones do better with block-based coding kits.",
        he: 'בדקו את הגיל שמופיע במודעה. החלקים קטנים, אז מרחיקים אותם מפעוטות. ילד שקורא בלי קושי יכול לבנות את הפרויקטים הראשונים עם מבוגר לידו, ולצעירים יותר מתאימות ערכות עם תכנות בבלוקים.',
      },
    },
  ],
  keywords: ['arduino starter kit beginner', 'esp32 vs arduino uno', 'best sensors arduino kit', 'electronics kit worth buying', 'dht11 vs dht22', 'ערכת ארדואינו', 'ESP32 למתחילים', 'ערכת אלקטרוניקה למתחילים'],
  relatedProducts: [
    { name: 'Uno starter kit', label: { en: 'Uno starter kit', he: 'ערכת Uno למתחילים' }, keyword: 'uno r3 starter kit', minPriceUsd: 12, titleIncludes: ['starter kit', 'learning kit', 'super kit', 'basic kit', 'complete kit', 'beginner kit'], titleExcludes: ['esp32', 'robot', 'soldering', 'raspberry', 'car kit', 'mega only', 'pico'] },
    { name: 'ESP32 Board', label: { en: 'ESP32 board', he: 'לוח ESP32' }, keyword: 'esp32 development board wifi bluetooth', minPriceUsd: 3, titleIncludes: ['esp32'], titleExcludes: ['case', 'expansion', 'shield', 'camera', 'display', 'lcd', 'oled', 'robot', 'relay'] },
    { name: 'DHT22 sensor', label: { en: 'DHT22 temperature sensor', he: 'חיישן טמפרטורה DHT22' }, keyword: 'DHT22 AM2302 temperature humidity sensor module', minPriceUsd: 1, titleIncludes: ['dht22', 'am2302'], titleExcludes: ['case', 'esp8266', 'display', 'dht11', 'thermostat'] },
    { name: 'Jumper Wires', label: { en: 'Jumper wires', he: 'חוטי גישור' }, keyword: 'dupont jumper wires 120pcs', minPriceUsd: 1, titleIncludes: ['jumper wire', 'dupont line', 'dupont cable', 'dupont wire', 'jumper cable'], titleExcludes: ['crimp', 'connector kit', 'terminal', 'breadboard power', 'car', 'battery'] },
    { name: 'OLED Display', label: { en: 'Small OLED screen', he: 'מסך OLED קטן' }, keyword: 'oled display i2c 0.96 inch', minPriceUsd: 1, titleIncludes: ['oled'], titleExcludes: ['esp32', 'esp8266', 'case', '2.42', '1.3', 'tester', 'phone', 'watch', 'tft'] },
    { name: 'Multimeter', label: { en: 'Digital multimeter', he: 'מולטימטר דיגיטלי' }, keyword: 'digital multimeter continuity buzzer', minPriceUsd: 5, titleIncludes: ['multimeter'], titleExcludes: ['test lead', 'probe', 'fuse', 'case only', 'holder', 'battery for', 'clamp meter', 'current detector', 'bag'] },
  ],
  relatedPosts: ['smart-home-beginners-guide'],
  publishDate: '2026-08-08',
  updatedDate: '2026-12-15',
  category: 'buying-guide',
  sources: [
    { title: 'UNO R3 documentation', publisher: 'Arduino', url: 'https://docs.arduino.cc/hardware/uno-rev3/' },
    { title: 'ESP32 Series Datasheet', publisher: 'Espressif Systems', url: 'https://documentation.espressif.com/esp32_datasheet_en.pdf' },
    { title: 'Arduino Starter Kit: contents and projects', publisher: 'Arduino', url: 'https://store.arduino.cc/products/arduino-starter-kit-multi-language' },
    { title: 'DHT11, DHT22 and AM2302 Sensors', publisher: 'Adafruit Learning System', url: 'https://learn.adafruit.com/dht/overview' },
    { title: 'ESP-FAQ: Hardware Design', publisher: 'Espressif Systems', url: 'https://docs.espressif.com/projects/esp-faq/en/latest/hardware-related/hardware-design.html' },
    { title: 'NeoPixel Überguide: Powering NeoPixels', publisher: 'Adafruit Learning System', url: 'https://learn.adafruit.com/adafruit-neopixel-uberguide/powering-neopixels' },
    { title: 'How to Install CH340 Drivers', publisher: 'SparkFun', url: 'https://learn.sparkfun.com/tutorials/how-to-install-ch340-drivers/all' },
    { title: 'How to Use a Multimeter', publisher: 'SparkFun', url: 'https://learn.sparkfun.com/tutorials/how-to-use-a-multimeter' },
  ],
};
