import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import Link from "next/link";
import { useRouter } from "next/router";
import React from "react";
import toast from "react-hot-toast";
import type { SaasMode } from "~/service/api/saas";

const TABS = [
  { label: "Overview", href: "/saas" },
  { label: "Merchants", href: "/saas/merchants" },
  { label: "Payments", href: "/saas/payments" },
  { label: "Webhooks", href: "/saas/webhooks" },
  { label: "Reports", href: "/saas/reports" },
];

export function SaasHeader({ title, actions }: { title: string; actions?: React.ReactNode }) {
  const { pathname } = useRouter();
  return (
    <div className="flex flex-col gap-3 pb-2 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">SaaS Payments</p>
          <p className="text-2xl font-bold">{title}</p>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <nav className="flex flex-wrap gap-1 border-b border-slate-200">
        {TABS.map((t) => {
          const active = t.href === "/saas" ? pathname === "/saas" : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
                active
                  ? "border-[#1E293B] text-[#1E293B]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

const STATUS_COLORS: Record<string, string> = {
  pending: "#FEF3C7",
  detected: "#DBEAFE",
  completed: "#DCFCE7",
  succeeded: "#DCFCE7",
  active: "#DCFCE7",
  failed: "#FEE2E2",
  suspended: "#FEE2E2",
  expired: "#E5E7EB",
  cancelled: "#E5E7EB",
  revoked: "#E5E7EB",
};

export function StatusChip({ status }: { status: string }) {
  return (
    <span
      className="rounded px-2 py-1 text-xs font-medium capitalize text-slate-800"
      style={{ backgroundColor: STATUS_COLORS[status] ?? "#F1F5F9" }}
    >
      {status}
    </span>
  );
}

export function copyText(text: string, label = "Copied") {
  void navigator.clipboard.writeText(text).then(
    () => toast.success(label),
    () => toast.error("Copy failed"),
  );
}

export function CopyButton({ value, label }: { value: string; label?: string }) {
  return (
    <Tooltip title="Copy">
      <IconButton size="small" onClick={() => copyText(value, label)}>
        <ContentCopyIcon sx={{ fontSize: 14 }} />
      </IconButton>
    </Tooltip>
  );
}

export const shortAddr = (v?: string | null, head = 8, tail = 6) =>
  !v ? "—" : v.length <= head + tail + 1 ? v : `${v.slice(0, head)}…${v.slice(-tail)}`;

const EXPLORERS: Record<string, string> = {
  polygon: "https://polygonscan.com",
  bsc: "https://bscscan.com",
  ethereum: "https://etherscan.io",
};

export function ChainLink({
  network,
  value,
  kind,
  mode,
}: {
  network?: string;
  value?: string | null;
  kind: "tx" | "address";
  mode?: SaasMode;
}) {
  if (!value) return <span className="text-slate-400">—</span>;
  const base = network ? EXPLORERS[network] : undefined;
  return (
    <span className="inline-flex items-center font-mono text-xs">
      {base && mode !== "test" ? (
        <a
          href={`${base}/${kind}/${value}`}
          target="_blank"
          rel="noreferrer"
          className="text-blue-600 underline"
        >
          {shortAddr(value)}
        </a>
      ) : (
        shortAddr(value)
      )}
      <CopyButton value={value} />
    </span>
  );
}

export function ModeToggle({ mode, onChange }: { mode: SaasMode; onChange: (m: SaasMode) => void }) {
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={mode}
      onChange={(_, v: SaasMode | null) => v && onChange(v)}
    >
      <ToggleButton value="live">Live</ToggleButton>
      <ToggleButton value="test">Test</ToggleButton>
    </ToggleButtonGroup>
  );
}

export const fmtDate = (v?: string | null) => (v ? new Date(v).toLocaleString() : "—");

export const NETWORK_LABEL: Record<string, string> = {
  polygon: "Polygon",
  bsc: "BNB Smart Chain",
  ethereum: "Ethereum",
};

/** Shows a secret exactly once with a copy button. */
export function SecretDialog({
  open,
  title,
  secret,
  note,
  onClose,
}: {
  open: boolean;
  title: string;
  secret: string;
  note: string;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Alert severity="warning" sx={{ mb: 2 }}>
          {note}
        </Alert>
        <div className="flex items-center gap-2 rounded border border-slate-200 bg-slate-50 p-3">
          <code className="flex-1 break-all text-sm">{secret}</code>
          <Button size="small" variant="outlined" onClick={() => copyText(secret)}>
            Copy
          </Button>
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained" sx={{ bgcolor: "#1E293B" }}>
          I have saved it
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-[#1E293B]">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}
