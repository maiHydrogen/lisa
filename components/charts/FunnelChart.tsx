"use client";

import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, BLUE, NAVY, TOOLTIP } from "./theme";

type Stage = { stage: string; count: number; label: string };

export function FunnelChart({ stages }: { stages: Stage[] }) {
  return (
    <ResponsiveContainer width="100%" height={stages.length * 44}>
      <BarChart data={stages} layout="vertical" margin={{ right: 70 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="stage" width={130} tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={TOOLTIP} cursor={{ fill: "#eef4ff" }} />
        <Bar dataKey="count" name="Count" fill={BLUE} barSize={22} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          <LabelList dataKey="label" position="right" fontSize={12} fill={NAVY} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
