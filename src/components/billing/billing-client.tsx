"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface BillingData {
  totals: {
    totalUsd: number;
    totalCny: number;
    totalImages: number;
    totalCalls: number;
  };
  byProvider: {
    provider: string;
    costUsd: number;
    costCny: number;
    images: number;
    calls: number;
  }[];
  byModel: {
    provider: string;
    model: string;
    costUsd: number;
    costCny: number;
    images: number;
    calls: number;
  }[];
  byMonth: {
    month: string;
    costUsd: number;
    costCny: number;
    images: number;
    calls: number;
  }[];
  byDay: {
    day: string;
    costUsd: number;
    costCny: number;
    images: number;
    calls: number;
  }[];
}

const COLORS = [
  "#8b5cf6",
  "#ec4899",
  "#f97316",
  "#10b981",
  "#3b82f6",
  "#facc15",
  "#06b6d4",
  "#ef4444",
];

export function BillingClient({ initial }: { initial: BillingData | null }) {
  const [data, setData] = useState<BillingData | null>(initial);
  const [currency, setCurrency] = useState<"USD" | "CNY">("USD");

  useEffect(() => {
    if (data) return;
    fetch("/api/billing")
      .then((r) => r.json())
      .then((d: BillingData) => setData(d));
  }, [data]);

  const totals = data?.totals;
  const ckey = currency === "USD" ? "costUsd" : "costCny";

  const dayData = useMemo(
    () =>
      data?.byDay.map((d) => ({
        day: d.day.slice(5),
        cost: d[ckey],
        images: d.images,
      })) ?? [],
    [data, ckey],
  );

  const monthData = useMemo(
    () =>
      data?.byMonth.map((m) => ({
        month: m.month,
        cost: m[ckey],
        images: m.images,
      })) ?? [],
    [data, ckey],
  );

  const providerData = useMemo(
    () =>
      data?.byProvider.map((p) => ({
        name: p.provider,
        value: p[ckey],
      })) ?? [],
    [data, ckey],
  );

  if (!data) {
    return (
      <div className="px-6 py-12 text-center text-sm text-zinc-500">
        正在加载账单数据…
      </div>
    );
  }

  const tooltipFormatter = (value: unknown) => {
    const n = typeof value === "number" ? value : Number(value ?? 0);
    return formatCurrency(n, currency);
  };

  return (
    <div className="space-y-6 px-6 py-6">
      <div className="flex items-center justify-end gap-2">
        <span className="text-sm text-zinc-500">货币：</span>
        <div className="inline-flex rounded-md border border-zinc-200 p-0.5 text-xs dark:border-zinc-700">
          {(["USD", "CNY"] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCurrency(c)}
              className={`rounded px-3 py-1 transition ${
                currency === c
                  ? "bg-zinc-900 text-white dark:bg-zinc-50 dark:text-zinc-900"
                  : "text-zinc-500"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard
          label="总花费"
          value={formatCurrency(
            currency === "USD" ? totals!.totalUsd : totals!.totalCny,
            currency,
          )}
        />
        <StatCard label="总调用次数" value={`${totals!.totalCalls}`} />
        <StatCard label="累计图像" value={`${totals!.totalImages}`} />
        <StatCard
          label="平均每张"
          value={
            totals!.totalImages
              ? formatCurrency(
                  (currency === "USD" ? totals!.totalUsd : totals!.totalCny) /
                    totals!.totalImages,
                  currency,
                )
              : "—"
          }
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>近 30 天每日费用</CardTitle>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dayData}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.4} />
              <XAxis dataKey="day" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip formatter={tooltipFormatter} />
              <Bar dataKey="cost" fill="#8b5cf6" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>按服务商分布</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={providerData}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={90}
                  innerRadius={45}
                  paddingAngle={2}
                  label={(entry: { name?: string }) => entry.name ?? ""}
                >
                  {providerData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={tooltipFormatter} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>月度趋势</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.4} />
                <XAxis dataKey="month" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={tooltipFormatter} />
                <Bar dataKey="cost" fill="#ec4899" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>按模型分解</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-zinc-50 text-left text-xs uppercase text-zinc-500 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2">服务商</th>
                <th className="px-4 py-2">模型</th>
                <th className="px-4 py-2 text-right">调用</th>
                <th className="px-4 py-2 text-right">图像</th>
                <th className="px-4 py-2 text-right">费用</th>
              </tr>
            </thead>
            <tbody>
              {data.byModel.map((m) => (
                <tr
                  key={`${m.provider}/${m.model}`}
                  className="border-t border-zinc-100 dark:border-zinc-800"
                >
                  <td className="px-4 py-2">{m.provider}</td>
                  <td className="px-4 py-2 font-mono text-xs">{m.model}</td>
                  <td className="px-4 py-2 text-right">{m.calls}</td>
                  <td className="px-4 py-2 text-right">{m.images}</td>
                  <td className="px-4 py-2 text-right">
                    {formatCurrency(
                      currency === "USD" ? m.costUsd : m.costCny,
                      currency,
                    )}
                  </td>
                </tr>
              ))}
              {data.byModel.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-zinc-500"
                  >
                    暂无数据
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-xs text-zinc-500">{label}</div>
        <div className="mt-2 text-2xl font-semibold">{value}</div>
      </CardContent>
    </Card>
  );
}
