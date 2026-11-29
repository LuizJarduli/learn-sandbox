import { AlertTriangle, X } from 'lucide-react';
import type { ToolHealthReport } from '../../shared/progress-schema.js';
import type { StudioMessages } from '../i18n/messages.js';

interface ToolHealthBannerProps {
  toolHealth: ToolHealthReport | null;
  dismissed: boolean;
  messages: StudioMessages;
  onDismiss: () => void;
}

export function ToolHealthBanner({
  toolHealth,
  dismissed,
  messages,
  onDismiss,
}: ToolHealthBannerProps) {
  if (dismissed || !toolHealth) return null;

  const missingTools = toolHealth.tools.filter((tool) => !tool.available);
  if (missingTools.length === 0) return null;

  return (
    <div
      role="status"
      className="border-b px-4 py-2 text-xs"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--accent-checkpoint)',
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-checkpoint)' }} aria-hidden="true" />
          <span className="font-medium" style={{ color: 'var(--text-bright)' }}>
            {messages.missingToolsBannerPrefix}
          </span>
          {missingTools.map((tool) => (
            <span
              key={tool.name}
              className="inline-flex items-center gap-1.5 rounded border px-2 py-0.5"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <span className="font-mono-ide font-semibold" style={{ color: 'var(--accent-checkpoint)' }}>
                {tool.name}
              </span>
              {tool.installHint ? (
                <code className="font-mono-ide" style={{ color: 'var(--text-primary)' }}>
                  {tool.installHint}
                </code>
              ) : null}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="ide-focus inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs"
          style={{ color: 'var(--text-muted)' }}
          aria-label={messages.dismissLabel}
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{messages.dismissLabel}</span>
        </button>
      </div>
    </div>
  );
}
