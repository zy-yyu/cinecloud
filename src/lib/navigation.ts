export type NavItem = {
  code: string;
  label: string;
  href: string;
  ready: boolean;
};

export const CONSOLE_NAV: NavItem[] = [
  { code: "console", label: "工作台", href: "/console", ready: true },
  { code: "hall", label: "办事大厅", href: "/console/hall", ready: true },
  { code: "assistant", label: "智能助手", href: "/console/assistant", ready: true },
  { code: "workflow", label: "流程管理", href: "/console/workflow", ready: true },
  { code: "form", label: "表单管理", href: "/console/form", ready: true },
  { code: "workflow", label: "效率分析", href: "/console/analytics", ready: true },
  { code: "console", label: "账号安全", href: "/console/settings/security", ready: true },
  { code: "console", label: "通知设置", href: "/console/settings/notifications", ready: true },
  { code: "system", label: "系统管理", href: "/console/system", ready: true },
];
