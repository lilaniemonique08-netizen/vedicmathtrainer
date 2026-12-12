export type SutraId =
  | 'nikhilam'
  | 'urdhva'
  | 'ekadhikena'
  | 'digital_root'
  | 'addition_subtraction'
  | 'proportionately'
  | 'base_multiplication'
  | 'osculation_11'
  | 'division_9'
  | 'squaring_base';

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
  operator?: '+' | '−' | '×' | '÷';
  squareNumber?: number;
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
  {
    id: 'addition_subtraction',
    name: 'By Addition and Subtraction',
    shortName: 'Addition & Subtraction',
    ruleSummary:
      'Round a near-base number up to a clean multiple of 10 or 100, then compensate with the opposite operation. For addition (487 + 98), add 100 and subtract 2 → 585. For subtraction (642 − 198), subtract 200 and add 2 → 444.',
    example: '487 + 98 → 487 + 100 − 2 = 585',
  },
  {
    id: 'proportionately',
    name: 'Proportionately (Doubling and Halving)',
    shortName: 'Doubling & Halving',
    ruleSummary:
      'Double one factor while halving the other, or scale cleanly by 4, 5, 25, and 50: ×4 (double twice), ÷4 (halve twice), ×5 (÷2 ×10), ÷5 (×2 ÷10), ×25 (÷4 ×100), ÷25 (×4 ÷100), ×50 (÷2 ×100), ÷50 (×2 ÷100).',
    example: '48 × 25 → 12 × 100 = 1200 · 650 ÷ 50 → 1300 ÷ 100 = 13',
  },
  {
    id: 'base_multiplication',
    name: 'Base Multiplication',
    shortName: 'Base Multiplication',
    ruleSummary:
      'Find each number’s deviation from a base (100, 1000, or 10000). Cross-add or subtract one number with the other’s deviation for the left part, then multiply the two deviations (zero-padded to the base’s zeros) for the right part. If one is above and one below, borrow 1 from the left part and take the complement.',
    example: '96 × 94 → (96−6) | (−4×−6) = 9024 · 103 × 104 → 10712',
  },
  {
    id: 'osculation_11',
    name: 'Osculation (Multiplying by 11)',
    shortName: 'Multiply by 11',
    ruleSummary:
      'Keep the rightmost digit, then add each adjacent pair of digits from right to left (carrying any tens), and finish with the leftmost digit plus any final carry.',
    example: '352 × 11 → 3 | (3+5) | (5+2) | 2 = 3872',
  },
  {
    id: 'division_9',
    name: 'Division by 9',
    shortName: 'Division by 9',
    ruleSummary:
      'Bring down the leftmost digit, then add each next digit cumulatively from left to right to form the quotient digits. When the final digit sum reaches 9 (or a multiple of 9), add 1 (or the multiple) to the previous quotient digit for an exact division.',
    example: '234 ÷ 9 → 2 | (2+3)=5 | (5+4)=9 → 25+1 = 26',
  },
  {
    id: 'squaring_base',
    name: 'Squaring Near a Base',
    shortName: 'Squaring Near Base',
    ruleSummary:
      'Find the difference d from the nearest base (100, 1000, or 10000). Subtract d (if below) or add d (if above) to the number for the left part, then append d² zero-padded to the base’s number of zeros.',
    example: '96² → (96−4) | 04² = 9216 · 1007² → 1014 | 049 = 1014049',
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

    case 'addition_subtraction': {
      const isAddition = Math.random() < 0.5;
      const isNearHundred = Math.random() < 0.5;

      let bottomNumber: number;
      if (isNearHundred) {
        const hundredsBases = [100, 200, 300, 400, 500];
        const base = hundredsBases[randomInt(0, hundredsBases.length - 1)];
        const delta = randomInt(1, 4);
        bottomNumber = base - delta;
      } else {
        const tensBases = [20, 30, 40, 50, 60, 70, 80, 90];
        const base = tensBases[randomInt(0, tensBases.length - 1)];
        const delta = randomInt(1, 3);
        bottomNumber = base - delta;
      }

      if (isAddition) {
        const topNumber = isNearHundred ? randomInt(120, 999) : randomInt(25, 499);
        return {
          sutra,
          display: `${topNumber} + ${bottomNumber}`,
          topNumber,
          bottomNumber,
          operator: '+',
          answer: topNumber + bottomNumber,
        };
      }

      const minTop = bottomNumber + 25;
      const maxTop = Math.max(minTop + 150, 999);
      const topNumber = randomInt(minTop, maxTop);
      return {
        sutra,
        display: `${topNumber} − ${bottomNumber}`,
        topNumber,
        bottomNumber,
        operator: '−',
        answer: topNumber - bottomNumber,
      };
    }

    case 'proportionately': {
      const modeRoll = Math.random();

      // 20%: Multiplying & Dividing by 4
      if (modeRoll < 0.2) {
        if (Math.random() < 0.5) {
          const topNumber = randomInt(12, 499);
          return {
            sutra,
            display: `${topNumber} × 4`,
            topNumber,
            bottomNumber: 4,
            operator: '×',
            answer: topNumber * 4,
          };
        }
        const quotient = randomInt(12, 499);
        const dividend = quotient * 4;
        return {
          sutra,
          display: `${dividend} ÷ 4`,
          topNumber: dividend,
          bottomNumber: 4,
          operator: '÷',
          answer: quotient,
        };
      }

      // 20%: Multiplying & Dividing by 5 (10 / 2)
      if (modeRoll < 0.4) {
        if (Math.random() < 0.5) {
          const topNumber = randomInt(12, 499);
          return {
            sutra,
            display: `${topNumber} × 5`,
            topNumber,
            bottomNumber: 5,
            operator: '×',
            answer: topNumber * 5,
          };
        }
        const quotient = randomInt(12, 499);
        const dividend = quotient * 5;
        return {
          sutra,
          display: `${dividend} ÷ 5`,
          topNumber: dividend,
          bottomNumber: 5,
          operator: '÷',
          answer: quotient,
        };
      }

      // 20%: Multiplying & Dividing by 25 (100 / 4)
      if (modeRoll < 0.6) {
        if (Math.random() < 0.5) {
          const topNumber =
            Math.random() < 0.65 ? randomInt(4, 99) * 4 : randomInt(12, 249);
          return {
            sutra,
            display: `${topNumber} × 25`,
            topNumber,
            bottomNumber: 25,
            operator: '×',
            answer: topNumber * 25,
          };
        }
        const quotient = randomInt(4, 199);
        const dividend = quotient * 25;
        return {
          sutra,
          display: `${dividend} ÷ 25`,
          topNumber: dividend,
          bottomNumber: 25,
          operator: '÷',
          answer: quotient,
        };
      }

      // 20%: Multiplying & Dividing by 50 (100 / 2)
      if (modeRoll < 0.8) {
        if (Math.random() < 0.5) {
          const topNumber =
            Math.random() < 0.65 ? randomInt(6, 199) * 2 : randomInt(12, 399);
          return {
            sutra,
            display: `${topNumber} × 50`,
            topNumber,
            bottomNumber: 50,
            operator: '×',
            answer: topNumber * 50,
          };
        }
        const quotient = randomInt(4, 199);
        const dividend = quotient * 50;
        return {
          sutra,
          display: `${dividend} ÷ 50`,
          topNumber: dividend,
          bottomNumber: 50,
          operator: '÷',
          answer: quotient,
        };
      }

      // 20%: Doubling and Halving multiplication pairs
      const roll = Math.random();
      let factorA: number;
      let factorB: number;

      if (roll < 0.45) {
        // 1-step doubling/halving: factor ending in 5 paired with an even number
        const fiveEndings = [15, 25, 35, 45, 55, 65, 75, 85, 95];
        factorA = fiveEndings[randomInt(0, fiveEndings.length - 1)];
        let evenMult = randomInt(6, 49) * 2;
        if (evenMult % 10 === 0) {
          evenMult += 2;
        }
        factorB = evenMult;
      } else if (roll < 0.75) {
        // 2-step doubling/halving: 25 or 75 paired with a multiple of 4
        factorA = Math.random() < 0.5 ? 25 : 75;
        let multOf4 = randomInt(3, 24) * 4;
        if (multOf4 % 10 === 0) {
          multOf4 += 4;
        }
        factorB = multOf4;
      } else {
        // 3-step doubling/halving: 125 paired with a multiple of 8
        factorA = 125;
        factorB = randomInt(2, 12) * 8;
      }

      const swapOrder = Math.random() < 0.5;
      const topNumber = swapOrder ? factorB : factorA;
      const bottomNumber = swapOrder ? factorA : factorB;

      return {
        sutra,
        display: `${topNumber} × ${bottomNumber}`,
        topNumber,
        bottomNumber,
        operator: '×',
        answer: topNumber * bottomNumber,
      };
    }

    case 'base_multiplication': {
      const bases = [100, 1000, 10000] as const;
      const base = bases[randomInt(0, bases.length - 1)];
      const maxOffset = base === 100 ? 14 : base === 1000 ? 25 : 35;

      const d1 = randomInt(1, maxOffset);
      const d2 = randomInt(1, maxOffset);

      const variantRoll = Math.random();
      let num1: number;
      let num2: number;

      if (variantRoll < 0.4) {
        // Both slightly below the base
        num1 = base - d1;
        num2 = base - d2;
      } else if (variantRoll < 0.8) {
        // Both slightly above the base
        num1 = base + d1;
        num2 = base + d2;
      } else {
        // One slightly above, one slightly below the base
        if (Math.random() < 0.5) {
          num1 = base + d1;
          num2 = base - d2;
        } else {
          num1 = base - d1;
          num2 = base + d2;
        }
      }

      return {
        sutra,
        display: `${num1} × ${num2}`,
        topNumber: num1,
        bottomNumber: num2,
        operator: '×',
        answer: num1 * num2,
      };
    }

    case 'osculation_11': {
      const tierRoll = Math.random();
      const topNumber =
        tierRoll < 0.3
          ? randomInt(12, 99)
          : tierRoll < 0.75
          ? randomInt(100, 999)
          : randomInt(1000, 9999);

      return {
        sutra,
        display: `${topNumber} × 11`,
        topNumber,
        bottomNumber: 11,
        operator: '×',
        answer: topNumber * 11,
      };
    }

    case 'division_9': {
      const quotient = Math.random() < 0.45 ? randomInt(12, 99) : randomInt(100, 999);
      const dividend = quotient * 9;
      return {
        sutra,
        display: `${dividend} ÷ 9`,
        topNumber: dividend,
        bottomNumber: 9,
        operator: '÷',
        answer: quotient,
      };
    }

    case 'squaring_base': {
      const bases = [100, 1000, 10000] as const;
      const base = bases[randomInt(0, bases.length - 1)];
      const maxOffset = base === 100 ? 14 : base === 1000 ? 25 : 35;
      const offset = randomInt(1, maxOffset);
      const isAbove = Math.random() < 0.5;
      const num = isAbove ? base + offset : base - offset;

      return {
        sutra,
        display: `${num}²`,
        squareNumber: num,
        answer: num * num,
        isPromptText: true,
      };
    }
  }
}

export function generateRandomSutraProblem(): MathProblem {
  const randomSutra = SUTRAS[randomInt(0, SUTRAS.length - 1)].id;
  return generateProblem(randomSutra);
}

export function getSutraMeta(id: SutraId): SutraMeta {
  return SUTRAS.find((s) => s.id === id) ?? SUTRAS[0];
}
