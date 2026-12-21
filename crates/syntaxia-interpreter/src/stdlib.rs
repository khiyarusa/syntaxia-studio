//! Pure deterministic helpers backing the Stage 08 standard-library packs.

#[derive(Debug)]
pub struct StdError {
    pub code: &'static str,
    pub en: String,
    pub fa: String,
}

fn date_error(en: &str, fa: &str) -> StdError {
    StdError {
        code: "E6025",
        en: en.to_string(),
        fa: fa.to_string(),
    }
}

pub fn round_half_away(value: f64) -> f64 {
    if value == 0.0 {
        0.0
    } else {
        value.signum() * (value.abs() + 0.5).floor()
    }
}

pub fn base64_encode_text(text: &str) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let bytes = text.as_bytes();
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let combined = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((combined >> 18) & 63) as usize] as char);
        out.push(TABLE[((combined >> 12) & 63) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((combined >> 6) & 63) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(combined & 63) as usize] as char
        } else {
            '='
        });
    }
    out
}

pub fn base64_decode_text(text: &str) -> Result<String, StdError> {
    let compact: String = text.chars().filter(|ch| !ch.is_whitespace()).collect();
    let invalid = || StdError {
        code: "E6024",
        en: "base64Decode needs valid Base64 text.".to_string(),
        fa: "base64Decode به متن Base64 معتبر نیاز دارد.".to_string(),
    };
    if !compact.len().is_multiple_of(4) {
        return Err(invalid());
    }
    let bytes = compact.as_bytes();
    if bytes
        .iter()
        .any(|b| !matches!(b, b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'+' | b'/' | b'='))
    {
        return Err(invalid());
    }
    let value = |b: u8| -> u32 {
        match b {
            b'A'..=b'Z' => (b - b'A') as u32,
            b'a'..=b'z' => (b - b'a' + 26) as u32,
            b'0'..=b'9' => (b - b'0' + 52) as u32,
            b'+' => 62,
            _ => 63,
        }
    };
    let mut out = Vec::new();
    for chunk in bytes.chunks(4) {
        if chunk.len() != 4 {
            return Err(invalid());
        }
        let pad = chunk.iter().filter(|b| **b == b'=').count();
        if pad > 2 || (pad > 0 && chunk[..4 - pad].contains(&b'=')) {
            return Err(invalid());
        }
        let combined = (value(chunk[0]) << 18)
            | (value(chunk[1]) << 12)
            | (value(if chunk[2] == b'=' { b'A' } else { chunk[2] }) << 6)
            | value(if chunk[3] == b'=' { b'A' } else { chunk[3] });
        out.push(((combined >> 16) & 255) as u8);
        if chunk[2] != b'=' {
            out.push(((combined >> 8) & 255) as u8);
        }
        if chunk[3] != b'=' {
            out.push((combined & 255) as u8);
        }
    }
    String::from_utf8(out).map_err(|_| StdError {
        code: "E6024",
        en: "base64Decode needs valid UTF-8 Base64 text.".to_string(),
        fa: "base64Decode به متن Base64 معتبر با کدگذاری UTF-8 نیاز دارد.".to_string(),
    })
}

const SHA256_K: [u32; 64] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

pub fn sha256_hex(text: &str) -> String {
    let bytes = text.as_bytes();
    let bit_length = (bytes.len() as u64) * 8;
    let mut data = bytes.to_vec();
    data.push(0x80);
    while data.len() % 64 != 56 {
        data.push(0);
    }
    data.extend_from_slice(&bit_length.to_be_bytes());
    let mut hash: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
        0x5be0cd19,
    ];
    let mut w = [0u32; 64];
    for chunk in data.chunks(64) {
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut h] = hash;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ (!e & g);
            let t1 = h
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(SHA256_K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let t2 = s0.wrapping_add(maj);
            h = g;
            g = f;
            f = e;
            e = d.wrapping_add(t1);
            d = c;
            c = b;
            b = a;
            a = t1.wrapping_add(t2);
        }
        let additions = [a, b, c, d, e, f, g, h];
        for (slot, add) in hash.iter_mut().zip(additions) {
            *slot = slot.wrapping_add(add);
        }
    }
    hash.iter().map(|word| format!("{word:08x}")).collect()
}

fn is_leap_gregorian(gy: i64) -> bool {
    (gy % 4 == 0 && gy % 100 != 0) || gy % 400 == 0
}

fn days_in_gregorian_month(gy: i64, gm: i64) -> i64 {
    match gm {
        2 => {
            if is_leap_gregorian(gy) {
                29
            } else {
                28
            }
        }
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

fn gregorian_to_jalali_unchecked(gy: i64, gm: i64, gd: i64) -> (i64, i64, i64) {
    let g_days: [i64; 12] = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    let gy2 = if gm > 2 { gy + 1 } else { gy };
    let mut days = 355666 + 365 * gy + (gy2 + 3).div_euclid(4) - (gy2 + 99).div_euclid(100)
        + (gy2 + 399).div_euclid(400)
        + gd
        + g_days[(gm - 1) as usize];
    let mut jy = -1595 + 33 * days.div_euclid(12053);
    days = days.rem_euclid(12053);
    jy += 4 * days.div_euclid(1461);
    days = days.rem_euclid(1461);
    if days > 365 {
        jy += (days - 1).div_euclid(365);
        days = (days - 1).rem_euclid(365);
    }
    if days < 186 {
        (jy, 1 + days.div_euclid(31), 1 + days.rem_euclid(31))
    } else {
        (
            jy,
            7 + (days - 186).div_euclid(30),
            1 + (days - 186).rem_euclid(30),
        )
    }
}

fn jalali_to_gregorian_unchecked(jy: i64, jm: i64, jd: i64) -> (i64, i64, i64) {
    let jy2 = jy + 1595;
    let mut days = -355668
        + 365 * jy2
        + (jy2.div_euclid(33)) * 8
        + ((jy2.rem_euclid(33)) + 3).div_euclid(4)
        + jd
        + if jm < 7 {
            (jm - 1) * 31
        } else {
            (jm - 7) * 30 + 186
        };
    let mut gy = 400 * days.div_euclid(146097);
    days = days.rem_euclid(146097);
    if days > 36524 {
        days -= 1;
        gy += 100 * days.div_euclid(36524);
        days = days.rem_euclid(36524);
        if days >= 365 {
            days += 1;
        }
    }
    gy += 4 * days.div_euclid(1461);
    days = days.rem_euclid(1461);
    if days > 365 {
        gy += (days - 1).div_euclid(365);
        days = (days - 1).rem_euclid(365);
    }
    let mut gd = days + 1;
    let mut month_lengths = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if is_leap_gregorian(gy) {
        month_lengths[2] = 29;
    }
    let mut gm = 1;
    while gm <= 12 && gd > month_lengths[gm as usize] {
        gd -= month_lengths[gm as usize];
        gm += 1;
    }
    (gy, gm, gd)
}

fn is_jalali_leap_number(jy: i64) -> bool {
    if !(1..=9999).contains(&jy) {
        return false;
    }
    let (gy, gm, gd) = jalali_to_gregorian_unchecked(jy, 12, 30);
    gregorian_to_jalali_unchecked(gy, gm, gd) == (jy, 12, 30)
}

pub fn to_jalali_text(gy: i64, gm: i64, gd: i64) -> Result<String, StdError> {
    if !(1..=9999).contains(&gy)
        || !(1..=12).contains(&gm)
        || gd < 1
        || gd > days_in_gregorian_month(gy, gm)
    {
        return Err(date_error(
            "toJalali needs a real Gregorian date (year 1–9999, month 1–12, valid day).",
            "toJalali به یک تاریخ میلادی واقعی نیاز دارد (سال ۱ تا ۹۹۹۹، ماه ۱ تا ۱۲، روز معتبر).",
        ));
    }
    let (jy, jm, jd) = gregorian_to_jalali_unchecked(gy, gm, gd);
    Ok(format!("{jy}/{jm:02}/{jd:02}"))
}

pub fn to_gregorian_text(jy: i64, jm: i64, jd: i64) -> Result<String, StdError> {
    if !(1..=12).contains(&jm) {
        return Err(date_error(
            "toGregorian needs a real Jalali date (year 1–9999, month 1–12, valid day).",
            "toGregorian به یک تاریخ جلالی واقعی نیاز دارد (سال ۱ تا ۹۹۹۹، ماه ۱ تا ۱۲، روز معتبر).",
        ));
    }
    let max_day = if jm <= 6 {
        31
    } else if jm <= 11 || is_jalali_leap_number(jy) {
        30
    } else {
        29
    };
    if !(1..=9999).contains(&jy) || jd < 1 || jd > max_day {
        return Err(date_error(
            "toGregorian needs a real Jalali date (year 1–9999, month 1–12, valid day).",
            "toGregorian به یک تاریخ جلالی واقعی نیاز دارد (سال ۱ تا ۹۹۹۹، ماه ۱ تا ۱۲، روز معتبر).",
        ));
    }
    let (gy, gm, gd) = jalali_to_gregorian_unchecked(jy, jm, jd);
    Ok(format!("{gy}/{gm:02}/{gd:02}"))
}

pub fn is_jalali_leap(jy: i64) -> Result<bool, StdError> {
    if !(1..=9999).contains(&jy) {
        return Err(date_error(
            "isJalaliLeap needs a Jalali year between 1 and 9999.",
            "isJalaliLeap به سال جلالی بین ۱ تا ۹۹۹۹ نیاز دارد.",
        ));
    }
    Ok(is_jalali_leap_number(jy))
}
