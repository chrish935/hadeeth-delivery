import type { Champion, Language, roles } from './oracle.ts';

type Position = (typeof roles)[number]['icon'];
type Copy = {
    title: string;
    switchLanguage: string;
    selectRole: string;
    positions: Record<Position, string>;
    fillLabel: string;
    available: (count: number) => string;
    loading: string;
    deliver: string;
    exhausted: string;
    exhaustedNotice: string;
    engineError: string;
    drawError: string;
    storageWarning: string;
    hadeeth: string;
    emptyTitle: string;
    emptyDescription: string;
    exile: string;
    exileDescription: string;
    emptyExile: string;
    clearExile: string;
    enteredExile: (name: string) => string;
    cleared: string;
    unknownChampion: string;
    awaitingRevelation: string;
    prayerText: string;
    judgment: string;
    verdictQuestion: (name: string) => string;
    obeyed: string;
    defied: string;
    notYet: string;
    answerReckoning: string;
    dismiss: string;
    footer: string;
};

export function numberLabel(language: Language, value: number): string {
    return new Intl.NumberFormat(language === 'ar' ? 'ar-u-nu-arab' : 'en').format(value);
}

export function championName(language: Language, champion: Champion): string {
    return language === 'ar' ? champion.name_ar : champion.name;
}

export const copy: Record<Language, Copy> = {
    en: {
        title: 'Hadeeth Delivery',
        switchLanguage: 'Switch to Arabic',
        selectRole: 'Select role',
        positions: { top: 'Top', jungle: 'Jungle', mid: 'Mid', bot: 'Bot', support: 'Support', fill: 'Fill' },
        fillLabel: 'Fill (any role)',
        available: count => `${numberLabel('en', count)} eligible ${count === 1 ? 'champion' : 'champions'}`,
        loading: 'Loading the oracle…',
        deliver: 'Deliver Hadeeth',
        exhausted: 'No eligible champions remain for this role. Choose a different role or clear Exile.',
        exhaustedNotice: 'No eligible champions remain for this role. Clear Exile to start again.',
        engineError: 'The selection engine could not load. Please reload the page.',
        drawError: 'The draw failed. Try again.',
        storageWarning: 'Browser storage is unavailable. Exile and language preference will not persist on reload.',
        hadeeth: 'Hadeeth',
        emptyTitle: 'The scroll awaits.',
        emptyDescription: 'Select your role and deliver a hadeeth to reveal your champion.',
        exile: 'Exile',
        exileDescription: 'Exiled champions cannot be drawn again until Exile is cleared.',
        emptyExile: 'No champions exiled.',
        clearExile: 'Clear Exile',
        enteredExile: name => `${name} has entered Exile.`,
        cleared: 'Exile has been cleared. All champions are eligible again.',
        unknownChampion: 'Champion',
        awaitingRevelation: 'Awaiting the sacred decree…',
        prayerText: 'Take a moment of devotion. The scroll shall be revealed.',
        judgment: 'The Reckoning',
        verdictQuestion: name => `Didst thou lock in ${name}, as the scroll commanded?`,
        obeyed: 'Yes, I obeyed',
        defied: 'No, I defied the decree',
        notYet: 'Not yet',
        answerReckoning: 'Answer the Reckoning',
        dismiss: 'Close',
        footer: 'Fan-made fictional gaming narrations · Rust & WebAssembly',
    },
    ar: {
        title: 'توصيل الحديث',
        switchLanguage: 'التبديل إلى الإنجليزية',
        selectRole: 'اختر المسار',
        positions: { top: 'علوي', jungle: 'أدغال', mid: 'أوسط', bot: 'سفلي', support: 'دعم', fill: 'أي دور' },
        fillLabel: 'أي دور متاح',
        available: count => `الأبطال المتاحون: ${numberLabel('ar', count)}`,
        loading: 'جارٍ تحميل محرك الاختيار…',
        deliver: 'أتني بحديث',
        exhausted: 'لا يوجد أبطال متاحون لهذا الدور. اختر دورًا آخر أو امسح قائمة المنفى.',
        exhaustedNotice: 'لا يوجد أبطال متاحون لهذا الدور. امسح قائمة المنفى للبدء من جديد.',
        engineError: 'تعذّر تحميل محرك الاختيار. أعد تحميل الصفحة.',
        drawError: 'تعذّر الاختيار. حاول مرة أخرى.',
        storageWarning: 'تخزين المتصفح غير متاح. لن تُحفظ قائمة المنفى أو اللغة عند إعادة التحميل.',
        hadeeth: 'حديث',
        emptyTitle: 'اللفافة تنتظر',
        emptyDescription: 'اختر دورك واطلب حديثًا ليظهر بطلك.',
        exile: 'المنفى',
        exileDescription: 'لا يمكن اختيار الأبطال المنفيين مجددًا حتى تُمسح قائمة المنفى.',
        emptyExile: 'لا أبطال في المنفى.',
        clearExile: 'إخلاء المنفى',
        enteredExile: name => `أُرسل ${name} إلى المنفى.`,
        cleared: 'أُخلي المنفى. جميع الأبطال متاحون من جديد.',
        unknownChampion: 'البطل',
        awaitingRevelation: 'نترقب المرسوم المقدس…',
        prayerText: 'تمهّل لحظةً من التعبّد، فاللفافة ستكشف عن أمرها.',
        judgment: 'ساعة الحساب',
        verdictQuestion: name => `هل ثبّتَّ اختيار ${name} كما أمرتك اللفافة؟`,
        obeyed: 'نعم، أطعت المرسوم',
        defied: 'لا، عصيت المرسوم',
        notYet: 'ليس بعد',
        answerReckoning: 'أجب عن الحساب',
        dismiss: 'إغلاق',
        footer: 'روايات خيالية للعبة من تأليف المعجبين · رست وويب أسمبلي',
    },
};
