"use client";

import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, BLUE, HOVER, NAVY, TOOLTIP } from "./theme";

type Stage = { stage: string; count: number; label: string };

export function FunnelChart({ stages }: { stages: Stage[] }) {
  return (
    <ResponsiveContainer width="100%" height={stages.length * 44}>
      <BarChart data={stages} layout="vertical" margin={{ right: 70 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="stage" width={150} tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={TOOLTIP} cursor={{ fill: HOVER }} />
        <Bar dataKey="count" name="Count" fill={BLUE} barSize={24} radius={[0, 6, 6, 0]} isAnimationActive={false}>
          <LabelList dataKey="label" position="right" fontSize={12} fill={NAVY} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
