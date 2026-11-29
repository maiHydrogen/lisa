"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money } from "@/lib/format";
import { AXIS, BLUE, GRID, HOVER, NAVY, TOOLTIP } from "./theme";

type Row = { name: string; value: number; actual: boolean };

export function PlanChart({ rows }: { rows: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={rows} margin={{ top: 20 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="name" tick={AXIS} tickLine={false} stroke={GRID} interval={0} />
        <YAxis tickFormatter={money} tick={AXIS} tickLine={false} axisLine={false} width={60} />
        <Tooltip contentStyle={TOOLTIP} cursor={{ fill: HOVER }} formatter={(v) => money(Number(v))} />
        <Bar dataKey="value" name="Amount" barSize={52} radius={[6, 6, 0, 0]} isAnimationActive={false}>
          {rows.map((row) => (
            <Cell key={row.name} fill={row.actual ? BLUE : "#ffffff"} stroke={row.actual ? BLUE : NAVY}
              strokeDasharray={row.actual ? undefined : "6 4"} />
          ))}
          <LabelList dataKey="value" position="top" fontSize={12} fill={NAVY} formatter={(v) => money(Number(v))} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
