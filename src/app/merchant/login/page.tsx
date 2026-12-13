import { LoginForm } from "@/app/_components/login-form";

export const metadata = { title: "运营端登录" };

export default function Page() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-4">
      <LoginForm
        title="影院运营端"
        subtitle="销控看板、排片与退改签监控"
        userType={2}
        redirect="/merchant"
        demo={[{ account: "merchant", password: "Merchant@123" }]}
      />
    </div>
  );
}
