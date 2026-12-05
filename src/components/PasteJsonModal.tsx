import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { buildSampleScanHoldingsJson } from '../services/cantonScanApi';

interface PasteJsonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportJson: (jsonText: string) => void;
}

export function PasteJsonModal({
  isOpen,
  onClose,
  onImportJson,
}: PasteJsonModalProps) {
  const [rawText, setRawText] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setParseError(null);
    if (!rawText.trim()) {
      setParseError('Paste a JSON response from POST /v2/holdings/state.');
      return;
    }
    try {
      onImportJson(rawText);
      setRawText('');
      onClose();
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Unable to parse JSON payload.',
      );
    }
  };

  const handleInsertSample = () => {
    setParseError(null);
    const sample = buildSampleScanHoldingsJson();
    setRawText(JSON.stringify(sample, null, 2));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-json-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-2xl rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-md">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div>
            <h2
              id="paste-json-title"
              className="text-lg font-semibold tracking-tight text-[var(--text-primary)]"
            >
              Import Canton Scan Holdings JSON
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Paste a response from{' '}
              <code className="font-mono text-xs text-[var(--text-primary)]">
                POST /v2/holdings/state
              </code>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="scan-json-textarea"
                className="text-sm font-medium text-[var(--text-primary)]"
              >
                Response Payload
              </label>
              <button
                type="button"
                onClick={handleInsertSample}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                Insert Demo Payload
              </button>
            </div>
            <textarea
              id="scan-json-textarea"
              rows={10}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder='{ "active_contracts": [ ... ] }'
              className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 p-3 text-xs font-mono text-[var(--text-primary)] placeholder:text-stone-400 focus:border-teal-600 focus:bg-[var(--surface)] focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              spellCheck={false}
            />
            {parseError && (
              <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                {parseError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-stone-300 dark:border-stone-700 bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text-secondary)] hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors duration-150 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-lg bg-teal-700 hover:bg-teal-800 px-5 text-sm font-medium text-white transition-colors duration-150 cursor-pointer"
            >
              Analyze JSON
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
