import type { ComponentType } from "react";

import { CostIntervals } from "./CostIntervals";
import { EpisodeMatrix } from "./EpisodeMatrix";
import { GemmaRhythm } from "./GemmaRhythm";
import { LossCurve } from "./LossCurve";
import { MinistralStack } from "./MinistralStack";
import { NemotronLayers } from "./NemotronLayers";
import { PrepPipeline } from "./PrepPipeline";
import { JobSpread, MedianRule, TokenizerSpread } from "./SpeedJobs";
import { SpeedLanes } from "./SpeedLanes";
import { WholeRunGain } from "./WholeRunGain";

export type FigureProps = { title: string };

/**
 * Every visual a writeup can place with `:::figure{name="..."}`. A test checks that each name a
 * writeup uses exists here, so a typo fails the build, not the page.
 */
export const FIGURES: Record<string, ComponentType<FigureProps>> = {
  episodes: (p) => <EpisodeMatrix {...p} />,
  "episodes-mistral": (p) => <EpisodeMatrix {...p} models={["mistral"]} />,
  "episodes-nemotron": (p) => <EpisodeMatrix {...p} models={["nemotron"]} />,
  "episodes-gemma": (p) => <EpisodeMatrix {...p} models={["gemma"]} />,
  cost: (p) => <CostIntervals {...p} />,
  "cost-mistral": (p) => <CostIntervals {...p} models={["mistral"]} />,
  "cost-nemotron": (p) => <CostIntervals {...p} models={["nemotron"]} />,
  "cost-gemma": (p) => <CostIntervals {...p} models={["gemma"]} />,
  "gemma-rhythm": (p) => <GemmaRhythm {...p} />,
  "loss-mistral": (p) => <LossCurve {...p} model="mistral" />,
  "loss-nemotron": (p) => <LossCurve {...p} model="nemotron" />,
  "loss-gemma": (p) => <LossCurve {...p} model="gemma" />,
  "ministral-stack": (p) => <MinistralStack {...p} />,
  "nemotron-layers": (p) => <NemotronLayers {...p} />,
  "gain-opt-nemotron": (p) => <WholeRunGain {...p} slug="opt-nemotron" />,
  "jobs-opt-gpt-oss": (p) => <JobSpread {...p} focus="opt-gpt-oss" />,
  "median-opt-meta": (p) => <MedianRule {...p} />,
  "tokenizers-opt-mistral": (p) => <TokenizerSpread {...p} focus="opt-mistral" />,
  "prep-pipeline": (p) => <PrepPipeline {...p} />,
  speed: (p) => <SpeedLanes {...p} />,
  "speed-opt-hf": (p) => <SpeedLanes {...p} focus="opt-hf" />,
  "speed-opt-nemotron": (p) => <SpeedLanes {...p} focus="opt-nemotron" />,
  "speed-opt-mistral": (p) => <SpeedLanes {...p} focus="opt-mistral" />,
  "speed-opt-gpt-oss": (p) => <SpeedLanes {...p} focus="opt-gpt-oss" />,
  "speed-opt-meta": (p) => <SpeedLanes {...p} focus="opt-meta" />,
};
