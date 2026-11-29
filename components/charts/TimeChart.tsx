"use client";

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money, shortDate } from "@/lib/format";
import { AXIS, BLUE, GRID, NAVY, TOOLTIP } from "./theme";

type Point = { date: string; confirmed: number; confirmedValue: number; goal: number | null };

type Props = { points: Point[]; measure: "confirmedValue" | "confirmed" };

export function TimeChart({ points, measure }: Props) {
  const isMoney = measure === "confirmedValue";
  const format = (v: number) => (isMoney ? money(v) : String(v));
  // Real timestamps, so uneven gaps between changes keep their true width.
  const rows = points.map((p) => ({ ...p, time: Date.parse(p.date) }));
  const day = (time: number) => shortDate(new Date(time).toISOString().slice(0, 10));

  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={rows} margin={{ top: 8, right: 12 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis
          dataKey="time" type="number" domain={["dataMin", "dataMax"]} tickFormatter={(t) => day(t).slice(0, -5)}
          tick={AXIS} tickLine={false} stroke={GRID} minTickGap={24}
        />
        <YAxis tickFormatter={format} tick={AXIS} tickLine={false} axisLine={false} width={60} allowDecimals={false} />
        <Tooltip contentStyle={TOOLTIP} labelFormatter={(t) => day(Number(t))} formatter={(v) => format(Number(v))} />
        {!isMoney && (
          <Legend wrapperStyle={{ fontSize: 12 }} formatter={(name) => <span style={{ color: NAVY }}>{name}</span>} />
        )}
        <Line
          type="stepAfter" dataKey={measure} name={isMoney ? "Confirmed value" : "Confirmed"}
          stroke={BLUE} strokeWidth={2} dot={false} isAnimationActive={false}
        />
        {!isMoney && (
          <Line
            type="stepAfter" dataKey="goal" name="Target" stroke={NAVY} strokeWidth={2}
            strokeDasharray="6 4" dot={false} isAnimationActive={false}
          />
        )}
      </LineChart>
    </ResponsiveContainer>
  );
}
