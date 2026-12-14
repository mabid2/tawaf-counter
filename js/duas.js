/*
 * Duas and guidance, placed where they belong in Tawaf and Sa'i.
 * Only wording from the Qur'an, authentic hadith, or (where marked) the companions.
 * `ar` Arabic, `tr` transliteration, `en` meaning, `src` source, `how` what to do.
 */
(function (G) {
  'use strict';
  const D = {
    niyyah: {
      title: 'Intention',
      how: 'Make the intention in your heart for the Tawaf you are about to do, such as the Tawaf of your Umrah. No set words are needed.',
      src: 'Bukhari 1: “Actions are judged by intentions.”'
    },
    stoneStart: {
      title: 'At the Black Stone, to begin',
      how: 'Stand in line with the Black Stone, facing it. Touch or kiss it if you easily can; otherwise raise your right hand toward it. Do not push anyone.',
      ar: 'بِسْمِ اللهِ، وَاللهُ أَكْبَرُ',
      tr: 'Bismillāh, wallāhu akbar',
      en: 'In the name of Allah, and Allah is the Greatest.',
      src: 'Ibn ʿUmar, in ʿAbd ar-Razzāq’s Muṣannaf (graded ṣaḥīḥ by Ibn Ḥajar)'
    },
    stone: {
      title: 'Passing the Black Stone',
      how: 'Each time you reach the line, face the Black Stone, raise your right hand toward it and say:',
      ar: 'اللهُ أَكْبَرُ',
      tr: 'Allāhu akbar',
      en: 'Allah is the Greatest.',
      src: 'Bukhari 1613'
    },
    yemeni: {
      title: 'Yemeni corner to the Black Stone',
      how: 'Touch the Yemeni corner with your right hand if you easily can (don’t kiss it or point to it). Between it and the Black Stone, say:',
      ar: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
      tr: 'Rabbanā ātinā fid-dunyā ḥasanah, wa fil-ākhirati ḥasanah, wa qinā ʿadhāban-nār',
      en: 'Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
      src: 'Abu Dawud 1892; Qur’an 2:201'
    },
    raml: {
      title: 'Men: rounds 1 to 3',
      how: 'In the Tawaf of Umrah, men walk briskly with short steps (ramal) in the first three rounds if the crowd allows, and keep the right shoulder uncovered (iḍṭibāʿ) for the whole Tawaf.',
      src: 'Muslim 1218 (ramal); Abu Dawud (iḍṭibāʿ, from Ibn ʿAbbās)'
    },
    freeTawaf: {
      title: 'During the round',
      how: 'No special dua is narrated for each round. Make any dua in any language, remember Allah, or recite Qur’an. Some suggestions:'
    },
    finalLine: {
      title: 'The last round ends at the Black Stone',
      how: 'Your Tawaf is complete when you reach the Black Stone line at the end of round 7.'
    },
    shoulder: {
      title: 'Men: cover your right shoulder',
      how: 'Iḍṭibāʿ is only during the Tawaf. Cover your shoulder again before you pray.'
    },
    maqam: {
      title: 'Walking to Maqam Ibrahim',
      how: 'As you go towards the Station of Ibrahim, recite:',
      ar: 'وَاتَّخِذُوا مِنْ مَقَامِ إِبْرَاهِيمَ مُصَلًّى',
      tr: 'Wattakhidhū min maqāmi Ibrāhīma muṣallā',
      en: 'And take the Station of Ibrahim as a place of prayer.',
      src: 'Qur’an 2:125; Muslim 1218'
    },
    rakah: {
      title: 'Pray two rakʿahs',
      how: 'Behind Maqam Ibrahim if you can do so without harming anyone, otherwise anywhere in the mosque. Recite Sūrat al-Kāfirūn (109) in the first rakʿah and Sūrat al-Ikhlāṣ (112) in the second.',
      src: 'Muslim 1218'
    },
    zamzam: {
      title: 'Drink Zamzam',
      how: 'Say Bismillāh and ask Allah for whatever you need: “Zamzam water is for whatever it is drunk for.” A dua many people make:',
      ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا وَاسِعًا، وَشِفَاءً مِنْ كُلِّ دَاءٍ',
      tr: 'Allāhumma innī asʾaluka ʿilman nāfiʿā, wa rizqan wāsiʿā, wa shifāʾan min kulli dāʾ',
      en: 'O Allah, I ask You for beneficial knowledge, plentiful provision, and healing from every illness.',
      src: 'Hadith: Ibn Majah 3062. The dua is attributed to Ibn ʿAbbās (ad-Dāraquṭnī) with a weak chain, so treat it as a general dua.'
    },
    stoneAfter: {
      title: 'Optional: back to the Black Stone',
      how: 'If it is easy, return and touch the Black Stone before heading to Safa. Skip it in crowds.',
      src: 'Muslim 1218'
    },
    safaVerse: {
      title: 'Approaching Safa, at the start only',
      how: 'As you come near Safa for the first time, recite:',
      ar: 'إِنَّ الصَّفَا وَالْمَرْوَةَ مِنْ شَعَائِرِ اللَّهِ ۝ أَبْدَأُ بِمَا بَدَأَ اللَّهُ بِهِ',
      tr: 'Innaṣ-Ṣafā wal-Marwata min shaʿāʾirillāh. Abdaʾu bimā badaʾallāhu bih',
      en: 'Indeed, Safa and Marwah are among the symbols of Allah. I begin with what Allah began with.',
      src: 'Qur’an 2:158; Muslim 1218'
    },
    hill: {
      title: 'On Safa and on Marwah',
      how: 'Go up until you can see the Kaʿbah if possible, face it and raise your hands. Say “Allāhu akbar” (three times), then the words below. Repeat them three times, making your own dua in between.',
      ar: 'لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ',
      tr: 'Lā ilāha illallāhu waḥdahū lā sharīka lah, lahul-mulku wa lahul-ḥamd, wa huwa ʿalā kulli shayʾin qadīr. Lā ilāha illallāhu waḥdah, anjaza waʿdah, wa naṣara ʿabdah, wa hazamal-aḥzāba waḥdah',
      en: 'None has the right to be worshipped but Allah alone, without partner. His is the dominion and His is the praise, and He is able to do all things. None has the right to be worshipped but Allah alone. He fulfilled His promise, gave victory to His servant, and defeated the confederates alone.',
      src: 'Muslim 1218 (the takbīr three times is in other narrations)'
    },
    green: {
      title: 'Between the green lights',
      how: 'Men jog between the two green lights; women walk normally. Many say:',
      ar: 'رَبِّ اغْفِرْ وَارْحَمْ، إِنَّكَ أَنْتَ الْأَعَزُّ الْأَكْرَمُ',
      tr: 'Rabbighfir warḥam, innaka antal-aʿazzul-akram',
      en: 'My Lord, forgive and have mercy. You are the Most Mighty, the Most Generous.',
      src: 'Jogging: Muslim 1218. The dua is reported from the companions Ibn Masʿūd and Ibn ʿUmar (Ibn Abī Shaybah).'
    },
    freeSai: {
      title: 'Walking between the hills',
      how: 'No fixed dua is narrated here. Make any dua, remember Allah, or recite Qur’an. Some suggestions:'
    },
    saiEnd: {
      title: 'Sa’i ends at Marwah',
      how: 'Your seventh leg finishes on Marwah. That completes your Sa’i.'
    },
    hair: {
      title: 'Shave or shorten the hair',
      how: 'Men shave the head (best) or shorten the hair from all over the head. Women cut about a fingertip’s length from the ends of their hair. With this your Umrah is complete.',
      src: 'Qur’an 48:27; Bukhari 1727'
    },
    doubt: {
      title: 'If you are not sure of the count',
      how: 'If you are unsure during Tawaf or Sa’i whether you have done, say, 5 or 6, the common ruling is to go with the lower number, 5, because it is certain, and carry on. Doubt that comes after you have finished is generally disregarded. Schools differ on details, so ask a scholar about your own case.',
      src: 'IslamQA 171308; Dar al-Iftaʾ al-Misriyyah'
    }
  };

  /* Short duas from the Qur'an and Sunnah for the free parts of each round or leg. */
  const GENERAL = [
    { ar: 'رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ', tr: 'Rabbanā taqabbal minnā, innaka antas-samīʿul-ʿalīm', en: 'Our Lord, accept from us. You are the All-Hearing, the All-Knowing.', src: 'Qur’an 2:127, said by Ibrahim and Ismaʿil as they raised the Kaʿbah' },
    { ar: 'سُبْحَانَ اللهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللهُ، وَاللهُ أَكْبَرُ', tr: 'Subḥānallāh, walḥamdu lillāh, wa lā ilāha illallāh, wallāhu akbar', en: 'Glory be to Allah, praise be to Allah, none has the right to be worshipped but Allah, and Allah is the Greatest.', src: 'Muslim 2137' },
    { ar: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', tr: 'Allāhumma innaka ʿafuwwun tuḥibbul-ʿafwa faʿfu ʿannī', en: 'O Allah, You are Pardoning and love to pardon, so pardon me.', src: 'Tirmidhi 3513' },
    { ar: 'رَبَّنَا ظَلَمْنَا أَنْفُسَنَا وَإِنْ لَمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ', tr: 'Rabbanā ẓalamnā anfusanā wa in lam taghfir lanā wa tarḥamnā lanakūnanna minal-khāsirīn', en: 'Our Lord, we have wronged ourselves. If You do not forgive us and have mercy on us, we will surely be among the losers.', src: 'Qur’an 7:23' },
    { ar: 'رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي رَبَّنَا وَتَقَبَّلْ دُعَاءِ', tr: 'Rabbij-ʿalnī muqīmaṣ-ṣalāti wa min dhurriyyatī, rabbanā wa taqabbal duʿāʾ', en: 'My Lord, make me one who establishes prayer, and my descendants too. Our Lord, accept my supplication.', src: 'Qur’an 14:40' },
    { ar: 'رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ', tr: 'Rabbanagh-fir lī wa liwālidayya wa lil-muʾminīna yawma yaqūmul-ḥisāb', en: 'Our Lord, forgive me, my parents and the believers on the Day the reckoning is established.', src: 'Qur’an 14:41' },
    { ar: 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً إِنَّكَ أَنْتَ الْوَهَّابُ', tr: 'Rabbanā lā tuzigh qulūbanā baʿda idh hadaytanā wa hab lanā min ladunka raḥmah, innaka antal-wahhāb', en: 'Our Lord, do not let our hearts deviate after You have guided us, and grant us mercy from Yourself. You are the Bestower.', src: 'Qur’an 3:8' },
    { ar: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ', tr: 'Yā muqallibal-qulūb, thabbit qalbī ʿalā dīnik', en: 'O Turner of hearts, keep my heart firm on Your religion.', src: 'Tirmidhi 2140' }
  ];

  /* The library screen lists these in order. */
  const LIBRARY = [
    { name: 'Tawaf', ids: ['niyyah', 'stoneStart', 'raml', 'freeTawaf', 'yemeni', 'stone', 'finalLine'] },
    { name: 'After Tawaf', ids: ['shoulder', 'maqam', 'rakah', 'zamzam', 'stoneAfter'] },
    { name: 'Sa’i', ids: ['safaVerse', 'hill', 'green', 'freeSai', 'saiEnd', 'hair'] },
    { name: 'Counting', ids: ['doubt'] }
  ];

  G.TSC = Object.assign(G.TSC || {}, { DUAS: D, GENERAL, LIBRARY });
})(typeof globalThis !== 'undefined' ? globalThis : this);
