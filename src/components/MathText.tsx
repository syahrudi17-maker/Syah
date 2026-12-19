import { Fragment, useMemo } from 'react';
import katex from 'katex';

interface MathSegment {
  type: 'text' | 'inline' | 'display';
  value: string;
}

/**
 * Safely splits text containing LaTeX delimiters:
 *  - Display: $$...$$ or \[...\]
 *  - Inline:  $...$ or \(...\)
 * Non-math text is rendered strictly as React text nodes (no raw HTML injection).
 * Math expressions are rendered with KaTeX trust:false & maxExpand:1000.
 */
export function splitLatexSegments(input: string): MathSegment[] {
  if (!input) return [];
  const pattern = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\\])+?(?<!\s)\$)/g;
  const segments: MathSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: input.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({ type: 'display', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      segments.push({ type: 'display', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      segments.push({ type: 'inline', value: token.slice(2, -2).trim() });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({ type: 'inline', value: token.slice(1, -1).trim() });
    } else {
      segments.push({ type: 'text', value: token });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', value: input.slice(lastIndex) });
  }
  return segments;
}

function renderKatexSafe(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
      maxExpand: 1000,
    });
  } catch {
    return tex;
  }
}

export function MathText({
  text,
  className = '',
  preserveNewlines = true,
}: {
  text?: string | null;
  className?: string;
  preserveNewlines?: boolean;
}) {
  const segments = useMemo(() => splitLatexSegments(text ?? ''), [text]);

  if (!text) return null;

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          if (!preserveNewlines) return <Fragment key={idx}>{seg.value}</Fragment>;
          const lines = seg.value.split('\n');
          return (
            <Fragment key={idx}>
              {lines.map((line, li) => (
                <Fragment key={li}>
                  {li > 0 && <br />}
                  {line}
                </Fragment>
              ))}
            </Fragment>
          );
        }
        const html = renderKatexSafe(seg.value, seg.type === 'display');
        if (seg.type === 'display') {
          return (
            <span
              key={idx}
              className="block overflow-x-auto py-1"
              // KaTeX sanitized output with trust:false and strict:'ignore'
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        return (
          <span
            key={idx}
            // KaTeX sanitized output with trust:false and strict:'ignore'
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
}

export const LATEX_SNIPPETS: Array<{ label: string; insert: string; title: string }> = [
  { label: 'a/b', insert: '$\\frac{a}{b}$', title: 'Pecahan' },
  { label: '√x', insert: '$\\sqrt{x}$', title: 'Akar kuadrat' },
  { label: 'xⁿ', insert: '$x^{2}$', title: 'Pangkat' },
  { label: 'xᵢ', insert: '$x_{1}$', title: 'Subskrip' },
  { label: 'lim', insert: '$\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1$', title: 'Limit' },
  { label: '∫', insert: '$\\int_{a}^{b} f(x)\\,dx$', title: 'Integral tentu' },
  { label: 'Σ', insert: '$\\sum_{i=1}^{n} x_i$', title: 'Notasi Sigma' },
  { label: 'd/dx', insert: '$\\frac{d}{dx}\\left(x^n\\right) = nx^{n-1}$', title: 'Turunan' },
  { label: '[M]', insert: '$$\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}$$', title: 'Matriks 2×2' },
  { label: '≤ ≥ ≠', insert: '$\\leq$ ', title: 'Pertidaksamaan (≤)' },
  { label: '±', insert: '$\\pm$', title: 'Plus-minus' },
  { label: 'π θ ∞', insert: '$\\pi$', title: 'Simbol Pi' },
  { label: '$$…$$', insert: '\n$$\n\n$$\n', title: 'Blok rumus tengah' },
];

export function LatexToolbar({
  onInsert,
  compact = false,
}: {
  onInsert: (snippet: string) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-t-md border border-b-0 border-slate-300 bg-slate-50 px-2 py-1.5">
      <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        LaTeX:
      </span>
      {(compact ? LATEX_SNIPPETS.slice(0, 9) : LATEX_SNIPPETS).map((s) => (
        <button
          key={s.label}
          type="button"
          title={s.title}
          onClick={() => onInsert(s.insert)}
          className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

export function LatexField({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  required = false,
  compact = false,
  hint,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  compact?: boolean;
  hint?: string;
}) {
  const hasMath = /\$|\\\[|\\\(/.test(value);
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-slate-700">
        {label} {required && <span className="text-rose-600">*</span>}
      </label>
      <div>
        <LatexToolbar
          compact={compact}
          onInsert={(snippet) => {
            const sep = value && !value.endsWith(' ') && !value.endsWith('\n') && !snippet.startsWith('\n') ? ' ' : '';
            onChange(`${value}${sep}${snippet}`);
          }}
        />
        <textarea
          rows={rows}
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder ?? 'Ketik teks biasa atau rumus LaTeX, misal: Tentukan nilai $\\lim_{x \\to 2} \\frac{x^2-4}{x-2}$'}
          className="w-full rounded-b-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none"
        />
      </div>
      {hasMath && (
        <div className="rounded-md border border-blue-100 bg-blue-50/50 px-3 py-2 text-sm text-slate-900">
          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-blue-700">
            Pratinjau LaTeX
          </div>
          <MathText text={value} />
        </div>
      )}
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}
