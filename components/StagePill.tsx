import { stageLabel } from "@/lib/format";
import type { Stage } from "@/lib/types";
import { Pill, type Tone } from "./ui";

const TONE: Partial<Record<Stage, Tone>> = {
  partner_confirmed: "green", negotiating: "indigo", proposal_sent: "indigo", lost: "red", withdrawn: "red",
};

export const StagePill = ({ stage }: { stage: Stage }) => <Pill tone={TONE[stage] ?? "gray"}>{stageLabel(stage)}</Pill>;
