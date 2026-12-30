export const STUDENT_THEMES = [
  {
    bg: 'bg-sky-50/90 dark:bg-sky-950/35',
    border: 'border-sky-200/80 dark:border-sky-800/60',
    accent: 'from-sky-500 to-blue-600',
    chip: 'bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300',
  },
  {
    bg: 'bg-violet-50/90 dark:bg-violet-950/35',
    border: 'border-violet-200/80 dark:border-violet-800/60',
    accent: 'from-violet-500 to-purple-600',
    chip: 'bg-violet-100 text-violet-700 dark:bg-violet-900/60 dark:text-violet-300',
  },
  {
    bg: 'bg-emerald-50/90 dark:bg-emerald-950/35',
    border: 'border-emerald-200/80 dark:border-emerald-800/60',
    accent: 'from-emerald-500 to-teal-600',
    chip: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300',
  },
  {
    bg: 'bg-orange-50/90 dark:bg-orange-950/35',
    border: 'border-orange-200/80 dark:border-orange-800/60',
    accent: 'from-orange-400 to-amber-500',
    chip: 'bg-orange-100 text-orange-700 dark:bg-orange-900/60 dark:text-orange-300',
  },
];

export function getStudentTheme(indexOrId) {
  if (typeof indexOrId === 'number') {
    return STUDENT_THEMES[Math.abs(indexOrId) % STUDENT_THEMES.length];
  }
  const str = String(indexOrId || '');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) hash += str.charCodeAt(i);
  return STUDENT_THEMES[hash % STUDENT_THEMES.length];
}
