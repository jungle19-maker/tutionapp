export function calculatePercentage(marksObtained, maxMarks) {
  if (!maxMarks || maxMarks <= 0) return 0;
  return Number(((marksObtained / maxMarks) * 100).toFixed(2));
}

export function calculateGrade(percentage, isAbsent = false) {
  if (isAbsent) return 'AB';
  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B+';
  if (percentage >= 60) return 'B';
  if (percentage >= 50) return 'C';
  if (percentage >= 35) return 'D';
  return 'F';
}

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}
