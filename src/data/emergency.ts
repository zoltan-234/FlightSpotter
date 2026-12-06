const EMERGENCY = new Set(['7500', '7600', '7700']);

export function isEmergency(squawk?: string): boolean {
  return squawk !== undefined && EMERGENCY.has(squawk);
}
