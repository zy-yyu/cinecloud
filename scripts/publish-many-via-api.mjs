// 当 git push 被阻断、但 api.github.com 可用时：用 Git Data API 一次性提交多个文件
// 用法：node scripts/publish-many-via-api.mjs <branch> <message> <file...>
import { readFileSync } from "node:fs";

const [branch, message, ...files] = process.argv.slice(2);
const repo = "zy-yyu/nexbase";
const token = process.env.GH_TOKEN;

if (!token || !branch || !message || files.length === 0) {
  console.error("用法: node scripts/publish-many-via-api.mjs <branch> <message> <file...>");
  process.exit(1);
}

async function api(path, init = {}) {
  const res = await fetch("https://api.github.com" + path, {
    ...init,
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { ok: res.ok, status: res.status, json };
}

const repoInfo = await api("/repos/" + repo);
const base = repoInfo.json.default_branch;

const ref = await api("/repos/" + repo + "/git/ref/heads/" + base);
const headSha = ref.json.object.sha;

const commit = await api("/repos/" + repo + "/git/commits/" + headSha);
const baseTree = commit.json.tree.sha;

const tree = [];
for (const file of files) {
  const content = readFileSync(file, "utf8");
  const blob = await api("/repos/" + repo + "/git/blobs", {
    method: "POST",
    body: JSON.stringify({ content: Buffer.from(content, "utf8").toString("base64"), encoding: "base64" }),
  });
  if (!blob.ok) {
    console.error("创建 blob 失败 " + file, blob.status, blob.json);
    process.exit(1);
  }
  tree.push({ path: file.split("\\").join("/"), mode: "100644", type: "blob", sha: blob.json.sha });
  console.log("  + " + file);
}

const newTree = await api("/repos/" + repo + "/git/trees", {
  method: "POST",
  body: JSON.stringify({ base_tree: baseTree, tree }),
});
if (!newTree.ok) {
  console.error("创建 tree 失败", newTree.status, newTree.json);
  process.exit(1);
}

const newCommit = await api("/repos/" + repo + "/git/commits", {
  method: "POST",
  body: JSON.stringify({ message, tree: newTree.json.sha, parents: [headSha] }),
});
if (!newCommit.ok) {
  console.error("创建 commit 失败", newCommit.status, newCommit.json);
  process.exit(1);
}

const created = await api("/repos/" + repo + "/git/refs", {
  method: "POST",
  body: JSON.stringify({ ref: "refs/heads/" + branch, sha: newCommit.json.sha }),
});
console.log(created.ok ? "已创建分支 " + branch + " @ " + newCommit.json.sha.slice(0, 8) : "分支已存在，需要先删除或换名");
