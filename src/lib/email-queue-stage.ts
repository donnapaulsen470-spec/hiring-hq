import { Prisma } from "@prisma/client";

import { PIPELINE_STAGES, STAGE_LABELS, type PipelineStage } from "@/lib/constants";

export type QueueStageTab = "all" | PipelineStage;

type VisibleQueueStageTab = {
  id: QueueStageTab;
  label: string;
  count: number;
};

function isPipelineStage(value: string): value is PipelineStage {
  return PIPELINE_STAGES.includes(value as PipelineStage);
}

export function resolveQueueStageTab(value: string | undefined): QueueStageTab {
  if (!value) {
    return "all";
  }

  return isPipelineStage(value) ? value : "all";
}

export function emailQueueStageWhere(stage: QueueStageTab): Prisma.EmailQueueWhereInput {
  if (stage === "all") {
    return {};
  }

  return {
    candidate: {
      stage,
    },
  };
}

export function buildVisibleQueueStageTabs(
  stageCounts: Partial<Record<PipelineStage, number>>,
  selectedStage: QueueStageTab,
): VisibleQueueStageTab[] {
  const visibleStages = PIPELINE_STAGES.filter((stage) => {
    const count = stageCounts[stage] ?? 0;
    return count > 0 || selectedStage === stage;
  });

  return [
    {
      id: "all",
      label: "All",
      count: Object.values(stageCounts).reduce((sum, value) => sum + (value ?? 0), 0),
    },
    ...visibleStages.map((stage) => ({
      id: stage,
      label: STAGE_LABELS[stage] ?? stage,
      count: stageCounts[stage] ?? 0,
    })),
  ];
}
