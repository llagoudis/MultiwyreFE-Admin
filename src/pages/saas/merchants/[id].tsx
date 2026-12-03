import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
} from "@mui/material";
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  CopyButton,
  NETWORK_LABEL,
  SaasHeader,
  SecretDialog,
  StatusChip,
  fmtDate,
} from "~/components/saas/SaasUi";
import {
  SAAS_EVENT_TYPES,
  saasCreateApiKey,
  saasCreateWebhook,
  saasDeleteWallet,
  saasDeleteWebhook,
  saasGetMerchant,
  saasRevokeApiKey,
  saasRotateWebhookSecret,
  saasSaveWallet,
  saasTestWebhook,
  saasUpdateMerchant,
  saasUpdateWebhook,
  type SaasMerchantDetail,
  type SaasMode,
} from "~/service/api/saas";
import { enforcePermission } from "~/utils/permissions";

const Section = ({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <section className="rounded-lg border border-slate-200 bg-white p-4">
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div>
        <p className="font-semibold">{title}</p>
        {subtitle ? <p className="text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {action}
    </div>
    {children}
  </section>
);

const write = (fn: () => void) => enforcePermission("write", [fn]);

const SaasMerchantDetailPage = () => {
  const router = useRouter();
  const id = Number(router.query.id);
  const [data, setData] = useState<SaasMerchantDetail | null>(null);
  const [profile, setProfile] = useState({ name: "", email: "", feePercent: "0", paymentExpiryMinutes: "60" });
  const [walletDraft, setWalletDraft] = useState<Record<string, string>>({});
  const [secret, setSecret] = useState<{ title: string; value: string; note: string } | null>(null);
  const [keyDialog, setKeyDialog] = useState(false);
  const [keyForm, setKeyForm] = useState<{ name: string; mode: SaasMode }>({ name: "", mode: "live" });
  const [hookDialog, setHookDialog] = useState(false);
  const [hookForm, setHookForm] = useState<{ url: string; events: string[] }>({ url: "", events: [] });

  const load = useCallback(async () => {
    if (!id) return;
    const [res] = await saasGetMerchant(id);
    if (!res?.success) return;
    const d = res.body;
    setData(d);
    setProfile({
      name: d.merchant.name,
      email: d.merchant.email ?? "",
      feePercent: d.merchant.feePercent,
      paymentExpiryMinutes: String(d.merchant.paymentExpiryMinutes),
    });
    const draft: Record<string, string> = {};
    d.supportedAssets.forEach((a) => {
      draft[a.asset] = d.wallets.find((w) => w.assetId === a.asset)?.address ?? "";
    });
    setWalletDraft(draft);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) return <p className="pt-6 text-slate-500">Loading…</p>;
  const m = data.merchant;

  const saveProfile = async () => {
    const [res] = await saasUpdateMerchant(m.id, {
      name: profile.name,
      email: profile.email || null,
      feePercent: profile.feePercent,
      paymentExpiryMinutes: Number(profile.paymentExpiryMinutes),
    });
    if (res?.success) {
      toast.success("Merchant updated");
      void load();
    }
  };

  const toggleStatus = async () => {
    const next = m.status === "active" ? "suspended" : "active";
    if (next === "suspended" && !window.confirm("Suspend this merchant? Their API keys will stop working.")) return;
    const [res] = await saasUpdateMerchant(m.id, { status: next });
    if (res?.success) {
      toast.success(next === "active" ? "Merchant activated" : "Merchant suspended");
      void load();
    }
  };

  const saveWallet = async (assetId: string) => {
    const address = (walletDraft[assetId] ?? "").trim();
    if (!address) {
      toast.error("Enter a wallet address");
      return;
    }
    const [res] = await saasSaveWallet(m.id, assetId, { address });
    if (res?.success) {
      toast.success(`${assetId} destination saved`);
      void load();
    }
  };

  const removeWallet = async (assetId: string) => {
    if (!window.confirm(`Remove the ${assetId} destination wallet? New ${assetId} payments will be refused.`)) return;
    const [res] = await saasDeleteWallet(m.id, assetId);
    if (res?.success) {
      toast.success("Destination removed");
      void load();
    }
  };

  const createKey = async () => {
    const [res] = await saasCreateApiKey(m.id, { name: keyForm.name || undefined, mode: keyForm.mode });
    if (res?.success && res.body.key) {
      setKeyDialog(false);
      setSecret({
        title: `${keyForm.mode === "live" ? "Live" : "Test"} API key created`,
        value: res.body.key,
        note: "This key is shown only once. Send it to the merchant securely — it cannot be recovered, only revoked and replaced.",
      });
      setKeyForm({ name: "", mode: "live" });
      void load();
    }
  };

  const revokeKey = async (keyId: number, prefix: string) => {
    if (!window.confirm(`Revoke key ${prefix}…? Any system using it will stop working immediately.`)) return;
    const [res] = await saasRevokeApiKey(m.id, keyId);
    if (res?.success) {
      toast.success("Key revoked");
      void load();
    }
  };

  const createHook = async () => {
    const [res] = await saasCreateWebhook(m.id, { url: hookForm.url.trim(), events: hookForm.events });
    if (res?.success && res.body.secret) {
      setHookDialog(false);
      setSecret({
        title: "Webhook signing secret",
        value: res.body.secret,
        note: "The merchant uses this secret to verify the X-Multiwyre-Signature header. It is shown only once; you can rotate it later.",
      });
      setHookForm({ url: "", events: [] });
      void load();
    }
  };

  const rotateHook = async (webhookId: number) => {
    if (!window.confirm("Rotate the signing secret? The merchant must update their server, or verification will fail.")) return;
    const [res] = await saasRotateWebhookSecret(m.id, webhookId);
    if (res?.success && res.body.secret) {
      setSecret({ title: "New webhook signing secret", value: res.body.secret, note: "Shown only once. The old secret no longer works." });
      void load();
    }
  };

  const testHook = async (webhookId: number) => {
    const [res] = await saasTestWebhook(m.id, webhookId);
    if (!res) return;
    const d = res.body;
    if (d.status === "succeeded") toast.success(`Delivered — HTTP ${d.lastStatusCode}`);
    else toast.error(`Failed — ${d.lastError ?? `HTTP ${d.lastStatusCode}`}`);
  };

  const toggleHook = async (webhookId: number, enabled: boolean) => {
    const [res] = await saasUpdateWebhook(m.id, webhookId, { enabled });
    if (res?.success) void load();
  };

  const deleteHook = async (webhookId: number) => {
    if (!window.confirm("Delete this webhook endpoint and its delivery history?")) return;
    const [res] = await saasDeleteWebhook(m.id, webhookId);
    if (res?.success) {
      toast.success("Endpoint deleted");
      void load();
    }
  };

  const paymentCount = data.paymentsByStatus.reduce((a, r) => a + r.count, 0);

  return (
    <div className="flex flex-col gap-4 pb-10">
      <SaasHeader
        title={m.name}
        actions={
          <>
            <StatusChip status={m.status} />
            <Link href={`/saas/payments?merchantId=${m.id}`} className="text-sm text-blue-600 underline">
              {paymentCount} live payments
            </Link>
            <Button
              variant="outlined"
              color={m.status === "active" ? "error" : "success"}
              onClick={() => write(() => void toggleStatus())}
            >
              {m.status === "active" ? "Suspend" : "Activate"}
            </Button>
          </>
        }
      />

      <Section title="Profile" subtitle={`Merchant #${m.id} · created ${fmtDate(m.createdAt)}`}>
        <div className="grid gap-4 md:grid-cols-4">
          <TextField size="small" label="Name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          <TextField size="small" label="Email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
          <TextField size="small" label="Fee %" value={profile.feePercent} onChange={(e) => setProfile({ ...profile, feePercent: e.target.value })} />
          <TextField
            size="small"
            label="Payment expiry (min)"
            type="number"
            value={profile.paymentExpiryMinutes}
            onChange={(e) => setProfile({ ...profile, paymentExpiryMinutes: e.target.value })}
          />
        </div>
        <div className="mt-3">
          <Button variant="contained" sx={{ bgcolor: "#1E293B" }} onClick={() => write(() => void saveProfile())}>
            Save profile
          </Button>
        </div>
      </Section>

      <Section
        title="Destination wallets"
        subtitle="Where each payment is forwarded. Public receiving address only — never a private key. Changes apply to new payments; existing payments keep the address they were created with."
      >
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-slate-500">
              <th className="py-2">Token</th>
              <th className="py-2">Network</th>
              <th className="py-2">Receiving address</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {data.supportedAssets.map((a) => {
              const saved = data.wallets.find((w) => w.assetId === a.asset);
              const dirty = (walletDraft[a.asset] ?? "") !== (saved?.address ?? "");
              return (
                <tr key={a.asset} className="border-t border-slate-100 align-middle">
                  <td className="py-2 font-medium">{a.token}</td>
                  <td className="py-2">
                    {NETWORK_LABEL[a.network] ?? a.network}
                    {!a.liveEnabled ? <span className="ml-2 text-xs text-slate-400">(live off)</span> : null}
                  </td>
                  <td className="py-2 pr-2">
                    <TextField
                      size="small"
                      fullWidth
                      placeholder="0x…"
                      value={walletDraft[a.asset] ?? ""}
                      onChange={(e) => setWalletDraft({ ...walletDraft, [a.asset]: e.target.value })}
                      inputProps={{ style: { fontFamily: "monospace", fontSize: 13 } }}
                    />
                  </td>
                  <td className="whitespace-nowrap py-2">
                    <Button size="small" disabled={!dirty} onClick={() => write(() => void saveWallet(a.asset))}>
                      Save
                    </Button>
                    {saved ? (
                      <Button size="small" color="error" onClick={() => write(() => void removeWallet(a.asset))}>
                        Remove
                      </Button>
                    ) : (
                      <span className="ml-2 text-xs text-red-600">not set</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Section>

      <Section
        title="API keys"
        subtitle="The merchant's CRM uses these to call the Payments API. Live keys create real payments; test keys create sandbox payments only."
        action={
          <Button variant="outlined" onClick={() => write(() => setKeyDialog(true))}>
            New API key
          </Button>
        }
      >
        {data.apiKeys.length === 0 ? (
          <p className="text-sm text-slate-500">No API keys yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase text-slate-500">
                <th className="py-2">Key</th>
                <th className="py-2">Name</th>
                <th className="py-2">Mode</th>
                <th className="py-2">Last used</th>
                <th className="py-2">Created</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {data.apiKeys.map((k) => (
                <tr key={k.id} className={`border-t border-slate-100 ${k.revokedAt ? "text-slate-400" : ""}`}>
                  <td className="py-2 font-mono text-xs">{k.prefix}…</td>
                  <td className="py-2">{k.name ?? "—"}</td>
                  <td className="py-2 capitalize">{k.mode}</td>
                  <td className="py-2">{fmtDate(k.lastUsedAt)}</td>
                  <td className="py-2">{fmtDate(k.createdAt)}</td>
                  <td className="py-2 text-right">
                    {k.revokedAt ? (
                      <StatusChip status="revoked" />
                    ) : (
                      <Button size="small" color="error" onClick={() => write(() => void revokeKey(k.id, k.prefix))}>
                        Revoke
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section
        title="Webhook endpoints"
        subtitle="Signed status updates are sent here. Failed deliveries are retried after 1m, 5m, 15m, 1h and 6h."
        action={
          <Button variant="outlined" onClick={() => write(() => setHookDialog(true))}>
            Add endpoint
          </Button>
        }
      >
        {data.webhookEndpoints.length === 0 ? (
          <Alert severity="info">No webhook endpoint — this merchant will not receive payment updates.</Alert>
        ) : (
          <div className="flex flex-col gap-3">
            {data.webhookEndpoints.map((w) => (
              <div key={w.id} className="rounded border border-slate-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1">
                    <span className="truncate font-mono text-sm">{w.url}</span>
                    <CopyButton value={w.url} />
                  </div>
                  <FormControlLabel
                    control={
                      <Switch checked={w.enabled} onChange={(e) => write(() => void toggleHook(w.id, e.target.checked))} />
                    }
                    label={w.enabled ? "Enabled" : "Disabled"}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Events: {w.events.length ? w.events.join(", ") : "all payment events"} · Secret {w.secretMasked}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Button size="small" onClick={() => write(() => void testHook(w.id))}>
                    Send test event
                  </Button>
                  <Button size="small" onClick={() => write(() => void rotateHook(w.id))}>
                    Rotate secret
                  </Button>
                  <Link href={`/saas/webhooks?merchantId=${m.id}`} className="self-center px-2 text-sm text-blue-600 underline">
                    Delivery log
                  </Link>
                  <Button size="small" color="error" onClick={() => write(() => void deleteHook(w.id))}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Dialog open={keyDialog} onClose={() => setKeyDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle>New API key</DialogTitle>
        <DialogContent>
          <div className="flex flex-col gap-4 pt-2">
            <TextField label="Name (optional)" placeholder="e.g. Production CRM" value={keyForm.name} onChange={(e) => setKeyForm({ ...keyForm, name: e.target.value })} />
            <TextField select label="Mode" value={keyForm.mode} onChange={(e) => setKeyForm({ ...keyForm, mode: e.target.value as SaasMode })}>
              <MenuItem value="live">Live — real payments</MenuItem>
              <MenuItem value="test">Test — sandbox only</MenuItem>
            </TextField>
          </div>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setKeyDialog(false)}>Cancel</Button>
          <Button variant="contained" sx={{ bgcolor: "#1E293B" }} onClick={() => void createKey()}>
            Create key
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={hookDialog} onClose={() => setHookDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add webhook endpoint</DialogTitle>
        <DialogContent>
          <div className="flex flex-col gap-3 pt-2">
            <TextField label="HTTPS URL" placeholder="https://crm.example.com/multiwyre/webhook" value={hookForm.url} onChange={(e) => setHookForm({ ...hookForm, url: e.target.value })} />
            <p className="text-sm text-slate-600">Events (none selected = all)</p>
            <div className="flex flex-wrap">
              {SAAS_EVENT_TYPES.map((ev) => (
                <FormControlLabel
                  key={ev}
                  control={
                    <Checkbox
                      size="small"
                      checked={hookForm.events.includes(ev)}
                      onChange={(e) =>
                        setHookForm({
                          ...hookForm,
                          events: e.target.checked ? [...hookForm.events, ev] : hookForm.events.filter((x) => x !== ev),
                        })
                      }
                    />
                  }
                  label={<span className="font-mono text-xs">{ev}</span>}
                />
              ))}
            </div>
          </div>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHookDialog(false)}>Cancel</Button>
          <Button variant="contained" sx={{ bgcolor: "#1E293B" }} onClick={() => void createHook()}>
            Add endpoint
          </Button>
        </DialogActions>
      </Dialog>

      <SecretDialog
        open={Boolean(secret)}
        title={secret?.title ?? ""}
        secret={secret?.value ?? ""}
        note={secret?.note ?? ""}
        onClose={() => setSecret(null)}
      />
    </div>
  );
};

export default SaasMerchantDetailPage;
