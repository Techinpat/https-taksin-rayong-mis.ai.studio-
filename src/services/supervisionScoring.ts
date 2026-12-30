export interface SupervisionScoringCriterion {
  id: string;
  score_min: number;
  score_max: number;
}

export interface SupervisionScoreInput {
  criterionId: string;
  hasEvidence: boolean;
  score: number;
}

export function calculateSupervisionScore(
  criteria: SupervisionScoringCriterion[],
  scores: SupervisionScoreInput[]
): { totalScore: number; maxScore: number; percentage: number } {
  if (criteria.length !== 7) throw new Error('ผู้ดูแลระบบต้องตั้งค่าเกณฑ์การนิเทศให้ครบ 7 ด้านก่อน');
  const supplied = new Map(scores.map((score) => [score.criterionId, score]));
  if (supplied.size !== 7 || criteria.some((criterion) => !supplied.has(criterion.id))) {
    throw new Error('กรุณาประเมินเกณฑ์ให้ครบทั้ง 7 ด้าน');
  }
  let totalScore = 0;
  let maxScore = 0;
  for (const criterion of criteria) {
    const score = supplied.get(criterion.id)!;
    if (
      !Number.isInteger(score.score) ||
      (score.hasEvidence && (score.score < criterion.score_min || score.score > criterion.score_max)) ||
      (!score.hasEvidence && score.score !== 0)
    ) {
      throw new Error('คะแนนต้องอยู่ในช่วงของเกณฑ์ และข้อที่ไม่มีหลักฐานต้องได้ 0 คะแนน');
    }
    totalScore += score.hasEvidence ? score.score : 0;
    maxScore += criterion.score_max;
  }
  return {
    totalScore,
    maxScore,
    percentage: maxScore > 0 ? Math.round((totalScore / maxScore) * 10000) / 100 : 0
  };
}
