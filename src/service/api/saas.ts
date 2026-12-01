import { ApiHandler } from "../UtilService";
import ProtectedAxiosInstance from "../ProtectedAxiosInstance";

/** SaaS Payments (CREATE2) admin API — backend: /api/v1/saas-admin */

export type SaasMode = "live" | "test";

export type SaasPaymentStatus =
  | "pending"
  | "detected"
  | "completed"
  | "failed"
  | "expired"
  | "cancelled";

export interface SaasMerchantRow {
  id: number;
  name: string;
  email: string | null;
  status: "active" | "suspended";
  feePercent: string;
  paymentExpiryMinutes: number;
  walletCount: number;
  webhookCount: number;
  activeKeyCount: number;
  createdAt: string;
}

export interface SaasMerchant {
  id: number;
  name: string;
  email: string | null;
  status: "active" | "suspended";
  projectId: number;
  feePercent: string;
  paymentExpiryMinutes: number;
  createdAt: string;
}

export interface SaasWallet {
  id: number;
  assetId: string;
  address: string;
  label: string | null;
  updatedAt: string;
}

export interface SaasApiKey {
  id: number;
  name: string | null;
  mode: SaasMode;
  prefix: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  key?: string; // only on create
}

export interface SaasWebhookEndpoint {
  id: number;
  url: string;
  events: string[];
  enabled: boolean;
  secretMasked: string;
  createdAt: string;
  secret?: string; // only on create / rotate
}

export interface SaasSupportedAsset {
  asset: string;
  network: string;
  token: string;
  liveEnabled: boolean;
}

export interface SaasMerchantDetail {
  merchant: SaasMerchant;
  supportedAssets: SaasSupportedAsset[];
  wallets: SaasWallet[];
  apiKeys: SaasApiKey[];
  webhookEndpoints: SaasWebhookEndpoint[];
  paymentsByStatus: { status: string; count: number }[];
}

export interface SaasPayment {
  id: string;
  mode: SaasMode;
  status: SaasPaymentStatus;
  asset: string;
  network: string;
  token: string;
  amount: string;
  fee_amount: string;
  deposit_address: string;
  destination_address: string;
  merchant_reference: string | null;
  description: string | null;
  metadata: Record<string, unknown> | null;
  sender_address: string | null;
  deposit_tx_hash: string | null;
  forward_tx_hash: string | null;
  expires_at: string;
  detected_at: string | null;
  completed_at: string | null;
  created_at: string;
  merchant_id: number;
  merchant_name?: string;
  ecom_transaction_id?: string | null;
}

export interface SaasDelivery {
  id: string;
  eventId: string;
  eventType: string;
  merchantId: number;
  merchantName?: string;
  endpointId: number;
  endpointUrl?: string;
  paymentId: string | null;
  status: "pending" | "succeeded" | "failed";
  attempts: number;
  lastStatusCode: number | null;
  lastError: string | null;
  lastResponse: string | null;
  nextRetryAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  payload: unknown;
}

export interface SaasOverview {
  mode: SaasMode;
  merchants: number;
  paymentsByStatus: { status: string; count: number }[];
  completedVolume: { asset: string; network: string; token: string; count: number; total: string }[];
  webhooks: { failed: number; pending: number };
  assets: { asset: string; network: string; token: string; live_enabled: boolean }[];
}

export interface SaasReportRow {
  paymentId: string;
  merchantName: string;
  senderWallet: string;
  amount: string;
  token: string;
  network: string;
  destinationWallet: string;
  timestamp: string;
  status: string;
  merchantReference: string;
  depositTxHash: string;
  forwardTxHash: string;
}

export interface Paged<T> {
  rows: T[];
  total: number;
  limit: number;
  offset: number;
}

export const SAAS_EVENT_TYPES = [
  "payment.pending",
  "payment.detected",
  "payment.completed",
  "payment.failed",
  "payment.expired",
];

type Query = Record<string, string | number | undefined>;

const qs = (params: Query) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== "") p.append(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : "";
};

const base = "/saas-admin";

export const saasGetOverview = (mode: SaasMode): APIFunction<SaasOverview> =>
  ApiHandler(() => ProtectedAxiosInstance.get(`${base}/overview${qs({ mode })}`));

export const saasListMerchants = (params: Query = {}): APIFunction<SaasMerchantRow[]> =>
  ApiHandler(() => ProtectedAxiosInstance.get(`${base}/merchants${qs(params)}`));

export const saasCreateMerchant = (data: {
  name: string;
  email?: string;
  feePercent?: string;
  paymentExpiryMinutes?: number;
}): APIFunction<SaasMerchant> =>
  ApiHandler(() => ProtectedAxiosInstance.post(`${base}/merchants`, data));

export const saasGetMerchant = (id: number | string): APIFunction<SaasMerchantDetail> =>
  ApiHandler(() => ProtectedAxiosInstance.get(`${base}/merchants/${id}`));

export const saasUpdateMerchant = (
  id: number,
  data: Partial<Pick<SaasMerchant, "name" | "email" | "status" | "feePercent" | "paymentExpiryMinutes">>,
): APIFunction<SaasMerchant> =>
  ApiHandler(() => ProtectedAxiosInstance.put(`${base}/merchants/${id}`, data));

export const saasSaveWallet = (
  id: number,
  assetId: string,
  data: { address: string; label?: string },
): APIFunction<SaasWallet> =>
  ApiHandler(() => ProtectedAxiosInstance.put(`${base}/merchants/${id}/wallets/${assetId}`, data));

export const saasDeleteWallet = (id: number, assetId: string): APIFunction<{ assetId: string }> =>
  ApiHandler(() =>
    ProtectedAxiosInstance.delete(`${base}/merchants/${id}/wallets/${assetId}`, { data: {} }),
  );

export const saasCreateApiKey = (
  id: number,
  data: { name?: string; mode: SaasMode },
): APIFunction<SaasApiKey> =>
  ApiHandler(() => ProtectedAxiosInstance.post(`${base}/merchants/${id}/api-keys`, data));

export const saasRevokeApiKey = (id: number, keyId: number): APIFunction<SaasApiKey> =>
  ApiHandler(() =>
    ProtectedAxiosInstance.post(`${base}/merchants/${id}/api-keys/${keyId}/revoke`, {}),
  );

export const saasCreateWebhook = (
  id: number,
  data: { url: string; events?: string[] },
): APIFunction<SaasWebhookEndpoint> =>
  ApiHandler(() => ProtectedAxiosInstance.post(`${base}/merchants/${id}/webhooks`, data));

export const saasUpdateWebhook = (
  id: number,
  webhookId: number,
  data: { url?: string; events?: string[]; enabled?: boolean },
): APIFunction<SaasWebhookEndpoint> =>
  ApiHandler(() =>
    ProtectedAxiosInstance.put(`${base}/merchants/${id}/webhooks/${webhookId}`, data),
  );

export const saasRotateWebhookSecret = (
  id: number,
  webhookId: number,
): APIFunction<SaasWebhookEndpoint> =>
  ApiHandler(() =>
    ProtectedAxiosInstance.post(`${base}/merchants/${id}/webhooks/${webhookId}/rotate-secret`, {}),
  );

export const saasTestWebhook = (id: number, webhookId: number): APIFunction<SaasDelivery> =>
  ApiHandler(() =>
    ProtectedAxiosInstance.post(`${base}/merchants/${id}/webhooks/${webhookId}/test`, {}),
  );

export const saasDeleteWebhook = (id: number, webhookId: number): APIFunction<{ id: number }> =>
  ApiHandler(() =>
    ProtectedAxiosInstance.delete(`${base}/merchants/${id}/webhooks/${webhookId}`, { data: {} }),
  );

export const saasListPayments = (params: Query): APIFunction<Paged<SaasPayment>> =>
  ApiHandler(() => ProtectedAxiosInstance.get(`${base}/payments${qs(params)}`));

export const saasGetPayment = (
  publicId: string,
): APIFunction<{ payment: SaasPayment; deliveries: SaasDelivery[] }> =>
  ApiHandler(() => ProtectedAxiosInstance.get(`${base}/payments/${publicId}`));

export const saasListDeliveries = (params: Query): APIFunction<Paged<SaasDelivery>> =>
  ApiHandler(() => ProtectedAxiosInstance.get(`${base}/webhook-deliveries${qs(params)}`));

export const saasResendDelivery = (publicId: string): APIFunction<SaasDelivery> =>
  ApiHandler(() =>
    ProtectedAxiosInstance.post(`${base}/webhook-deliveries/${publicId}/resend`, {}),
  );

export const saasGetReport = (
  params: Query,
): APIFunction<Paged<SaasReportRow> & { totals: SaasOverview["completedVolume"] }> =>
  ApiHandler(() => ProtectedAxiosInstance.get(`${base}/reports/transactions${qs(params)}`));
