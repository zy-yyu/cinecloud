import { readSmtpConfig, sendMail } from "/app/src/lib/mail/smtp.ts";

const config = readSmtpConfig();
console.log("config:", config ? config.host + ":" + config.port + " secure=" + config.secure : "未配置");

try {
  await sendMail({
    from: "",
    to: "3556125860@qq.com",
    subject: "NexBase 邮件投递测试",
    text: "如果你收到这封邮件，说明邮件通知已经配置成功。\n\n云枢 NexBase",
  });
  console.log("SEND_OK");
} catch (error) {
  console.log("SEND_FAIL", error.message);
}
