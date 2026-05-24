"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Plus,
  Trash2,
  ExternalLink,
  KeyRound,
  Power,
  PowerOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ProviderDef {
  id: string;
  name: string;
  description: string;
  docsUrl: string;
  keyPlaceholder: string;
  baseUrlOptional?: boolean;
  baseUrlPlaceholder?: string;
}

interface ApiKey {
  id: string;
  provider: string;
  label: string;
  baseUrl?: string | null;
  isActive: boolean;
  masked: string;
  createdAt: string;
}

export function KeysClient({
  providers,
  initialKeys,
}: {
  providers: ProviderDef[];
  initialKeys: ApiKey[];
}) {
  const [keys, setKeys] = useState<ApiKey[]>(initialKeys);
  const [providerId, setProviderId] = useState(providers[0]?.id ?? "");
  const [label, setLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const providerDef = providers.find((p) => p.id === providerId);

  async function refresh() {
    const res = await fetch("/api/keys");
    if (res.ok) {
      const json = (await res.json()) as { keys: ApiKey[] };
      setKeys(json.keys);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!providerDef || !apiKey.trim() || !label.trim()) return;
    setSaving(true);
    const res = await fetch("/api/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: providerId,
        label: label.trim(),
        apiKey: apiKey.trim(),
        baseUrl: baseUrl.trim() || undefined,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      toast.error(json.error ?? "保存失败");
      return;
    }
    toast.success(`已保存：${label}`);
    setApiKey("");
    setLabel("");
    setBaseUrl("");
    await refresh();
  }

  async function toggleActive(k: ApiKey) {
    const res = await fetch(`/api/keys/${k.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !k.isActive }),
    });
    if (!res.ok) {
      toast.error("更新失败");
      return;
    }
    toast.success(!k.isActive ? "已启用" : "已停用");
    refresh();
  }

  async function remove(k: ApiKey) {
    if (!confirm(`确定要删除 ${k.label} 吗？此操作不可撤销。`)) return;
    const res = await fetch(`/api/keys/${k.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("删除失败");
      return;
    }
    toast.success("已删除");
    refresh();
  }

  return (
    <div className="grid gap-6 px-6 py-6 lg:grid-cols-[420px_1fr]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4" /> 添加新的 API Key
          </CardTitle>
          <CardDescription>
            密钥使用 AES-256-GCM 加密存储；该应用永远不会把密钥明文返回给前端。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="space-y-1.5">
              <Label>服务商</Label>
              <Select
                value={providerId}
                onChange={(e) => setProviderId(e.target.value)}
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
              {providerDef && (
                <a
                  href={providerDef.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-violet-600 hover:underline"
                >
                  查看官方文档 <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>显示名称</Label>
              <Input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={`例如：${providerDef?.name ?? ""} 个人 Key`}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>API Key</Label>
              <Input
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={providerDef?.keyPlaceholder ?? ""}
                type="password"
                required
              />
            </div>
            {providerDef?.baseUrlOptional && (
              <div className="space-y-1.5">
                <Label>自定义 Base URL（可选）</Label>
                <Input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={providerDef.baseUrlPlaceholder}
                />
                <p className="text-xs text-zinc-500">
                  使用国内代理 / 兼容接口时填写。留空使用官方默认。
                </p>
              </div>
            )}
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? "保存中…" : "保存密钥"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="px-1 text-sm font-medium text-zinc-500">
          已保存的密钥（{keys.length}）
        </h2>
        {keys.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-zinc-500">
              还没有添加任何 API Key。
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {keys.map((k) => {
              const p = providers.find((x) => x.id === k.provider);
              return (
                <Card key={k.id}>
                  <CardContent className="flex items-center justify-between gap-4 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">
                        <KeyRound className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-medium">{k.label}</span>
                          {k.isActive ? (
                            <Badge variant="success">启用</Badge>
                          ) : (
                            <Badge variant="warning">已停用</Badge>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-zinc-500">
                          {p?.name ?? k.provider} ·{" "}
                          <span className="font-mono">{k.masked}</span>
                          {k.baseUrl ? ` · ${k.baseUrl}` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => toggleActive(k)}
                        title={k.isActive ? "停用" : "启用"}
                      >
                        {k.isActive ? (
                          <PowerOff className="h-4 w-4" />
                        ) : (
                          <Power className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => remove(k)}
                        title="删除"
                      >
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
