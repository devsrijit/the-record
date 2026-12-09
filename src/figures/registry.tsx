import type { ComponentType } from "react";

import { CostIntervals } from "./CostIntervals";
import { EpisodeMatrix } from "./EpisodeMatrix";
import { GemmaRhythm } from "./GemmaRhythm";
import { MinistralStack } from "./MinistralStack";
import { NemotronLayers } from "./NemotronLayers";
import { SpeedLanes } from "./SpeedLanes";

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
  "ministral-stack": (p) => <MinistralStack {...p} />,
  "nemotron-layers": (p) => <NemotronLayers {...p} />,
  speed: (p) => <SpeedLanes {...p} />,
  "speed-opt-hf": (p) => <SpeedLanes {...p} focus="opt-hf" />,
  "speed-opt-nemotron": (p) => <SpeedLanes {...p} focus="opt-nemotron" />,
  "speed-opt-mistral": (p) => <SpeedLanes {...p} focus="opt-mistral" />,
  "speed-opt-gpt-oss": (p) => <SpeedLanes {...p} focus="opt-gpt-oss" />,
  "speed-opt-meta": (p) => <SpeedLanes {...p} focus="opt-meta" />,
};
