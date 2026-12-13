import { chromium } from "playwright-core";
const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", "student@demo.edu");
await page.fill("#password", "Student@123");
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 20000 });

await page.goto(base + "/console/assistant", { waitUntil: "domcontentloaded" });
await page.waitForSelector("button:has-text('办在读证明要多久')", { timeout: 20000 });
await page.click("button:has-text('办在读证明要多久')");
await page.waitForSelector("text=三个工作日", { timeout: 20000 });

const answer = await page.locator("article p").nth(1).innerText();
console.log("1) 回答包含三个工作日:", answer.includes("三个工作日"));
console.log("2) 依据条数:", await page.locator("article div.rounded-lg.bg-surface").count());
console.log("3) 模式行:", (await page.locator("text=检索模式").first().innerText()).replace(/\s+/g, " "));
await page.screenshot({ path: "_shots/assistant.png", fullPage: true });

const input = page.locator("input:visible").first();
await input.fill("食堂几点开门？");
await page.click("button:has-text('提问')");
await page.waitForSelector("text=知识库里没有检索到相关内容", { timeout: 20000 });
console.log("4) 未知问题如实回答（不编造）: 是");
await browser.close();
