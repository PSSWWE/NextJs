"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Clock,
  Globe,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

type ActivityItem = {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  actorEmail: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
};

export default function AccountActivityPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<ActivityItem[]>([]);
  const [canViewOrg, setCanViewOrg] = useState(false);
  const [scope, setScope] = useState<"me" | "org">("me");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchLogs = useCallback(async (targetScope: "me" | "org") => {
    setLoading(true);
    try {
      const res = await fetch(`/api/account/activity?scope=${targetScope}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to load account activity.");
        return;
      }
      setLogs(data.logs || []);
      setCanViewOrg(Boolean(data.canViewOrg));
    } catch {
      toast.error("Unable to load account activity.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLogs(scope);
  }, [scope, fetchLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (item) =>
        item.action.toLowerCase().includes(q) ||
        (item.entityType || "").toLowerCase().includes(q) ||
        (item.actorEmail || "").toLowerCase().includes(q) ||
        (item.ipAddress || "").toLowerCase().includes(q)
    );
  }, [logs, search]);

  return (
    <div className="max-w-5xl mx-auto p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.back()}
            className="rounded-xl"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-6 h-6 text-blue-600" />
              Account Activity
            </h1>
            <p className="text-sm text-muted-foreground">
              Review recent sign-ins, security events, and workspace actions.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canViewOrg && (
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-0.5">
              <button
                type="button"
                onClick={() => setScope("me")}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  scope === "me"
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                My Activity
              </button>
              <button
                type="button"
                onClick={() => setScope("org")}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  scope === "org"
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Organization
              </button>
            </div>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchLogs(scope)}
            disabled={loading}
            className="cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Recent Audit Events</CardTitle>
              <CardDescription>
                Showing latest {filtered.length} recorded events
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by action, email, or IP..."
                className="pl-9 h-9"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Loading activity logs...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No account activity recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="text-[11px] font-semibold">
                        <ShieldCheck className="w-3 h-3 mr-1 text-blue-600" />
                        {item.action}
                      </Badge>
                      {item.entityType && (
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {item.entityType}
                          {item.entityId ? ` #${item.entityId}` : ""}
                        </span>
                      )}
                      {item.actorEmail && (
                        <span className="text-xs text-muted-foreground">
                          by {item.actorEmail}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      {item.ipAddress && (
                        <span className="inline-flex items-center gap-1">
                          <Globe className="w-3 h-3" />
                          IP: {item.ipAddress}
                        </span>
                      )}
                      {item.userAgent && (
                        <span className="truncate max-w-md" title={item.userAgent}>
                          {item.userAgent}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground inline-flex items-center gap-1 shrink-0 tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(item.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
