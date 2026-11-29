import type { ScenarioQuestion, ScenarioSubmitResult } from '../shared/lesson-schema.js';

export function evaluateScenario(
  questions: ScenarioQuestion[],
  answers: Record<string, string>,
): ScenarioSubmitResult {
  const results = questions.map((question) => {
    const selectedOptionId = answers[question.id] ?? '';
    const correct = selectedOptionId === question.correctOptionId;
    return {
      questionId: question.id,
      correct,
      selectedOptionId,
      correctOptionId: question.correctOptionId,
      explanation: question.explanation,
      conceptTag: question.conceptTag,
    };
  });

  const correctCount = results.filter((item) => item.correct).length;
  const totalCount = questions.length;
  const score = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  return {
    passed: correctCount === totalCount && totalCount > 0,
    score,
    correctCount,
    totalCount,
    results,
  };
}
