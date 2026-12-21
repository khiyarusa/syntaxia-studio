/** Pure deterministic helpers for the Stage 08 standard-library packs. */

export class StdlibError extends Error {
  code: string;
  en: string;
  fa: string;
  constructor(code: string, en: string, fa: string) {
    super(en);
    this.code = code;
    this.en = en;
    this.fa = fa;
  }
}

export function roundHalfAway(value: number): number {
  if (value === 0) return 0;
  const sign = value < 0 ? -1 : 1;
  return sign * Math.floor(Math.abs(value) + 0.5);
}

export function base64EncodeText(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function base64DecodeText(text: string): string {
  const compact = text.replace(/\s+/g, '');
  if (compact.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(compact)) {
    throw new StdlibError(
      'E6024',
      'base64Decode needs valid Base64 text.',
      'base64Decode به متن Base64 معتبر نیاز دارد.',
    );
  }
  try {
    const binary = atob(compact);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new StdlibError(
      'E6024',
      'base64Decode needs valid UTF-8 Base64 text.',
      'base64Decode به متن Base64 معتبر با کدگذاری UTF-8 نیاز دارد.',
    );
  }
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

export function sha256Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLength = bytes.length * 8;
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const data = new Uint8Array(paddedLength);
  data.set(bytes);
  data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000), false);
  view.setUint32(paddedLength - 4, bitLength >>> 0, false);
  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = hash;
    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr(e!, 6) ^ rotr(e!, 11) ^ rotr(e!, 25);
      const ch = (e! & f!) ^ (~e! & g!);
      const t1 = (h! + s1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const s0 = rotr(a!, 2) ^ rotr(a!, 13) ^ rotr(a!, 22);
      const maj = (a! & b!) ^ (a! & c!) ^ (b! & c!);
      const t2 = (s0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d! + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    const next = [a!, b!, c!, d!, e!, f!, g!, h!];
    for (let i = 0; i < 8; i += 1) hash[i] = (hash[i]! + next[i]!) >>> 0;
  }
  return Array.from(hash)
    .map((word) => word.toString(16).padStart(8, '0'))
    .join('');
}

function isLeapGregorian(gy: number): boolean {
  return (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
}

function daysInGregorianMonth(gy: number, gm: number): number {
  if (gm === 2) return isLeapGregorian(gy) ? 29 : 28;
  return [4, 6, 9, 11].includes(gm) ? 30 : 31;
}

function gregorianToJalaliUnchecked(gy: number, gm: number, gd: number): [number, number, number] {
  const gDays = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    gDays[gm - 1]!;
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  if (days < 186) return [jy, 1 + Math.floor(days / 31), 1 + (days % 31)];
  return [jy, 7 + Math.floor((days - 186) / 30), 1 + ((days - 186) % 30)];
}

function jalaliToGregorianUnchecked(jy: number, jm: number, jd: number): [number, number, number] {
  const jy2 = jy + 1595;
  let days =
    -355668 +
    365 * jy2 +
    Math.floor(jy2 / 33) * 8 +
    Math.floor(((jy2 % 33) + 3) / 4) +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    days -= 1;
    gy += 100 * Math.floor(days / 36524);
    days %= 36524;
    if (days >= 365) days += 1;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const monthLengths = [0, 31, isLeapGregorian(gy) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 1;
  while (gm <= 12 && gd > monthLengths[gm]!) {
    gd -= monthLengths[gm]!;
    gm += 1;
  }
  return [gy, gm, gd];
}

function dateError(en: string, fa: string): StdlibError {
  return new StdlibError('E6025', en, fa);
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function toJalaliText(gy: number, gm: number, gd: number): string {
  if (
    !Number.isInteger(gy) ||
    !Number.isInteger(gm) ||
    !Number.isInteger(gd) ||
    gy < 1 ||
    gy > 9999 ||
    gm < 1 ||
    gm > 12 ||
    gd < 1 ||
    gd > daysInGregorianMonth(gy, gm)
  ) {
    throw dateError(
      'toJalali needs a real Gregorian date (year 1–9999, month 1–12, valid day).',
      'toJalali به یک تاریخ میلادی واقعی نیاز دارد (سال ۱ تا ۹۹۹۹، ماه ۱ تا ۱۲، روز معتبر).',
    );
  }
  const [jy, jm, jd] = gregorianToJalaliUnchecked(gy, gm, gd);
  return `${jy}/${pad2(jm)}/${pad2(jd)}`;
}

export function toGregorianText(jy: number, jm: number, jd: number): string {
  const maxDay = jm <= 6 ? 31 : jm <= 11 ? 30 : isJalaliLeapNumber(jy) ? 30 : 29;
  if (
    !Number.isInteger(jy) ||
    !Number.isInteger(jm) ||
    !Number.isInteger(jd) ||
    jy < 1 ||
    jy > 9999 ||
    jm < 1 ||
    jm > 12 ||
    jd < 1 ||
    jd > maxDay
  ) {
    throw dateError(
      'toGregorian needs a real Jalali date (year 1–9999, month 1–12, valid day).',
      'toGregorian به یک تاریخ جلالی واقعی نیاز دارد (سال ۱ تا ۹۹۹۹، ماه ۱ تا ۱۲، روز معتبر).',
    );
  }
  const [gy, gm, gd] = jalaliToGregorianUnchecked(jy, jm, jd);
  return `${gy}/${pad2(gm)}/${pad2(gd)}`;
}

function isJalaliLeapNumber(jy: number): boolean {
  if (!Number.isInteger(jy) || jy < 1 || jy > 9999) return false;
  const [gy, gm, gd] = jalaliToGregorianUnchecked(jy, 12, 30);
  const back = gregorianToJalaliUnchecked(gy, gm, gd);
  return back[0] === jy && back[1] === 12 && back[2] === 30;
}

export function isJalaliLeap(jy: number): boolean {
  if (!Number.isInteger(jy) || jy < 1 || jy > 9999) {
    throw dateError(
      'isJalaliLeap needs a Jalali year between 1 and 9999.',
      'isJalaliLeap به سال جلالی بین ۱ تا ۹۹۹۹ نیاز دارد.',
    );
  }
  return isJalaliLeapNumber(jy);
}
