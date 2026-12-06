import { createAirlabsUsageStore } from '../data/airlabs';
import { createQuotaStore, type KV } from '../schedule/quota';
import type { Service } from './verify';

/** Kulcscserénél az adott szolgáltatás tárolt keret- vagy használati állapota nulláról indul. */
export async function resetServiceState(service: Service, kv: KV): Promise<void> {
  try {
    if (service === 'aerodatabox') await createQuotaStore(kv).clear();
    else await createAirlabsUsageStore(kv).reset();
  } catch {
    // a nullázás hiánya csak a kijelzést érinti
  }
}
