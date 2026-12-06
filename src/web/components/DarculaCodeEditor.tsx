import { useEffect, useRef } from 'react';
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  StreamLanguage,
  syntaxHighlighting,
} from '@codemirror/language';
import { csharp, kotlin } from '@codemirror/legacy-modes/mode/clike';
import { lintGutter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  hoverTooltip,
  keymap,
  lineNumbers,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { LspCompletionItem, LspDiagnostic, LspSessionStatus } from '../../shared/lsp-schema.js';
import type { ThemeMode } from '../../shared/progress-schema.js';
import { getFallbackCompletions } from '../editor/fallback-completions.js';
import type { LspCompletionQuery, LspHoverQuery } from '../hooks/useLspSession.js';

export interface EditorStatusMessages {
  lspReadyPrefix: string;
  lspWarmingLabel: string;
  lspFallbackLabel: string;
  intellisenseShortcutHint: string;
}

interface DarculaCodeEditorProps {
  value: string;
  theme: ThemeMode;
  language?: 'csharp' | 'bicep';
  ariaLabel: string;
  onChange: (nextValue: string) => void;
  filePath?: string;
  workspaceFiles?: Record<string, string>;
  lspStatus?: LspSessionStatus;
  lspServerName?: string | null;
  lspInstallHint?: string | null;
  diagnostics?: LspDiagnostic[];
  onRequestCompletions?: (query: LspCompletionQuery) => Promise<LspCompletionItem[]>;
  onRequestHover?: (query: LspHoverQuery) => Promise<string | null>;
  statusMessages?: EditorStatusMessages;
}

const DEFAULT_STATUS_MESSAGES: EditorStatusMessages = {
  lspReadyPrefix: 'LSP',
  lspWarmingLabel: 'Warming LSP...',
  lspFallbackLabel: 'Fallback Autocomplete',
  intellisenseShortcutHint: 'Ctrl+Space autocomplete · Hover for types',
};

const darculaHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier], color: '#CC7832', fontWeight: '600' },
  { tag: [tags.string, tags.special(tags.string)], color: '#6A8759' },
  { tag: [tags.number, tags.bool, tags.null], color: '#6897BB' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#808080', fontStyle: 'italic' },
  { tag: [tags.typeName, tags.className, tags.definition(tags.typeName)], color: '#FFC66D' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#FFC66D' },
  { tag: [tags.propertyName, tags.attributeName], color: '#9876AA' },
  { tag: [tags.variableName, tags.operator, tags.punctuation], color: '#A9B7C6' },
]);

const intellijLightHighlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier], color: '#0033B3', fontWeight: '600' },
  { tag: [tags.string, tags.special(tags.string)], color: '#067D17' },
  { tag: [tags.number, tags.bool, tags.null], color: '#1750EB' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#8C8C8C', fontStyle: 'italic' },
  { tag: [tags.typeName, tags.className], color: '#00627A' },
  { tag: [tags.function(tags.variableName)], color: '#00627A' },
  { tag: [tags.propertyName, tags.attributeName], color: '#871094' },
  { tag: [tags.variableName, tags.operator, tags.punctuation], color: '#080808' },
]);

function buildEditorTheme(mode: ThemeMode) {
  const isDarcula = mode === 'darcula';
  return EditorView.theme(
    {
      '&': {
        backgroundColor: isDarcula ? '#2B2B2B' : '#FFFFFF',
        color: isDarcula ? '#A9B7C6' : '#080808',
        fontFamily: '"JetBrains Mono", ui-monospace, monospace',
        fontSize: '13px',
        height: '100%',
      },
      '.cm-scroller': {
        overflow: 'auto',
        lineHeight: '1.55',
      },
      '.cm-content': {
        caretColor: isDarcula ? '#DFE1E5' : '#000000',
        padding: '12px 0',
      },
      '.cm-gutters': {
        backgroundColor: isDarcula ? '#313335' : '#F2F2F2',
        color: isDarcula ? '#808080' : '#6C707E',
        borderRight: `1px solid ${isDarcula ? '#4B4D4F' : '#D1D1D1'}`,
      },
      '.cm-activeLine': {
        backgroundColor: isDarcula ? '#323232' : '#F5F8FE',
      },
      '.cm-activeLineGutter': {
        backgroundColor: isDarcula ? '#3C3F41' : '#E8EBF0',
        color: isDarcula ? '#DFE1E5' : '#080808',
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
        backgroundColor: isDarcula ? '#214283' : '#D4E2FF',
      },
    },
    { dark: isDarcula },
  );
}

function toCodeMirrorCompletion(item: LspCompletionItem): Completion {
  const base: Completion = {
    label: item.label,
    type: item.kind,
    detail: item.detail,
    info: item.documentation,
  };
  if (item.isSnippet && item.insertText) {
    return snippetCompletion(item.insertText, base);
  }
  if (item.insertText && item.insertText !== item.label) {
    return { ...base, apply: item.insertText };
  }
  return base;
}

export function DarculaCodeEditor({
  value,
  theme,
  language = 'csharp',
  ariaLabel,
  onChange,
  filePath = '',
  workspaceFiles = {},
  lspStatus = 'fallback',
  lspServerName = null,
  lspInstallHint = null,
  diagnostics = [],
  onRequestCompletions,
  onRequestHover,
  statusMessages = DEFAULT_STATUS_MESSAGES,
}: DarculaCodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const themeCompartmentRef = useRef(new Compartment());

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const filePathRef = useRef(filePath);
  filePathRef.current = filePath;
  const workspaceFilesRef = useRef(workspaceFiles);
  workspaceFilesRef.current = workspaceFiles;
  const lspStatusRef = useRef(lspStatus);
  lspStatusRef.current = lspStatus;
  const onRequestCompletionsRef = useRef(onRequestCompletions);
  onRequestCompletionsRef.current = onRequestCompletions;
  const onRequestHoverRef = useRef(onRequestHover);
  onRequestHoverRef.current = onRequestHover;

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const themeExt = [
      buildEditorTheme(theme),
      syntaxHighlighting(theme === 'darcula' ? darculaHighlight : intellijLightHighlight),
    ];

    const completionSource = async (context: CompletionContext): Promise<CompletionResult | null> => {
      const word = context.matchBefore(/[A-Za-z_@][A-Za-z0-9_]*/);
      const beforePos = word ? word.from : context.pos;
      const charBefore = beforePos > 0 ? context.state.doc.sliceString(beforePos - 1, beforePos) : '';
      const afterDot = charBefore === '.' || charBefore === ':';
      const afterDecorator = charBefore === '@';

      if (!context.explicit && !word && !afterDot && !afterDecorator) {
        return null;
      }

      const lineObj = context.state.doc.lineAt(context.pos);
      const line = lineObj.number - 1;
      const character = context.pos - lineObj.from;
      const triggerCharacter =
        context.pos > 0 && ['.', '@', ':'].includes(context.state.doc.sliceString(context.pos - 1, context.pos))
          ? context.state.doc.sliceString(context.pos - 1, context.pos)
          : undefined;

      let lspItems: LspCompletionItem[] = [];
      if (lspStatusRef.current === 'ready' && onRequestCompletionsRef.current && filePathRef.current) {
        const abortController = new AbortController();
        context.addEventListener('abort', () => abortController.abort());
        lspItems = await onRequestCompletionsRef.current({
          filePath: filePathRef.current,
          content: context.state.doc.toString(),
          line,
          character,
          triggerCharacter,
          signal: abortController.signal,
        });
      }

      const items =
        lspItems.length > 0
          ? lspItems
          : getFallbackCompletions(language, workspaceFilesRef.current, afterDot);

      if (items.length === 0) return null;

      return {
        from: word ? word.from : context.pos,
        options: items.map(toCodeMirrorCompletion),
        validFor: /^[A-Za-z_@][A-Za-z0-9_]*$/,
      };
    };

    const hoverExt = hoverTooltip(
      async (view, pos) => {
        if (lspStatusRef.current !== 'ready' || !onRequestHoverRef.current || !filePathRef.current) {
          return null;
        }
        const lineObj = view.state.doc.lineAt(pos);
        const contents = await onRequestHoverRef.current({
          filePath: filePathRef.current,
          content: view.state.doc.toString(),
          line: lineObj.number - 1,
          character: pos - lineObj.from,
        });
        if (!contents) return null;

        const wordRange = view.state.wordAt(pos) ?? { from: pos, to: pos };
        return {
          pos: wordRange.from,
          end: wordRange.to,
          above: true,
          create() {
            const dom = document.createElement('div');
            dom.className = 'cm-lsp-hover';
            dom.textContent = contents;
            return { dom };
          },
        };
      },
      { hideOnChange: true },
    );

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        bracketMatching(),
        closeBrackets(),
        indentOnInput(),
        history(),
        lintGutter(),
        autocompletion({
          override: [completionSource],
          activateOnTyping: true,
          icons: true,
          maxRenderedOptions: 40,
        }),
        hoverExt,
        keymap.of([
          ...closeBracketsKeymap,
          ...completionKeymap,
          ...defaultKeymap,
          ...historyKeymap,
          indentWithTab,
        ]),
        StreamLanguage.define(language === 'bicep' ? kotlin : csharp),
        EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
        themeCompartmentRef.current.of(themeExt),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [ariaLabel, language]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: themeCompartmentRef.current.reconfigure([
        buildEditorTheme(theme),
        syntaxHighlighting(theme === 'darcula' ? darculaHighlight : intellijLightHighlight),
      ]),
    });
  }, [theme]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
      });
    }
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const doc = view.state.doc;
    const cmDiagnostics: Diagnostic[] = diagnostics.map((diag) => {
      const startLineNum = Math.min(Math.max(1, diag.line + 1), doc.lines);
      const startLine = doc.line(startLineNum);
      const from = Math.min(startLine.from + Math.max(0, diag.column), startLine.to);
      const endLineNum = Math.min(Math.max(startLineNum, diag.endLine + 1), doc.lines);
      const endLine = doc.line(endLineNum);
      const rawTo = endLine.from + Math.max(0, diag.endColumn);
      const to = Math.max(from, Math.min(rawTo, endLine.to));
      return {
        from,
        to: to === from && from < doc.length ? from + 1 : to,
        severity: diag.severity === 'warning' ? 'warning' : diag.severity === 'info' ? 'info' : 'error',
        message: diag.code ? `${diag.code}: ${diag.message}` : diag.message,
      };
    });
    view.dispatch(setDiagnostics(view.state, cmDiagnostics));
  }, [diagnostics, value]);

  const errorCount = diagnostics.filter((item) => item.severity === 'error').length;
  const warningCount = diagnostics.filter((item) => item.severity === 'warning').length;

  const lspLabel =
    lspStatus === 'ready'
      ? `${statusMessages.lspReadyPrefix}: ${lspServerName ?? language}`
      : lspStatus === 'warming'
        ? statusMessages.lspWarmingLabel
        : statusMessages.lspFallbackLabel;

  const lspColor =
    lspStatus === 'ready'
      ? 'var(--accent-pass-bright)'
      : lspStatus === 'warming'
        ? 'var(--accent-checkpoint)'
        : 'var(--text-muted)';

  return (
    <div className="flex flex-col">
      <div
        ref={containerRef}
        className="h-[340px] w-full overflow-hidden border-b"
        style={{ borderColor: 'var(--border-hairline)' }}
      />
      <div
        className="font-mono-ide flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1 text-[11px]"
        style={{
          backgroundColor: 'var(--bg-tool)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-muted)',
        }}
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5" style={{ color: lspColor }}>
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: lspColor }}
              aria-hidden="true"
            />
            <span>{lspLabel}</span>
          </span>
          {lspStatus === 'fallback' && lspInstallHint ? (
            <span className="hidden xl:inline" title={lspInstallHint}>
              {lspInstallHint}
            </span>
          ) : (
            <span className="hidden sm:inline">{statusMessages.intellisenseShortcutHint}</span>
          )}
        </div>

        <div className="tabular-telemetry flex items-center gap-3">
          <span style={{ color: errorCount > 0 ? 'var(--accent-error)' : 'var(--text-muted)' }}>
            {errorCount} {errorCount === 1 ? 'error' : 'errors'}
          </span>
          <span style={{ color: warningCount > 0 ? 'var(--accent-checkpoint)' : 'var(--text-muted)' }}>
            {warningCount} {warningCount === 1 ? 'warn' : 'warns'}
          </span>
        </div>
      </div>
    </div>
  );
}
