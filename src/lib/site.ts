/**
 * 站点信息集中配置。
 *
 * 换成自己的项目时，只需修改环境变量（见 .env.example）或这个文件，
 * 全站的标题、页脚、备案号、联系方式会一起变化，不需要逐个页面改文案。
 */
const env = process.env;

function pick(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

export const site = {
  name: pick(env.NEXT_PUBLIC_SITE_NAME, "智影云 CineCloud"),
  shortName: pick(env.NEXT_PUBLIC_SITE_SHORT_NAME, "智影云"),
  tagline: pick(env.NEXT_PUBLIC_SITE_TAGLINE, "影院智能票务与运营管理"),
  description: pick(
    env.NEXT_PUBLIC_SITE_DESCRIPTION,
    "智影云把票务销售、排片场次、会员运营与门店数据收在一个系统里，业务规则改配置，不用改代码。",
  ),
  copyrightYear: pick(env.NEXT_PUBLIC_COPYRIGHT_YEAR, "2026"),
  icp: pick(env.NEXT_PUBLIC_ICP, ""),
  repoUrl: pick(env.NEXT_PUBLIC_REPO_URL, "https://github.com/zy-yyu/cinecloud"),
  contact: {
    email: pick(env.NEXT_PUBLIC_CONTACT_EMAIL, ""),
    phone: pick(env.NEXT_PUBLIC_CONTACT_PHONE, ""),
  },
  nav: [
    { label: "能力", href: "#capabilities" },
    { label: "场景", href: "#scenarios" },
    { label: "架构", href: "#architecture" },
    { label: "文档", href: pick(env.NEXT_PUBLIC_DOC_URL, "https://github.com/zy-yyu/cinecloud#readme") },
  ],
  stats: [
    { value: "6", label: "能力域" },
    { value: "4", label: "架构层" },
    { value: "1", label: "套部署" },
    { value: "0", label: "重复开发" },
  ],
} as const;
