import Link from "next/link";
import { Sparkles, KeyRound, Wallet, Layers } from "lucide-react";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";

export default async function LandingPage() {
  const session = await auth();
  if (session?.user) {
    redirect("/studio");
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-zinc-50 via-white to-violet-50/40 dark:from-zinc-950 dark:via-zinc-950 dark:to-violet-950/20">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2 text-base font-semibold">
          <Sparkles className="h-5 w-5 text-violet-600" />
          AI Image Studio
        </div>
        <div className="flex gap-2">
          <Link href="/login">
            <Button variant="ghost">登录</Button>
          </Link>
          <Link href="/register">
            <Button>注册</Button>
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-6 pt-20 pb-16 text-center">
        <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white/60 px-3 py-1 text-xs text-zinc-600 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
          一站式 AI 作图工作台
        </span>
        <h1 className="mt-6 text-5xl font-bold leading-tight tracking-tight text-zinc-900 dark:text-zinc-50">
          <span className="bg-gradient-to-r from-violet-600 via-fuchsia-500 to-orange-500 bg-clip-text text-transparent">
            主流大模型
          </span>
          {" 一处接入，作图与账单全在掌中"}
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
          统一管理 OpenAI、Stability、Flux、Google Imagen、阿里通义万相、智谱 CogView、火山豆包、Replicate 等主流图像生成 API。Bring your own key，密钥本地加密存储，每一次调用都自动计费与统计。
        </p>
        <div className="mt-10 flex justify-center gap-3">
          <Link href="/register">
            <Button size="lg">免费开始 →</Button>
          </Link>
          <Link href="/login">
            <Button size="lg" variant="outline">
              我已注册
            </Button>
          </Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl grid-cols-1 gap-4 px-6 pb-24 sm:grid-cols-3">
        <Feature
          icon={<Layers className="h-5 w-5 text-violet-600" />}
          title="多模型聚合"
          desc="一处接入 8 大主流服务商、20+ 模型，可随时切换。"
        />
        <Feature
          icon={<KeyRound className="h-5 w-5 text-violet-600" />}
          title="API Key 加密"
          desc="使用 AES-256-GCM 加密存入数据库，永不明文落盘。"
        />
        <Feature
          icon={<Wallet className="h-5 w-5 text-violet-600" />}
          title="实时账单统计"
          desc="按模型、按天、按月汇总每一次调用的费用与用量。"
        />
      </section>
    </main>
  );
}

function Feature({
  icon,
  title,
  desc,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-violet-100 dark:bg-violet-900/40">
        {icon}
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">{desc}</p>
    </div>
  );
}
