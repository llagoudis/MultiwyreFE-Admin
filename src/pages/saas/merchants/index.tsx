import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { type GridColDef } from "@mui/x-data-grid";
import Link from "next/link";
import { useRouter } from "next/router";
import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import MuiDataGrid from "~/components/common/MuiDataGrid";
import { SaasHeader, StatusChip, fmtDate } from "~/components/saas/SaasUi";
import {
  saasCreateMerchant,
  saasListMerchants,
  type SaasMerchantRow,
} from "~/service/api/saas";
import { enforcePermission } from "~/utils/permissions";

const SaasMerchantsPage = () => {
  const router = useRouter();
  const [rows, setRows] = useState<SaasMerchantRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", feePercent: "0", paymentExpiryMinutes: "60" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [res] = await saasListMerchants({ search });
    setLoading(false);
    if (res?.success) setRows(res.body);
  };

  useEffect(() => {
    const t = setTimeout(() => void load(), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const create = async () => {
    if (!form.name.trim()) {
      toast.error("Merchant name is required");
      return;
    }
    setSaving(true);
    const [res] = await saasCreateMerchant({
      name: form.name.trim(),
      email: form.email.trim() || undefined,
      feePercent: form.feePercent || "0",
      paymentExpiryMinutes: Number(form.paymentExpiryMinutes) || 60,
    });
    setSaving(false);
    if (res?.success) {
      toast.success("Merchant created — now add destination wallets");
      setOpen(false);
      void router.push(`/saas/merchants/${res.body.id}`);
    }
  };

  const columns: GridColDef<SaasMerchantRow>[] = [
    {
      field: "name",
      headerName: "MERCHANT",
      flex: 1,
      minWidth: 180,
      renderCell: ({ row }) => (
        <Link className="text-blue-600 underline" href={`/saas/merchants/${row.id}`}>
          {row.name}
        </Link>
      ),
    },
    { field: "email", headerName: "EMAIL", flex: 1, minWidth: 180 },
    {
      field: "status",
      headerName: "STATUS",
      width: 120,
      renderCell: ({ row }) => <StatusChip status={row.status} />,
    },
    {
      field: "walletCount",
      headerName: "DESTINATION WALLETS",
      width: 180,
      renderCell: ({ row }) => (
        <span className={row.walletCount === 0 ? "text-red-600" : ""}>{row.walletCount} / 6</span>
      ),
    },
    { field: "activeKeyCount", headerName: "API KEYS", width: 110 },
    { field: "webhookCount", headerName: "WEBHOOKS", width: 110 },
    { field: "feePercent", headerName: "FEE %", width: 90 },
    {
      field: "createdAt",
      headerName: "CREATED",
      width: 180,
      valueGetter: ({ row }) => fmtDate(row.createdAt),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <SaasHeader
        title="Merchants"
        actions={
          <Button
            variant="contained"
            sx={{ bgcolor: "#1E293B" }}
            onClick={() => enforcePermission("write", [() => setOpen(true)])}
          >
            Add merchant
          </Button>
        }
      />
      <TextField
        size="small"
        placeholder="Search by name"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={{ maxWidth: 320 }}
      />
      <Box sx={{ width: "100%" }}>
        <MuiDataGrid
          rows={rows}
          columns={columns}
          loading={loading}
          storageName="SaasMerchants"
          pageSizeOptions={[25, 50, 100]}
          initialState={{ pagination: { paginationModel: { pageSize: 25, page: 0 } } }}
          disableRowSelectionOnClick
        />
      </Box>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add merchant</DialogTitle>
        <DialogContent>
          <div className="flex flex-col gap-4 pt-2">
            <TextField
              label="Merchant name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <TextField
              label="Contact email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-4">
              <TextField
                label="Fee %"
                helperText="Taken from each payment to the Multiwyre fee wallet"
                value={form.feePercent}
                onChange={(e) => setForm({ ...form, feePercent: e.target.value })}
              />
              <TextField
                label="Payment expiry (minutes)"
                helperText="5 – 1440"
                type="number"
                value={form.paymentExpiryMinutes}
                onChange={(e) => setForm({ ...form, paymentExpiryMinutes: e.target.value })}
              />
            </div>
          </div>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" sx={{ bgcolor: "#1E293B" }} disabled={saving} onClick={() => void create()}>
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default SaasMerchantsPage;
