import { BillingClient } from "@/components/billing/billing-client";

export default async function BillingPage() {
  return (
    <div>
      <header className="border-b border-zinc-200 px-6 py-5 dark:border-zinc-800">
        <h1 className="text-xl font-semibold">账单</h1>
        <p className="mt-1 text-sm text-zinc-500">
          按服务商、模型、时间分组的费用统计。所有金额根据各家公开定价估算，仅供参考。
        </p>
      </header>
      <BillingClient initial={null} />
    </div>
  );
}
