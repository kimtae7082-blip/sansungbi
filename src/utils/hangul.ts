const CHOSEONG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

const JUNGSEONG = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ',
  'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
];

const JONGSEONG = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ',
  'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

const COMPLEX_JONGSEONG: Record<string, string[]> = {
  'ㄳ': ['ㄱ', 'ㅅ'],
  'ㄵ': ['ㄴ', 'ㅈ'],
  'ㄶ': ['ㄴ', 'ㅎ'],
  'ㄺ': ['ㄹ', 'ㄱ'],
  'ㄻ': ['ㄹ', 'ㅁ'],
  'ㄼ': ['ㄹ', 'ㅂ'],
  'ㄽ': ['ㄹ', 'ㅅ'],
  'ㄾ': ['ㄹ', 'ㅌ'],
  'ㄿ': ['ㄹ', 'ㅍ'],
  'ㅀ': ['ㄹ', 'ㅎ'],
  'ㅄ': ['ㅂ', 'ㅅ'],
};

const COMPLEX_JUNGSEONG: Record<string, string[]> = {
  'ㅘ': ['ㅗ', 'ㅏ'],
  'ㅙ': ['ㅗ', 'ㅐ'],
  'ㅚ': ['ㅗ', 'ㅣ'],
  'ㅝ': ['ㅜ', 'ㅓ'],
  'ㅞ': ['ㅜ', 'ㅔ'],
  'ㅟ': ['ㅜ', 'ㅣ'],
  'ㅢ': ['ㅡ', 'ㅣ'],
};

export function decomposeHangulToJamo(text: string): string[] {
  const result: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const offset = code - 0xac00;
      const cho = Math.floor(offset / (21 * 28));
      const jung = Math.floor((offset % (21 * 28)) / 28);
      const jong = offset % 28;

      result.push(CHOSEONG[cho]);
      const jungChar = JUNGSEONG[jung];
      if (COMPLEX_JUNGSEONG[jungChar]) {
        result.push(...COMPLEX_JUNGSEONG[jungChar]);
      } else {
        result.push(jungChar);
      }

      if (jong > 0) {
        const jongChar = JONGSEONG[jong];
        if (COMPLEX_JONGSEONG[jongChar]) {
          result.push(...COMPLEX_JONGSEONG[jongChar]);
        } else {
          result.push(jongChar);
        }
      }
    } else {
      result.push(text[i]);
    }
  }
  return result;
}

/**
 * Returns how many leading characters in `target` are visibly matched by `input`
 * (including in-progress Hangul IME composition), plus whether `input` is a live prefix match.
 */
export function getHangulMatchInfo(target: string, rawInput: string): {
  isMatch: boolean;
  matchedCharCount: number;
} {
  const input = rawInput.trim();
  if (!input) {
    return { isMatch: false, matchedCharCount: 0 };
  }

  if (target.startsWith(input)) {
    return { isMatch: true, matchedCharCount: input.length };
  }

  const targetJamo = decomposeHangulToJamo(target);
  const inputJamo = decomposeHangulToJamo(input);

  if (inputJamo.length > targetJamo.length) {
    return { isMatch: false, matchedCharCount: 0 };
  }

  for (let i = 0; i < inputJamo.length; i++) {
    if (targetJamo[i] !== inputJamo[i]) {
      return { isMatch: false, matchedCharCount: 0 };
    }
  }

  // Count exact leading syllables that fully match
  let matchedChars = 0;
  for (let i = 0; i < Math.min(target.length, input.length); i++) {
    if (target[i] === input[i]) {
      matchedChars++;
    } else {
      break;
    }
  }

  return { isMatch: true, matchedCharCount: matchedChars };
}
