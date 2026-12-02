import React from 'react';

export function SiteCreditFooter({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <footer
      className={`no-print text-center text-xs text-ink-3 ${
        compact ? 'py-4 px-4 border-t border-line' : 'py-8 px-4 border-t border-line'
      } ${className}`}
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-3">
        <span>© {new Date().getFullYear()} PharmaCookies Cloud</span>
        <span className="hidden sm:inline text-line-2">•</span>
        <span>
          Design and Development by{' '}
          <a
            href="https://www.believerssoftware.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-brand hover:underline"
          >
            Believers Software
          </a>
        </span>
      </div>
    </footer>
  );
}
