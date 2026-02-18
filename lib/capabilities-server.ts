import { getCapabilitiesState } from './capabilities-service';
import type { CapabilitiesState } from './capabilities';

export async function loadCapabilities(userId: number | null = null): Promise<CapabilitiesState> {
  return getCapabilitiesState(userId);
}
