import Link from "next/link";
import React, { useEffect, useState } from "react";
import {
  ModeToggle,
  NETWORK_LABEL,
  SaasHeader,
  StatCard,
  StatusChip,
} from "~/components/saas/SaasUi";
import { saasGetOverview, type SaasMode, type SaasOverview } from "~/service/api/saas";

const STATUSES = ["pending", "detected", "completed", "failed", "expired", "cancelled"];

const SaasOverviewPage = () => {
  const [mode, setMode] = useState<SaasMode>("live");
  const [data, setData] = useState<SaasOverview | null>(null);

  useEffect(() => {
    setData(null);
    void saasGetOverview(mode).then(([res]) => {
      if (res?.success) setData(res.body);
    });
  }, [mode]);

  const count = (s: string) => data?.paymentsByStatus.find((r) => r.status === s)?.count ?? 0;
  const total = data?.paymentsByStatus.reduce((a, r) => a + r.count, 0) ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <SaasHeader title="Overview" actions={<ModeToggle mode={mode} onChange={setMode} />} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Merchants" value={data ? data.merchants : "…"} />
        <StatCard label={`${mode} payments`} value={data ? total : "…"} />
        <StatCard label="Completed" value={data ? count("completed") : "…"} />
        <StatCard
          label="Webhooks failing"
          value={data ? data.webhooks.failed : "…"}
          hint={data ? `${data.webhooks.pending} waiting to retry` : undefined}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="mb-3 font-semibold">Payments by status</p>
          <table className="w-full text-sm">
            <tbody>
              {STATUSES.map((s) => (
                <tr key={s} className="border-t border-slate-100">
                  <td className="py-2">
                    <Link href={`/saas/payments?status=${s}&mode=${mode}`}>
                      <StatusChip status={s} />
                    </Link>
                  </td>
                  <td className="py-2 text-right tabular-nums">{data ? count(s) : "…"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="mb-3 font-semibold">Completed volume</p>
          {data && data.completedVolume.length === 0 ? (
            <p className="text-sm text-slate-500">No completed payments yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500">
                  <th className="py-1">Token</th>
                  <th className="py-1">Network</th>
                  <th className="py-1 text-right">Payments</th>
                  <th className="py-1 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {data?.completedVolume.map((v) => (
                  <tr key={v.asset} className="border-t border-slate-100">
                    <td className="py-2 font-medium">{v.token}</td>
                    <td className="py-2">{NETWORK_LABEL[v.network] ?? v.network}</td>
                    <td className="py-2 text-right tabular-nums">{v.count}</td>
                    <td className="py-2 text-right tabular-nums">{v.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <p className="mb-1 font-semibold">Networks and tokens</p>
        <p className="mb-3 text-sm text-slate-500">
          Live payments are only accepted for assets enabled on the server (CREATE2 factory deployed).
        </p>
        <div className="flex flex-wrap gap-2">
          {data?.assets.map((a) => (
            <span
              key={a.asset}
              className={`rounded border px-3 py-1 text-sm ${
                a.live_enabled ? "border-green-300 bg-green-50" : "border-slate-200 bg-slate-50 text-slate-500"
              }`}
            >
              {a.token} · {NETWORK_LABEL[a.network] ?? a.network} {a.live_enabled ? "— live" : "— off"}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
};

export default SaasOverviewPage;
