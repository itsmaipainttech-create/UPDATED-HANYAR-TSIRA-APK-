export interface HisnulDuaItem {
  id: string;
  category: 'waking' | 'masjid' | 'travel' | 'knowledge' | 'distress' | 'parents' | 'sleep';
  titleEn: string;
  titleHa: string;
  titleAr: string;
  arabic: string;
  transliteration: string;
  en: string;
  ha: string;
  reference: string;
}

export const HISNUL_CATEGORY_LABELS: Record<
  HisnulDuaItem['category'],
  { en: string; ha: string; ar: string }
> = {
  waking: { en: 'Morning & Waking', ha: 'Safiya & Tashi', ar: 'الصباح والاستيقاظ' },
  masjid: { en: 'Masjid & Wudu', ha: 'Masallaci & Alwala', ar: 'المسجد والوضوء' },
  travel: { en: 'Travel & Leaving Home', ha: 'Tafiya & Fita Gida', ar: 'السفر والخروج' },
  knowledge: { en: 'Seeking Knowledge', ha: 'Neman Ilimi', ar: 'طلب العلم' },
  distress: { en: 'Relief & Protection', ha: 'Damuwa & Kariya', ar: 'الكرب والحفظ' },
  parents: { en: 'Parents & Family', ha: 'Iyaye & Iyali', ar: 'الوالدين والأسرة' },
  sleep: { en: 'Before Sleep', ha: 'Kafin Bacci', ar: 'أذكار النوم' },
};

export const HISNUL_MUSLIM_DUAS: HisnulDuaItem[] = [
  {
    id: 'waking-up',
    category: 'waking',
    titleEn: 'Upon Waking Up',
    titleHa: 'Addu’ar Tashi Daga Bacci',
    titleAr: 'دعاء الاستيقاظ من النوم',
    arabic:
      'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
    transliteration:
      'Alhamdulillahi alladhi ahyana ba’da ma amatana wa ilayhin-nushur',
    en: 'All praise is for Allah who gave us life after having taken it from us and unto Him is the resurrection.',
    ha: 'Godiya ta tabbata ga Allah Wanda Ya raya mu bayan Ya dauki ranmu (bacci), kuma gare Shi ne tashi yake.',
    reference: 'Sahih al-Bukhari 6312',
  },
  {
    id: 'sayyid-istighfar',
    category: 'waking',
    titleEn: 'Sayyidul Istighfar (Master Supplication)',
    titleHa: 'Shugaban Istighfari',
    titleAr: 'سيد الاستغفار',
    arabic:
      'اللَّهُمَّ أَنْتَ رَبِّي لا إِلَهَ إِلا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لا يَغْفِرُ الذُّنُوبَ إِلا أَنْتَ',
    transliteration:
      'Allahumma Anta Rabbi la ilaha illa Anta, khalaqtani wa ana abduka...',
    en: 'O Allah, You are my Lord, none has the right to be worshipped except You. You created me and I am Your servant... Forgive me, for none forgives sins except You.',
    ha: 'Ya Allah! Kai ne Ubangijina, babu abin bautawa da gaskiya sai Kai. Kai ka halicce ni ni bawanka ne... Ka gafarta mini domin babu mai gafarta zunubai sai Kai.',
    reference: 'Sahih al-Bukhari 6306',
  },
  {
    id: 'entering-masjid',
    category: 'masjid',
    titleEn: 'Entering the Masjid',
    titleHa: 'Shiga Masallaci',
    titleAr: 'دعاء دخول المسجد',
    arabic: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ',
    transliteration: 'Allahumma-ftah li abwaba rahmatika',
    en: 'O Allah, open the gates of Your mercy for me.',
    ha: 'Ya Allah! Ka bude mini kofofin rahamarKa.',
    reference: 'Sahih Muslim 713',
  },
  {
    id: 'leaving-masjid',
    category: 'masjid',
    titleEn: 'Leaving the Masjid',
    titleHa: 'Fita Daga Masallaci',
    titleAr: 'دعاء الخروج من المسجد',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ',
    transliteration: 'Allahumma inni as’aluka min fadlika',
    en: 'O Allah, I ask You from Your bounty.',
    ha: 'Ya Allah! Ina rokonKa daga falalarKa.',
    reference: 'Sahih Muslim 713',
  },
  {
    id: 'leaving-home',
    category: 'travel',
    titleEn: 'When Leaving the Home',
    titleHa: 'Fita Daga Gida',
    titleAr: 'دعاء الخروج من المنزل',
    arabic:
      'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    transliteration: 'Bismillahi, tawakkaltu alallahi, wa la hawla wa la quwwata illa billah',
    en: 'In the name of Allah, I place my trust in Allah; there is no might nor power except by Allah.',
    ha: 'Da sunan Allah, na dogara ga Allah, kuma babu dabara babu karfi sai da taimakon Allah.',
    reference: 'Abu Dawud 5095',
  },
  {
    id: 'travel-ride',
    category: 'travel',
    titleEn: 'Supplication for Travel / Riding',
    titleHa: 'Addu’ar Tafiya da Hawa Abin Hawa',
    titleAr: 'دعاء السفر والركوب',
    arabic:
      'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ',
    transliteration:
      'Subhanal-ladhi sakhkhara lana hadha wa ma kunna lahu muqrinin, wa inna ila Rabbina lamunqalibun',
    en: 'Glory to Him who has subjected this to us, and we could never have it by our efforts. Verily, to our Lord we shall return.',
    ha: 'Tsarki ya tabbata ga Wanda Ya hore mana wannan, ba mu kasance masu iya sarrafa shi da kanmu ba; hakika mu zuwa ga Ubangijinmu masu komawa ne.',
    reference: 'Sahih Muslim 1342',
  },
  {
    id: 'beneficial-knowledge',
    category: 'knowledge',
    titleEn: 'Seeking Beneficial Knowledge & Provision',
    titleHa: 'Neman Ilimi Mai Anfani & Arziki Mai Tsarki',
    titleAr: 'طلب العلم النافع والرزق الطيب',
    arabic:
      'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    transliteration:
      'Allahumma inni as’aluka ilman nafi’an, wa rizqan tayyiban, wa amalan mutaqabbalan',
    en: 'O Allah, I ask You for beneficial knowledge, goodly provision, and acceptable deeds.',
    ha: 'Ya Allah! Ina rokonKa ilimi mai anfani, da arziki mai tsarki, da aiki karbabbe.',
    reference: 'Ibn Majah 925',
  },
  {
    id: 'increase-knowledge',
    category: 'knowledge',
    titleEn: 'Supplication for Increase in Knowledge',
    titleHa: 'Addu’ar Karin Ilimi',
    titleAr: 'دعاء زيادة العلم',
    arabic: 'رَبِّ زِدْنِي عِلْمًا',
    transliteration: 'Rabbi zidni ilma',
    en: 'My Lord, increase me in knowledge.',
    ha: 'Ya Ubangijina! Ka kara mini ilimi.',
    reference: 'Surah Taha 20:114',
  },
  {
    id: 'anxiety-relief',
    category: 'distress',
    titleEn: 'Relief from Anxiety & Grief',
    titleHa: 'Addu’ar Yaye Bakin Ciki da Damuwa',
    titleAr: 'دعاء الهم والحزن',
    arabic:
      'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ',
    transliteration:
      'Allahumma inni a’udhu bika minal-hammi wal-hazan, wal-ajzi wal-kasal...',
    en: 'O Allah, I seek refuge in You from grief and sadness, weakness and laziness, miserliness and cowardice, debt and overpowering of men.',
    ha: 'Ya Allah! Ina neman tsarinKa daga damuwa da bakin ciki, da gazawa da kasala, da rowa da tsoro, da nauyin bashi da rinjayen mutane.',
    reference: 'Sahih al-Bukhari 6369',
  },
  {
    id: 'dua-yunus',
    category: 'distress',
    titleEn: 'Supplication of Yunus (AS) in Hardship',
    titleHa: 'Addu’ar Annabi Yunus (AS) Cikin Tsananin Hali',
    titleAr: 'دعاء ذي النون عند الكرب',
    arabic: 'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
    transliteration: 'La ilaha illa Anta Subhanaka inni kuntu minaz-zalimin',
    en: 'There is none worthy of worship except You; Glory to You, indeed I have been of the wrongdoers.',
    ha: 'Babu abin bautawa da gaskiya sai Kai, tsarki ya tabbata gare Ka; hakika na kasance daga masu zaluntar kai.',
    reference: 'Surah Al-Anbiya 21:87',
  },
  {
    id: 'dua-parents',
    category: 'parents',
    titleEn: 'Supplication for Parents',
    titleHa: 'Addu’a ga Iyaye',
    titleAr: 'الدعاء للوالدين',
    arabic: 'رَّبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا',
    transliteration: 'Rabbir-hamhuma kama rabbayani saghira',
    en: 'My Lord, have mercy upon them as they brought me up when I was small.',
    ha: 'Ya Ubangijina! Ka ji tausayinsu kamar yadda suka rene ni ina karami.',
    reference: 'Surah Al-Isra 17:24',
  },
  {
    id: 'dua-family',
    category: 'parents',
    titleEn: 'Righteous Spouse & Offspring',
    titleHa: 'Addu’ar Samun Iyali Nagari',
    titleAr: 'دعاء صلاح الذرية والأزواج',
    arabic:
      'رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا',
    transliteration:
      'Rabbana hab lana min azwajina wa dhurriyyatina qurrata a’yunin waj’alna lil-muttaqina imama',
    en: 'Our Lord, grant us from among our spouses and offspring comfort to our eyes and make us an example for the righteous.',
    ha: 'Ya Ubangijinmu! Ka ba mu sanyin ido daga matanmu da zuriyarmu, ka kuma sanya mu shugabanni ga masu takawa.',
    reference: 'Surah Al-Furqan 25:74',
  },
  {
    id: 'before-sleep',
    category: 'sleep',
    titleEn: 'Before Going to Sleep',
    titleHa: 'Addu’ar Kwanciya Bacci',
    titleAr: 'دعاء النوم',
    arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    transliteration: 'Bismika Allahumma amutu wa ahya',
    en: 'In Your name, O Allah, I die and I live.',
    ha: 'Da sunanKa Ya Allah nake mutuwa (bacci) kuma nake rayuwa.',
    reference: 'Sahih al-Bukhari 6324',
  },
];
