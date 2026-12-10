/**
 * Ashtakoota tara and varna koota.
 * Nakshatra indices 0-26 (0 = Ashwini), sign indices 0-11 (0 = Mesha).
 */

const TARA_BAD_REMAINDERS: ReadonlySet<number> = new Set([3, 5, 7]); // Vipat, Pratyari, Naidhana

/**
 * Tara points counted from nakshatra `from` to nakshatra `to` (inclusive count 1-27):
 * remainder of count / 9 (0 read as 9); 3, 5 and 7 are inauspicious (0 points), others 1.5.
 */
export function taraPoints(from: number, to: number): number {
  const count = ((to - from + 27) % 27) + 1;
  const remainder = count % 9 || 9;
  return TARA_BAD_REMAINDERS.has(remainder) ? 0 : 1.5;
}

/**
 * Tara koota of 3, counted both ways (bride to groom and groom to bride). The result is 1.5 or 3;
 * 0 cannot occur with the 3/5/7 rule: for different nakshatras the two counts sum to 29 (= 2 mod 9),
 * so a bad remainder 3/5/7 one way pairs with 8/6/4 the other way (same nakshatra: 1 and 1).
 * Checked over all 729 pairs: 486 give 1.5, 243 give 3. Do not "fix" this to produce 0.
 */
export function taraScore(brideNakshatra: number, groomNakshatra: number): number {
  return taraPoints(brideNakshatra, groomNakshatra) + taraPoints(groomNakshatra, brideNakshatra);
}

// Varna by Moon sign: water signs Brahmin (0), fire Kshatriya (1), earth Vaishya (2), air Shudra (3).
const SIGN_VARNA: readonly number[] = Object.freeze([1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0]);

/** Varna of a Moon sign, 0 = Brahmin (highest) ... 3 = Shudra. */
export function varnaOfSign(sign: number): number {
  return SIGN_VARNA[((sign % 12) + 12) % 12];
}

/** Varna koota, 1 of 1 when the groom's varna ranks equal to or above the bride's, else 0. */
export function varnaScore(brideSign: number, groomSign: number): number {
  return varnaOfSign(groomSign) <= varnaOfSign(brideSign) ? 1 : 0;
}
