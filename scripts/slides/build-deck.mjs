import pptxgen from "pptxgenjs";

const NAVY = "060C19";
const INK = "0B1220";
const BRAND = "1F5EFF";
const SOFT = "EAF0FF";
const MUTED = "5A6678";
const LINE = "E3E8F0";
const SURFACE = "F6F8FB";
const WHITE = "FFFFFF";
const GREEN = "10B981";
const FONT = "微软雅黑";

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9";
pres.author = "云枢 NexBase";
pres.title = "云枢 NexBase 答辩";

const P = pres.shapes;

function light() {
  const s = pres.addSlide();
  s.background = { color: WHITE };
  return s;
}

function dark() {
  const s = pres.addSlide();
  s.background = { color: NAVY };
  return s;
}

function head(s, kicker, title, opts = {}) {
  const color = opts.dark ? WHITE : INK;
  if (kicker) {
    s.addText(kicker, {
      x: 0.7, y: 0.5, w: 8, h: 0.28,
      fontSize: 11, bold: true, color: opts.dark ? "8FA6FF" : BRAND, charSpacing: 2, fontFace: FONT,
    });
  }
  s.addText(title, {
    x: 0.7, y: 0.78, w: 8.6, h: 0.62,
    fontSize: 28, bold: true, color, fontFace: FONT,
  });
  s.addShape(P.RECTANGLE, {
    x: 0.7, y: 1.45, w: 0.72, h: 0.045,
    fill: { color: BRAND },
  });
}

function foot(s, text, num, opts = {}) {
  s.addText(text, { x: 0.7, y: 5.16, w: 7, h: 0.26, fontSize: 9.5, color: opts.dark ? "5C6B85" : MUTED, fontFace: FONT });
  s.addText(String(num).padStart(2, "0"), {
    x: 9.0, y: 5.16, w: 0.5, h: 0.26, fontSize: 9.5, color: opts.dark ? "5C6B85" : MUTED, align: "right", fontFace: FONT,
  });
}

function card(s, x, y, w, h, title, body, opts = {}) {
  s.addShape(P.RECTANGLE, {
    x, y, w, h,
    fill: { color: opts.fill ?? SURFACE },
    line: { color: opts.line ?? LINE, width: 1 },
  });
  if (opts.num) {
    s.addText(opts.num, {
      x: x + 0.26, y: y + 0.22, w: 0.7, h: 0.26,
      fontSize: 10, bold: true, color: BRAND, fontFace: "Consolas", charSpacing: 1,
    });
  }
  s.addText(title, {
    x: x + 0.26, y: y + (opts.num ? 0.5 : 0.28), w: w - 0.52, h: 0.32,
    fontSize: 14, bold: true, color: INK, fontFace: FONT,
  });
  s.addText(body, {
    x: x + 0.26, y: y + (opts.num ? 0.86 : 0.64), w: w - 0.52, h: h - (opts.num ? 1.05 : 0.85),
    fontSize: 10.5, color: MUTED, fontFace: FONT, lineSpacing: 15, valign: "top",
  });
}

// ---------- 01 封面 ----------
{
  const s = dark();
  s.addShape(P.RECTANGLE, { x: 0, y: 0, w: 10, h: 5.625, fill: { color: NAVY } });
  s.addShape(P.RECTANGLE, { x: 6.2, y: 0, w: 3.8, h: 5.625, fill: { color: "0C1730" } });
  s.addShape(P.RECTANGLE, { x: 6.2, y: 0, w: 0.02, h: 5.625, fill: { color: "1B2B4D" } });

  s.addText("云枢 NexBase", { x: 0.8, y: 0.9, w: 5, h: 0.3, fontSize: 12, color: "8FA6FF", bold: true, charSpacing: 3, fontFace: FONT });
  s.addText("一套底座，\n跑通每一个场景", {
    x: 0.8, y: 1.35, w: 5.4, h: 1.5, fontSize: 38, bold: true, color: WHITE, fontFace: FONT, lineSpacing: 46,
  });
  s.addShape(P.RECTANGLE, { x: 0.8, y: 3.05, w: 0.9, h: 0.05, fill: { color: BRAND } });
  s.addText("通用智能应用底座 · 可复用、可配置、可上线", {
    x: 0.8, y: 3.3, w: 5.4, h: 0.35, fontSize: 13, color: "A9B8D4", fontFace: FONT,
  });

  s.addText("在线演示  http://101.37.32.204", { x: 0.8, y: 4.55, w: 5, h: 0.26, fontSize: 11, color: "6F82A6", fontFace: FONT });
  s.addText("源码仓库  github.com/zy-yyu/nexbase", { x: 0.8, y: 4.85, w: 5, h: 0.26, fontSize: 11, color: "6F82A6", fontFace: FONT });
  s.addText("2027 赛季版", { x: 8.3, y: 4.85, w: 1.4, h: 0.26, fontSize: 10, color: "4A5B7A", align: "right", fontFace: FONT });
}

// ---------- 02 四个数字 ----------
{
  const s = light();
  head(s, "OVERVIEW", "先把结论放在前面");
  const stats = [
    ["6", "能力域", "身份、表单、流程、AI、数据、运维"],
    ["4", "架构层", "接入 / 能力 / 智能 / 数据"],
    ["1", "套部署", "容器化，一条命令拉起"],
    ["0", "重复开发", "新场景只写业务模块"],
  ];
  stats.forEach((item, i) => {
    const x = 0.7 + i * 2.2;
    s.addText(item[0], { x, y: 1.85, w: 1.8, h: 0.9, fontSize: 54, bold: true, color: BRAND, fontFace: "Consolas" });
    s.addText(item[1], { x, y: 2.75, w: 1.9, h: 0.3, fontSize: 13, bold: true, color: INK, fontFace: FONT });
    s.addText(item[2], { x, y: 3.1, w: 1.95, h: 0.6, fontSize: 9.5, color: MUTED, fontFace: FONT, lineSpacing: 13 });
  });
  s.addShape(P.RECTANGLE, { x: 0.7, y: 3.95, w: 8.6, h: 0.02, fill: { color: LINE } });
  s.addText("它不是一个业务系统，而是生产业务系统的底座。https://github.com/zy-yyu/nexbase 上的每一次提交，都对应下面某一项。", {
    x: 0.7, y: 4.2, w: 8.6, h: 0.5, fontSize: 11, color: MUTED, fontFace: FONT,
  });
  foot(s, "云枢 NexBase", 2);
}

// ---------- 03 问题 ----------
{
  const s = light();
  head(s, "PROBLEM", "每个项目，四成工作量花在没人看的地方");
  const items = [
    ["01", "身份与权限", "登录、会话、角色、菜单权限。每个项目都要重写一遍，还各有各的漏洞。"],
    ["02", "表单与流程", "申请表、审批链、待办与流转记录。业务一变，代码跟着改。"],
    ["03", "上线与运维", "部署、迁移、监控、备份。做到一半就交作业，线上地址永远是空的。"],
  ];
  items.forEach((item, i) => card(s, 0.7 + i * 2.95, 1.85, 2.75, 2.5, item[1], item[2], { num: item[0] }));
  s.addText("这些部分占掉四成工作量，却拿不到分。得分的是业务创意——但创意被通用件拖住了。", {
    x: 0.7, y: 4.6, w: 8.6, h: 0.4, fontSize: 11, color: MUTED, fontFace: FONT,
  });
  foot(s, "云枢 NexBase", 3);
}

// ---------- 04 方案 ----------
{
  const s = light();
  head(s, "SOLUTION", "底座 + 模块：换模块，不换底座");
  s.addShape(P.RECTANGLE, { x: 0.7, y: 1.85, w: 3.9, h: 2.55, fill: { color: NAVY } });
  s.addText("底 座", { x: 0.95, y: 2.0, w: 3.4, h: 0.3, fontSize: 12, bold: true, color: "8FA6FF", charSpacing: 2, fontFace: FONT });
  s.addText([
    { text: "身份 · 权限 · 多租户", options: { breakLine: true } },
    { text: "表单引擎 · 流程引擎", options: { breakLine: true } },
    { text: "AI 中台 · 审计 · 可观测", options: { breakLine: true } },
    { text: "部署与运维", options: {} },
  ], { x: 0.95, y: 2.4, w: 3.4, h: 1.6, fontSize: 13, color: WHITE, fontFace: FONT, lineSpacing: 26 });

  s.addText("→", { x: 4.72, y: 2.9, w: 0.56, h: 0.4, fontSize: 22, color: BRAND, align: "center", fontFace: FONT });

  s.addShape(P.RECTANGLE, { x: 5.4, y: 1.85, w: 3.9, h: 2.55, fill: { color: SOFT }, line: { color: "C9D8FF", width: 1 } });
  s.addText("模 块", { x: 5.65, y: 2.0, w: 3.4, h: 0.3, fontSize: 12, bold: true, color: BRAND, charSpacing: 2, fontFace: FONT });
  s.addText([
    { text: "校园办事大厅", options: { breakLine: true } },
    { text: "物业报修 · 企业审批", options: { breakLine: true } },
    { text: "医疗随访 · 政务窗口", options: { breakLine: true } },
    { text: "只需要配置，不需要改底座", options: {} },
  ], { x: 5.65, y: 2.4, w: 3.4, h: 1.6, fontSize: 13, color: INK, fontFace: FONT, lineSpacing: 26 });

  s.addText("演示用的「校园办事大厅」只是其中一个模块——底座代码一行没为它改过。", {
    x: 0.7, y: 4.6, w: 8.6, h: 0.4, fontSize: 11, color: MUTED, fontFace: FONT,
  });
  foot(s, "云枢 NexBase", 4);
}

// ---------- 05 架构 ----------
{
  const s = light();
  head(s, "ARCHITECTURE", "四层架构，边界清晰");
  const layers = [
    ["01", "接入层", "控制台、移动端、开放 API"],
    ["02", "能力层", "身份权限 · 表单引擎 · 流程引擎 · 消息 · 文件"],
    ["03", "智能层", "检索问答 · 智能体 · 模型路由 · 内容安全"],
    ["04", "数据层", "PostgreSQL · 对象存储 · 审计日志"],
  ];
  layers.forEach((l, i) => {
    const y = 1.8 + i * 0.82;
    s.addShape(P.RECTANGLE, { x: 0.7, y, w: 8.6, h: 0.68, fill: { color: i % 2 === 0 ? SURFACE : WHITE }, line: { color: LINE, width: 1 } });
    s.addText(l[0], { x: 0.9, y: y + 0.2, w: 0.5, h: 0.28, fontSize: 10, color: BRAND, bold: true, fontFace: "Consolas" });
    s.addText(l[1], { x: 1.45, y: y + 0.17, w: 1.2, h: 0.34, fontSize: 13, bold: true, color: INK, fontFace: FONT });
    s.addText(l[2], { x: 2.75, y: y + 0.2, w: 6.3, h: 0.3, fontSize: 10.5, color: MUTED, fontFace: FONT });
  });
  s.addText("上层不越过下层直连数据库，下层不为某个场景写特例。", {
    x: 0.7, y: 5.0 - 0.0, w: 8.6, h: 0.3, fontSize: 10.5, color: MUTED, fontFace: FONT,
  });
  foot(s, "云枢 NexBase", 5);
}

// ---------- 06 表单 ----------
{
  const s = light();
  head(s, "CAPABILITY 01", "表单不是页面，是数据");
  s.addText("一份 JSON Schema，同时喂给渲染器、校验器和设计器。改字段不用改代码。", {
    x: 0.7, y: 1.62, w: 8.6, h: 0.32, fontSize: 11.5, color: MUTED, fontFace: FONT,
  });

  s.addShape(P.RECTANGLE, { x: 0.7, y: 2.1, w: 8.6, h: 1.15, fill: { color: "0B1220" } });
  s.addText([
    { text: '{ "id": "address", "type": "textarea", "label": "收件地址", "required": true,', options: { breakLine: true } },
    { text: '  "visibleWhen": { "field": "needMail", "equals": true } }', options: {} },
  ], { x: 0.9, y: 2.24, w: 8.2, h: 0.9, fontSize: 10.5, color: "A9D5FF", fontFace: "Consolas", lineSpacing: 18 });

  const items = [
    ["11 种字段", "文本、数字、日期、下拉、单选、多选、开关、分隔线…"],
    ["条件联动", "未勾选「邮寄」时，收件地址既不显示也不校验；勾选后自动变必填"],
    ["前后端同源", "同一份 validateValues 在前端做体验，在服务端做安全"],
  ];
  items.forEach((item, i) => {
    const x = 0.7 + i * 2.95;
    s.addText(item[0], { x, y: 3.55, w: 2.7, h: 0.3, fontSize: 12.5, bold: true, color: INK, fontFace: FONT });
    s.addText(item[1], { x, y: 3.9, w: 2.7, h: 0.9, fontSize: 9.5, color: MUTED, fontFace: FONT, lineSpacing: 14 });
  });
  foot(s, "云枢 NexBase", 6);
}

// ---------- 07 流程 ----------
{
  const s = light();
  head(s, "CAPABILITY 02", "审批流是数据，不是 if 判断");
  s.addText("同一条请假流程：事假一级结束，病假自动追加院系复核。", {
    x: 0.7, y: 1.62, w: 8.6, h: 0.32, fontSize: 11.5, color: MUTED, fontFace: FONT,
  });

  const box = (x, y, w, label) => {
    s.addShape(P.RECTANGLE, { x, y, w, h: 0.58, fill: { color: SURFACE }, line: { color: LINE, width: 1 } });
    s.addText(label, { x, y: y + 0.13, w, h: 0.32, fontSize: 11, color: INK, align: "center", fontFace: FONT });
  };

  box(0.7, 1.95, 1.35, "发起");
  box(2.45, 1.95, 1.75, "辅导员审批");
  box(7.35, 1.95, 1.35, "结束");
  box(4.55, 3.15, 1.75, "院系复核");

  // 默认路径：事假 / 公假 直接结束
  s.addShape(P.LINE, { x: 2.05, y: 2.24, w: 0.4, h: 0, line: { color: BRAND, width: 1.5, endArrowType: "triangle" } });
  s.addShape(P.LINE, { x: 4.2, y: 2.24, w: 3.15, h: 0, line: { color: BRAND, width: 1.5, endArrowType: "triangle" } });
  s.addText("事假 / 公假", { x: 4.9, y: 2.32, w: 1.8, h: 0.24, fontSize: 8.5, color: MUTED, align: "center", fontFace: FONT });

  // 条件分支：病假 → 院系复核 → 汇入结束
  s.addShape(P.LINE, { x: 3.32, y: 2.53, w: 0, h: 0.91, line: { color: "B45309", width: 1, dash: "dash" } });
  s.addShape(P.LINE, { x: 3.32, y: 3.44, w: 1.23, h: 0, line: { color: "B45309", width: 1, dash: "dash", endArrowType: "triangle" } });
  s.addShape(P.LINE, { x: 6.3, y: 3.44, w: 1.45, h: 0, line: { color: "B45309", width: 1, dash: "dash" } });
  s.addShape(P.LINE, { x: 7.75, y: 3.44, w: 0, h: -0.91, line: { color: "B45309", width: 1, dash: "dash", endArrowType: "triangle" } });

  s.addText("条件：请假类型 = 病假", { x: 3.45, y: 2.92, w: 2.4, h: 0.24, fontSize: 8.5, color: "B45309", fontFace: FONT });

  s.addShape(P.RECTANGLE, { x: 0.7, y: 4.05, w: 8.6, h: 0.85, fill: { color: SOFT }, line: { color: "C9D8FF", width: 1 } });
  s.addText([
    { text: "引擎在事务里完成三件事：", options: { bold: true, color: INK, breakLine: false } },
    { text: "改任务状态 → 写流转日志 → 推进到下一节点或归档。任务、实例、日志不会半更新。", options: { color: MUTED } },
  ], { x: 0.9, y: 4.25, w: 8.2, h: 0.5, fontSize: 10.5, fontFace: FONT });
  foot(s, "云枢 NexBase", 7);
}

// ---------- 08 AI ----------
{
  const s = light();
  head(s, "CAPABILITY 03", "AI 敢说「不知道」，才敢放到现场");
  s.addText("知识库检索 → 依据引用 → 回答。没有配模型时自动降级为抽取式，断网也能用。", {
    x: 0.7, y: 1.62, w: 8.6, h: 0.32, fontSize: 11.5, color: MUTED, fontFace: FONT,
  });

  s.addShape(P.RECTANGLE, { x: 0.7, y: 2.1, w: 4.15, h: 1.05, fill: { color: SURFACE }, line: { color: LINE, width: 1 } });
  s.addText("问：办在读证明要多久？", { x: 0.9, y: 2.24, w: 3.8, h: 0.26, fontSize: 10, color: MUTED, fontFace: FONT });
  s.addText("答：教务处自收到申请之日起三个工作日内办结。", { x: 0.9, y: 2.58, w: 3.8, h: 0.45, fontSize: 11, color: INK, fontFace: FONT, lineSpacing: 16 });

  s.addShape(P.RECTANGLE, { x: 5.15, y: 2.1, w: 4.15, h: 1.05, fill: { color: SURFACE }, line: { color: LINE, width: 1 } });
  s.addText("问：食堂几点开门？", { x: 5.35, y: 2.24, w: 3.8, h: 0.26, fontSize: 10, color: MUTED, fontFace: FONT });
  s.addText("答：知识库里没有检索到相关内容。", { x: 5.35, y: 2.58, w: 3.8, h: 0.45, fontSize: 11, color: GREEN, fontFace: FONT, lineSpacing: 16 });

  const items = [
    ["有依据", "每条结论标注来源文档与匹配度，可核对"],
    ["可降级", "没配 API Key 走抽取式；配了走模型，失败自动回落"],
    ["不编造", "检索不到就直说，这比编一个答案更可信"],
  ];
  items.forEach((item, i) => {
    const x = 0.7 + i * 2.95;
    s.addText(item[0], { x, y: 3.5, w: 2.7, h: 0.3, fontSize: 12.5, bold: true, color: INK, fontFace: FONT });
    s.addText(item[1], { x, y: 3.85, w: 2.7, h: 0.85, fontSize: 9.5, color: MUTED, fontFace: FONT, lineSpacing: 14 });
  });

  s.addText("检索目前用字符二元切分，同义改写召回不稳——这是已知缺陷，已写进测试用例，换向量召回时会被提醒。", {
    x: 0.7, y: 4.75, w: 8.6, h: 0.32, fontSize: 9, color: "9AA5B8", fontFace: FONT,
  });
  foot(s, "云枢 NexBase", 8);
}

// ---------- 09 办事大厅 ----------
{
  const s = light();
  head(s, "PRODUCT", "从「填表」到「办结」，一条链路跑通");
  s.addShape(P.RECTANGLE, { x: 0.68, y: 1.7, w: 4.14, h: 2.6, fill: { color: WHITE }, line: { color: LINE, width: 1 } });
  s.addImage({ path: "docs/assets/shot-hall.png", x: 0.7, y: 1.72, w: 4.1, h: 2.56 });
  s.addShape(P.RECTANGLE, { x: 5.18, y: 1.7, w: 4.14, h: 2.6, fill: { color: WHITE }, line: { color: LINE, width: 1 } });
  s.addImage({ path: "docs/assets/shot-workflow.png", x: 5.2, y: 1.72, w: 4.1, h: 2.56 });
  s.addText("事项目录：表单 + 流程 = 可办理的事项", { x: 0.7, y: 4.36, w: 4.1, h: 0.26, fontSize: 9, color: MUTED, fontFace: FONT });
  s.addText("流转记录：谁、在哪一步、什么意见", { x: 5.2, y: 4.36, w: 4.1, h: 0.26, fontSize: 9, color: MUTED, fontFace: FONT });
  s.addText("学生提交 → 辅导员待办 → 同意 → 自动生成院系复核。全程无需脚本，界面驱动。", {
    x: 0.7, y: 4.7, w: 8.6, h: 0.3, fontSize: 10.5, color: INK, fontFace: FONT,
  });
  foot(s, "云枢 NexBase", 9);
}

// ---------- 10 工程质量 ----------
{
  const s = light();
  head(s, "ENGINEERING", "不是一次跑通的 Demo，是一直能跑的系统");
  const stats = [
    ["31", "单元测试", "表单校验 / 流程分支 / 检索打分"],
    ["4", "CI 门禁", "类型 → Lint → 测试 → 构建"],
    ["10", "合并的 PR", "每个功能独立分支，附验证记录"],
    ["100%", "线上可用", "部署在公网，评委可随时点开"],
  ];
  stats.forEach((item, i) => {
    const x = 0.7 + i * 2.2;
    s.addText(item[0], { x, y: 1.8, w: 1.9, h: 0.75, fontSize: 38, bold: true, color: INK, fontFace: "Consolas" });
    s.addText(item[1], { x, y: 2.55, w: 1.95, h: 0.28, fontSize: 12, bold: true, color: BRAND, fontFace: FONT });
    s.addText(item[2], { x, y: 2.88, w: 1.95, h: 0.6, fontSize: 9, color: MUTED, fontFace: FONT, lineSpacing: 13 });
  });

  s.addShape(P.RECTANGLE, { x: 0.7, y: 3.65, w: 8.6, h: 0.02, fill: { color: LINE } });
  s.addText([
    { text: "一个例子：", options: { bold: true, color: INK } },
    { text: "写检索测试时，我假设「相关内容得分一定更高」，跑出来是 0 分——因为问题里的「时限」和原文的「办结」没有共同字元。我没有改代码迁就测试，而是把这条断言改成「同义改写召回不到」。", options: { color: MUTED } },
  ], { x: 0.7, y: 3.9, w: 8.6, h: 0.95, fontSize: 10, fontFace: FONT, lineSpacing: 15 });
  foot(s, "云枢 NexBase", 10);
}

// ---------- 11 线上运行 ----------
{
  const s = dark();
  s.addShape(P.RECTANGLE, { x: 0, y: 0, w: 10, h: 5.625, fill: { color: NAVY } });
  head(s, "LIVE", "它现在就活着", { dark: true });

  s.addText("http://101.37.32.204", { x: 0.7, y: 1.75, w: 8.6, h: 0.6, fontSize: 30, bold: true, color: WHITE, fontFace: "Consolas" });
  s.addText("阿里云 ECS · 杭州 · Ubuntu 22.04 · Docker · PostgreSQL 14", {
    x: 0.7, y: 2.4, w: 8.6, h: 0.3, fontSize: 11, color: "8FA6FF", fontFace: FONT,
  });

  const rows = [
    ["首页响应", "0.11 s"],
    ["登录 → 办事 → 审批", "全部通过"],
    ["智能助手", "线上可用（抽取式）"],
    ["部署方式", "一条命令重建"],
  ];
  rows.forEach((r, i) => {
    const y = 3.0 + i * 0.42;
    s.addText(r[0], { x: 0.7, y, w: 3.6, h: 0.3, fontSize: 11, color: "A9B8D4", fontFace: FONT });
    s.addText(r[1], { x: 4.4, y, w: 3.2, h: 0.3, fontSize: 11, color: WHITE, fontFace: FONT });
    s.addShape(P.RECTANGLE, { x: 0.7, y: y + 0.36, w: 8.6, h: 0.008, fill: { color: "1B2B4D" } });
  });

  s.addText("不是录屏，不是本地截图。评委老师可以自己打开。", {
    x: 0.7, y: 4.85, w: 8.6, h: 0.3, fontSize: 10.5, color: "6F82A6", fontFace: FONT,
  });
  foot(s, "云枢 NexBase", 11, { dark: true });
}

// ---------- 12 场景复制 ----------
{
  const s = light();
  head(s, "REUSE", "换一个场景，只换模块");
  const cols = [
    ["校园", "已落地", "办事大厅：请假、证明、场地预约", "表单 + 流程 + 权限，全部配置"],
    ["政务", "可复制", "窗口事项：证明开具、补贴申领", "替换事项与流程，底座不动"],
    ["企业", "可复制", "内部审批：报销、采购、用章", "同一套多租户与权限模型"],
  ];
  cols.forEach((c, i) => {
    const x = 0.7 + i * 2.95;
    s.addShape(P.RECTANGLE, { x, y: 1.85, w: 2.75, h: 2.75, fill: { color: WHITE }, line: { color: LINE, width: 1 } });
    s.addShape(P.RECTANGLE, { x, y: 1.85, w: 2.75, h: 0.07, fill: { color: i === 0 ? BRAND : "C9D8FF" } });
    s.addText(c[0], { x: x + 0.25, y: 2.05, w: 2.2, h: 0.34, fontSize: 16, bold: true, color: INK, fontFace: FONT });
    s.addText(c[1], { x: x + 0.25, y: 2.42, w: 2.2, h: 0.24, fontSize: 9, color: BRAND, fontFace: FONT });
    s.addText(c[2], { x: x + 0.25, y: 2.75, w: 2.25, h: 0.8, fontSize: 9.5, color: MUTED, fontFace: FONT, lineSpacing: 14 });
    s.addText(c[3], { x: x + 0.25, y: 3.65, w: 2.25, h: 0.7, fontSize: 9, color: "9AA5B8", fontFace: FONT, lineSpacing: 13 });
  });
  s.addText("新场景的成本 = 一张表单 + 一条流程 + 一组权限。不是三个月，是两周。", {
    x: 0.7, y: 4.8, w: 8.6, h: 0.3, fontSize: 11, color: INK, fontFace: FONT,
  });
  foot(s, "云枢 NexBase", 12);
}

// ---------- 13 赛事适配 ----------
{
  const s = light();
  head(s, "FIT", "一套底座，适配不同赛事的评分逻辑");
  const rows = [
    ["互联网+", "商业价值与社会效益", "数字化底座降低校园与中小企业信息化门槛"],
    ["挑战杯", "创新性与学术性", "可配置流程引擎、可降级检索问答的工程实现"],
    ["大创", "过程规范与可行性", "31 个单测、10 个 PR、完整文档与部署手册"],
    ["软件杯", "企业级工程实现", "分层架构、接口规范、容器化与 CI"],
    ["计算机设计大赛", "作品完整度与演示效果", "一条链路跑通，现场可配置"],
  ];
  s.addShape(P.RECTANGLE, { x: 0.7, y: 1.72, w: 8.6, h: 0.4, fill: { color: SURFACE } });
  s.addText("赛事", { x: 0.85, y: 1.8, w: 1.8, h: 0.24, fontSize: 9.5, bold: true, color: MUTED, fontFace: FONT });
  s.addText("评分侧重", { x: 2.8, y: 1.8, w: 2.4, h: 0.24, fontSize: 9.5, bold: true, color: MUTED, fontFace: FONT });
  s.addText("我们的打法", { x: 5.4, y: 1.8, w: 3.8, h: 0.24, fontSize: 9.5, bold: true, color: MUTED, fontFace: FONT });

  rows.forEach((r, i) => {
    const y = 2.12 + i * 0.56;
    if (i % 2 === 0) s.addShape(P.RECTANGLE, { x: 0.7, y, w: 8.6, h: 0.56, fill: { color: "FAFBFD" } });
    s.addText(r[0], { x: 0.85, y: y + 0.16, w: 1.8, h: 0.26, fontSize: 10.5, bold: true, color: INK, fontFace: FONT });
    s.addText(r[1], { x: 2.8, y: y + 0.17, w: 2.4, h: 0.26, fontSize: 9.5, color: MUTED, fontFace: FONT });
    s.addText(r[2], { x: 5.4, y: y + 0.17, w: 3.85, h: 0.26, fontSize: 9.5, color: MUTED, fontFace: FONT });
  });
  foot(s, "云枢 NexBase", 13);
}

// ---------- 14 路线图 ----------
{
  const s = light();
  head(s, "ROADMAP", "已经做完的，和接下来要做的");
  const items = [
    ["已完成", "底座 · 表单 · 流程 · AI · 上线", "6 个能力域、31 个测试、公网可访问"],
    ["进行中", "答辩材料与文档补全", "演示脚本已成稿，PPT 与部署手册同步"],
    ["下一步", "性能压测与向量召回", "压测数据、语义检索、移动端体验"],
  ];
  items.forEach((item, i) => {
    const y = 1.85 + i * 1.05;
    s.addShape(P.RECTANGLE, { x: 0.7, y, w: 0.07, h: 0.8, fill: { color: i === 0 ? BRAND : "C9D8FF" } });
    s.addText(item[0], { x: 1.0, y: y + 0.04, w: 1.4, h: 0.26, fontSize: 10, bold: true, color: BRAND, fontFace: FONT });
    s.addText(item[1], { x: 2.4, y: y + 0.02, w: 3.6, h: 0.3, fontSize: 12.5, bold: true, color: INK, fontFace: FONT });
    s.addText(item[2], { x: 2.4, y: y + 0.36, w: 6.6, h: 0.3, fontSize: 9.5, color: MUTED, fontFace: FONT });
  });
  foot(s, "云枢 NexBase", 14);
}

// ---------- 15 结尾 ----------
{
  const s = dark();
  s.addShape(P.RECTANGLE, { x: 0, y: 0, w: 10, h: 5.625, fill: { color: NAVY } });
  s.addText("谢谢", { x: 0.8, y: 1.5, w: 4, h: 0.9, fontSize: 44, bold: true, color: WHITE, fontFace: FONT });
  s.addShape(P.RECTANGLE, { x: 0.8, y: 2.45, w: 0.9, h: 0.05, fill: { color: BRAND } });
  s.addText("底座不是终点，第一个场景才是。", { x: 0.8, y: 2.7, w: 6, h: 0.4, fontSize: 15, color: "A9B8D4", fontFace: FONT });

  s.addText("在线演示", { x: 0.8, y: 3.7, w: 2, h: 0.24, fontSize: 9.5, color: "5C6B85", fontFace: FONT });
  s.addText("http://101.37.32.204", { x: 0.8, y: 3.95, w: 4.4, h: 0.3, fontSize: 12, color: WHITE, fontFace: "Consolas" });
  s.addText("源码仓库", { x: 5.6, y: 3.7, w: 2, h: 0.24, fontSize: 9.5, color: "5C6B85", fontFace: FONT });
  s.addText("github.com/zy-yyu/nexbase", { x: 5.6, y: 3.95, w: 4, h: 0.3, fontSize: 12, color: WHITE, fontFace: "Consolas" });

  s.addText("演示账号 student@demo.edu / Student@123", { x: 0.8, y: 4.6, w: 6, h: 0.26, fontSize: 9.5, color: "4A5B7A", fontFace: FONT });
}

const out = "docs/06-答辩/云枢NexBase-答辩.pptx";
await pres.writeFile({ fileName: out });
console.log("written:", out);
