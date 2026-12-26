import chess from "../../content/projects/chess-variants.json";
import jev from "../../content/projects/jev-gate.json";
import sim from "../../content/projects/sim_exploration.json";
import compression from "../../content/projects/model-compression.json";
import { renderReadme, type ReadmeSnapshot, type RenderedReadme } from "./readme";
const snapshots: Record<string, ReadmeSnapshot> = {
  "chess-variants": chess,
  "jev-gate": jev,
  "sim_exploration": sim,
  "model-compression": compression,
};

export async function getProjectReadme(key: string): Promise<RenderedReadme> {
  const source = snapshots[key];
  if (!source) throw new Error(`No README snapshot for project ${key}`);
  return { ...source, html: await renderReadme(source) };
}
