import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from "@mui/material";
import { type GridColDef } from "@mui/x-data-grid";
import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import MuiDataGrid from "~/components/common/MuiDataGrid";
import {
  ChainLink,
  CopyButton,
  ModeToggle,
  NETWORK_LABEL,
  SaasHeader,
  StatusChip,
  fmtDate,
} from "~/components/saas/SaasUi";
import {
  saasGetPayment,
  saasListMerchants,
  saasListPayments,
  saasResendDelivery,
  type SaasDelivery,
  type SaasMerchantRow,
  type SaasMode,
  type SaasPayment,
} from "~/service/api/saas";
import { enforcePermission } from "~/utils/permissions";

const ASSETS = ["USDC_POLYGON", "USDT_POLYGON", "USDC_BSC", "USDT_BSC", "USDC_ERC20", "USDT_ERC20"];
const STATUSES = ["pending", "detected", "completed", "failed", "expired", "cancelled"];

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="grid grid-cols-[170px_1fr] gap-2 border-t border-slate-100 py-2 text-sm">
    <span className="text-slate-500">{label}</span>
    <span className="min-w-0 break-all">{children}</span>
  </div>
);

export function PaymentDetailDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const [data, setData] = useState<{ payment: SaasPayment; deliveries: SaasDelivery[] } | null>(null);
  const load = async (pid: string) => {
    const [res] = await saasGetPayment(pid);
    if (res?.success) setData(res.body);
  };
  useEffect(() => {
    setData(null);
    if (id) void load(id);
  }, [id]);

  const resend = async (deliveryId: string) => {
    const [res] = await saasResendDelivery(deliveryId);
    if (res?.success) {
      if (res.body.status === "succeeded") toast.success("Delivered");
      else toast.error(`Not delivered yet — ${res.body.lastError ?? ""}`);
      if (id) void load(id);
    }
  };

  const p = data?.payment;
  return (
    <Dialog open={Boolean(id)} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        Payment <span className="font-mono text-base">{id}</span>
      </DialogTitle>
      <DialogContent>
        {!p ? (
          <p className="text-slate-500">Loading…</p>
        ) : (
          <>
            <Row label="Status"><StatusChip status={p.status} /> <span className="ml-2 text-xs uppercase text-slate-400">{p.mode}</span></Row>
            <Row label="Merchant">{p.merchant_name}</Row>
            <Row label="Merchant reference">{p.merchant_reference ?? "—"}</Row>
            <Row label="Amount">{p.amount} {p.token} on {NETWORK_LABEL[p.network] ?? p.network} (fee {p.fee_amount})</Row>
            <Row label="Deposit address"><ChainLink network={p.network} value={p.deposit_address} kind="address" mode={p.mode} /></Row>
            <Row label="Sender wallet"><ChainLink network={p.network} value={p.sender_address} kind="address" mode={p.mode} /></Row>
            <Row label="Destination wallet"><ChainLink network={p.network} value={p.destination_address} kind="address" mode={p.mode} /></Row>
            <Row label="Deposit tx"><ChainLink network={p.network} value={p.deposit_tx_hash} kind="tx" mode={p.mode} /></Row>
            <Row label="Forward tx"><ChainLink network={p.network} value={p.forward_tx_hash} kind="tx" mode={p.mode} /></Row>
            <Row label="Created">{fmtDate(p.created_at)}</Row>
            <Row label="Expires">{fmtDate(p.expires_at)}</Row>
            <Row label="Detected">{fmtDate(p.detected_at)}</Row>
            <Row label="Completed">{fmtDate(p.completed_at)}</Row>
            {p.description ? <Row label="Description">{p.description}</Row> : null}
            {p.metadata ? <Row label="Metadata"><code className="text-xs">{JSON.stringify(p.metadata)}</code></Row> : null}
            {p.ecom_transaction_id ? (
              <Row label="Settlement record">
                <span className="font-mono text-xs">{p.ecom_transaction_id}</span>
                <CopyButton value={p.ecom_transaction_id} />
              </Row>
            ) : null}

            <p className="mb-2 mt-5 font-semibold">Webhook deliveries</p>
            {data.deliveries.length === 0 ? (
              <p className="text-sm text-slate-500">None — the merchant has no enabled webhook endpoint.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase text-slate-500">
                    <th className="py-1">Event</th>
                    <th className="py-1">Status</th>
                    <th className="py-1">Attempts</th>
                    <th className="py-1">Last result</th>
                    <th className="py-1">Time</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {data.deliveries.map((d) => (
                    <tr key={d.id} className="border-t border-slate-100">
                      <td className="py-2 font-mono text-xs">{d.eventType}</td>
                      <td className="py-2"><StatusChip status={d.status} /></td>
                      <td className="py-2">{d.attempts}</td>
                      <td className="py-2 text-xs">{d.lastStatusCode ? `HTTP ${d.lastStatusCode}` : d.lastError ?? "—"}</td>
                      <td className="py-2 text-xs">{fmtDate(d.deliveredAt ?? d.createdAt)}</td>
                      <td className="py-2 text-right">
                        <Button size="small" onClick={() => enforcePermission("write", [() => void resend(d.id)])}>
                          Resend
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

const SaasPaymentsPage = () => {
  const router = useRouter();
  const [mode, setMode] = useState<SaasMode>("live");
  const [filters, setFilters] = useState({ status: "", merchantId: "", asset: "", search: "", from: "", to: "" });
  const [merchants, setMerchants] = useState<SaasMerchantRow[]>([]);
  const [rows, setRows] = useState<SaasPayment[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ page: 0, pageSize: 25 });
  const [openId, setOpenId] = useState<string | null>(null);

  // Pre-fill filters from the URL (links from overview / merchant pages)
  useEffect(() => {
    if (!router.isReady) return;
    const q = router.query;
    setFilters((f) => ({
      ...f,
      status: typeof q.status === "string" ? q.status : f.status,
      merchantId: typeof q.merchantId === "string" ? q.merchantId : f.merchantId,
    }));
    if (q.mode === "test") setMode("test");
  }, [router.isReady, router.query]);

  useEffect(() => {
    void saasListMerchants().then(([res]) => res?.success && setMerchants(res.body));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      void saasListPayments({
        mode,
        ...filters,
        limit: pagination.pageSize,
        offset: pagination.page * pagination.pageSize,
      }).then(([res]) => {
        setLoading(false);
        if (res?.success) {
          setRows(res.body.rows);
          setTotal(res.body.total);
        }
      });
    }, 250);
    return () => clearTimeout(t);
  }, [mode, filters, pagination]);

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setPagination((p) => ({ ...p, page: 0 }));
    setFilters({ ...filters, [k]: e.target.value });
  };

  const columns: GridColDef<SaasPayment>[] = [
    {
      field: "deposit_tx_hash",
      headerName: "TRANSACTION HASH",
      minWidth: 190,
      renderCell: ({ row }) => <ChainLink network={row.network} value={row.deposit_tx_hash} kind="tx" mode={row.mode} />,
    },
    { field: "merchant_name", headerName: "MERCHANT", minWidth: 150, flex: 1 },
    { field: "merchant_reference", headerName: "REFERENCE", minWidth: 120 },
    { field: "status", headerName: "STATUS", width: 120, renderCell: ({ row }) => <StatusChip status={row.status} /> },
    { field: "amount", headerName: "AMOUNT", width: 110, align: "right", headerAlign: "right" },
    { field: "token", headerName: "TOKEN", width: 80 },
    { field: "network", headerName: "NETWORK", width: 140, valueGetter: ({ row }) => NETWORK_LABEL[row.network] ?? row.network },
    {
      field: "sender_address",
      headerName: "SENDER",
      minWidth: 170,
      renderCell: ({ row }) => <ChainLink network={row.network} value={row.sender_address} kind="address" mode={row.mode} />,
    },
    { field: "created_at", headerName: "CREATED", minWidth: 170, valueGetter: ({ row }) => fmtDate(row.created_at) },
    {
      field: "id",
      headerName: "",
      width: 90,
      sortable: false,
      renderCell: ({ row }) => (
        <Button size="small" onClick={() => setOpenId(row.id)}>
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <SaasHeader title="Payments" actions={<ModeToggle mode={mode} onChange={(m) => { setMode(m); setPagination({ page: 0, pageSize: 25 }); }} />} />
      <div className="flex flex-wrap gap-2">
        <TextField size="small" label="Search" placeholder="ID, reference, address, tx" value={filters.search} onChange={set("search")} sx={{ minWidth: 240 }} />
        <TextField size="small" select label="Status" value={filters.status} onChange={set("status")} sx={{ minWidth: 140 }}>
          <MenuItem value="">All</MenuItem>
          {STATUSES.map((s) => <MenuItem key={s} value={s} sx={{ textTransform: "capitalize" }}>{s}</MenuItem>)}
        </TextField>
        <TextField size="small" select label="Merchant" value={filters.merchantId} onChange={set("merchantId")} sx={{ minWidth: 180 }}>
          <MenuItem value="">All</MenuItem>
          {merchants.map((m) => <MenuItem key={m.id} value={String(m.id)}>{m.name}</MenuItem>)}
        </TextField>
        <TextField size="small" select label="Asset" value={filters.asset} onChange={set("asset")} sx={{ minWidth: 160 }}>
          <MenuItem value="">All</MenuItem>
          {ASSETS.map((a) => <MenuItem key={a} value={a}>{a}</MenuItem>)}
        </TextField>
        <TextField size="small" type="date" label="From" InputLabelProps={{ shrink: true }} value={filters.from} onChange={set("from")} />
        <TextField size="small" type="date" label="To" InputLabelProps={{ shrink: true }} value={filters.to} onChange={set("to")} />
      </div>
      <Box sx={{ width: "100%" }}>
        <MuiDataGrid
          rows={rows}
          columns={columns}
          loading={loading}
          rowCount={total}
          paginationMode="server"
          paginationModel={pagination}
          onPaginationModelChange={setPagination}
          pageSizeOptions={[25, 50, 100]}
          storageName="SaasPayments"
          disableRowSelectionOnClick
        />
      </Box>
      <PaymentDetailDialog id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
};

export default SaasPaymentsPage;
