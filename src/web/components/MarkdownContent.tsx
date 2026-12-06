import { isValidElement, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownContentProps {
  markdown: string;
  copyLabel: string;
  copiedLabel: string;
}

function extractTextFromChildren(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextFromChildren).join('');
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractTextFromChildren(node.props.children);
  }
  return '';
}

function CopyablePre({
  children,
  copyLabel,
  copiedLabel,
}: {
  children?: ReactNode;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const codeText = extractTextFromChildren(children).replace(/\n$/, '');
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(codeText).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="group relative mb-4">
      <button
        type="button"
        onClick={handleCopy}
        className="ide-focus font-mono-ide absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] opacity-85 transition-opacity hover:opacity-100"
        style={{
          backgroundColor: 'var(--bg-tool)',
          borderColor: copied ? 'var(--accent-pass)' : 'var(--border-hairline)',
          color: copied ? 'var(--accent-pass-bright)' : 'var(--text-bright)',
        }}
        aria-label={copied ? copiedLabel : copyLabel}
      >
        {copied ? (
          <Check className="h-3 w-3" aria-hidden="true" />
        ) : (
          <Copy className="h-3 w-3" aria-hidden="true" />
        )}
        <span>{copied ? copiedLabel : copyLabel}</span>
      </button>
      <pre className="!mb-0 pr-16">{children}</pre>
    </div>
  );
}

export function MarkdownContent({ markdown, copyLabel, copiedLabel }: MarkdownContentProps) {
  return (
    <div className="lesson-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre({ children }) {
            return (
              <CopyablePre copyLabel={copyLabel} copiedLabel={copiedLabel}>
                {children}
              </CopyablePre>
            );
          },
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
