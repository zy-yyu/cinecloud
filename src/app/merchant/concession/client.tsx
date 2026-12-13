"use client";

import { useCallback, useEffect, useState } from "react";
import { merchantNav } from "@/app/merchant/nav";
import { api, yuan, when } from "@/lib/client";
import { PcShell, useSessionGuard } from "@/components/pc";
import { Badge, Button, Card, Empty, ErrorBox, Loading, Toast, inputClass } from "@/components/ui";

type Product = {
  productId: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  warnThreshold: number;
  lowStock: boolean;
};

export default function ConcessionPage() {
  const session = useSessionGuard("/merchant/login", [2, 9]);
  const cinemaId = session?.cinemaId ?? 0;
  const [products, setProducts] = useState<Product[]>([]);
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pickupCode, setPickupCode] = useState("");
  const [pickupResult, setPickupResult] = useState<{ orderNo: string; items: { productName: string; quantity: number }[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [logProduct, setLogProduct] = useState<string>("");
  const [stockLogs, setStockLogs] = useState<{ logId: number; productName: string; changeType: number; quantity: number; stockAfter: number; bizNo: string | null; createTime: string }[]>([]);
  const [form, setForm] = useState({ name: "", category: "小食", price: 15, stock: 50, warnThreshold: 10 });

  const load = useCallback(async () => {
    if (!cinemaId) return;
    setLoading(true);
    setError(null);
    try {
      setProducts(await api<Product[]>("/api/concession/products", { query: { cinemaId } }));
      const logs = await api<{ list: typeof stockLogs }>("/api/merchant/concession/stock-logs", { query: { cinemaId, pageSize: 10, productId: logProduct || undefined } });
      setStockLogs(logs.list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "库存加载失败");
    } finally {
      setLoading(false);
    }
  }, [cinemaId, logProduct]);

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  async function createProduct() {
    try {
      await api("/api/merchant/concession/products", {
        method: "POST",
        body: JSON.stringify({ cinemaId, ...form }),
      });
      setToast(`${form.name} 已上架`);
      setForm({ name: "", category: "小食", price: 15, stock: 50, warnThreshold: 10 });
      setOpen(false);
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "上架失败");
    }
  }

  async function toggleStatus(product: Product & { status?: number }) {
    try {
      await api(`/api/merchant/concession/products/${product.productId}`, {
        method: "POST",
        body: JSON.stringify({ status: product.status === 1 ? 0 : 1 }),
      });
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "操作失败");
    }
  }

  async function pickup() {
    try {
      const result = await api<{ orderNo: string; items: { productName: string; quantity: number }[] }>("/api/merchant/concession/pickup", {
        method: "POST",
        body: JSON.stringify({ code: pickupCode }),
      });
      setPickupResult(result);
      setPickupCode("");
    } catch (err) {
      setPickupResult(null);
      setToast(err instanceof Error ? err.message : "核销失败");
    }
  }

  async function restock(product: Product) {
    const quantity = Number(quantities[product.productId] ?? 0);
    try {
      const result = await api<{ stock: number }>(`/api/merchant/concession/products/${product.productId}/restock`, {
        method: "POST",
        body: JSON.stringify({ quantity }),
      });
      setToast(`${product.name} 补货完成，当前库存 ${result.stock}`);
      setQuantities({ ...quantities, [product.productId]: "" });
      void load();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "补货失败");
    }
  }

  const lowCount = products.filter((product) => product.lowStock).length;

  return (
    <PcShell title="影院运营端" items={merchantNav}>
      <div className="space-y-4">
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">卖品库存</h2>
            <p className="mt-1 text-xs text-muted">库存低于阈值会出现在看板告警里，并自动生成补货工单</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Badge tone={lowCount > 0 ? "3" : "2"}>{lowCount > 0 ? `${lowCount} 项待补货` : "库存充足"}</Badge>
            <Button variant="ghost" onClick={load}>刷新</Button>
            <Button onClick={() => setOpen(!open)}>{open ? "收起" : "新增商品"}</Button>
          </div>
        </Card>

        {open ? (
          <Card className="grid gap-3 md:grid-cols-5">
            <label className="text-xs text-muted">名称<input className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
            <label className="text-xs text-muted">分类<input className={inputClass} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></label>
            <label className="text-xs text-muted">单价<input type="number" className={inputClass} value={form.price} onChange={(event) => setForm({ ...form, price: Number(event.target.value) })} /></label>
            <label className="text-xs text-muted">库存<input type="number" className={inputClass} value={form.stock} onChange={(event) => setForm({ ...form, stock: Number(event.target.value) })} /></label>
            <label className="text-xs text-muted">阈值<input type="number" className={inputClass} value={form.warnThreshold} onChange={(event) => setForm({ ...form, warnThreshold: Number(event.target.value) })} /></label>
            <div className="md:col-span-5"><Button onClick={createProduct}>保存并上架</Button></div>
          </Card>
        ) : null}

        <Card className="flex flex-wrap items-center gap-3">
          <div className="flex-1">
            <h2 className="text-sm font-semibold">取货码核销</h2>
            <p className="mt-1 text-xs text-muted">输入观众出示的 6 位取货码，24 小时内有效</p>
          </div>
          <input
            className="w-32 rounded-xl border border-line px-3 py-2 text-center font-mono tracking-[0.3em]"
            placeholder="000000"
            maxLength={6}
            value={pickupCode}
            onChange={(event) => setPickupCode(event.target.value.replace(/\D/g, ""))}
          />
          <Button onClick={pickup} disabled={pickupCode.length !== 6}>核销</Button>
        </Card>

        {pickupResult ? (
          <Card className="border-emerald-200 bg-emerald-50 text-sm">
            <p className="font-semibold text-emerald-700">核销成功 · {pickupResult.orderNo}</p>
            <ul className="mt-1 text-xs text-emerald-700">
              {pickupResult.items.map((item, index) => (
                <li key={index}>{item.productName} × {item.quantity}</li>
              ))}
            </ul>
          </Card>
        ) : null}

        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}
        {!loading && products.length === 0 ? <Empty title="还没有卖品" hint="先到商品表里配置" /> : null}

        {products.length > 0 ? (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted">
                  <tr>
                    <th className="py-2">商品</th>
                    <th className="py-2">分类</th>
                    <th className="py-2">单价</th>
                    <th className="py-2">库存</th>
                    <th className="py-2">阈值</th>
                    <th className="py-2">状态</th>
                    <th className="py-2">补货</th>
                    <th className="py-2">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.productId} className="border-t border-line">
                      <td className="py-2">{product.name}</td>
                      <td className="py-2 text-muted">{product.category}</td>
                      <td className="py-2 font-mono">¥{yuan(product.price)}</td>
                      <td className={`py-2 font-mono ${product.lowStock ? "text-amber-600" : ""}`}>{product.stock}</td>
                      <td className="py-2 text-muted">{product.warnThreshold}</td>
                      <td className="py-2">
                        <Badge tone={product.lowStock ? "3" : "2"}>{product.lowStock ? "偏低" : "正常"}</Badge>
                      </td>
                      <td className="py-2">
                        <div className="flex items-center gap-1">
                          <input
                            className="w-16 rounded-lg border border-line px-2 py-1 text-right"
                            placeholder="数量"
                            value={quantities[product.productId] ?? ""}
                            onChange={(event) => setQuantities({ ...quantities, [product.productId]: event.target.value })}
                          />
                          <button type="button" className="text-brand" onClick={() => restock(product)}>补货</button>
                        </div>
                      </td>
                      <td className="py-2">
                        <button type="button" className="text-muted" onClick={() => toggleStatus(product)}>下线</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}
      </div>

      {stockLogs.length > 0 ? (
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">库存流水</h2>
            <select
              className="min-h-8 rounded-lg border border-line px-2 text-xs"
              value={logProduct}
              onChange={(event) => setLogProduct(event.target.value)}
            >
              <option value="">全部商品</option>
              {products.map((product) => (
                <option key={product.productId} value={product.productId}>{product.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            {stockLogs.map((log) => (
              <div key={log.logId} className="flex items-center justify-between text-xs">
                <span className="text-muted">
                  {when(log.createTime)} · {log.productName} · {log.changeType === 1 ? "补货" : log.changeType === 2 ? "售出" : "退款回收"}
                  {log.bizNo ? ` · ${log.bizNo}` : ""}
                </span>
                <span className={log.quantity > 0 ? "text-emerald-600" : "text-rose-600"}>
                  {log.quantity > 0 ? "+" : ""}{log.quantity} → {log.stockAfter}
                </span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Toast message={toast} />
    </PcShell>
  );
}
