import { site } from "@/lib/site";
import { SiteLogo } from "./site-logo";

export function SiteFooter() {
  const contact = [
    site.contact.email ? { label: site.contact.email, href: `mailto:${site.contact.email}` } : null,
    site.contact.phone ? { label: site.contact.phone, href: `tel:${site.contact.phone}` } : null,
  ].filter((item): item is { label: string; href: string } => item !== null);

  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <SiteLogo />
          <p className="max-w-sm text-sm leading-6 text-muted">{site.description}</p>
          {contact.length > 0 ? (
            <p className="flex flex-wrap gap-x-4 text-sm text-muted">
              {contact.map((item) => (
                <a key={item.href} href={item.href} className="hover:text-foreground">
                  {item.label}
                </a>
              ))}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-muted">
          <a href="#capabilities" className="hover:text-foreground">能力矩阵</a>
          <a href="#scenarios" className="hover:text-foreground">场景模块</a>
          <a href="#architecture" className="hover:text-foreground">技术架构</a>
          <a
            href={`${site.repoUrl}/blob/main/LICENSE`}
            target="_blank"
            rel="noreferrer"
            className="hover:text-foreground"
          >
            开源许可
          </a>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-6 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <span>© {site.copyrightYear} {site.name} · 通用智能应用底座</span>
          {site.icp ? (
            <a
              href="https://beian.miit.gov.cn/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground"
            >
              {site.icp}
            </a>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
