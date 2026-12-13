import { chromium } from "playwright-core";

const [email, password] = [process.argv[2], process.argv[3]];
const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
await page.fill("#email", email);
await page.fill("#password", password);
await page.click("button[type=submit]");
await page.waitForURL("**/console", { timeout: 20000 });
await page.waitForSelector("aside nav a, aside nav span[aria-disabled]", { timeout: 20000 });
await page.waitForSelector("text=权限清单", { timeout: 20000 });

const nav = await page.locator("aside nav a, aside nav span[aria-disabled]").allInnerTexts();
const perms = await page.locator("div.flex.flex-wrap.gap-2 > span").allInnerTexts();
console.log(email.padEnd(18), "菜单:", nav.map((t) => t.replace(/\s+/g, "")).join(" | "));
console.log("".padEnd(18), "权限:", perms.join(","));
await page.screenshot({ path: "_shots/console-" + email.split("@")[0] + ".png" });
await browser.close();
