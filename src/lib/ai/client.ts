/**
 * Thin wrapper around @anthropic-ai/sdk. The whole point of the wrapper is
 * laziness: importing this module (or even calling getAnthropicClient()
 * inside a request handler that never runs) must never throw just because
 * ANTHROPIC_API_KEY is unset in this environment. The error only surfaces
 * when a caller actually tries to make a request.
 */

import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export class MissingAnthropicKeyError extends Error {
  constructor() {
    super(
      "Live generation needs an Anthropic API key — add ANTHROPIC_API_KEY in your environment. The seeded demo org already has certified manuals to explore."
    );
    this.name = "MissingAnthropicKeyError";
  }
}

let cached: Anthropic | null = null;

/**
 * Lazily constructs (and caches) the Anthropic client. Throws
 * MissingAnthropicKeyError — never a raw SDK error — when the key is unset,
 * so route handlers can catch that one class and render a clean message.
 */
export function getAnthropicClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new MissingAnthropicKeyError();
  }
  if (!cached) {
    cached = new Anthropic({ apiKey });
  }
  return cached;
}

/** Non-throwing check for UI/route code that wants to branch before calling the client. */
export function hasAnthropicKey(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

export const DRAFTING_MODEL = "claude-opus-5";
export const SECONDARY_MODEL = "claude-haiku-4-5";

/**
 * Published per-token pricing for claude-opus-5, in USD cents per token.
 * Source: plan §4 ("Model configuration (locked)") — $5 / $25 per MTok
 * input/output. This is a placeholder-labelled rate per the task brief:
 * swap for exact metered pricing if/when it's wired up elsewhere.
 *   $5  / 1,000,000 tokens  = 0.0005 cents/token
 *   $25 / 1,000,000 tokens  = 0.0025 cents/token
 * Cache read/write follow the standard Anthropic multipliers (~0.1x read,
 * ~1.25x write) off the input rate.
 */
export const OPUS_5_PRICE_CENTS_PER_TOKEN = {
  input: 0.0005,
  output: 0.0025,
  cacheRead: 0.0005 * 0.1,
  cacheWrite: 0.0005 * 1.25,
};

export interface UsageLike {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
}

/** Computes total cost in integer cents (rounded) from token usage, per OPUS_5_PRICE_CENTS_PER_TOKEN. */
export function computeCostCents(usage: UsageLike): number {
  const cents =
    usage.inputTokens * OPUS_5_PRICE_CENTS_PER_TOKEN.input +
    usage.outputTokens * OPUS_5_PRICE_CENTS_PER_TOKEN.output +
    usage.cacheReadTokens * OPUS_5_PRICE_CENTS_PER_TOKEN.cacheRead +
    usage.cacheCreationTokens * OPUS_5_PRICE_CENTS_PER_TOKEN.cacheWrite;
  return Math.max(0, Math.round(cents));
}
