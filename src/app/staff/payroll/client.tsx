"use client";

import { useCallback, useEffect, useState } from "react";
import { api, yuan } from "@/lib/client";
import { H5Shell, H5Header } from "@/components/h5";
import { Card, Empty, ErrorBox, Loading } from "@/components/ui";

type Payroll = { month: string; base_salary: number; perform_bonus: number; overtime_pay: number; penalty_amount: number; net_pay: number };
type Attendance = { work_date: string; check_in: string; check_out: string; late_minutes: number; overtime_hours: number };

export default function PayrollPage() {
  const [payroll, setPayroll] = useState<Payroll[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const me = await api<{ empId: number }>("/api/staff/me");
      const [pay, att] = await Promise.all([
        api<Payroll[]>("/api/staff/payroll", { query: { empId: me.empId } }),
        api<Attendance[]>("/api/staff/attendance", { query: { empId: me.empId } }),
      ]);
      setPayroll(pay);
      setAttendance(att);
    } catch (err) {
      setError(err instanceof Error ? err.message : "薪资加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <H5Shell nav={false}>
      <H5Header title="薪资与考勤" back="/staff" />

      <div className="space-y-3 p-4">
        {loading ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={load} /> : null}

        {payroll.length === 0 && !loading ? <Empty title="暂无薪资记录" /> : null}

        {payroll.map((row) => (
          <Card key={row.month} className="space-y-1">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">{row.month}</p>
              <p className="font-mono text-lg font-semibold text-brand">¥{yuan(row.net_pay)}</p>
            </div>
            <Row label="基本工资" value={row.base_salary} />
            <Row label="绩效奖金" value={row.perform_bonus} />
            <Row label="加班费" value={row.overtime_pay} />
            <Row label="扣款" value={-row.penalty_amount} />
          </Card>
        ))}

        <Card>
          <p className="mb-2 text-sm font-semibold">近期考勤</p>
          {attendance.map((row, index) => (
            <div key={index} className="flex items-center justify-between border-b border-line py-1.5 text-xs last:border-0">
              <span>{row.work_date?.toString().slice(0, 10)}</span>
              <span className="text-muted">{row.check_in} - {row.check_out}</span>
              <span>迟到 {row.late_minutes} 分</span>
              <span>加班 {row.overtime_hours} 小时</span>
            </div>
          ))}
        </Card>
      </div>
    </H5Shell>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between text-xs text-muted">
      <span>{label}</span>
      <span className="font-mono">{value < 0 ? "-" : ""}¥{yuan(Math.abs(value))}</span>
    </div>
  );
}
