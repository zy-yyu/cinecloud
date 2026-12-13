// 当 git push 被网络阻断、但 api.github.com 可用时，用 REST API 提交改动
// 用法：node scripts/publish-via-api.mjs <branch> <filePath> <commitMessage> [prTitle] [prBodyFile]
import { readFileSync } from "node:fs";

const [branch, filePath, message, prTitle, prBodyFile] = process.argv.slice(2);
const repo = "zy-yyu/nexbase";
const token = process.env.GH_TOKEN;

if (!token) {
  console.error("缺少 GH_TOKEN");
  process.exit(1);
}

const api = async (path, init = {}) => {
  const res = await fetch("https://api.github.com" + path, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { ok: res.ok, status: res.status, json };
};

const repoInfo = await api(`/repos/${repo}`);
const defaultBranch = repoInfo.json.default_branch;

const ref = await api(`/repos/${repo}/git/ref/heads/${defaultBranch}`);
const headSha = ref.json.object.sha;

// 分支已存在则复用，否则从默认分支创建
const existing = await api(`/repos/${repo}/git/ref/heads/${branch}`);
if (existing.ok) {
  console.log("分支已存在，复用：" + branch);
} else {
  const created = await api(`/repos/${repo}/git/refs`, {
    method: "POST",
    body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: headSha }),
  });
  if (!created.ok) {
    console.error("创建分支失败", created.status, created.json);
    process.exit(1);
  }
  console.log("已创建分支：" + branch);
}

// 取文件在当前分支的 sha（更新已有文件时必须提供）
const current = await api(`/repos/${repo}/contents/${encodeURI(filePath)}?ref=${branch}`);
const fileSha = current.ok ? current.json.sha : undefined;

const content = readFileSync(filePath, "utf8");
const put = await api(`/repos/${repo}/contents/${encodeURI(filePath)}`, {
  method: "PUT",
  body: JSON.stringify({
    message,
    content: Buffer.from(content, "utf8").toString("base64"),
    branch,
    ...(fileSha ? { sha: fileSha } : {}),
  }),
});
if (!put.ok) {
  console.error("提交失败", put.status, put.json);
  process.exit(1);
}
console.log("已提交：" + put.json.commit.sha);

if (prTitle) {
  const body = prBodyFile ? readFileSync(prBodyFile, "utf8") : "";
  const pr = await api(`/repos/${repo}/pulls`, {
    method: "POST",
    body: JSON.stringify({ title: prTitle, head: branch, base: defaultBranch, body }),
  });
  if (pr.ok) {
    console.log("PR 已创建：" + pr.json.html_url + " (#" + pr.json.number + ")");
  } else {
    console.log("PR 创建返回", pr.status, JSON.stringify(pr.json).slice(0, 200));
  }
}
