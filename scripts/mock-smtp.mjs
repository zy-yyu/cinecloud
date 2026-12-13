// 本地假 SMTP 服务器：用于验证"业务流程 → 邮件"整条链路
import net from "node:net";
import { appendFileSync, writeFileSync } from "node:fs";

const port = Number(process.argv[2] ?? 2525);
const logFile = process.argv[3] ?? "F:/Project/_mail.log";
writeFileSync(logFile, "");

net.createServer((socket) => {
  socket.setEncoding("utf8");
  socket.write("220 mock ESMTP\r\n");

  let buffer = "";
  let inData = false;
  let stage = "command";
  let from = "";
  const recipients = [];

  socket.on("data", (chunk) => {
    buffer += chunk;

    while (true) {
      if (inData) {
        const end = buffer.indexOf("\r\n.\r\n");
        if (end === -1) return;
        const body = buffer.slice(0, end);
        buffer = buffer.slice(end + 5);
        inData = false;

        const decoded = Buffer.from(body.split("\r\n\r\n")[1] ?? "", "base64").toString("utf8");
        const subjectLine = body.split("\r\n").find((l) => l.startsWith("Subject: ")) ?? "";
        const subject = Buffer.from(subjectLine.replace(/^Subject: =\?UTF-8\?B\?/, "").replace(/\?=$/, ""), "base64").toString("utf8");

        appendFileSync(
          logFile,
          JSON.stringify({ from, to: recipients.at(-1), subject, text: decoded }) + "\n",
        );
        socket.write("250 OK queued\r\n");
        continue;
      }

      const index = buffer.indexOf("\r\n");
      if (index === -1) return;
      const line = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);

      if (stage === "user") { stage = "pass"; socket.write("334 UGFzc3dvcmQ6\r\n"); continue; }
      if (stage === "pass") { stage = "command"; socket.write("235 Accepted\r\n"); continue; }

      const upper = line.toUpperCase();
      if (upper.startsWith("EHLO")) socket.write("250-mock\r\n250 AUTH LOGIN\r\n");
      else if (upper === "AUTH LOGIN") { stage = "user"; socket.write("334 VXNlcm5hbWU6\r\n"); }
      else if (upper.startsWith("MAIL FROM")) { from = line.replace(/^MAIL FROM:<(.*)>$/i, "$1"); socket.write("250 OK\r\n"); }
      else if (upper.startsWith("RCPT TO")) { recipients.push(line.replace(/^RCPT TO:<(.*)>$/i, "$1")); socket.write("250 OK\r\n"); }
      else if (upper === "DATA") { inData = true; socket.write("354 Send data\r\n"); }
      else if (upper === "QUIT") { socket.write("221 Bye\r\n"); socket.end(); }
      else socket.write("250 OK\r\n");
    }
  });
}).listen(port, "127.0.0.1", () => console.log("mock smtp on " + port));
