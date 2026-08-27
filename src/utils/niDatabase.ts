// VAELOR NUTRITIONAL INTELLIGENCE TIERED DATABASE ADAPTER
import { NI_CORE_DATABASE_GENERATED } from "./niCoreDatabase.generated";
import { loadTier2Shard } from "./tier2/index";
import { NIFood } from "../types";

/**
 * Tier 1 Core Database (~15,000 foundational, Indian, USDA, and whole foods).
 * Synchronously loaded in-memory (<1.1 MB payload, <12 MB heap, <15 ms parse).
 */
export const NI_CORE_DATABASE: NIFood[] = NI_CORE_DATABASE_GENERATED;

/**
 * Default database reference (Tier 1 Core) for backwards compatibility.
 */
export const NI_DATABASE: NIFood[] = NI_CORE_DATABASE;

export { loadTier2Shard };

/**
 * Asynchronously loads Tier 2 records on-demand for specific search tokens,
 * loading ONLY the lightweight shard matching the query (e.g. "am" -> ~50 kB).
 * Never loads all 485,000 records into memory.
 */
export async function loadTier2ForTokens(prefixes: string[]): Promise<NIFood[]> {
  const seenPrefixes = new Set<string>();
  const validPrefixes = prefixes
    .map(p => p.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 2))
    .filter(p => {
      if (!p || seenPrefixes.has(p)) return false;
      seenPrefixes.add(p);
      return true;
    });

  if (validPrefixes.length === 0) return [];

  const shardPromises = validPrefixes.map(p => loadTier2Shard(p));
  const shardArrays = await Promise.all(shardPromises);
  return shardArrays.flat();
}

/**
 * Backwards compatibility helper.
 */
export async function loadExtendedDatabase(): Promise<NIFood[]> {
  return NI_CORE_DATABASE;
}

/**
 * Backwards compatibility helper.
 */
export function getCachedExtendedDatabase(): NIFood[] | null {
  return null;
}
