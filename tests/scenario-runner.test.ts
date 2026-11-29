import { describe, expect, it } from 'vitest';
import { evaluateScenario } from '../src/server/scenario-runner.js';
import type { ScenarioQuestion } from '../src/shared/lesson-schema.js';

const QUESTIONS: ScenarioQuestion[] = [
  {
    id: 'q1',
    prompt: { en: 'Question 1', 'pt-br': 'Pergunta 1' },
    options: [
      { id: 'a', label: { en: 'A', 'pt-br': 'A' } },
      { id: 'b', label: { en: 'B', 'pt-br': 'B' } },
    ],
    correctOptionId: 'a',
    explanation: { en: 'Because A', 'pt-br': 'Porque A' },
    conceptTag: 'clr-runtime',
  },
  {
    id: 'q2',
    prompt: { en: 'Question 2', 'pt-br': 'Pergunta 2' },
    options: [
      { id: 'x', label: { en: 'X', 'pt-br': 'X' } },
      { id: 'y', label: { en: 'Y', 'pt-br': 'Y' } },
    ],
    correctOptionId: 'y',
    explanation: { en: 'Because Y', 'pt-br': 'Porque Y' },
    conceptTag: 'di-lifetimes',
  },
];

describe('scenario-runner', () => {
  it('scores 100% pass when all answers match', () => {
    const res = evaluateScenario(QUESTIONS, { q1: 'a', q2: 'y' });
    expect(res.passed).toBe(true);
    expect(res.score).toBe(100);
    expect(res.correctCount).toBe(2);
  });

  it('reports partial score and failed state on wrong or missing answers', () => {
    const res = evaluateScenario(QUESTIONS, { q1: 'a' });
    expect(res.passed).toBe(false);
    expect(res.score).toBe(50);
    expect(res.results[1]?.correct).toBe(false);
  });
});
