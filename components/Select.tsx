import { ChevronDown } from "lucide-react";

type Props = React.SelectHTMLAttributes<HTMLSelectElement> & { wrapperClass?: string };

/** A native select (keyboard and screen-reader friendly) in the app's rounded style. */
export function Select({ wrapperClass = "", className = "", children, ...props }: Props) {
  return (
    <span className={`relative inline-flex ${wrapperClass}`}>
      <select
        {...props}
        className={`w-full cursor-pointer appearance-none rounded-xl border border-line bg-white py-2 pr-9 pl-3 text-sm text-navy shadow-sm transition hover:border-indigo-200 focus:border-accent focus:ring-2 focus:ring-indigo-100 focus:outline-none ${className}`}
      >
        {children}
      </select>
      <ChevronDown size={16} aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
    </span>
  );
}
