// Telugu language labels and text

export const TELUGU_LABELS = {
  app: {
    name: 'శ్రీమాన్ భాస్కర భరద్వాజ అస్ట్రోలజీ',
    shortName: 'శ్రీమాన్ భాస్కర భరద్వాజ',
    description: 'రోజువారీ పంచాంగం, కుండలి, మరియు వివాహ సరిహద్దు',
  },
  nav: {
    home: 'హోమ్',
    panchang: 'పంచాంగం',
    kundali: 'కుండలి',
    matchmaking: 'వివాహ సరిహద్దు',
    saved: 'సేవ్ చేసినవి',
    login: 'లాగిన్',
    logout: 'లాగౌట్',
    signup: 'సైన్ అప్',
  },
  panchang: {
    title: 'రోజువారీ పంచాంగం',
    tithi: 'తిథి',
    nakshatra: 'నక్షత్రం',
    yoga: 'యోగ',
    karana: 'కరణ',
    masa: 'మాసం',
    paksha: 'పక్షం',
    rahuKalam: 'రాహు కాలం',
    yamagandam: 'యమగండం',
    gulikaKalam: 'గులిక కాలం',
    abhijitMuhurtham: 'అభిజిత్ ముహూర్తం',
    sunrise: 'సూర్యోదయం',
    sunset: 'సూర్యాస్తమయం',
    vara: 'వారం',
    samvatsara: 'సంవత్సరం',
    solarMasa: 'సౌర మాసం',
    details: 'పంచాంగ వివరాలు',
    timings: 'సమయాలు',
    /** "<name> <time> వరకు" = <name> until <time>. */
    until: 'వరకు',
    /** "తర్వాత <name>" = then <name>. */
    next: 'తర్వాత',
    adhika: 'అధిక',
    nija: 'నిజ',
    kshaya: 'క్షయ',
    adhikaMasa: 'అధిక మాసం',
    kshayaMasa: 'క్షయ మాసం',
    noSunrise: 'ఈ రోజు సూర్యోదయం లేదు; స్థానిక ఉదయం 6:00 ఆధారంగా లెక్కించబడింది',
    noSunriseEn: 'No sunrise on this day; values are for 06:00 local time.',
    sunriseNote: 'సూర్యోదయం నాటి విలువలు',
    sunriseNoteEn: 'Values at local sunrise, with end times',
  },
  kundali: {
    title: 'కుండలి జనన పట్టిక',
    generate: 'కుండలి సృష్టించు',
    name: 'పేరు',
    birthDate: 'జనన తేదీ',
    birthTime: 'జనన సమయం',
    birthPlace: 'జనన స్థలం',
    save: 'సేవ్ చేయి',
    downloadPDF: 'PDF డౌన్‌లోడ్',
    lagna: 'లగ్నం',
    moonSign: 'రాశి',
  },
  dasha: {
    title: 'వింశోత్తరి దశ',
    mahadasha: 'మహాదశ',
    antardasha: 'అంతర్దశ (భుక్తి)',
    pratyantardasha: 'ప్రత్యంతర్దశ',
    balanceAtBirth: 'జన్మ దశా శేషం',
    current: 'ప్రస్తుతం',
    beforeBirth: 'జననానికి ముందు',
    fromBirth: 'జననం నుండి',
    start: 'ప్రారంభం',
    end: 'ముగింపు',
    years: 'సంవత్సరాలు',
    months: 'నెలలు',
    days: 'రోజులు',
    yearLength: 'సంవత్సర ప్రమాణం',
    yearLengths: {
      julian: 'జూలియన్ సంవత్సరం (365.25 రోజులు)',
      gregorian: 'గ్రెగోరియన్ సంవత్సరం (365.2425 రోజులు)',
      sidereal: 'నక్షత్ర సంవత్సరం (365.2564 రోజులు)',
      savana: 'సావన సంవత్సరం (360 రోజులు)',
    },
  },
  matchmaking: {
    title: 'వివాహ సరిహద్దు',
    selectPerson1: 'వ్యక్తి 1 ఎంచుకోండి',
    selectPerson2: 'వ్యక్తి 2 ఎంచుకోండి',
    calculate: 'లెక్కించు',
    gunaScore: 'గుణ స్కోర్',
    compatibility: 'అనుకూలత',
    manglik: 'మంగళిక',
    compatible: 'అనుకూలం',
    notCompatible: 'అననుకూలం',
    downloadReport: 'రిపోర్ట్ డౌన్‌లోడ్',
  },
  auth: {
    login: 'లాగిన్',
    signup: 'సైన్ అప్',
    email: 'ఇమెయిల్',
    password: 'పాస్‌వర్డ్',
    fullName: 'పూర్తి పేరు',
    confirmPassword: 'పాస్‌వర్డ్ నిర్ధారించు',
    forgotPassword: 'పాస్‌వర్డ్ మర్చిపోయారా?',
    alreadyHaveAccount: 'ఇప్పటికే ఖాతా ఉందా?',
    dontHaveAccount: 'ఖాతా లేదా?',
    // Same text as AUTH_MESSAGES in src/lib/auth/messages.ts (tests/dasha/labels.test.ts checks they match).
    notConfigured: 'ఈ సర్వర్‌లో లాగిన్ ఇంకా సెటప్ చేయలేదు.',
    invalidCredentials: 'ఇమెయిల్ లేదా పాస్‌వర్డ్ తప్పు',
    tooManyAttempts: 'చాలా ఎక్కువ ప్రయత్నాలు. కొద్దిసేపటి తర్వాత మళ్ళీ ప్రయత్నించండి.',
    sessionExpired: 'సెషన్ ముగిసింది. దయచేసి మళ్ళీ లాగిన్ అవ్వండి.',
  },
  common: {
    loading: 'లోడ్ అవుతోంది...',
    error: 'దోషం',
    success: 'విజయం',
    save: 'సేవ్ చేయి',
    cancel: 'రద్దు చేయి',
    delete: 'డిలీట్',
    edit: 'సవరించు',
    view: 'చూడండి',
    close: 'మూసివేయి',
    submit: 'సమర్పించు',
    back: 'వెనక్కి',
    next: 'తరువాత',
    select: 'ఎంచుకోండి',
    search: 'శోధించు',
  },
  errors: {
    required: 'ఈ ఫీల్డ్ అవసరం',
    invalidEmail: 'చెల్లని ఇమెయిల్',
    passwordTooShort: 'పాస్‌వర్డ్ చాలా చిన్నది',
    passwordsDoNotMatch: 'పాస్‌వర్డ్‌లు సరిపోలడం లేదు',
    invalidDate: 'చెల్లని తేదీ',
    invalidTime: 'చెల్లని సమయం',
    apiError: 'API దోషం',
    networkError: 'నెట్‌వర్క్ దోషం',
  },
  astrology: {
    planets: {
      Sun: 'సూర్యుడు',
      Moon: 'చంద్రుడు',
      Mars: 'కుజుడు',
      Mercury: 'బుధుడు',
      Jupiter: 'గురువు',
      Venus: 'శుక్రుడు',
      Saturn: 'శని',
      Rahu: 'రాహు',
      Ketu: 'కేతు',
      Uranus: 'ఇంద్రుడు',
      Neptune: 'వరుణుడు',
      Pluto: 'యముడు',
    },
    rashis: {
      Mesha: 'మేషం',
      Vrishabha: 'వృషభం',
      Mithuna: 'మిథునం',
      Karka: 'కర్కాటకం',
      Simha: 'సింహం',
      Kanya: 'కన్య',
      Tula: 'తుల',
      Vrischika: 'వృశ్చికం',
      Dhanu: 'ధనుస్సు',
      Makara: 'మకరం',
      Kumbha: 'కుంభం',
      Meena: 'మీనం',
    },
    nakshatras: {
      Ashwini: 'అశ్వని',
      Bharani: 'భరణి',
      Krittika: 'కృత్తిక',
      Rohini: 'రోహిణి',
      Mrigashira: 'మృగశిర', // spelling emitted by vedic-math (src/lib/astro/names.ts)
      Mrigashirsha: 'మృగశిర', // alias (nakshatra-data.ts spelling)
      Ardra: 'ఆర్ద్ర',
      Punarvasu: 'పునర్వసు',
      Pushya: 'పుష్యమి',
      Ashlesha: 'ఆశ్లేష',
      Magha: 'మఖ',
      PurvaPhalguni: 'పుబ్బ',
      UttaraPhalguni: 'ఉత్తర',
      Hasta: 'హస్త',
      Chitra: 'చిత్త',
      Swati: 'స్వాతి',
      Vishakha: 'విశాఖ',
      Anuradha: 'అనూరాధ',
      Jyeshtha: 'జ్యేష్ఠ',
      Mula: 'మూల',
      PurvaAshadha: 'పూర్వాషాఢ',
      UttaraAshadha: 'ఉత్తరాషాఢ',
      Shravana: 'శ్రవణం',
      Dhanishta: 'ధనిష్ఠ',
      Shatabhisha: 'శతభిషం',
      PurvaBhadrapada: 'పూర్వాభాద్ర',
      UttaraBhadrapada: 'ఉత్తరాభాద్ర',
      Revati: 'రేవతి',
    },
    // Panchang element names (keys = English API names in src/lib/astro/names.ts). Spellings follow
    // common Telugu panchang usage; review notes in the M-b build report.
    pakshas: {
      Shukla: 'శుక్ల',
      Krishna: 'కృష్ణ',
    },
    tithis: {
      Pratipada: 'పాడ్యమి',
      Dwitiya: 'విదియ',
      Tritiya: 'తదియ',
      Chaturthi: 'చవితి',
      Panchami: 'పంచమి',
      Shashti: 'షష్ఠి',
      Saptami: 'సప్తమి',
      Ashtami: 'అష్టమి',
      Navami: 'నవమి',
      Dashami: 'దశమి',
      Ekadashi: 'ఏకాదశి',
      Dwadashi: 'ద్వాదశి',
      Trayodashi: 'త్రయోదశి',
      Chaturdashi: 'చతుర్దశి',
      Purnima: 'పౌర్ణమి',
      Amavasya: 'అమావాస్య',
    },
    yogas: {
      Vishkumbha: 'విష్కంభం',
      Priti: 'ప్రీతి',
      Ayushman: 'ఆయుష్మాన్',
      Saubhagya: 'సౌభాగ్యం',
      Shobhana: 'శోభనం',
      Atiganda: 'అతిగండం',
      Sukarma: 'సుకర్మ',
      Dhriti: 'ధృతి',
      Shula: 'శూలం',
      Ganda: 'గండం',
      Vriddhi: 'వృద్ధి',
      Dhruva: 'ధ్రువం',
      Vyaghata: 'వ్యాఘాతం',
      Harshana: 'హర్షణం',
      Vajra: 'వజ్రం',
      Siddhi: 'సిద్ధి',
      Vyatipata: 'వ్యతీపాతం',
      Variyan: 'వరీయాన్',
      Parigha: 'పరిఘం',
      Shiva: 'శివం',
      Siddha: 'సిద్ధం',
      Sadhya: 'సాధ్యం',
      Shubha: 'శుభం',
      Shukla: 'శుక్లం',
      Brahma: 'బ్రహ్మం',
      Indra: 'ఐంద్రం',
      Vaidhriti: 'వైధృతి',
    },
    karanas: {
      Bava: 'బవ',
      Balava: 'బాలవ',
      Kaulava: 'కౌలవ',
      Taitila: 'తైతుల',
      Gara: 'గరజి',
      Vanija: 'వణిజ',
      Vishti: 'విష్టి',
      Shakuni: 'శకుని',
      Chatushpada: 'చతుష్పాద',
      Naga: 'నాగవం',
      Kimstughna: 'కింస్తుఘ్నం',
    },
    varas: {
      Sunday: 'ఆదివారం',
      Monday: 'సోమవారం',
      Tuesday: 'మంగళవారం',
      Wednesday: 'బుధవారం',
      Thursday: 'గురువారం',
      Friday: 'శుక్రవారం',
      Saturday: 'శనివారం',
    },
  }
};

export type PanchangNameKind = 'tithi' | 'nakshatra' | 'yoga' | 'karana' | 'vara' | 'paksha';

function lookup(map: Readonly<Record<string, string>>, key: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined;
}

/**
 * Telugu name of a panchang element given its English API name; the English name is returned
 * unchanged when there is no translation. Tithis: 'Shukla Pratipada' -> 'శుక్ల పాడ్యమి',
 * 'Krishna Amavasya' -> 'అమావాస్య', 'Shukla Purnima' -> 'పౌర్ణమి'.
 */
export function translatePanchangName(kind: PanchangNameKind, english: string): string {
  const { astrology } = TELUGU_LABELS;
  switch (kind) {
    case 'nakshatra':
      return translateToTelugu(english);
    case 'yoga':
      return lookup(astrology.yogas, english) ?? english;
    case 'karana':
      return lookup(astrology.karanas, english) ?? english;
    case 'vara':
      return lookup(astrology.varas, english) ?? english;
    case 'paksha':
      return lookup(astrology.pakshas, english) ?? english;
    case 'tithi': {
      const [paksha, tithi] = english.split(' ');
      const pakshaTe = lookup(astrology.pakshas, paksha);
      const tithiTe = tithi ? lookup(astrology.tithis, tithi) : undefined;
      if (!pakshaTe || !tithiTe) return english;
      return tithi === 'Purnima' || tithi === 'Amavasya' ? tithiTe : `${pakshaTe} ${tithiTe}`;
    }
  }
}

export function translateToTelugu(text: string | null | undefined): string {
  if (!text) return '';

  // Direct cleanup of common suffixes (e.g., " (H1)")
  const cleanText = text.split('(')[0].trim();

  // Check in Planets
  const planet = Object.entries(TELUGU_LABELS.astrology.planets).find(([en]) =>
    cleanText.toLowerCase() === en.toLowerCase()
  );
  if (planet) return planet[1];

  // Check in Rashis
  const rashi = Object.entries(TELUGU_LABELS.astrology.rashis).find(([en]) =>
    cleanText.toLowerCase() === en.toLowerCase()
  );
  if (rashi) return rashi[1];

  // Check in Nakshatras
  const nakshatra = Object.entries(TELUGU_LABELS.astrology.nakshatras).find(([en]) =>
    cleanText.replace(/\s/g, '').toLowerCase() === en.toLowerCase()
  );
  if (nakshatra) return nakshatra[1];

  return text;
}
