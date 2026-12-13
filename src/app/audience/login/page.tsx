import { AudienceAuth } from "@/app/_components/audience-auth";
import { H5Shell } from "@/components/h5";

export const metadata = { title: "观众登录" };

export default function Page() {
  return (
    <H5Shell nav={false}>
      <div className="p-4 pt-8">
        <AudienceAuth />
      </div>
    </H5Shell>
  );
}
