/** 邮件报文构造：纯函数，便于单测 */
export type MailMessage = {
  from: string;
  to: string;
  subject: string;
  text: string;
  date?: Date;
};

/** RFC 2047：非 ASCII 主题需要编码成 =?UTF-8?B?...?= */
export function encodeHeader(value: string): string {
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

export function formatAddress(address: string): string {
  const match = address.match(/^(.+?)\s*<(.+)>$/);
  if (!match) return address;
  const [, name, email] = match;
  return `${encodeHeader(name.trim())} <${email}>`;
}

/** 生成完整报文；base64 正文避免中文被截断或编码错乱 */
export function buildMessage(message: MailMessage): string {
  const date = message.date ?? new Date();
  const body = Buffer.from(message.text, "utf8").toString("base64");
  const messageId = `<${date.getTime()}.${Math.random().toString(36).slice(2)}@cinecloud>`;

  return [
    `From: ${formatAddress(message.from)}`,
    `To: ${formatAddress(message.to)}`,
    `Subject: ${encodeHeader(message.subject)}`,
    `Date: ${date.toUTCString()}`,
    `Message-ID: ${messageId}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    body,
  ].join("\r\n");
}
