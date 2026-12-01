import { Box, Button, MenuItem, TextField } from "@mui/material";
import { type GridColDef } from "@mui/x-data-grid";
import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import MuiDataGrid from "~/components/common/MuiDataGrid";
import {
  ChainLink,
  ModeToggle,
  NETWORK_LABEL,
  SaasHeader,
  fmtDate,
} from "~/components/saas/SaasUi";
import {
  saasGetReport,
  saasListMerchants,
  type SaasMerchantRow,
  type SaasMode,
  type SaasOverview,
  type SaasReportRow,
} from "~/service/api/saas";

const ASSETS = ["USDC_POLYGON", "USDT_POLYGON", "USDC_BSC", "USDT_BSC", "USDC_ERC20", "USDT_ERC20"];

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function downloadCsv(rows: SaasReportRow[], fileName: string) {
  const header = [
    "Merchant name",
    "Sender wallet",
    "Amount",
    "Token",
    "Network",
    "Destination wallet",
    "Timestamp (UTC)",
    "Status",
    "Payment ID",
    "Merchant reference",
    "Deposit tx",
    "Forward tx",
  ];
  const lines = rows.map((r) =>
    [
      r.merchantName,
      r.senderWallet,
      r.amount,
      r.token,
      NETWORK_LABEL[r.network] ?? r.network,
      r.destinationWallet,
      new Date(r.timestamp).toISOString(),
      r.status,
      r.paymentId,
      r.merchantReference,
      r.depositTxHash,
      r.forwardTxHash,
    ]
      .map(csvCell)
      .join(","),
  );
  const blob = new Blob(["﻿" + [header.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileName}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const SaasReportsPage = () => {
  const [mode, setMode] = useState<SaasMode>("live");
  const [filters, setFilters] = useState({ merchantId: "", asset: "", status: "completed", from: "", to: "" });
  const [merchants, setMerchants] = useState<SaasMerchantRow[]>([]);
  const [rows, setRows] = useState<SaasReportRow[]>([]);
  const [totals, setTotals] = useState<SaasOverview["completedVolume"]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ page: 0, pageSize: 50 });

  useEffect(() => {
    void saasListMerchants().then(([res]) => res?.success && setMerchants(res.body));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      void saasGetReport({
        mode,
        ...filters,
        limit: pagination.pageSize,
        offset: pagination.page * pagination.pageSize,
      }).then(([res]) => {
        setLoading(false);
        if (res?.success) {
          setRows(res.body.rows);
          setTotal(res.body.total);
          setTotals(res.body.totals);
        }
      });
    }, 250);
    return () => clearTimeout(t);
  }, [mode, filters, pagination]);

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setPagination((p) => ({ ...p, page: 0 }));
    setFilters({ ...filters, [k]: e.target.value });
  };

  const exportCsv = async () => {
    const [res] = await saasGetReport({ mode, ...filters, limit: 5000, offset: 0 });
    if (!res?.success) return;
    if (res.body.total > 5000) toast("Export limited to the latest 5,000 rows — narrow the date range for more.");
    downloadCsv(res.body.rows, `multiwyre-saas-transactions-${new Date().toISOString().slice(0, 10)}`);
  };

  const columns: GridColDef<SaasReportRow>[] = [
    { field: "merchantName", headerName: "MERCHANT NAME", minWidth: 150, flex: 1 },
    {
      field: "senderWallet",
      headerName: "SENDER WALLET",
      minWidth: 180,
      renderCell: ({ row }) => <ChainLink network={row.network} value={row.senderWallet} kind="address" mode={mode} />,
    },
    { field: "amount", headerName: "AMOUNT", width: 110, align: "right", headerAlign: "right" },
    { field: "token", headerName: "TOKEN", width: 80 },
    { field: "network", headerName: "NETWORK", width: 140, valueGetter: ({ row }) => NETWORK_LABEL[row.network] ?? row.network },
    {
      field: "destinationWallet",
      headerName: "DESTINATION WALLET",
      minWidth: 180,
      renderCell: ({ row }) => <ChainLink network={row.network} value={row.destinationWallet} kind="address" mode={mode} />,
    },
    { field: "timestamp", headerName: "TIMESTAMP", minWidth: 170, valueGetter: ({ row }) => fmtDate(row.timestamp) },
    { field: "paymentId", headerName: "PAYMENT", minWidth: 210, renderCell: ({ row }) => <span className="font-mono text-xs">{row.paymentId}</span> },
    {
      field: "forwardTxHash",
      headerName: "FORWARD TX",
      minWidth: 170,
      renderCell: ({ row }) => <ChainLink network={row.network} value={row.forwardTxHash} kind="tx" mode={mode} />,
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <SaasHeader
        title="Transaction report"
        actions={
          <>
            <ModeToggle mode={mode} onChange={(m) => { setMode(m); setPagination({ page: 0, pageSize: 50 }); }} />
            <Button variant="contained" sx={{ bgcolor: "#1E293B" }} onClick={() => void exportCsv()}>
              Export CSV
            </Button>
          </>
        }
      />
      <div className="flex flex-wrap gap-2">
        <TextField size="small" select label="Merchant" value={filters.merchantId} onChange={set("merchantId")} sx={{ minWidth: 180 }}>
          <MenuItem value="">All</MenuItem>
          {merchants.map((m) => <MenuItem key={m.id} value={String(m.id)}>{m.name}</MenuItem>)}
        </TextField>
        <TextField size="small" select label="Asset" value={filters.asset} onChange={set("asset")} sx={{ minWidth: 160 }}>
          <MenuItem value="">All</MenuItem>
          {ASSETS.map((a) => <MenuItem key={a} value={a}>{a}</MenuItem>)}
        </TextField>
        <TextField size="small" select label="Status" value={filters.status} onChange={set("status")} sx={{ minWidth: 150 }}>
          <MenuItem value="completed">Completed</MenuItem>
          <MenuItem value="all">All statuses</MenuItem>
          <MenuItem value="detected">Detected</MenuItem>
          <MenuItem value="failed">Failed</MenuItem>
        </TextField>
        <TextField size="small" type="date" label="From" InputLabelProps={{ shrink: true }} value={filters.from} onChange={set("from")} />
        <TextField size="small" type="date" label="To" InputLabelProps={{ shrink: true }} value={filters.to} onChange={set("to")} />
      </div>

      {totals.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {totals.map((t) => (
            <div key={t.asset} className="rounded border border-slate-200 bg-white px-3 py-2 text-sm">
              <span className="font-semibold tabular-nums">{t.total}</span> {t.token}
              <span className="text-slate-500"> · {NETWORK_LABEL[t.network] ?? t.network} · {t.count} payments</span>
            </div>
          ))}
        </div>
      ) : null}

      <Box sx={{ width: "100%" }}>
        <MuiDataGrid
          rows={rows}
          columns={columns}
          loading={loading}
          rowCount={total}
          getRowId={(r) => r.paymentId}
          paginationMode="server"
          paginationModel={pagination}
          onPaginationModelChange={setPagination}
          pageSizeOptions={[50, 100, 200]}
          storageName="SaasReport"
          disableRowSelectionOnClick
        />
      </Box>
    </div>
  );
};

export default SaasReportsPage;
