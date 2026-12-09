export type SutraId = 'nikhilam' | 'urdhva' | 'ekadhikena' | 'digital_root';

export interface SutraMeta {
  id: SutraId;
  name: string;
  shortName: string;
  ruleSummary: string;
  example: string;
}

export interface MathProblem {
  sutra: SutraId;
  display: string;
  answer: number;
  topNumber?: number;
  bottomNumber?: number;
  operator?: '−' | '×';
  isPromptText?: boolean;
}

export const SUTRAS: SutraMeta[] = [
  {
    id: 'nikhilam',
    name: 'All from 9 and the Last from 10',
    shortName: 'All from 9, Last 10',
    ruleSummary:
      'Subtract every digit from 9 and the last non-zero digit from 10. For multiples like 5000 − 347, reduce the leading digit by 1 first (4), then apply 9 − 3 = 6, 9 − 4 = 5, 10 − 7 = 3 → 4653.',
    example: '1000 − 347 → (9−3)(9−4)(10−7) = 653',
  },
  {
    id: 'urdhva',
    name: 'Vertically and Crosswise',
    shortName: 'Vertically & Crosswise',
    ruleSummary:
      'Multiply digits column-by-column using vertical products for outer digits and cross-products for inner digits, carrying tens from right to left.',
    example: '23 × 41 → (2×4) | (2×1 + 3×4) | (3×1) = 943',
  },
  {
    id: 'ekadhikena',
    name: 'Ekadhikena Purvena',
    shortName: 'Ekadhikena Purvena',
    ruleSummary:
      'When tens/leading digits match and ones digits sum to 10: multiply the leading part by (leading + 1), then append the two-digit product of the ones digits.',
    example: '34 × 36 → (3 × 4) | (4 × 6) = 1224',
  },
  {
    id: 'digital_root',
    name: 'Digital Root (mod 9)',
    shortName: 'Digital Root (mod 9)',
    ruleSummary:
      'Sum all digits repeatedly until a single digit (1–9) remains, or cast out any digits and pairs that add up to 9.',
    example: 'Digital root of 482913 → 4+8+2+1+3 = 18 → 9',
  },
];

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const NIKHILAM_BASES = [1000, 2000, 5000, 6000, 10000] as const;

export function generateProblem(sutra: SutraId): MathProblem {
  switch (sutra) {
    case 'nikhilam': {
      const base = NIKHILAM_BASES[randomInt(0, NIKHILAM_BASES.length - 1)];
      const subtrahend = randomInt(100, base - 1);
      return {
        sutra,
        display: `${base} − ${subtrahend}`,
        topNumber: base,
        bottomNumber: subtrahend,
        operator: '−',
        answer: base - subtrahend,
      };
    }

    case 'urdhva': {
      const isThreeDigit = Math.random() < 0.5;
      const min = isThreeDigit ? 100 : 10;
      const max = isThreeDigit ? 999 : 99;
      const multiplicand = randomInt(min, max);
      const multiplier = randomInt(min, max);
      return {
        sutra,
        display: `${multiplicand} × ${multiplier}`,
        topNumber: multiplicand,
        bottomNumber: multiplier,
        operator: '×',
        answer: multiplicand * multiplier,
      };
    }

    case 'ekadhikena': {
      const isThreeDigit = Math.random() < 0.5;
      const left = isThreeDigit ? randomInt(10, 99) : randomInt(1, 9);
      const ones1 = randomInt(1, 9);
      const ones2 = 10 - ones1;
      const num1 = left * 10 + ones1;
      const num2 = left * 10 + ones2;
      return {
        sutra,
        display: `${num1} × ${num2}`,
        topNumber: num1,
        bottomNumber: num2,
        operator: '×',
        answer: num1 * num2,
      };
    }

    case 'digital_root': {
      const num = randomInt(1000, 999999);
      const root = num % 9 === 0 ? 9 : num % 9;
      return {
        sutra,
        display: `Digital root of ${num}`,
        answer: root,
        isPromptText: true,
      };
    }
  }
}

export function getSutraMeta(id: SutraId): SutraMeta {
  return SUTRAS.find((s) => s.id === id) ?? SUTRAS[0];
}
