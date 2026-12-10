
import * as Astronomy from 'astronomy-engine';
import { normalizeDegrees as normalize } from './astro/angles';
import { lahiriAyanamsaTrue } from './astro/ayanamsa';
import { taraScore, varnaScore } from './astro/matchmaking';
import { meanNodeLongitude, trueNodeLongitude } from './astro/node';
import { NAKSHATRAS } from './astro/names';
import { tropicalLongitude } from './astro/positions';

export interface Location {
    latitude: number;
    longitude: number;
    timezone?: string;
}

export type NodeType = 'true' | 'mean';

const DEG = Math.PI / 180;

const SIGNS = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrischika", "Dhanu", "Makara", "Kumbha", "Meena"];
const SIGN_CODES = ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"];
const SIGN_LORDS = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];

const NAKSHATRA_LORDS = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];

// ======================== CORE HELPERS ========================

/**
 * True obliquity of the ecliptic (mean + nutation correction).
 */
function getTrueObliquity(T: number): number {
    const meanObl = 23.4392911 - (46.8150 * T + 0.00059 * T * T - 0.001813 * T * T * T) / 3600;

    const omega = (125.04452 - 1934.136261 * T) * DEG;
    const L = (280.4665 + 36000.7698 * T) * DEG;
    const Lp = (218.3165 + 481267.8813 * T) * DEG;

    const nutationObl = (9.20 * Math.cos(omega) + 0.57 * Math.cos(2 * L)
                         + 0.10 * Math.cos(2 * Lp) - 0.09 * Math.cos(2 * omega)) / 3600;

    return meanObl + nutationObl;
}

function getRasi(lon: number): { sign: string; signCode: string; lord: string } {
    const index = Math.floor(normalize(lon) / 30);
    return { sign: SIGNS[index], signCode: SIGN_CODES[index], lord: SIGN_LORDS[index] };
}

function getNakshatra(lon: number): { name: string; lord: string; padam: number } {
    const span = 360 / 27;
    const normLon = normalize(lon);
    const index = Math.floor(normLon / span);
    const remainder = normLon % span;
    const padam = Math.floor(remainder / (span / 4)) + 1;

    return { name: NAKSHATRAS[index], lord: NAKSHATRA_LORDS[index % 9], padam };
}

// ======================== PANCHANG ========================

// Sunrise-based panchang with end times, amanta masa and Ugadi samvatsara: see astro/panchang.ts.
export { calculatePanchang } from './astro/panchang';
export type { PanchangPlace, PanchangResult } from './astro/panchang';

// ======================== KUNDALI ========================

export function calculateKundali(date: Date, location: Location, nodeType: NodeType = 'true') {
    const time = Astronomy.MakeTime(date);
    // True (nutation-included) Lahiri ayanamsa: every longitude below is true-of-date.
    const ayanamsa = lahiriAyanamsaTrue(time);
    const T = time.ut / 36525.0;

    const bodies = [
        { name: "Sun", id: Astronomy.Body.Sun },
        { name: "Moon", id: Astronomy.Body.Moon },
        { name: "Mars", id: Astronomy.Body.Mars },
        { name: "Mercury", id: Astronomy.Body.Mercury },
        { name: "Jupiter", id: Astronomy.Body.Jupiter },
        { name: "Venus", id: Astronomy.Body.Venus },
        { name: "Saturn", id: Astronomy.Body.Saturn },
    ];

    const planets = bodies.map(b => {
        const lonTropical = tropicalLongitude(b.id, time);
        const lonSidereal = normalize(lonTropical - ayanamsa);
        const rasi = getRasi(lonSidereal);
        const nakshatra = getNakshatra(lonSidereal);

        return {
            name: b.name,
            longitude: lonSidereal,
            sign: rasi.sign,
            signCode: rasi.signCode,
            nakshatra,
            house: 0,
        };
    });

    // Lagna (Ascendant) using true obliquity
    const gmst = Astronomy.SiderealTime(time);
    const lmst = gmst + (location.longitude / 15.0);
    const trueObl = getTrueObliquity(T);
    const oblRad = trueObl * DEG;
    const latRad = location.latitude * DEG;
    const ramcRad = normalize(lmst * 15) * DEG;

    // Meeus Ch.14: Asc = atan2(cos(RAMC), -(sin(RAMC)*cos(ε) + tan(φ)*sin(ε)))
    const ascRad = Math.atan2(
        Math.cos(ramcRad),
        -(Math.sin(ramcRad) * Math.cos(oblRad) + Math.tan(latRad) * Math.sin(oblRad))
    );
    const ascTropical = normalize(ascRad / DEG);
    const ascSidereal = normalize(ascTropical - ayanamsa);
    const lagnaRasi = getRasi(ascSidereal);

    const lagna = {
        name: "Lagna",
        longitude: ascSidereal,
        sign: lagnaRasi.sign,
        signCode: lagnaRasi.signCode,
        nakshatra: getNakshatra(ascSidereal),
    };

    // Rahu/Ketu (user-selectable True or Mean node)
    const nodeTropical = nodeType === 'true' ? trueNodeLongitude(time) : meanNodeLongitude(time);
    const rahuPos = normalize(nodeTropical - ayanamsa);
    const ketuPos = normalize(rahuPos + 180);

    const rahu = {
        name: "Rahu",
        longitude: rahuPos,
        sign: getRasi(rahuPos).sign,
        signCode: getRasi(rahuPos).signCode,
        nakshatra: getNakshatra(rahuPos),
    };

    const ketu = {
        name: "Ketu",
        longitude: ketuPos,
        sign: getRasi(ketuPos).sign,
        signCode: getRasi(ketuPos).signCode,
        nakshatra: getNakshatra(ketuPos),
    };

    // Houses (Whole Sign)
    const lagnaSignIndex = Math.floor(lagna.longitude / 30);

    const assignHouse = (lon: number) => {
        const signIdx = Math.floor(lon / 30);
        let h = signIdx - lagnaSignIndex + 1;
        if (h <= 0) h += 12;
        return h;
    };

    planets.forEach(p => { p.house = assignHouse(p.longitude); });
    const rahuHouse = assignHouse(rahu.longitude);
    const ketuHouse = assignHouse(ketu.longitude);

    // Manglik Dosha: Mars in houses 1, 2, 4, 7, 8, or 12
    const mars = planets.find(p => p.name === "Mars");
    const manglikHouses = [1, 2, 4, 7, 8, 12];
    const isManglik = mars ? manglikHouses.includes(mars.house) : false;

    return {
        planets: [
            ...planets,
            { ...rahu, house: rahuHouse },
            { ...ketu, house: ketuHouse },
        ],
        houses: Array.from({ length: 12 }, (_, i) => {
            const signIdx = (lagnaSignIndex + i) % 12;
            return {
                number: i + 1,
                sign: SIGNS[signIdx],
                lord: SIGN_LORDS[signIdx],
            };
        }),
        lagna: lagnaRasi.sign,
        lagnaLord: lagnaRasi.lord,
        moonSign: planets.find(p => p.name === "Moon")?.sign || "",
        sunSign: planets.find(p => p.name === "Sun")?.sign || "",
        isManglik,
        nodeType,
    };
}

// ======================== ASHTA KOOTA MATCHMAKING ========================

// Vashya: 0=Chatushpada, 1=Manava, 2=Jalachara, 3=Vanachara, 4=Keeta
const SIGN_VASHYA = [3, 0, 1, 2, 3, 1, 1, 4, 0, 0, 1, 2];

// Yoni animal for each nakshatra
const NAKSHATRA_YONI = [
    0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1
];

const YONI_MATRIX: number[][] = [
    [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 2],
    [2, 4, 2, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
    [2, 2, 4, 2, 2, 2, 1, 3, 2, 2, 2, 0, 3, 2],
    [3, 3, 2, 4, 2, 2, 0, 2, 2, 2, 2, 2, 1, 2],
    [2, 2, 2, 2, 4, 1, 2, 3, 2, 2, 0, 2, 2, 2],
    [2, 2, 2, 2, 1, 4, 0, 2, 2, 2, 2, 2, 2, 2],
    [2, 2, 1, 0, 2, 0, 4, 2, 2, 2, 2, 2, 2, 2],
    [1, 2, 3, 2, 3, 2, 2, 4, 3, 0, 2, 2, 2, 2],
    [0, 3, 2, 2, 2, 2, 2, 3, 4, 2, 2, 2, 2, 1],
    [1, 1, 2, 2, 2, 2, 2, 0, 2, 4, 1, 2, 2, 2],
    [3, 2, 2, 2, 0, 2, 2, 2, 2, 1, 4, 2, 2, 2],
    [3, 3, 0, 2, 2, 2, 2, 2, 2, 2, 2, 4, 2, 2],
    [2, 2, 3, 1, 2, 2, 2, 2, 2, 2, 2, 2, 4, 2],
    [2, 0, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 4],
];

// Gana: 0=Deva, 1=Manushya, 2=Rakshasa
const NAKSHATRA_GANA = [
    0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0
];

const GANA_MATRIX: number[][] = [
    [6, 5, 1],
    [5, 6, 0],
    [1, 0, 6],
];

// Nadi: 0=Aadi(Vata), 1=Madhya(Pitta), 2=Antya(Kapha)
const NAKSHATRA_NADI = [
    0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2
];

// Sign lord index: 0=Mars, 1=Venus, 2=Mercury, 3=Moon, 4=Sun, 5=Jupiter, 6=Saturn
const SIGN_LORD_INDEX = [0, 1, 2, 3, 4, 2, 1, 0, 5, 6, 6, 5];

// Graha Maitri: 5=friend, 3=neutral, 0=enemy
const GRAHA_MAITRI_MATRIX: number[][] = [
    [5, 3, 3, 5, 5, 5, 0],
    [0, 5, 5, 3, 0, 3, 5],
    [3, 5, 5, 3, 5, 3, 5],
    [3, 3, 0, 5, 5, 5, 3],
    [5, 0, 3, 5, 5, 5, 0],
    [5, 0, 3, 5, 5, 5, 0],
    [0, 5, 5, 0, 0, 3, 5],
];

// Bhakoot bad pairs (6-8 and 2-12 relationships)
const BHAKOOT_BAD_PAIRS = [
    [0, 5], [1, 6], [2, 7], [3, 8], [4, 9], [5, 10],
    [0, 11], [1, 0], [2, 1], [3, 2], [4, 3], [5, 4],
];

export interface MatchmakingResult {
    varna: { score: number; maxScore: number; description: string };
    vashya: { score: number; maxScore: number; description: string };
    tara: { score: number; maxScore: number; description: string };
    yoni: { score: number; maxScore: number; description: string };
    grahaMaitri: { score: number; maxScore: number; description: string };
    gana: { score: number; maxScore: number; description: string };
    bhakoot: { score: number; maxScore: number; description: string };
    nadi: { score: number; maxScore: number; description: string };
    totalScore: number;
    maxScore: number;
    compatibility: number;
    recommendation: string;
}

function calculateVashya(brideSign: number, groomSign: number): number {
    const bv = SIGN_VASHYA[brideSign];
    const gv = SIGN_VASHYA[groomSign];
    if (bv === gv) return 2;
    if (bv === 1 || gv === 1) return 1;
    if ((bv === 0 && gv === 3) || (bv === 3 && gv === 0)) return 1;
    return 0;
}

function calculateYoni(brideNak: number, groomNak: number): number {
    return YONI_MATRIX[NAKSHATRA_YONI[brideNak]][NAKSHATRA_YONI[groomNak]];
}

function calculateGrahaMaitri(brideSign: number, groomSign: number): number {
    return GRAHA_MAITRI_MATRIX[SIGN_LORD_INDEX[brideSign]][SIGN_LORD_INDEX[groomSign]];
}

function calculateGana(brideNak: number, groomNak: number): number {
    return GANA_MATRIX[NAKSHATRA_GANA[brideNak]][NAKSHATRA_GANA[groomNak]];
}

function calculateBhakoot(brideSign: number, groomSign: number): number {
    for (const pair of BHAKOOT_BAD_PAIRS) {
        if ((brideSign === pair[0] && groomSign === pair[1]) ||
            (brideSign === pair[1] && groomSign === pair[0])) {
            return 0;
        }
    }
    return 7;
}

function calculateNadi(brideNak: number, groomNak: number): number {
    return NAKSHATRA_NADI[brideNak] === NAKSHATRA_NADI[groomNak] ? 0 : 8;
}

export function calculateMatchmaking(
    person1MoonLongitude: number,
    person2MoonLongitude: number
): MatchmakingResult {
    const span = 360 / 27;
    const bride_nak = Math.floor(normalize(person1MoonLongitude) / span);
    const groom_nak = Math.floor(normalize(person2MoonLongitude) / span);
    const bride_sign = Math.floor(normalize(person1MoonLongitude) / 30);
    const groom_sign = Math.floor(normalize(person2MoonLongitude) / 30);

    const scores = {
        varna: varnaScore(bride_sign, groom_sign),
        vashya: calculateVashya(bride_sign, groom_sign),
        tara: taraScore(bride_nak, groom_nak),
        yoni: calculateYoni(bride_nak, groom_nak),
        grahaMaitri: calculateGrahaMaitri(bride_sign, groom_sign),
        gana: calculateGana(bride_nak, groom_nak),
        bhakoot: calculateBhakoot(bride_sign, groom_sign),
        nadi: calculateNadi(bride_nak, groom_nak),
    };

    const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
    const maxScore = 36;
    const compatibility = Math.round((totalScore / maxScore) * 100);

    let recommendation = "";
    if (totalScore >= 28) recommendation = "Excellent match - highly recommended";
    else if (totalScore >= 21) recommendation = "Good match - recommended with minor considerations";
    else if (totalScore >= 18) recommendation = "Average match - proceed with caution";
    else if (totalScore >= 14) recommendation = "Below average - not recommended without remedies";
    else recommendation = "Poor match - not recommended";

    return {
        varna: { score: scores.varna, maxScore: 1, description: "Spiritual/Work compatibility" },
        vashya: { score: scores.vashya, maxScore: 2, description: "Mutual attraction and control" },
        tara: { score: scores.tara, maxScore: 3, description: "Birth star compatibility" },
        yoni: { score: scores.yoni, maxScore: 4, description: "Physical and sexual compatibility" },
        grahaMaitri: { score: scores.grahaMaitri, maxScore: 5, description: "Mental and intellectual compatibility" },
        gana: { score: scores.gana, maxScore: 6, description: "Temperament compatibility" },
        bhakoot: { score: scores.bhakoot, maxScore: 7, description: "Health, wealth and family" },
        nadi: { score: scores.nadi, maxScore: 8, description: "Health and genetic compatibility" },
        totalScore,
        maxScore,
        compatibility,
        recommendation,
    };
}
