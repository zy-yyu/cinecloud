# -*- coding: utf-8 -*-
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn

ROOT = r"F:\Project\nexbase"
OUT = os.path.join(ROOT, "docs", "08-商业计划", "云枢NexBase-商业计划书.docx")

doc = Document()
for section in doc.sections:
    section.page_width = Cm(21)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.5)
    section.bottom_margin = Cm(2.5)
    section.left_margin = Cm(2.8)
    section.right_margin = Cm(2.6)

normal = doc.styles["Normal"]
normal.font.name = "宋体"
normal.font.size = Pt(11)
normal._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
normal.paragraph_format.line_spacing = 1.5
normal.paragraph_format.space_after = Pt(6)

BRAND = RGBColor(0x1F, 0x5E, 0xFF)

def h1(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(18)
    p.paragraph_format.space_after = Pt(10)
    r = p.add_run(text)
    r.bold = True
    r.font.size = Pt(17)
    r.font.name = "微软雅黑"
    r.font.color.rgb = BRAND
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")

def h2(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run(text)
    r.bold = True
    r.font.size = Pt(13)
    r.font.name = "微软雅黑"
    r._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")

def body(text, indent=True):
    p = doc.add_paragraph(text)
    if indent:
        p.paragraph_format.first_line_indent = Cm(0.74)
    return p

def bullet(text):
    p = doc.add_paragraph(text, style="List Bullet")
    p.paragraph_format.line_spacing = 1.4
    return p

def table(rows, widths=None, header=True):
    t = doc.add_table(rows=len(rows), cols=len(rows[0]))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, row in enumerate(rows):
        for j, val in enumerate(row):
            cell = t.rows[i].cells[j]
            cell.text = str(val)
            for p in cell.paragraphs:
                for run in p.runs:
                    run.font.size = Pt(9.5)
                    run.font.name = "宋体"
                    run._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
                    if header and i == 0:
                        run.bold = True
    doc.add_paragraph()
    return t

# ---------------- 封面 ----------------
for _ in range(5):
    doc.add_paragraph()

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("云枢 NexBase")
r.bold = True
r.font.size = Pt(32)
r.font.name = "微软雅黑"
r.font.color.rgb = BRAND
r._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("商业计划书")
r.font.size = Pt(20)
r.font.name = "微软雅黑"
r._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("一套底座，跑通每一个场景")
r.font.size = Pt(13)
r.font.color.rgb = RGBColor(0x66, 0x66, 0x66)

for _ in range(8):
    doc.add_paragraph()

for line in ["参赛赛道：高教主赛道 · 创意组", "项目类别：企业服务 / 教育数字化", "版本：V1.0　　2026 年 12 月"]:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(line)
    r.font.size = Pt(11)

doc.add_page_break()

# ---------------- 一、执行摘要 ----------------
h1("一、执行摘要")
body("云枢 NexBase 是一套面向院校与中小组织的通用数字化底座。它把登录权限、表单配置、流程审批、智能问答这些每个项目都要重做的功能做成通用件，让业务场景以模块方式接入——新增一个业务，成本从三个月降到两周。")
body("当前已交付可运行的产品：部署于公有云，具备多租户、角色权限、低代码表单、可视化流程、知识库问答五项核心能力，并通过 31 个单元测试与 4 道持续集成关口。首个落地场景为校园办事大厅，覆盖在读证明、学生请假等高频事项。")
body("目标客户为职业院校与中小规模本科院校的信息化部门。这类学校普遍存在「需求多、预算少、技术人力薄」的矛盾，商业软件报价高、定制周期长，通用低代码平台又缺乏校园场景的流程与权限模型。")
body("收入模式为「基础授权 + 年度订阅 + 场景定制」。按公开院校数量与单校年费估算，可服务市场约 2 亿元/年（估算方法与假设见第四章）。三年目标签约 30 所院校，实现年收入 150 万元。")

# ---------------- 二、痛点与机会 ----------------
h1("二、痛点与机会")

h2("2.1 院校一侧：需求在涨，预算和人力没涨")
body("院校数字化面临三个现实约束：")
bullet("事项多且碎：请假、证明、报修、场地预约、经费报销，每项都要一个系统，实际是一个都没做好")
bullet("供应商报价高：定制开发动辄数十万元，采购周期长，小需求排不上队")
bullet("自研能力弱：多数院校信息中心只有几人，既要运维又要开发，难以承接")

h2("2.2 开发一侧：重复劳动吞噬价值")
body("从开发者视角看，每做一个业务系统，约四成工作量花在登录、权限、上传、日志这些与业务无关的部分。这部分工作不产生差异化，却决定项目能否交付。")
body("这两个痛点指向同一件事：缺一个「底座」。底座稳定，业务才能像插件一样快速接入。")

h2("2.3 政策窗口")
body("国家层面持续推进教育数字化战略行动，明确要求提升职业院校信息化水平；同时信创与数据合规要求提高，院校对「数据留在本地、可自主可控」的系统需求上升。这为私有化部署的轻量底座提供了窗口。")

# ---------------- 三、产品与解决方案 ----------------
h1("三、产品与解决方案")

h2("3.1 产品形态")
body("产品由「底座 + 模块」构成。底座提供通用能力，模块对应具体业务场景。院校购买底座后，可按需启用模块；新增场景只需配置表单与流程，不必等待开发排期。")

table([
    ("层级", "能力", "客户价值"),
    ("身份与权限", "多租户、角色权限、菜单级控制", "一套账号管全校，越权可拦截"),
    ("表单引擎", "11 种字段、联动、前后端同源校验", "配置即上线，无需开发"),
    ("流程引擎", "条件分支、角色分派、流转留痕", "审批过程可追溯"),
    ("智能问答", "本地知识库检索、依据引用、可降级", "政策咨询不用找人问"),
    ("办事大厅", "事项 = 表单 + 流程", "学生一次点击完成申请"),
])

h2("3.2 技术壁垒")
body("本项目的壁垒不在算法，而在「工程完整度」与「场景适配深度」：")
bullet("端到端类型安全：一套 TypeScript 代码贯穿前后端，改字段编译器即报错，降低长期维护成本")
bullet("校验同源架构：同一份校验逻辑在浏览器与服务端执行，既不牺牲体验也不牺牲安全")
bullet("可降级的 AI：未配置大模型或调用失败时自动切换为抽取式回答，保证断网与私有化环境可用")
bullet("可解释的流程：自研轻量流程引擎而非引入重型 BPM，节点与条件均可视化，便于客户自行调整")

h2("3.3 当前进展")
table([
    ("维度", "状态"),
    ("产品", "5 项核心能力已上线，公网可访问"),
    ("质量", "31 个单元测试、4 道 CI 关口、13 个功能 PR"),
    ("部署", "容器化，一条命令重建，单机 2 核 2G 可运行"),
    ("知识产权", "软件著作权申请材料已备齐"),
])

# ---------------- 四、市场分析 ----------------
h1("四、市场分析")

h2("4.1 市场规模（估算）")
body("以下为基于公开院校数量与假设单价的测算，非调研数据，实际规模需以试点验证。")

table([
    ("口径", "数量假设", "单价假设", "年市场规模"),
    ("全国高校与职业院校", "约 3,000 所", "5 万元/年", "约 15 亿元"),
    ("长三角职业院校（可服务市场）", "约 400 所", "5 万元/年", "约 2 亿元"),
    ("三年目标（可获得市场）", "30 所", "5 万元/年", "150 万元"),
])
body("假设说明：单价取「基础授权 + 订阅」的年费中位数；院校数量取自公开教育事业统计口径，未做精确核对。上述数字用于说明量级，不作为投资依据。")

h2("4.2 目标客户画像")
bullet("首选：办学规模 5,000–20,000 人的职业院校，信息中心 3–8 人，年信息化预算 20–100 万元")
bullet("次选：中小规模本科院校的二级学院、独立学院")
bullet("延伸：区县级政务窗口、中小企业行政与人事部门（同一套底座的横向复用）")

h2("4.3 竞争分析")
table([
    ("类型", "代表", "优势", "缺口"),
    ("通用低代码平台", "钉钉宜搭、简道云", "上手快、生态大", "缺乏校园流程与多租户权限模型，数据在第三方"),
    ("教育行业软件商", "传统教务/学工厂商", "客户关系深", "报价高、定制周期长、模块割裂"),
    ("院校自研", "信息中心自建", "贴合需求", "人力不足、难以持续维护"),
    ("本项目", "云枢 NexBase", "轻量、可私有化、配置即上线", "品牌与案例积累不足"),
])
body("本项目的差异化在于：以「能私有化部署的轻量底座」切入，既不与巨头生态正面竞争，也不做一次性定制，而是提供院校可长期自主运营的能力。")

# ---------------- 五、商业模式 ----------------
h1("五、商业模式")

h2("5.1 收入结构")
table([
    ("收入类型", "内容", "定价（假设）", "占比目标"),
    ("基础授权", "底座一次性授权，含 3 个模块", "3–5 万元", "40%"),
    ("年度订阅", "升级维护、技术支持", "1–2 万元/年", "35%"),
    ("场景定制", "按需开发新模块", "2–8 万元/项", "20%"),
    ("培训与咨询", "管理员培训、流程梳理", "0.5–2 万元/次", "5%"),
])

h2("5.2 获客路径")
bullet("第一步：以本校或本地院校为试点，做出可验证的案例与数据")
bullet("第二步：参加教育信息化展会与赛事，触达院校信息中心负责人")
bullet("第三步：与区域集成商合作，作为其解决方案的底座组件")
bullet("第四步：开源社区运营，以技术影响力转化为商机")

h2("5.3 成本结构")
body("主要成本为人力（研发与实施）与云资源。当前为单机部署，单校年云成本约 2,000–4,000 元；随客户增长可采用多租户集中部署，边际成本显著下降。")

# ---------------- 六、运营计划 ----------------
h1("六、运营计划")

table([
    ("阶段", "时间", "目标", "关键动作"),
    ("验证期", "第 1 年", "3 所试点院校", "完成试点部署、收集反馈、沉淀实施手册"),
    ("复制期", "第 2 年", "累计 12 所", "标准化交付流程、补齐模块、建立渠道"),
    ("规模期", "第 3 年", "累计 30 所", "区域代理、产品化定价、申报软著与专利"),
])

# ---------------- 七、财务预测 ----------------
h1("七、财务预测")
body("以下为保守测算，假设签约院校数逐年递增，单价保持不变。")

table([
    ("项目（万元）", "第 1 年", "第 2 年", "第 3 年"),
    ("签约院校数", "3", "12", "30"),
    ("营业收入", "15", "60", "150"),
    ("人力成本", "18", "36", "72"),
    ("云资源与运营", "3", "8", "16"),
    ("市场与渠道", "2", "6", "15"),
    ("净利润", "-8", "10", "47"),
])
body("盈亏平衡点出现在第 2 年。以上未计入外部融资，若获投资将优先投入研发与渠道。")

# ---------------- 八、团队 ----------------
h1("八、团队")
body("项目目前由本人独立完成产品设计、全栈开发、部署运维与文档编写，具备从需求到上线的完整交付能力。")
body("拟组建的核心团队包括：")
bullet("技术负责人：本人，负责架构、开发与交付")
bullet("产品与实施：负责院校需求调研、流程梳理与培训")
bullet("市场与渠道：负责区域院校拓展与合作洽谈")
body("顾问资源：拟邀请院校信息中心负责人作为行业顾问，确保产品贴合真实采购与使用场景。")

# ---------------- 九、社会价值 ----------------
h1("九、社会价值")
bullet("降低数字化门槛：让预算有限的县域院校也能用上可自主运营的系统")
bullet("减少重复建设：同一底座复用于多场景，减少财政资金在重复开发上的消耗")
bullet("数据自主可控：支持私有化部署，师生数据留在校内")
bullet("促进就业能力：项目本身是完整的工程实践，可作为院校实训案例")

# ---------------- 十、风险与应对 ----------------
h1("十、风险与应对")
table([
    ("风险", "影响", "应对"),
    ("缺乏真实客户验证", "高", "先做本校试点，用真实使用数据替代假设"),
    ("巨头进入同一市场", "中", "聚焦私有化与校园场景深度，避开通用赛道"),
    ("单人团队的持续性", "高", "标准化交付流程，逐步组建团队"),
    ("政策与采购周期变化", "中", "保持轻量交付能力，降低单校依赖"),
    ("技术债务累积", "中", "持续测试与重构，保持 31 个以上用例覆盖核心规则"),
])

# ---------------- 十一、融资计划 ----------------
h1("十一、融资计划")
body("本轮拟融资 50 万元，出让 10% 股权，资金用途如下：")
table([
    ("用途", "金额（万元）", "占比"),
    ("产品研发（补齐流程高级特性、向量检索）", "25", "50%"),
    ("市场拓展（试点补贴、展会、渠道）", "15", "30%"),
    ("团队建设（招聘 2 名工程师）", "8", "16%"),
    ("运营与合规（软著、等保咨询）", "2", "4%"),
])

h1("十二、结语")
body("云枢 NexBase 要做的不是又一个业务系统，而是让业务系统更容易被造出来的那层地基。技术已经跑通，剩下的问题只有一个：能不能找到第一个愿意真正使用它的学校。")

doc.save(OUT)
print("saved:", OUT, os.path.getsize(OUT), "bytes")
