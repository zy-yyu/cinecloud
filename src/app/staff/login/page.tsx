import { LoginForm } from "@/app/_components/login-form";
import { H5Shell } from "@/components/h5";

export const metadata = { title: "员工登录" };

export default function Page() {
  return (
    <H5Shell nav={false}>
      <div className="p-4 pt-10">
        <LoginForm
          title="员工端"
          subtitle="工单接单、提交与薪资考勤"
          userType={3}
          redirect="/staff"
          demo={[{ account: "staff", password: "Staff@123" }]}
        />
      </div>
    </H5Shell>
  );
}
