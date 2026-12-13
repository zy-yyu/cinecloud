import { LoginForm } from "@/app/_components/login-form";

export const metadata = { title: "平台后台登录" };

export default function Page() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-4">
      <LoginForm
        title="平台总后台"
        subtitle="票房分析、分账结算与影城审核"
        userType={9}
        redirect="/admin"
        demo={[{ account: "admin", password: "Admin@123" }]}
      />
    </div>
  );
}
