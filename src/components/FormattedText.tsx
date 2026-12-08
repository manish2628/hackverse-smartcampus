import React from 'react';

interface FormattedTextProps {
  text: string;
}

// Safely render lightweight markdown-style headings, bullets, and bold text without raw HTML injection
export const FormattedText: React.FC<FormattedTextProps> = ({ text }) => {
  const lines = text.split('\n');

  const renderInlineBold = (line: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={idx} className="font-semibold text-slate-900">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="space-y-2 text-sm leading-relaxed text-slate-700">
      {lines.map((rawLine, index) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={index} className="h-1" />;
        }

        if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
          const cleanHeading = line.replace(/^#{1,3}\s+/, '');
          return (
            <h4 key={index} className="font-semibold text-slate-900 text-sm pt-1">
              {renderInlineBold(cleanHeading)}
            </h4>
          );
        }

        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="text-blue-700 font-bold mt-0.5 select-none" aria-hidden="true">
                •
              </span>
              <span>{renderInlineBold(line.slice(2))}</span>
            </div>
          );
        }

        const numberedMatch = line.match(/^(\d+\.)\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 tabular-nums shrink-0">
                {numberedMatch[1]}
              </span>
              <span>{renderInlineBold(numberedMatch[2])}</span>
            </div>
          );
        }

        return <p key={index}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
};
