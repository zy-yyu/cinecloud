import net from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * 用一个进程内的假 SMTP 服务器验证会话流程：
 * EHLO → AUTH LOGIN → MAIL FROM → RCPT TO → DATA → QUIT
 * 真实的 STARTTLS 与投递结果无法在单测里验证（需要真实服务器）。
 */
let port = 0;

const received: { commands: string[]; body: string; authUser: string } = {
  commands: [],
  body: "",
  authUser: "",
};

const server: net.Server = net.createServer((socket) => {
  socket.setEncoding("utf8");
  socket.write("220 mock ESMTP\r\n");

  let buffer = "";
  let inData = false;
  let stage = "command";

  socket.on("data", (chunk: string) => {
    buffer += chunk;

    while (true) {
      if (inData) {
        const end = buffer.indexOf("\r\n.\r\n");
        if (end === -1) return;
        received.body = buffer.slice(0, end);
        buffer = buffer.slice(end + 5);
        inData = false;
        socket.write("250 OK queued\r\n");
        continue;
      }

      const index = buffer.indexOf("\r\n");
      if (index === -1) return;
      const line = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      received.commands.push(line);

      if (stage === "user") {
        received.authUser = Buffer.from(line, "base64").toString("utf8");
        stage = "pass";
        socket.write("334 UGFzc3dvcmQ6\r\n");
        continue;
      }
      if (stage === "pass") {
        stage = "command";
        socket.write("235 2.7.0 Accepted\r\n");
        continue;
      }

      const upper = line.toUpperCase();
      if (upper.startsWith("EHLO")) {
        socket.write("250-mock\r\n250-SIZE 10240000\r\n250 AUTH LOGIN PLAIN\r\n");
      } else if (upper === "AUTH LOGIN") {
        stage = "user";
        socket.write("334 VXNlcm5hbWU6\r\n");
      } else if (upper.startsWith("MAIL FROM") || upper.startsWith("RCPT TO")) {
        socket.write("250 OK\r\n");
      } else if (upper === "DATA") {
        inData = true;
        socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
      } else if (upper === "QUIT") {
        socket.write("221 Bye\r\n");
        socket.end();
      } else {
        socket.write("250 OK\r\n");
      }
    }
  });
});

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const address = server.address();
  port = typeof address === "object" && address ? address.port : 0;

  process.env.SMTP_HOST = "127.0.0.1";
  process.env.SMTP_PORT = String(port);
  process.env.SMTP_USER = "mailer@demo.edu";
  process.env.SMTP_PASS = "secret";
  process.env.SMTP_FROM = "智影云 <no-reply@demo.edu>";
  process.env.SMTP_SECURE = "0";
  process.env.SMTP_STARTTLS = "0";
  process.env.SMTP_TIMEOUT_MS = "5000";
});

afterAll(async () => {
  for (const key of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM", "SMTP_SECURE", "SMTP_STARTTLS", "SMTP_TIMEOUT_MS"]) {
    delete process.env[key];
  }
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("sendMail", () => {
  it("完成一次完整的 SMTP 会话", async () => {
    const { sendMail } = await import("./smtp");

    await sendMail({
      from: "",
      to: "student@demo.edu",
      subject: "待办：辅导员审批",
      text: "「请假审批」有一条新的待办等你处理",
    });

    expect(received.authUser).toBe("mailer@demo.edu");
    expect(received.commands.some((c) => c.startsWith("MAIL FROM:<no-reply@demo.edu>"))).toBe(true);
    expect(received.commands.some((c) => c.startsWith("RCPT TO:<student@demo.edu>"))).toBe(true);

    const body = received.body;
    expect(body).toContain("Subject: =?UTF-8?B?");
    expect(Buffer.from(body.split("\r\n\r\n")[1], "base64").toString("utf8")).toContain("待办等你处理");
  });

  it("未配置时抛出明确错误", async () => {
    const saved = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;

    const { sendMail } = await import("./smtp");
    await expect(
      sendMail({ from: "", to: "a@b.com", subject: "x", text: "y" }),
    ).rejects.toThrow("未配置 SMTP");

    process.env.SMTP_HOST = saved;
  });
});
