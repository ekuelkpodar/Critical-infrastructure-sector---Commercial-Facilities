// Course progress lives in this browser only (localStorage). Shared by the Academy and Learning Paths.
export type Progress = Record<string, { lessons: string[]; quiz?: { correct: number; total: number; passed: boolean; at: string } }>;
export const PROGRESS_KEY = "atlas.progress";
