import type { CentreDirectoryMode } from './centreFoundation';

/** Only the view selector is accepted. Never accept a caller UID, role, scope or evidence. */
export function parseDirectoryRequest(payload: unknown): CentreDirectoryMode | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const data = payload as Record<string, unknown>;
  if (Object.keys(data).length !== 1) return null;
  return data.mode === 'admin' || data.mode === 'head' ? data.mode : null;
}

/** Firebase's callable auth verifies the token; recheck current Auth user and revocation time. */
export function isCurrentDirectorySession(authTime: unknown, account: {disabled: boolean; tokensValidAfterTime?: string}): boolean {
  if (account.disabled !== false || typeof authTime !== 'number' || !Number.isSafeInteger(authTime) || authTime <= 0) return false;
  if (account.tokensValidAfterTime === undefined) return false;
  const validAfter = Date.parse(account.tokensValidAfterTime);
  return Number.isFinite(validAfter) && authTime * 1000 >= validAfter;
}
