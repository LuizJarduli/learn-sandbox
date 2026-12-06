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
  runAzureChecksLabel: string;
  runningAzureChecksLabel: string;
  azureConsoleTitle: string;
  azureConsoleIdleHint: string;
  azureAssertionsPassed: string;
  azureAssertionsFailed: string;
  bicepCliMissingTip: string;
  bicepCompiledOk: string;
  bicepCompileFailed: string;
  lockedUnitLabel: string;
  testOutLabel: string;
  testOutConfirmLabel: string;
  examPassedBadge: string;
  examTitlePrefix: string;
  examSubmitLabel: string;
  examSubmittingLabel: string;
  examPassBanner: string;
  examFailBanner: string;
  examScoreLabel: string;
  examUnlockedUnitCta: string;
  examReviewQueuedLabel: string;
  examLiveChallengeHeading: string;
  examScenariosHeading: string;
  reviewPageTitle: string;
  reviewEmptyTitle: string;
  reviewEmptyBody: string;
  reviewSubmitAnswer: string;
  reviewNextItem: string;
  reviewCorrectLabel: string;
  reviewIncorrectLabel: string;
  reviewIntervalLabel: string;
  openNotebookCta: string;
  notebookPageTitle: string;
  addSourceTitle: string;
  sourceTitlePlaceholder: string;
  sourceUrlPlaceholder: string;
  sourceNotesPlaceholder: string;
  sourceMarkdownPlaceholder: string;
  addSourceButton: string;
  sourcesListTitle: string;
  noSourcesYet: string;
  citedLessonsLabel: string;
  weakConceptsTitle: string;
  noWeakConcepts: string;
  expandRoadmapTitle: string;
  expandGoalLabel: string;
  expandGoalPlaceholder: string;
  expandModelLabel: string;
  expandTimeoutLabel: string;
  expandStartButton: string;
  copyAgentPromptButton: string;
  promptCopiedLabel: string;
  cancelJobButton: string;
  approveApplyButton: string;
  rollbackButton: string;
  validationReportTitle: string;
  diffSummaryTitle: string;
  liveStreamTitle: string;
  lessonTabLabel: string;
  referenceTabLabel: string;
  openReferenceModalLabel: string;
  closeModalLabel: string;
  referenceCalloutTitle: string;
  referenceCalloutDesc: string;
  copyCodeLabel: string;
  copiedCodeLabel: string;
  lspReadyPrefix: string;
  lspWarmingLabel: string;
  lspFallbackLabel: string;
  intellisenseShortcutHint: string;
  provenanceFooterPrefix: string;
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
    notebookComingSoon: 'Add docs, notes, or PDFs and launch local agy Expansion Drafts.',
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
    lessonShellNote: 'This Lesson bundle is not authored yet.',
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
    runAzureChecksLabel: 'Run Bicep Checks',
    runningAzureChecksLabel: 'Validating Bicep...',
    azureConsoleTitle: 'Azure Offline Validator',
    azureConsoleIdleHint: 'Edit main.bicep above and click Run Bicep Checks to verify security & architecture rules offline.',
    azureAssertionsPassed: 'All Azure security & architecture checks passed',
    azureAssertionsFailed: 'Azure template checks failed',
    bicepCliMissingTip: 'az bicep CLI not installed — running structural offline checks (optional setup:',
    bicepCompiledOk: 'az bicep build compiled cleanly',
    bicepCompileFailed: 'az bicep build reported syntax/type errors',
    lockedUnitLabel: 'Complete previous Checkpoint Exam to unlock',
    testOutLabel: 'Test Out',
    testOutConfirmLabel: 'Skip via Test-Out',
    examPassedBadge: 'Passed',
    examTitlePrefix: 'Checkpoint Exam',
    examSubmitLabel: 'Submit Checkpoint Exam',
    examSubmittingLabel: 'Grading exam...',
    examPassBanner: 'Checkpoint Exam Passed — Next Unit Unlocked',
    examFailBanner: 'Threshold not met — missed concepts added to Spaced Review',
    examScoreLabel: 'Exam Score',
    examUnlockedUnitCta: 'Return to Roadmap',
    examReviewQueuedLabel: 'Spaced Review items queued',
    examLiveChallengeHeading: 'Live Code / Config Fix (2x weight)',
    examScenariosHeading: 'Architecture & Incident Scenarios',
    reviewPageTitle: 'Spaced Review Queue',
    reviewEmptyTitle: 'All caught up!',
    reviewEmptyBody: 'No concepts are due for review right now. Missed Lesson drills and Checkpoint Exam items appear here automatically.',
    reviewSubmitAnswer: 'Submit Answer',
    reviewNextItem: 'Next Review Item',
    reviewCorrectLabel: 'Locked in!',
    reviewIncorrectLabel: 'Scheduled for immediate retry',
    reviewIntervalLabel: 'Next review in',
    openNotebookCta: 'Open Notebook & Expand',
    notebookPageTitle: 'Source Notebook & Expansion Drafts',
    addSourceTitle: 'Add Source',
    sourceTitlePlaceholder: 'Source title (e.g. EF Core NoTracking Guide)',
    sourceUrlPlaceholder: 'https://learn.microsoft.com/...',
    sourceNotesPlaceholder: 'Optional key takeaways or syllabus notes...',
    sourceMarkdownPlaceholder: 'Paste study notes, architecture excerpts, or docs...',
    addSourceButton: 'Save Source',
    sourcesListTitle: 'Indexed Sources',
    noSourcesYet: 'No Sources added to this Track yet.',
    citedLessonsLabel: 'Cited in',
    weakConceptsTitle: 'Spaced Review Weak Concepts',
    noWeakConcepts: 'No missed concepts recorded yet.',
    expandRoadmapTitle: 'Expand Roadmap via agy',
    expandGoalLabel: 'Expansion Goal',
    expandGoalPlaceholder: 'e.g. Add Unit 03 Lessons on EF Core AsNoTracking and Split Queries from my Sources...',
    expandModelLabel: 'Model (optional)',
    expandTimeoutLabel: 'Timeout (sec)',
    expandStartButton: 'Expand Roadmap',
    copyAgentPromptButton: 'Copy Agent Prompt',
    promptCopiedLabel: 'Prompt copied',
    cancelJobButton: 'Cancel Run',
    approveApplyButton: 'Approve & Apply',
    rollbackButton: 'Rollback',
    validationReportTitle: 'Automated Draft Validation',
    diffSummaryTitle: 'Staged File Diff',
    liveStreamTitle: 'Expansion Draft Stream',
    lessonTabLabel: 'Lesson',
    referenceTabLabel: 'Docs & Reference',
    openReferenceModalLabel: 'Docs Modal',
    closeModalLabel: 'Close',
    referenceCalloutTitle: 'In-App Docs & API Reference',
    referenceCalloutDesc: 'Browse signatures, tables, and copy-paste snippets right here without leaving the studio.',
    copyCodeLabel: 'Copy',
    copiedCodeLabel: 'Copied',
    lspReadyPrefix: 'LSP',
    lspWarmingLabel: 'Warming LSP...',
    lspFallbackLabel: 'Fallback Autocomplete',
    intellisenseShortcutHint: 'Ctrl+Space autocomplete · Hover for types',
    provenanceFooterPrefix: 'Sources distilled:',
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
    notebookComingSoon: 'Adicione links, notas ou PDFs e gere Expansion Drafts validados via agy.',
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
    lessonShellNote: 'Este pacote de Lesson ainda não foi escrito.',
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
    runAzureChecksLabel: 'Validar Bicep',
    runningAzureChecksLabel: 'Validando Bicep...',
    azureConsoleTitle: 'Validador Offline Azure',
    azureConsoleIdleHint: 'Edite o main.bicep acima e clique em Validar Bicep para checar segurança e arquitetura offline.',
    azureAssertionsPassed: 'Todas as regras de segurança e arquitetura Azure passaram',
    azureAssertionsFailed: 'Falha nas verificações do template Azure',
    bicepCliMissingTip: 'az bicep CLI não instalado — rodando checagens estruturais offline (setup opcional:',
    bicepCompileFailed: 'az bicep build reportou erros de sintaxe/tipo',
    bicepCompiledOk: 'az bicep build compilou sem erros',
    lockedUnitLabel: 'Conclua o Checkpoint Exam anterior para liberar',
    testOutLabel: 'Test Out',
    testOutConfirmLabel: 'Pular com Test-Out',
    examPassedBadge: 'Aprovado',
    examTitlePrefix: 'Checkpoint Exam',
    examSubmitLabel: 'Enviar Checkpoint Exam',
    examSubmittingLabel: 'Corrigindo exame...',
    examPassBanner: 'Checkpoint Exam Aprovado — Próxima Unit Liberada',
    examFailBanner: 'Meta não atingida — conceitos errados enviados para Spaced Review',
    examScoreLabel: 'Nota do Exame',
    examUnlockedUnitCta: 'Voltar ao Roadmap',
    examReviewQueuedLabel: 'Itens adicionados ao Spaced Review',
    examLiveChallengeHeading: 'Correção Ao Vivo de Código / Config (peso 2x)',
    examScenariosHeading: 'Cenários de Arquitetura & Incidentes',
    reviewPageTitle: 'Fila de Spaced Review',
    reviewEmptyTitle: 'Tudo em dia!',
    reviewEmptyBody: 'Nenhum conceito pendente agora. Erros em Lessons e Checkpoint Exams aparecem aqui automaticamente.',
    reviewSubmitAnswer: 'Confirmar Resposta',
    reviewNextItem: 'Próximo Item',
    reviewCorrectLabel: 'Consolidado!',
    reviewIncorrectLabel: 'Agendado para revisão imediata',
    reviewIntervalLabel: 'Próxima revisão em',
    openNotebookCta: 'Abrir Notebook & Expandir',
    notebookPageTitle: 'Notebook de Sources & Expansion Drafts',
    addSourceTitle: 'Adicionar Source',
    sourceTitlePlaceholder: 'Título do Source (ex: Guia EF Core NoTracking)',
    sourceUrlPlaceholder: 'https://learn.microsoft.com/...',
    sourceNotesPlaceholder: 'Anotações ou objetivos opcionais...',
    sourceMarkdownPlaceholder: 'Cole anotações de estudo, trechos de docs ou requisitos...',
    addSourceButton: 'Salvar Source',
    sourcesListTitle: 'Sources Indexados',
    noSourcesYet: 'Nenhum Source adicionado nesta Track ainda.',
    citedLessonsLabel: 'Citado em',
    weakConceptsTitle: 'Lacunas do Spaced Review',
    noWeakConcepts: 'Nenhum conceito errado registrado ainda.',
    expandRoadmapTitle: 'Expandir Roadmap com agy',
    expandGoalLabel: 'Objetivo da Expansão',
    expandGoalPlaceholder: 'ex: Criar Lessons da Unit 03 sobre AsNoTracking e Split Queries com meus Sources...',
    expandModelLabel: 'Modelo (opcional)',
    expandTimeoutLabel: 'Timeout (seg)',
    expandStartButton: 'Expandir Roadmap',
    copyAgentPromptButton: 'Copiar Prompt do Agente',
    promptCopiedLabel: 'Prompt copiado',
    cancelJobButton: 'Cancelar Execução',
    approveApplyButton: 'Aprovar & Aplicar',
    rollbackButton: 'Rollback',
    validationReportTitle: 'Validação Automática do Draft',
    diffSummaryTitle: 'Diff de Arquivos',
    liveStreamTitle: 'Stream do Expansion Draft',
    lessonTabLabel: 'Lesson',
    referenceTabLabel: 'Docs & Referência',
    openReferenceModalLabel: 'Abrir Docs',
    closeModalLabel: 'Fechar',
    referenceCalloutTitle: 'Docs & Referência Integrada',
    referenceCalloutDesc: 'Consulte assinaturas, tabelas e exemplos copiáveis aqui dentro, sem precisar abrir docs externos.',
    copyCodeLabel: 'Copiar',
    copiedCodeLabel: 'Copiado',
    lspReadyPrefix: 'LSP',
    lspWarmingLabel: 'Aquecendo LSP...',
    lspFallbackLabel: 'Autocomplete Local',
    intellisenseShortcutHint: 'Ctrl+Space autocomplete · Hover para tipos',
    provenanceFooterPrefix: 'Fontes consolidadas:',
  },
};

export function getMessages(locale: Locale): StudioMessages {
  return MESSAGES[locale];
}
