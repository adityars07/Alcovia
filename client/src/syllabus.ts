// ============================================================
// Alcovia — Syllabus Data (Hardcoded)
// ============================================================

import { Subject } from './types';

export const SYLLABUS: Subject[] = [
  {
    subjectId: 'math',
    name: '📐 Mathematics',
    chapters: [
      {
        chapterId: 'math-algebra',
        name: 'Algebra',
        tasks: [
          { taskId: 'task-linear-eq', title: 'Linear Equations' },
          { taskId: 'task-quadratic-eq', title: 'Quadratic Equations' },
          { taskId: 'task-polynomials', title: 'Polynomials' },
        ],
      },
      {
        chapterId: 'math-geometry',
        name: 'Geometry',
        tasks: [
          { taskId: 'task-triangles', title: 'Triangles' },
          { taskId: 'task-circles', title: 'Circles' },
        ],
      },
      {
        chapterId: 'math-calculus',
        name: 'Calculus',
        tasks: [
          { taskId: 'task-limits', title: 'Limits' },
          { taskId: 'task-derivatives', title: 'Derivatives' },
        ],
      },
    ],
  },
  {
    subjectId: 'science',
    name: '🔬 Science',
    chapters: [
      {
        chapterId: 'sci-physics',
        name: 'Physics',
        tasks: [
          { taskId: 'task-newtons-laws', title: "Newton's Laws" },
          { taskId: 'task-optics', title: 'Optics' },
          { taskId: 'task-thermodynamics', title: 'Thermodynamics' },
        ],
      },
      {
        chapterId: 'sci-chemistry',
        name: 'Chemistry',
        tasks: [
          { taskId: 'task-periodic-table', title: 'Periodic Table' },
          { taskId: 'task-chemical-bonds', title: 'Chemical Bonds' },
        ],
      },
    ],
  },
  {
    subjectId: 'english',
    name: '📚 English',
    chapters: [
      {
        chapterId: 'eng-grammar',
        name: 'Grammar',
        tasks: [
          { taskId: 'task-tenses', title: 'Tenses' },
          { taskId: 'task-articles', title: 'Articles & Prepositions' },
        ],
      },
      {
        chapterId: 'eng-literature',
        name: 'Literature',
        tasks: [
          { taskId: 'task-poetry', title: 'Poetry Analysis' },
          { taskId: 'task-prose', title: 'Prose Comprehension' },
        ],
      },
    ],
  },
];
