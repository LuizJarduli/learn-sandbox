import type { Locale } from '../../shared/course-schema.js';

export interface StudioMessages {
  brandTitle: string;
  brandSubtitle: string;
  streakLabel: string;
  dailyGoalLabel: string;
  minutesUnit: string;
  toolsLabel: string;
  toolsReady: string;
  toolsAttention: string;
  exportProgress: string;
  importProgress: string;
  importSuccess: string;
  importError: string;
  darculaLabel: string;
  lightLabel: string;
  missingToolsBannerPrefix: string;
  dismissLabel: string;
  continueInTenMin: string;
  resumeNextLesson: string;
  noReadyLesson: string;
  dueForReview: string;
  trackMastery: string;
  roadmapHeading: string;
  notebookTabTitle: string;
  notebookTabSummary: string;
  sourcesCountLabel: string;
  notebookComingSoon: string;
  unitStatusReady: string;
  unitStatusPlanned: string;
  checkpointBadge: string;
  miniLabBadge: string;
  lessonBadge: string;
  completedBadge: string;
  openUnitHint: string;
  plannedUnitHint: string;
  backToStudio: string;
  lessonShellTitle: string;
  lessonShellNote: string;
  officialDocsLabel: string;
  loadingLabel: string;
  errorLoadLabel: string;
  previousLessonLabel: string;
  nextLessonLabel: string;
  hintsLabel: string;
  showHintLabel: string;
  runTestsLabel: string;
  runningTestsLabel: string;
  resetCodeLabel: string;
  revealSolutionLabel: string;
  consoleTitle: string;
  consoleIdleHint: string;
  consolePassedBanner: string;
  consoleFailedBanner: string;
  consoleTimeoutBanner: string;
  compilerDiagnosticsLabel: string;
  testCasesLabel: string;
  rawOutputLabel: string;
  checkAnswersLabel: string;
  checkingAnswersLabel: string;
  scenarioScoreLabel: string;
  draftSavedLabel: string;
  draftSavingLabel: string;
  lessonCompletedTag: string;
}

const MESSAGES: Record<Locale, StudioMessages> = {
  en: {
    brandTitle: 'learn-sandbox',
    brandSubtitle: 'Local Engineering Studio',
    streakLabel: 'Streak',
    dailyGoalLabel: 'Daily Goal',
    minutesUnit: 'min',
    toolsLabel: 'Toolchain',
    toolsReady: 'All tools ready',
    toolsAttention: 'Setup tip',
    exportProgress: 'Export JSON',
    importProgress: 'Import JSON',
    importSuccess: 'Progress snapshot imported into local SQLite.',
    importError: 'Could not import snapshot: invalid JSON or schema.',
    darculaLabel: 'Darcula',
    lightLabel: 'IntelliJ Light',
    missingToolsBannerPrefix: 'Optional local tooling missing:',
    dismissLabel: 'Dismiss',
    continueInTenMin: 'Continue in 10 min',
    resumeNextLesson: 'Resume Next Lesson',
    noReadyLesson: 'All playable Lessons completed',
    dueForReview: 'Due for Review',
    trackMastery: 'Track Mastery',
    roadmapHeading: 'Track Roadmap',
    notebookTabTitle: 'Notebook',
    notebookTabSummary: 'Per-Track Sources and citations used to generate validated Expansion Drafts.',
    sourcesCountLabel: 'Sources indexed',
    notebookComingSoon: 'Full URL/markdown/PDF ingestion and one-click agy Expansion Drafts unlock in Slice 04.',
    unitStatusReady: 'Playable',
    unitStatusPlanned: 'Planned Skeleton',
    checkpointBadge: 'Checkpoint Exam',
    miniLabBadge: 'Mini-Lab',
    lessonBadge: 'Lesson',
    completedBadge: 'Done',
    openUnitHint: 'Open',
    plannedUnitHint: 'Expandable via Notebook',
    backToStudio: 'Back to Studio Home',
    lessonShellTitle: 'Lesson Workspace Preview',
    lessonShellNote: 'This Lesson bundle is scheduled for Slice 03 (Azure Bicep & Exams).',
    officialDocsLabel: 'Official Documentation',
    loadingLabel: 'Loading studio state from 127.0.0.1...',
    errorLoadLabel: 'Failed to load local studio API.',
    previousLessonLabel: 'Previous',
    nextLessonLabel: 'Next',
    hintsLabel: 'Progressive Hints',
    showHintLabel: 'Reveal Hint',
    runTestsLabel: 'Run Tests',
    runningTestsLabel: 'Running dotnet test...',
    resetCodeLabel: 'Reset',
    revealSolutionLabel: 'Reveal Solution',
    consoleTitle: 'Run Console',
    consoleIdleHint: 'Edit the C# files above and click Run Tests to execute real xUnit assertions locally.',
    consolePassedBanner: 'All tests passed',
    consoleFailedBanner: 'Build or test check failed',
    consoleTimeoutBanner: 'Execution timed out at 30s',
    compilerDiagnosticsLabel: 'Compiler Diagnostics',
    testCasesLabel: 'xUnit Test Results',
    rawOutputLabel: 'Raw Output',
    checkAnswersLabel: 'Check Answers',
    checkingAnswersLabel: 'Evaluating...',
    scenarioScoreLabel: 'Score',
    draftSavedLabel: 'Draft saved',
    draftSavingLabel: 'Saving...',
    lessonCompletedTag: 'Completed',
  },
  'pt-br': {
    brandTitle: 'learn-sandbox',
    brandSubtitle: 'Estúdio Local de Engenharia',
    streakLabel: 'Sequência',
    dailyGoalLabel: 'Meta Diária',
    minutesUnit: 'min',
    toolsLabel: 'Toolchain',
    toolsReady: 'Ferramentas prontas',
    toolsAttention: 'Dica de setup',
    exportProgress: 'Exportar JSON',
    importProgress: 'Importar JSON',
    importSuccess: 'Snapshot de progresso importado no SQLite local.',
    importError: 'Falha ao importar snapshot: JSON ou schema inválido.',
    darculaLabel: 'Darcula',
    lightLabel: 'IntelliJ Light',
    missingToolsBannerPrefix: 'Ferramenta local opcional ausente:',
    dismissLabel: 'Dispensar',
    continueInTenMin: 'Continue em 10 min',
    resumeNextLesson: 'Retomar Próxima Lesson',
    noReadyLesson: 'Todas as Lessons jogáveis concluídas',
    dueForReview: 'Spaced Review',
    trackMastery: 'Domínio da Track',
    roadmapHeading: 'Roadmap da Track',
    notebookTabTitle: 'Notebook',
    notebookTabSummary: 'Sources por Track e citações usadas para gerar Expansion Drafts validados.',
    sourcesCountLabel: 'Sources indexados',
    notebookComingSoon: 'Ingestão de URLs/markdown/PDFs e Expansion Drafts com agy chegam na Fatia 04.',
    unitStatusReady: 'Jogável',
    unitStatusPlanned: 'Esqueleto Planejado',
    checkpointBadge: 'Checkpoint Exam',
    miniLabBadge: 'Mini-Lab',
    lessonBadge: 'Lesson',
    completedBadge: 'Concluída',
    openUnitHint: 'Abrir',
    plannedUnitHint: 'Expansível via Notebook',
    backToStudio: 'Voltar ao Studio Home',
    lessonShellTitle: 'Prévia do Workspace da Lesson',
    lessonShellNote: 'Este pacote de Lesson será entregue na Fatia 03 (Azure Bicep & Exams).',
    officialDocsLabel: 'Documentação Oficial',
    loadingLabel: 'Carregando estúdio local em 127.0.0.1...',
    errorLoadLabel: 'Falha ao carregar a API local do estúdio.',
    previousLessonLabel: 'Anterior',
    nextLessonLabel: 'Próxima',
    hintsLabel: 'Dicas Progressivas',
    showHintLabel: 'Revelar Dica',
    runTestsLabel: 'Executar Testes',
    runningTestsLabel: 'Executando dotnet test...',
    resetCodeLabel: 'Resetar',
    revealSolutionLabel: 'Revelar Solução',
    consoleTitle: 'Console de Execução',
    consoleIdleHint: 'Edite os arquivos C# acima e clique em Executar Testes para rodar o xUnit localmente.',
    consolePassedBanner: 'Todos os testes passaram',
    consoleFailedBanner: 'Falha na compilação ou nos testes',
    consoleTimeoutBanner: 'Execução excedeu o limite de 30s',
    compilerDiagnosticsLabel: 'Diagnósticos do Compilador',
    testCasesLabel: 'Resultados xUnit',
    rawOutputLabel: 'Saída Bruta',
    checkAnswersLabel: 'Validar Respostas',
    checkingAnswersLabel: 'Avaliando...',
    scenarioScoreLabel: 'Pontuação',
    draftSavedLabel: 'Rascunho salvo',
    draftSavingLabel: 'Salvando...',
    lessonCompletedTag: 'Concluída',
  },
};

export function getMessages(locale: Locale): StudioMessages {
  return MESSAGES[locale];
}
