import net from "node:net";
import tls from "node:tls";
import { buildMessage, type MailMessage } from "./message";

export type SmtpConfig = {
  host: string;
  port: number;
  user?: string;
  pass?: string;
  from: string;
  /** 端口 465 用隐式 TLS；587 用 STARTTLS；25 视服务器而定 */
  secure: boolean;
  starttls: boolean;
  timeoutMs: number;
};

export function readSmtpConfig(): SmtpConfig | null {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.SMTP_FROM?.trim();
  if (!host || !from) return null;

  const port = Number(process.env.SMTP_PORT ?? 587);
  return {
    host,
    port,
    user: process.env.SMTP_USER?.trim() || undefined,
    pass: process.env.SMTP_PASS ?? undefined,
    from,
    secure: process.env.SMTP_SECURE === "1" || process.env.SMTP_SECURE === "true" || port === 465,
    starttls: process.env.SMTP_STARTTLS !== "0",
    timeoutMs: Number(process.env.SMTP_TIMEOUT_MS ?? 10000),
  };
}

type Reply = { code: number; lines: string[] };

/** 极简 SMTP 会话：只支持 EHLO / STARTTLS / AUTH LOGIN / MAIL / RCPT / DATA / QUIT */
class SmtpSession {
  private buffer = "";
  private pending: ((reply: Reply) => void) | null = null;
  private failure: ((error: Error) => void) | null = null;

  constructor(private socket: net.Socket | tls.TLSSocket) {
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => this.onData(chunk));
    socket.on("error", (error: Error) => this.onError(error));
    socket.on("timeout", () => this.onError(new Error("SMTP 连接超时")));
  }

  private onData(chunk: string) {
    this.buffer += chunk;
    const lines = this.buffer.split("\r\n");
    this.buffer = lines.pop() ?? "";

    const replyLines: string[] = [];
    for (const line of lines) {
      if (!line) continue;
      replyLines.push(line);
      // "250-..." 表示还有后续行，"250 ..." 表示结束
      if (/^\d{3} /.test(line)) {
        const reply = { code: Number(line.slice(0, 3)), lines: replyLines };
        const resolve = this.pending;
        this.pending = null;
        this.failure = null;
        resolve?.(reply);
        return;
      }
    }
  }

  private onError(error: Error) {
    const fail = this.failure;
    this.pending = null;
    this.failure = null;
    fail?.(error);
  }

  read(): Promise<Reply> {
    return new Promise((resolve, reject) => {
      this.pending = resolve;
      this.failure = reject;
    });
  }

  write(line: string) {
    this.socket.write(line + "\r\n");
  }

  async command(line: string, expect = 250): Promise<Reply> {
    this.write(line);
    const reply = await this.read();
    if (reply.code !== expect) {
      throw new Error(`SMTP 命令失败（${line.split(" ")[0]}）：${reply.lines.join(" ")}`);
    }
    return reply;
  }

  replaceSocket(socket: net.Socket | tls.TLSSocket) {
    this.socket.removeAllListeners();
    this.socket = socket;
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => this.onData(chunk));
    socket.on("error", (error: Error) => this.onError(error));
    socket.on("timeout", () => this.onError(new Error("SMTP 连接超时")));
  }

  get raw(): net.Socket | tls.TLSSocket {
    return this.socket;
  }
}

async function connect(config: SmtpConfig): Promise<SmtpSession> {
  const socket = config.secure
    ? tls.connect({ host: config.host, port: config.port, servername: config.host })
    : net.connect({ host: config.host, port: config.port });

  socket.setTimeout(config.timeoutMs);
  await new Promise<void>((resolve, reject) => {
    socket.once(config.secure ? "secureConnect" : "connect", () => resolve());
    socket.once("error", reject);
  });

  const session = new SmtpSession(socket);
  const greeting = await session.read();
  if (greeting.code !== 220) throw new Error("SMTP 服务器未正常问候：" + greeting.lines.join(" "));
  return session;
}

/** 发送一封纯文本邮件；配置缺失或发送失败都抛出错误，由调用方决定是否忽略 */
export async function sendMail(message: MailMessage): Promise<void> {
  const config = readSmtpConfig();
  if (!config) throw new Error("未配置 SMTP");

  const session = await connect(config);

  try {
    const ehlo = await session.command(`EHLO ${config.host}`, 250);
    const supportsStartTls = ehlo.lines.some((line) => line.toUpperCase().includes("STARTTLS"));

    if (!config.secure && config.starttls && supportsStartTls) {
      await session.command("STARTTLS", 220);
      const upgraded = tls.connect({ socket: session.raw, servername: config.host });
      await new Promise<void>((resolve, reject) => {
        upgraded.once("secureConnect", () => resolve());
        upgraded.once("error", reject);
      });
      session.replaceSocket(upgraded);
      await session.command(`EHLO ${config.host}`, 250);
    }

    if (config.user && config.pass) {
      session.write("AUTH LOGIN");
      const authReply = await session.read();
      if (authReply.code !== 334) throw new Error("SMTP 服务器不支持 AUTH LOGIN");
      await session.command(Buffer.from(config.user, "utf8").toString("base64"), 334);
      await session.command(Buffer.from(config.pass, "utf8").toString("base64"), 235);
    }

    await session.command(`MAIL FROM:<${extractAddress(config.from)}>`, 250);
    await session.command(`RCPT TO:<${extractAddress(message.to)}>`, 250);
    await session.command("DATA", 354);

    const data = buildMessage({ ...message, from: config.from });
    session.write(data.replace(/\n\./g, "\n..") + "\r\n.");
    const done = await session.read();
    if (done.code !== 250) throw new Error("SMTP 未接收正文：" + done.lines.join(" "));

    session.write("QUIT");
  } finally {
    session.raw.end();
  }
}

function extractAddress(value: string): string {
  const match = value.match(/<(.+)>/);
  return (match ? match[1] : value).trim();
}
