"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name }),
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(json.error ?? "注册失败");
      setLoading(false);
      return;
    }
    const login = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    setLoading(false);
    if (login?.error) {
      toast.error("注册成功，但自动登录失败，请手动登录。");
      router.push("/login");
      return;
    }
    toast.success("欢迎使用 AI Image Studio！");
    router.push("/studio");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-zinc-50 to-violet-50 px-4 dark:from-zinc-950 dark:to-violet-950/20">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <Link
          href="/"
          className="mb-6 flex items-center gap-2 text-base font-semibold"
        >
          <Sparkles className="h-5 w-5 text-violet-600" />
          AI Image Studio
        </Link>
        <h1 className="text-2xl font-bold">创建账号</h1>
        <p className="mt-1 text-sm text-zinc-500">
          注册后即可添加你自己的 API Key 开始作图。
        </p>
        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <div className="space-y-1.5">
            <Label htmlFor="name">昵称（可选）</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">邮箱</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">密码</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "注册中…" : "注册并登录"}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-zinc-500">
          已有账号？{" "}
          <Link
            href="/login"
            className="font-medium text-violet-600 hover:underline"
          >
            登录
          </Link>
        </p>
      </div>
    </div>
  );
}
