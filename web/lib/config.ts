export const DEVICE_STATUS_CONFIG = {
  onlineWithinMinutes: 2,
  needsAttentionWithoutSyncHours: 24
} as const;

export const PAIRING_CONFIG = {
  expiresMinutes: 5
} as const;

export const DEFAULT_PLAN_LIMITS = {
  maxActiveDevices: 10
} as const;
