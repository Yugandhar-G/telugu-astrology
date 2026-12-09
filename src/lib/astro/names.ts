/**
 * English names used in API output (panchang strings, kundali nakshatra names).
 * Telugu translations live in src/lib/constants/telugu-labels.ts.
 */

// 27 nakshatras, index 0 = Ashwini. API values; keep spellings stable (telugu-labels keys match them).
export const NAKSHATRAS: readonly string[] = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta',
  'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'
];

// 30 tithis, 0-14 Shukla Pratipada..Purnima, 15-29 Krishna Pratipada..Amavasya.
export const TITHIS: readonly string[] = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashti', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashti', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya'
];

// 27 yogas, index 0 = Vishkumbha.
export const YOGAS: readonly string[] = [
  'Vishkumbha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva',
  'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla',
  'Brahma', 'Indra', 'Vaidhriti'
];

// 7 movable karanas (Bava..Vishti) followed by the 4 fixed ones.
export const KARANAS: readonly string[] = [
  'Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti',
  'Shakuni', 'Chatushpada', 'Naga', 'Kimstughna'
];

// 12 chandramana (lunar) months, index 0 = Chaitra. English names (calendar module, tests).
export const MASAS: readonly string[] = [
  'Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada',
  'Ashvayuja', 'Kartika', 'Margashira', 'Pausha', 'Magha', 'Phalguna'
];

// Telugu names of the same 12 lunar months (API `masa` value), index 0 = Chaitra.
export const MASAS_TE: readonly string[] = [
  'చైత్రం', 'వైశాఖం', 'జ్యేష్ఠం', 'ఆషాఢం',
  'శ్రావణం', 'భాద్రపదం', 'ఆశ్వయుజం', 'కార్తీకం',
  'మార్గశిరం', 'పుష్యం', 'మాఘం', 'ఫాల్గుణం'
];

// Sidereal solar months (the Sun's rasi, API `teluguMasa` value), index 0 = Mesha.
export const SOLAR_MASAS_TE: readonly string[] = [
  'మేష మాసం', 'వృషభ మాసం', 'మిథున మాసం', 'కర్కాటక మాసం',
  'సింహ మాసం', 'కన్యా మాసం', 'తులా మాసం', 'వృశ్చిక మాసం',
  'ధనుస్సు మాసం', 'మకర మాసం', 'కుంభ మాసం', 'మీన మాసం'
];

// 60 samvatsaras (API `samvatsara` value), index 0 = Prabhava (the lunar year that began in 1987).
export const SAMVATSARAS_TE: readonly string[] = [
  'ప్రభవ', 'విభవ', 'శుక్ల', 'ప్రమోదూత', 'ప్రజోత్పత్తి',
  'ఆంగీరస', 'శ్రీముఖ', 'భావ', 'యువ', 'ధాతు',
  'ఈశ్వర', 'బహుధాన్య', 'ప్రమాధి', 'విక్రమ', 'వృష',
  'చిత్రభాను', 'స్వభాను', 'తారణ', 'పార్ధివ', 'వ్యయ',
  'సర్వజిత్', 'సర్వధారి', 'విరోధి', 'వికృతి', 'ఖర',
  'నందన', 'విజయ', 'జయ', 'మన్మథ', 'దుర్ముఖి',
  'హేవిళంబి', 'విళంబి', 'వికారి', 'శార్వరి', 'ప్లవ',
  'శుభకృత్', 'శోభకృత్', 'క్రోధి', 'విశ్వావసు', 'పరాభవ',
  'ప్లవంగ', 'కీలక', 'సౌమ్య', 'సాధారణ', 'విరోధికృత్',
  'పరీధావి', 'ప్రమాదీచ', 'ఆనంద', 'రాక్షస', 'నల',
  'పింగళ', 'కాళయుక్తి', 'సిద్ధార్థి', 'రౌద్రి', 'దుర్మతి',
  'దుందుభి', 'రుధిరోద్గారి', 'రక్తాక్షి', 'క్రోధన', 'అక్షయ'
];
