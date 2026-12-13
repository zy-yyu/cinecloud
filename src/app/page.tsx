import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { site } from "@/lib/site";

const capabilities = [
  {
    title: "身份与权限",
    desc: "账号、组织、角色，到菜单和按钮的权限模型，配合数据范围控制，一套配置管到底。",
  },
  {
    title: "多租户",
    desc: "租户级数据隔离与独立配置，SaaS 与私有化部署共用同一份代码。",
  },
  {
    title: "低代码表单",
    desc: "拖拽生成表单，字段级校验、联动与版本管理，需求变更不必改代码。",
  },
  {
    title: "流程引擎",
    desc: "画布建模，支持会签、或签、条件分支、转办与撤回，进度对办理人实时可见。",
  },
  {
    title: "AI 中台",
    desc: "知识库检索问答、智能体工具调用与模型路由，AI 能力作为通用件下发。",
  },
  {
    title: "数据与可观测",
    desc: "操作审计、登录日志、接口指标与业务看板，上线之后仍然查得清。",
  },
];

const scenarios = [
  {
    name: "校园办事大厅",
    badge: "旗舰模块",
    desc: "在读证明、场地预约、经费报销在线申办，学院到职能部门自动流转，办结自动归档。",
    metrics: [
      { value: "12", label: "事项" },
      { value: "8", label: "流程" },
      { value: "5", label: "角色" },
    ],
  },
  {
    name: "物业报修",
    desc: "报修单提交、自动派单、上门处理、验收评价，同一套表单与流程配置出来。",
    metrics: [
      { value: "6", label: "事项" },
      { value: "4", label: "流程" },
      { value: "4", label: "角色" },
    ],
  },
  {
    name: "企业审批",
    desc: "差旅、采购、用章，按金额与部门自动分流，审批链路可视化。",
    metrics: [
      { value: "9", label: "事项" },
      { value: "5", label: "流程" },
      { value: "3", label: "角色" },
    ],
  },
];

const layers = [
  {
    name: "接入层",
    desc: "控制台、移动端与开放 API",
    chips: ["Web 控制台", "移动端适配", "开放 API", "单点登录"],
  },
  {
    name: "能力层",
    desc: "通用的业务基础设施",
    chips: ["身份权限", "表单引擎", "流程引擎", "消息通知", "文件服务", "字典配置"],
  },
  {
    name: "智能层",
    desc: "把 AI 做成可复用的能力",
    chips: ["检索增强问答", "智能体编排", "模型路由", "内容安全"],
  },
  {
    name: "数据层",
    desc: "业务数据与向量检索",
    chips: ["PostgreSQL", "向量检索", "Redis", "对象存储"],
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-[#060c19] text-white">
          <div className="pointer-events-none absolute inset-0 hero-glow" />
          <div className="pointer-events-none absolute inset-0 hero-grid" />
          <div className="relative mx-auto max-w-6xl px-6 pt-24 pb-20 md:pt-32 md:pb-28">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs text-white/70">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              基于云枢 NexBase · 首个落地项目
            </p>
            <h1 className="mt-7 max-w-3xl text-balance text-4xl font-semibold leading-[1.15] tracking-tight md:text-6xl">
              影院票务与运营，<span className="inline-block bg-gradient-to-r from-sky-300 to-emerald-300 bg-clip-text text-transparent">
                一个系统跑通
              </span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-white/65 md:text-lg">
              {site.description}
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <a
                href="#capabilities"
                className="rounded-full bg-white px-6 py-3 text-sm font-medium text-[#0b1220] transition-colors hover:bg-white/90"
              >
                浏览能力矩阵
              </a>
              <a
                href="#architecture"
                className="rounded-full border border-white/20 px-6 py-3 text-sm text-white/85 transition-colors hover:bg-white/10"
              >
                查看技术架构
              </a>
            </div>
            <dl className="mt-16 grid max-w-2xl grid-cols-2 gap-x-8 gap-y-6 md:grid-cols-4">
              {site.stats.map((stat) => (
                <div key={stat.label}>
                  <dt className="text-xs tracking-wider text-white/45">{stat.label}</dt>
                  <dd className="mt-1 font-mono text-3xl font-semibold">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="capabilities" className="border-b border-line py-24">
          <div className="mx-auto max-w-6xl px-6">
            <p className="font-mono text-xs tracking-[0.2em] text-brand">CAPABILITIES</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">
              把重复的部分，一次做完
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-8 text-muted">
              每个项目都要重写登录、权限、上传、消息、日志。这些功能占掉四成工作量，却拿不到分。
              底座把它们做扎实，业务只需要关注剩下的六成。
            </p>
            <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {capabilities.map((item, index) => (
                <article key={item.title} className="bg-background p-7 transition-colors hover:bg-surface">
                  <span className="font-mono text-xs text-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted">{item.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="scenarios" className="border-b border-line bg-surface py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="font-mono text-xs tracking-[0.2em] text-brand">SCENARIOS</p>
                <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">
                  场景是可插拔的
                </h2>
              </div>
              <p className="max-w-md text-sm leading-7 text-muted">
                一个场景等于一张表单、一条流程、一组权限和少量自定义页面。
                接新场景只写这四样，底座不动。
              </p>
            </div>
            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {scenarios.map((item) => (
                <article key={item.name} className="flex flex-col rounded-2xl border border-line bg-background p-7">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold">{item.name}</h3>
                    {item.badge ? (
                      <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand">
                        {item.badge}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-3 flex-1 text-sm leading-7 text-muted">{item.desc}</p>
                  <dl className="mt-7 grid grid-cols-3 divide-x divide-line rounded-xl border border-line">
                    {item.metrics.map((metric) => (
                      <div key={metric.label} className="px-3 py-3 text-center">
                        <dd className="font-mono text-xl font-semibold">{metric.value}</dd>
                        <dt className="mt-0.5 text-xs text-muted">{metric.label}</dt>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="architecture" className="border-b border-line py-24">
          <div className="mx-auto max-w-6xl px-6">
            <p className="font-mono text-xs tracking-[0.2em] text-brand">ARCHITECTURE</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-4xl">
              四层架构，边界清晰
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-8 text-muted">
              接入、能力、智能、数据各司其职。上层不越过下层直连数据库，
              下层不为某个场景写特例。
            </p>
            <div className="mt-12 overflow-hidden rounded-2xl border border-line">
              {layers.map((layer, index) => (
                <div
                  key={layer.name}
                  className="grid gap-4 border-b border-line p-7 last:border-b-0 md:grid-cols-[180px_1fr] md:items-center"
                >
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs text-muted">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="text-base font-semibold">{layer.name}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted">{layer.desc}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {layer.chips.map((chip) => (
                      <span
                        key={chip}
                        className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted"
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#060c19] py-20 text-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="max-w-xl text-balance text-3xl font-semibold tracking-tight">
                底座不是终点，第一个场景才是
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-7 text-white/60">
                接下来接入校园办事大厅：十二个事项、八条流程、五个角色，
                从提交到归档跑通一遍。
              </p>
            </div>
            <a
              href="#scenarios"
              className="inline-flex w-fit shrink-0 items-center gap-2 self-start rounded-full border border-white/20 px-6 py-3 text-sm text-white/85 transition-colors hover:bg-white/10 md:self-auto"
            >
              查看场景模块
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
