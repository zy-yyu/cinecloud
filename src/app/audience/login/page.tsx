import { LoginForm } from "@/app/_components/login-form";
import { H5Shell } from "@/components/h5";

export const metadata = { title: "观众登录" };

export default function Page() {
  return (
    <H5Shell nav={false}>
      <div className="p-4 pt-10">
        <LoginForm
          title="观众登录"
          subtitle="登录后可购票、查看电子票与会员权益"
          userType={1}
          redirect="/audience"
          demo={[{ account: "audience", password: "Audience@123" }]}
        />
      </div>
    </H5Shell>
  );
}
