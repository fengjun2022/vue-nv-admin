import { Alova } from '@/utils/http/alova/index';

const rawResponseMeta = {
  meta: {
    isReturnNativeResponse: true,
  },
};

export interface AuditConfig {
  id: number;
  enabled: number;
  retentionDays: number;
  maxRowsPerTable: number;
  queueCapacity: number;
  createTime?: string;
  updateTime?: string;
}

export interface ThreatStats {
  endpointCacheSize: number;
  blacklistCacheSize: number;
  whitelistCacheSize: number;
}

export interface ThreatConfig {
  enabled: boolean;
  monitorUnknownEndpoints: boolean;
  trustForwardHeaders: boolean;
  captureBodySample: boolean;
  maxInspectBodyBytes: number;
  globalWindowMs: number;
  globalWindowLimit: number;
  endpointWindowMs: number;
  endpointWindowLimit: number;
  autoBlockSeconds: number;
  autoBlockMultiplier: number;
  authFeedbackWindowMs: number;
  auth401FeedbackThreshold: number;
  auth403FeedbackThreshold: number;
  auth403AutoBlockThreshold: number;
  eventQueueCapacity: number;
  blacklistQueueCapacity: number;
  deviceRiskEnabled: boolean;
  deviceRiskCaptchaScoreThreshold: number;
  deviceRiskBlockScoreThreshold: number;
  deviceRiskNewDeviceScore: number;
  deviceRiskIpDriftScore: number;
  deviceRiskUaDriftScore: number;
  deviceRiskMultiAccountScore: number;
  deviceRiskFailurePenalty: number;
  deviceRiskAccountSwitchWindowMs: number;
  deviceRiskAccountSwitchThreshold: number;
}

export interface SecurityConsoleConfig {
  audit: AuditConfig;
  threatDetection: ThreatConfig;
  auditDefaults: Record<string, any>;
}

export interface AuditLogRecord {
  id: number;
  category: string;
  eventType?: string;
  moduleName?: string;
  operationName?: string;
  resourceType?: string;
  resourceId?: string;
  success?: number;
  detailText?: string;
  requestMethod?: string;
  requestUri?: string;
  clientIp?: string;
  username?: string;
  userId?: number;
  loginType?: string;
  responseCode?: number;
  traceId?: string;
  extJson?: string;
  apiDescription?: string;
  createTime?: string;
}

export interface AuditLogPage {
  records: AuditLogRecord[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface AuditStats {
  config: AuditConfig;
  categories: Array<{
    category: string;
    currentTableName: string;
    currentSuffix: number;
    rowCount: number;
    tableCount: number;
    nextStartId: number;
  }>;
}

export interface ThreatEvent {
  id: number;
  ip: string;
  country?: string;
  regionName?: string;
  city?: string;
  isp?: string;
  locationLabel?: string;
  attackType: string;
  attackTypeLabel?: string;
  path: string;
  method: string;
  username?: string;
  clientTool?: string;
  browserFingerprint?: string;
  browserTrusted?: number;
  riskScore?: number;
  blockAction?: string;
  blockReason?: string;
  createTime?: string;
}

export interface PageResult<T> {
  records: T[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface BlacklistItem {
  id: number;
  ip: string;
  status: number;
  source?: string;
  reason?: string;
  attackType?: string;
  hitCount?: number;
  lastHitTime?: string;
  expireTime?: string;
}

export interface WhitelistItem {
  id: number;
  ipOrCidr: string;
  status: number;
  remark?: string;
  updateTime?: string;
}

export interface BannedUserItem {
  id: number;
  userId: number;
  username: string;
  status: number;
}

export function getSecurityConsoleConfig() {
  return Alova.Get<InResult<SecurityConsoleConfig>>('/security-admin/config', rawResponseMeta);
}

export function getAuditConfig() {
  return Alova.Get<InResult<AuditConfig>>('/security-admin/audit/config', rawResponseMeta);
}

export function updateAuditConfig(payload: Partial<AuditConfig>) {
  return Alova.Put<InResult<AuditConfig>>('/security-admin/audit/config', payload, rawResponseMeta);
}

export function updateThreatConfig(payload: Partial<ThreatConfig>) {
  return Alova.Put<InResult<ThreatConfig>>('/security-admin/threat/config', payload, rawResponseMeta);
}

export function getAuditStats() {
  return Alova.Get<InResult<AuditStats>>('/security-admin/audit/stats', rawResponseMeta);
}

export function listAuditLogs(category: string, page = 1, size = 20, keyword = '') {
  return Alova.Get<InResult<AuditLogPage>>('/security-admin/audit/logs', {
    params: { category, page, size, keyword: keyword || undefined },
    ...rawResponseMeta,
  });
}

export function getThreatStats() {
  return Alova.Get<InResult<ThreatStats>>('/threat-detection/stats', rawResponseMeta);
}

export function listThreatEvents(limit = 50) {
  return Alova.Get<InResult<ThreatEvent[]>>('/threat-detection/events/recent', {
    params: { limit },
    ...rawResponseMeta,
  });
}

export function pageThreatEvents(params: {
  page?: number;
  size?: number;
  ip?: string;
  attackType?: string;
  startTime?: string;
  endTime?: string;
}) {
  return Alova.Get<InResult<PageResult<ThreatEvent>>>('/threat-detection/events/page', {
    params,
    ...rawResponseMeta,
  });
}

export function listBlacklist(limit = 200) {
  return Alova.Get<InResult<BlacklistItem[]>>('/threat-detection/blacklist', {
    params: { limit },
    ...rawResponseMeta,
  });
}

export function pageBlacklist(params: { page?: number; size?: number; keyword?: string; status?: number | null }) {
  return Alova.Get<InResult<PageResult<BlacklistItem>>>('/threat-detection/blacklist/page', {
    params: { ...params, status: params.status ?? undefined },
    ...rawResponseMeta,
  });
}

export function blockIp(payload: { ip: string; reason?: string; expireSeconds?: number }) {
  return Alova.Post<InResult<string>>('/threat-detection/blacklist', payload, rawResponseMeta);
}

export function unblockIp(ip: string) {
  return Alova.Delete<InResult<string>>('/threat-detection/blacklist', {
    params: { ip },
    ...rawResponseMeta,
  });
}

export function listWhitelist(limit = 200) {
  return Alova.Get<InResult<WhitelistItem[]>>('/threat-detection/whitelist', {
    params: { limit },
    ...rawResponseMeta,
  });
}

export function pageWhitelist(params: { page?: number; size?: number; keyword?: string; status?: number | null }) {
  return Alova.Get<InResult<PageResult<WhitelistItem>>>('/threat-detection/whitelist/page', {
    params: { ...params, status: params.status ?? undefined },
    ...rawResponseMeta,
  });
}

export function addWhitelist(payload: { ipOrCidr: string; remark?: string }) {
  return Alova.Post<InResult<string>>('/threat-detection/whitelist', payload, rawResponseMeta);
}

export function removeWhitelist(ipOrCidr: string) {
  return Alova.Delete<InResult<string>>('/threat-detection/whitelist', {
    params: { ipOrCidr },
    ...rawResponseMeta,
  });
}

export function refreshThreatCache() {
  return Alova.Post<InResult<string>>('/threat-detection/cache/refresh', {}, rawResponseMeta);
}

export function pageBannedUsers(params: { page?: number; size?: number; keyword?: string }) {
  return Alova.Get<InResult<PageResult<BannedUserItem>>>('/security-admin/banned-users/page', {
    params,
    ...rawResponseMeta,
  });
}
