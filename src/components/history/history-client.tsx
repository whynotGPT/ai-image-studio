"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleX, Image as ImageIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate, truncate } from "@/lib/utils";
import { Select } from "@/components/ui/select";

interface LogItem {
  id: string;
  provider: string;
  model: string;
  prompt: string;
  size: string | null;
  count: number;
  status: string;
  errorMessage: string | null;
  imageUrls: string[];
  latencyMs: number | null;
  costUsd: number;
  costCny: number;
  currency: "USD" | "CNY";
  createdAt: string;
}

export function HistoryClient({ initial }: { initial: LogItem[] }) {
  const [logs, setLogs] = useState<LogItem[]>(initial);
  const [providerFilter, setProviderFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (providerFilter) params.set("provider", providerFilter);
    if (statusFilter) params.set("status", statusFilter);
    fetch(`/api/history?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { logs: LogItem[] } | null) => {
        if (!cancelled && json) setLogs(json.logs);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [providerFilter, statusFilter]);

  const providers = Array.from(new Set(initial.map((l) => l.provider)));

  return (
    <div className="px-6 py-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-zinc-500">服务商：</span>
          <Select
            className="w-44"
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
          >
            <option value="">全部</option>
            {providers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-zinc-500">状态：</span>
          <Select
            className="w-44"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">全部</option>
            <option value="succeeded">成功</option>
            <option value="failed">失败</option>
          </Select>
        </div>
      </div>

      {logs.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-zinc-500">
            还没有任何生成记录。
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {logs.map((log) => (
            <HistoryCard key={log.id} log={log} />
          ))}
        </div>
      )}
    </div>
  );
}

function HistoryCard({ log }: { log: LogItem }) {
  const isOk = log.status === "succeeded";
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {isOk ? (
                <CircleCheck className="h-4 w-4 text-emerald-500" />
              ) : (
                <CircleX className="h-4 w-4 text-red-500" />
              )}
              <span className="text-sm font-medium">{log.model}</span>
              <Badge variant="outline">{log.provider}</Badge>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              {formatDate(log.createdAt)} · {log.size ?? "-"} · {log.count} 张
            </p>
          </div>
          <div className="text-right text-xs">
            <div className="font-medium">
              {formatCurrency(log.costUsd, "USD")}
            </div>
            <div className="text-zinc-500">
              {formatCurrency(log.costCny, "CNY")}
            </div>
          </div>
        </div>

        <p className="line-clamp-2 text-sm text-zinc-700 dark:text-zinc-300">
          {truncate(log.prompt, 160)}
        </p>

        {isOk && log.imageUrls.length > 0 ? (
          <div className="grid grid-cols-2 gap-2">
            {log.imageUrls.slice(0, 4).map((url, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={url}
                alt={`history ${i}`}
                className="aspect-square w-full rounded-md border border-zinc-200 object-cover dark:border-zinc-800"
              />
            ))}
          </div>
        ) : !isOk ? (
          <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
            {log.errorMessage ?? "未知错误"}
          </div>
        ) : (
          <div className="flex h-16 items-center justify-center rounded-md bg-zinc-50 text-xs text-zinc-400 dark:bg-zinc-900">
            <ImageIcon className="mr-1.5 h-4 w-4" /> 无可用图像 URL
          </div>
        )}
      </CardContent>
    </Card>
  );
}
