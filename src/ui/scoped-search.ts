import type { SpliceSample, SpliceSearchRequest } from "../splice/api";
import type { SampleSearchParams } from "./sample-search";

export function matchesSampleFilters(sample: SpliceSample, params: SampleSearchParams): boolean {
  const ids = new Set(sample.tags.map(tag => tag.uuid));
  if (![...params.tags.map(tag => tag.uuid), ...params.instruments, ...params.genres].every(id => ids.has(id))) return false;
  if (params.sampleType != "any" && sample.asset_category_slug != params.sampleType) return false;
  if (params.musicKey && sample.key != params.musicKey) return false;
  if (params.chordType && sample.chord_type != params.chordType) return false;
  if (params.bpmType == "exact" && params.bpm?.bpm && sample.bpm != Number(params.bpm.bpm)) return false;
  if (params.bpmType == "range" && params.bpm && (sample.bpm == null || (params.bpm.minBpm != null && sample.bpm < params.bpm.minBpm) || (params.bpm.maxBpm != null && sample.bpm > params.bpm.maxBpm))) return false;
  return true;
}

export function applySampleFilters(request: SpliceSearchRequest, params: SampleSearchParams) {
  const vars = request.variables;
  vars.tags = [...params.tags.map(tag => tag.uuid), ...params.instruments, ...params.genres];
  vars.key = params.musicKey ?? undefined;
  vars.chord_type = params.chordType ?? undefined;
  vars.asset_category_slug = params.sampleType == "any" ? undefined : params.sampleType;
  if (params.bpmType == "exact") vars.bpm = params.bpm?.bpm;
  else { vars.min_bpm = params.bpm?.minBpm; vars.max_bpm = params.bpm?.maxBpm; }
  vars.sort = params.sortBy;
  if (params.sortBy == "random") vars.random_seed = params.seed;
}

export function hasSampleFilters(params: SampleSearchParams) {
  return !!(params.tags.length || params.instruments.length || params.genres.length || params.musicKey || params.chordType || params.bpm || params.sampleType != "any");
}
