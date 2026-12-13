import Link from "next/link";
import { site } from "@/lib/site";

const portals = [
  {
    href: "/audience",
    title: "观众端",
    desc: "看影讯、选座购票、电子票入场、会员积分",
    badge: "移动 H5",
    tone: "from-sky-500/15 to-sky-500/0 border-sky-200",
  },
  {
    href: "/merchant",
    title: "影院运营端",
    desc: "销控看板、智能排片、退改签监控",
    badge: "PC Web",
    tone: "from-emerald-500/15 to-emerald-500/0 border-emerald-200",
  },
  {
    href: "/admin",
    title: "平台总后台",
    desc: "票房分析、分账结算、影城审核与参数",
    badge: "PC Web",
    tone: "from-violet-500/15 to-violet-500/0 border-violet-200",
  },
  {
    href: "/staff",
    title: "员工端",
    desc: "工单接单与提交、薪资与考勤",
    badge: "移动 H5",
    tone: "from-amber-500/15 to-amber-500/0 border-amber-200",
  },
];

export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col overflow-hidden bg-[#060c19] text-white">
      <div className="pointer-events-none absolute inset-0 hero-glow" />
      <div className="pointer-events-none absolute inset-0 hero-grid" />

      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-16 md:py-24">
        <p className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs text-white/70">
          <span className="size-1.5 rounded-full bg-emerald-400" />
          影院智能票务与运营管理系统
        </p>

        <h1 className="mt-7 max-w-3xl text-balance text-4xl font-semibold leading-[1.15] tracking-tight md:text-6xl">
          四端一体，
          <span className="inline-block bg-gradient-to-r from-sky-300 to-emerald-300 bg-clip-text text-transparent">
            从购票到分账
          </span>
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-8 text-white/65 md:text-lg">{site.description}</p>

        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {portals.map((portal) => (
            <Link
              key={portal.href}
              href={portal.href}
              className={`group rounded-2xl border bg-gradient-to-br p-6 transition hover:-translate-y-0.5 hover:bg-white/10 ${portal.tone}`}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">{portal.title}</h2>
                <span className="rounded-full border border-white/15 px-2.5 py-0.5 text-xs text-white/60">{portal.badge}</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-white/60">{portal.desc}</p>
              <p className="mt-5 text-sm text-white/80 transition group-hover:translate-x-1">进入 →</p>
            </Link>
          ))}
        </div>

        <p className="mt-auto pt-12 text-xs text-white/40">
          {site.name} · 演示账号：观众 audience / 运营 merchant / 员工 staff / 管理员 admin，初始密码见项目 README
        </p>
      </div>
    </main>
  );
}
