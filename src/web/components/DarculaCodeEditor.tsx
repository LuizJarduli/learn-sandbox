import { useEffect, useRef } from 'react';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { csharp, kotlin } from '@codemirror/legacy-modes/mode/clike';
import { Compartment, EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import type { ThemeMode } from '../../shared/progress-schema.js';

interface DarculaCodeEditorProps {
  value: string;
  theme: ThemeMode;
  language?: 'csharp' | 'bicep';
  ariaLabel: string;
  onChange: (nextValue: string) => void;
}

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

export function DarculaCodeEditor({
  value,
  theme,
  language = 'csharp',
  ariaLabel,
  onChange,
}: DarculaCodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const themeCompartmentRef = useRef(new Compartment());
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const parent = containerRef.current;
    if (!parent) return;

    const themeExt = [
      buildEditorTheme(theme),
      syntaxHighlighting(theme === 'darcula' ? darculaHighlight : intellijLightHighlight),
    ];

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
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

  return (
    <div
      ref={containerRef}
      className="h-[340px] w-full overflow-hidden border-b"
      style={{ borderColor: 'var(--border-hairline)' }}
    />
  );
}
