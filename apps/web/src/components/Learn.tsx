import { Link2 } from 'lucide-react';

/** Renders text with the given quotes highlighted (red flags, C10). */
export function Highlight({ text, quotes }: { text: string; quotes: string[] }) {
  const qs = quotes.filter((q) => q && text.includes(q)).sort((a, b) => b.length - a.length);
  if (!qs.length) return <>{text}</>;
  const re = new RegExp(`(${qs.map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
  return (
    <>
      {text.split(re).map((part, i) =>
        qs.includes(part) ? (
          <mark key={i} className="rounded-md bg-red-100 px-1 font-bold text-danger-dark underline decoration-danger decoration-wavy underline-offset-4">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

/** Fake link inside a scam scene — never navigates anywhere (P10). */
export function LinkChip({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} className="mx-0.5 inline-flex items-center gap-1 rounded-md px-1 font-bold text-blue-600 underline">
      <Link2 size={16} /> {label}
    </button>
  );
}
