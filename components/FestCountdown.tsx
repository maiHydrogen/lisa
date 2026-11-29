import { shortDate } from "@/lib/format";
import type { festContext } from "@/lib/metrics";

type Props = { fest: ReturnType<typeof festContext>; seasonStart: string };

/** Where the simulation clock sits between the start of outreach and the fest. */
export function FestCountdown({ fest, seasonStart }: Props) {
  const total = Date.parse(fest.festStarts) - Date.parse(seasonStart);
  const elapsed = total - fest.daysToFest * 86_400_000;
  const progress = Math.min(100, Math.max(0, (elapsed / total) * 100));
  const label = fest.daysToFest > 0
    ? fest.daysToFest >= 14 ? `T-${Math.round(fest.daysToFest / 7)} wks` : `T-${fest.daysToFest} days`
    : fest.daysAfterFest > 0 ? `+${fest.daysAfterFest} days` : "Fest week";

  return (
    <div className="rounded-xl border border-line bg-white p-3">
      <div className="flex items-center justify-between text-sm">
        <span className="font-bold">Fest countdown</span>
        <span className="font-bold text-accent">{label}</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-gray-200">
        <div className="h-1.5 rounded-full bg-gradient-to-r from-accent to-accent2" style={{ width: `${progress}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-muted">
        <span>T-12 Kit</span><span>T-8 50% Adv</span><span className="font-bold text-navy">T-2 Bal</span>
      </div>
      <p className="mt-2 text-[11px] text-muted">
        {fest.festName}: {shortDate(fest.festStarts).slice(0, -5)} to {shortDate(fest.festEnds)}
      </p>
    </div>
  );
}
