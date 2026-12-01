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
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import MuiDataGrid from "~/components/common/MuiDataGrid";
import { SaasHeader, StatusChip, fmtDate } from "~/components/saas/SaasUi";
import {
  SAAS_EVENT_TYPES,
  saasListDeliveries,
  saasListMerchants,
  saasResendDelivery,
  type SaasDelivery,
  type SaasMerchantRow,
} from "~/service/api/saas";
import { enforcePermission } from "~/utils/permissions";

const SaasWebhooksPage = () => {
  const router = useRouter();
  const [filters, setFilters] = useState({ merchantId: "", status: "", eventType: "" });
  const [merchants, setMerchants] = useState<SaasMerchantRow[]>([]);
  const [rows, setRows] = useState<SaasDelivery[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ page: 0, pageSize: 25 });
  const [open, setOpen] = useState<SaasDelivery | null>(null);

  useEffect(() => {
    if (router.isReady && typeof router.query.merchantId === "string") {
      setFilters((f) => ({ ...f, merchantId: router.query.merchantId as string }));
    }
  }, [router.isReady, router.query.merchantId]);

  useEffect(() => {
    void saasListMerchants().then(([res]) => res?.success && setMerchants(res.body));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const [res] = await saasListDeliveries({
      ...filters,
      limit: pagination.pageSize,
      offset: pagination.page * pagination.pageSize,
    });
    setLoading(false);
    if (res?.success) {
      setRows(res.body.rows);
      setTotal(res.body.total);
    }
  }, [filters, pagination]);

  useEffect(() => {
    void load();
  }, [load]);

  const resend = async (id: string) => {
    const [res] = await saasResendDelivery(id);
    if (res?.success) {
      if (res.body.status === "succeeded") toast.success(`Delivered — HTTP ${res.body.lastStatusCode}`);
      else toast.error(`Not delivered — ${res.body.lastError ?? ""}. It will be retried.`);
      void load();
    }
  };

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setPagination((p) => ({ ...p, page: 0 }));
    setFilters({ ...filters, [k]: e.target.value });
  };

  const columns: GridColDef<SaasDelivery>[] = [
    {
      field: "eventType",
      headerName: "EVENT",
      minWidth: 170,
      renderCell: ({ row }) => (
        <button className="font-mono text-xs text-blue-600 underline" onClick={() => setOpen(row)}>
          {row.eventType}
        </button>
      ),
    },
    { field: "merchantName", headerName: "MERCHANT", minWidth: 150, flex: 1 },
    { field: "paymentId", headerName: "PAYMENT", minWidth: 210, renderCell: ({ row }) => <span className="font-mono text-xs">{row.paymentId ?? "—"}</span> },
    { field: "status", headerName: "STATUS", width: 120, renderCell: ({ row }) => <StatusChip status={row.status} /> },
    { field: "attempts", headerName: "ATTEMPTS", width: 100 },
    {
      field: "lastStatusCode",
      headerName: "LAST RESULT",
      minWidth: 160,
      flex: 1,
      valueGetter: ({ row }) => (row.lastStatusCode ? `HTTP ${row.lastStatusCode}` : row.lastError ?? "—"),
    },
    { field: "nextRetryAt", headerName: "NEXT RETRY", minWidth: 170, valueGetter: ({ row }) => (row.status === "pending" ? fmtDate(row.nextRetryAt) : "—") },
    { field: "createdAt", headerName: "CREATED", minWidth: 170, valueGetter: ({ row }) => fmtDate(row.createdAt) },
    {
      field: "actions",
      headerName: "",
      width: 100,
      sortable: false,
      renderCell: ({ row }) => (
        <Button size="small" onClick={() => enforcePermission("write", [() => void resend(row.id)])}>
          Resend
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <SaasHeader title="Webhook deliveries" />
      <div className="flex flex-wrap gap-2">
        <TextField size="small" select label="Merchant" value={filters.merchantId} onChange={set("merchantId")} sx={{ minWidth: 180 }}>
          <MenuItem value="">All</MenuItem>
          {merchants.map((m) => <MenuItem key={m.id} value={String(m.id)}>{m.name}</MenuItem>)}
        </TextField>
        <TextField size="small" select label="Status" value={filters.status} onChange={set("status")} sx={{ minWidth: 150 }}>
          <MenuItem value="">All</MenuItem>
          <MenuItem value="succeeded">Succeeded</MenuItem>
          <MenuItem value="pending">Retrying</MenuItem>
          <MenuItem value="failed">Failed</MenuItem>
        </TextField>
        <TextField size="small" select label="Event" value={filters.eventType} onChange={set("eventType")} sx={{ minWidth: 190 }}>
          <MenuItem value="">All</MenuItem>
          {[...SAAS_EVENT_TYPES, "webhook.test"].map((e) => <MenuItem key={e} value={e}>{e}</MenuItem>)}
        </TextField>
        <Button onClick={() => void load()}>Refresh</Button>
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
          storageName="SaasWebhookDeliveries"
          disableRowSelectionOnClick
        />
      </Box>

      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} maxWidth="md" fullWidth>
        <DialogTitle>
          {open?.eventType} <span className="font-mono text-sm text-slate-500">{open?.id}</span>
        </DialogTitle>
        <DialogContent>
          <p className="text-sm"><b>Endpoint:</b> <span className="font-mono">{open?.endpointUrl}</span></p>
          <p className="text-sm"><b>Result:</b> {open?.lastStatusCode ? `HTTP ${open.lastStatusCode}` : open?.lastError ?? "—"}</p>
          {open?.lastResponse ? (
            <p className="mt-1 text-sm"><b>Response:</b> <code className="text-xs">{open.lastResponse}</code></p>
          ) : null}
          <p className="mb-1 mt-4 text-sm font-semibold">Payload sent</p>
          <pre className="max-h-[400px] overflow-auto rounded bg-slate-50 p-3 text-xs">
            {JSON.stringify(open?.payload, null, 2)}
          </pre>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default SaasWebhooksPage;
