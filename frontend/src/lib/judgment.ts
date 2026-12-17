import type { Champion, Language, Verdict } from './oracle.ts';

type Pair = Record<Language, (name: string) => string>;

// Original parody: all blessings/curses concern imaginary in-game fortunes.
const blessings: readonly Pair[] = [
    {
        en: name => `GLORY TO THE STEADFAST! Thou hast locked in ${name} and honored the scroll. May thy skillshots find their mark, thy jungler arrive at the appointed hour, and thy LP multiply a hundredfold!`,
        ar: name => `المجد للثابتين! لقد ثبّتَّ اختيار ${name} وأكرمت اللفافة. فلتصب مهاراتك أهدافها، وليأتِ لاعب أدغالك في الساعة الموعودة، وليتضاعف رصيد نقاطك مئة ضعف!`,
    },
    {
        en: name => `Rejoice, O faithful summoner! ${name} hath been chosen as decreed. May the cannon minion yield its gold, the dragon surrender to thy team, and the enemy Nexus bow before thy righteous clicks.`,
        ar: name => `افرح يا مستدعي الصدع الوفي! فقد اخترت ${name} كما قضت اللفافة. فليهبك جندي المدفع ذهبه، وليسلّم التنين لفريقك، ولتنحنِ قاعدة العدو أمام نقراتك الصالحة.`,
    },
    {
        en: name => `BEHOLD THE VIRTUE OF OBEDIENCE! The name of ${name} shall shine upon thy loading screen as a testament to conviction. May thy cooldowns be timely, thy allies merciful, and every recall untroubled.`,
        ar: name => `ألا فلتشهدوا فضيلة الوفاء! سيسطع اسم ${name} على شاشة تحميلك شاهدًا على عزمك. فلتأتِ قدراتك في وقتها، وليرحمك حلفاؤك، ولتعد إلى القاعدة سالمًا في كل مرة.`,
    },
    {
        en: name => `Blessed art thou, keeper of the decree of ${name}! Let the enemy wards fail to behold thy approach, let the river grant thee timely scuttles, and let victory be written upon the final screen.`,
        ar: name => `طوبى لك يا حافظ مرسوم ${name}! فلتعجز عيون العدو عن رؤية قدومك، وليهبك النهر سرطاناته في حينها، وليُكتب النصر على شاشتك الأخيرة.`,
    },
    {
        en: name => `The scroll is pleased: ${name} has entered the battle! May thy flash cross the wall, thy last hits be flawless, and thy teammates speak only the sacred words: WELL PLAYED!`,
        ar: name => `قد رضيت اللفافة: دخل ${name} المعركة! فليعبر وميضك الجدار، ولتتقن ضرباتك الأخيرة، ولا يقل رفاقك إلا الكلمتين المقدستين: لعبٌ حسن!`,
    },
    {
        en: name => `Thou hast not betrayed ${name} in the hour of temptation. Receive the blessings of the Rift! May thy queues be swift, thy objective calls heeded, and thy victory screen crowned with glorious LP.`,
        ar: name => `لم تخن اختيار ${name} في ساعة الإغراء. فتلقَّ بركات الصدع! فلتقصر طوابيرك، وليستجب رفاقك لنداء الأهداف، ولتتوج شاشة النصر بنقاط المجد.`,
    },
] as const;

const curses: readonly Pair[] = [
    {
        en: name => `WOE UNTO THE OATHBREAKER! The scroll ordained ${name}, yet thou cast it aside. May every cannon minion expire one heartbeat before thy last hit; may thy flash strike the wall; and may the missing pings ring from fountain to fountain until thy Nexus crumbles!`,
        ar: name => `ويل لناقض العهد! عيّنت اللفافة ${name} فألقيت باختيارها جانبًا. فليمت كل جندي مدفع قبل ضربتك الأخيرة بلحظة، وليصطدم وميضك بالجدار، ولتدوِّ إشارات الاستفهام من نافورة إلى نافورة حتى تسقط قاعدتك!`,
    },
    {
        en: name => `SHAME UPON THEE, O FAITHLESS SUMMONER! Thou didst behold the sacred name of ${name} and dared choose another! May the enemy jungler inhabit thy lane, may every siege wave vanish beneath thy turret, and may the post-game chart display thy folly in merciless detail.`,
        ar: name => `عار عليك يا ناقض العهد! أبصرت الاسم المقدس، ${name}، ثم تجرأت على اختيار سواه! فليستوطن لاعب أدغال العدو مسارك، ولتختفِ كل موجة حصار تحت برجك، وليعرض مخطط نهاية المباراة حماقتك بكل تفصيل بلا رحمة.`,
    },
    {
        en: name => `BEHOLD THE HERESY OF THE UNAPPOINTED PICK! Thou hast forsaken ${name}. May Baron fall to the enemy by a single point of health; may thy skills greet nothing but air; and may the replay remember what thy excuses would conceal.`,
        ar: name => `ألا فلتشهدوا هرطقة الاختيار المخالف! لقد هجرت ${name}. فليسقط البارون في يد العدو بفارق نقطة صحة واحدة، ولتصب مهاراتك الهواء وحده، ولتحفظ إعادة المشاهدة ما تحاول أعذارك إخفاءه.`,
    },
    {
        en: name => `REPENT OF THY TREACHERY! Thy cursor hath borne false witness against the sacred decree of ${name}! May every ward reveal the foe a moment too late, may every recall be interrupted at its final breath, and may the enemy escape on one HP with a most intolerable emote.`,
        ar: name => `تب عن خيانتك! لقد شهد مؤشرك زورًا على المرسوم المقدس لاختيار ${name}! فلتكشف عيونك العدو بعد فوات الأوان بلحظة، ولتنقطع كل عودة إلى القاعدة عند آخر نفس، وليفر عدوك بنقطة صحة واحدة وهو يرسل أشد التعابير إغاظة.`,
    },
    {
        en: name => `WOE TO THEE WHO DAREST DEFY THE SACRED DECREE! The scroll records thy refusal of ${name}; the tribunal of the Rift pronounces its verdict without mercy! May thy ultimate be spent upon an empty brush, thy lane opponent freeze three waves, and thy teammates ping thy cooldowns with the zeal of a thousand bells.`,
        ar: name => `ويل لك إذ تجرأت على مخالفة المرسوم المقدس! سجلت اللفافة رفضك لاختيار ${name}؛ وأصدرت محكمة الصدع حكمها بلا رحمة! فلتذهب قدرتك الكبرى إلى أجمة خالية، وليجمّد خصمك ثلاث موجات، وليرسل رفاقك إشارات انتظار قدراتك بحماسة ألف جرس.`,
    },
    {
        en: name => `THOU HAST CHOSEN TREACHERY ABOVE ${name}! Let the sacred replay bear witness. May thy first blood belong to the enemy, may the contested dragon elude thy hands, and may the grey screen serve as thy penitential sanctuary until the next respawn.`,
        ar: name => `لقد آثرت الخيانة على اختيار ${name}! فلتشهد إعادة المشاهدة المقدسة. ولتكن أول ضربة قاضية من نصيب العدو، وليفلت التنين المتنازع عليه من يديك، ولتكن الشاشة الرمادية معتكف توبتك حتى عودتك التالية.`,
    },
] as const;

export function judgment(champion: Champion, verdict: Verdict, language: Language): string {
    const texts = verdict === 'obeyed' ? blessings : curses;
    const text = texts[champion.id % texts.length];
    const message = text[language](language === 'ar' ? champion.name_ar : champion.name);
    // Arabic has no uppercase letters; the UI uses weight and color instead.
    return verdict === 'defied' && language === 'en' ? message.toUpperCase() : message;
}
