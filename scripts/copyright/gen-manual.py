# -*- coding: utf-8 -*-
import os
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn

ROOT = r"F:\Project\nexbase"
OUT = os.path.join(ROOT, "docs", "07-软著", "软件说明书.docx")
ASSETS = os.path.join(ROOT, "docs", "assets")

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

def heading(text, level=1, size=16):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14 if level == 1 else 10)
    p.paragraph_format.space_after = Pt(8)
    run = p.add_run(text)
    run.bold = True
    run.font.size = Pt(size)
    run.font.name = "微软雅黑"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")
    return p

def body(text, indent=True):
    p = doc.add_paragraph(text)
    if indent:
        p.paragraph_format.first_line_indent = Cm(0.74)
    return p

def caption(text):
    p = doc.add_paragraph(text)
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    for run in p.runs:
        run.font.size = Pt(9)
        run.font.color.rgb = RGBColor(0x66, 0x66, 0x66)
    return p

def figure(name, cap, width=14.5):
    path = os.path.join(ASSETS, name)
    if os.path.exists(path):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(path, width=Cm(width))
        caption(cap)

# ---------- 封面 ----------
for _ in range(6):
    doc.add_paragraph()
t = doc.add_paragraph()
t.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = t.add_run("云枢NexBase通用智能应用底座软件")
r.bold = True
r.font.size = Pt(26)
r.font.name = "微软雅黑"
r._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")

v = doc.add_paragraph()
v.alignment = WD_ALIGN_PARAGRAPH.CENTER
rv = v.add_run("说明书")
rv.font.size = Pt(20)
rv.font.name = "微软雅黑"
rv._element.rPr.rFonts.set(qn("w:eastAsia"), "微软雅黑")

for _ in range(6):
    doc.add_paragraph()

for line in ["版本号：V1.0", "开发完成日期：2026 年 12 月 05 日", "著作权人：＿＿＿＿＿＿＿＿"]:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    rr = p.add_run(line)
    rr.font.size = Pt(12)

doc.add_page_break()

# ---------- 一、概述 ----------
heading("一、软件概述")
body("云枢NexBase通用智能应用底座软件（以下简称“本软件”）是一套面向组织内部业务的通用应用底座。它将身份认证、权限控制、表单配置、流程编排、智能问答等通用能力封装为可复用组件，使各类业务场景只需进行配置即可上线，而不必重复开发基础功能。")
body("传统做法中，每开发一个业务系统都要重新实现登录、权限、表单、审批、日志等模块，这些工作通常占据全部开发量的四成以上，却不产生业务价值。本软件的设计目标即在于消除这部分重复劳动：底座保持稳定，业务以模块形式接入，新增一个业务场景的成本为一张表单、一条流程与一组权限配置。")
body("本软件已部署于公有云环境并稳定运行，可通过浏览器直接访问，具备完整的用户界面、服务端逻辑与数据库存储，可直接用于组织内部的办事流程管理。")

heading("二、运行环境")
table = doc.add_table(rows=6, cols=2)
table.style = "Table Grid"
table.alignment = WD_TABLE_ALIGNMENT.CENTER
rows = [
    ("项目", "要求"),
    ("硬件环境", "CPU 双核 2.0GHz 及以上；内存 2GB 及以上；硬盘 40GB 及以上"),
    ("操作系统", "Ubuntu 22.04 LTS / Windows 11"),
    ("支撑软件", "Node.js 24；PostgreSQL 14 及以上；Docker 29；Nginx 1.18"),
    ("浏览器", "Chrome、Edge、Safari 近两个大版本，支持手机端访问"),
    ("网络", "带宽 1Mbps 及以上"),
]
for i, (k, v2) in enumerate(rows):
    cells = table.rows[i].cells
    cells[0].text = k
    cells[1].text = v2
    for cell in cells:
        for p in cell.paragraphs:
            for run in p.runs:
                run.font.size = Pt(9.5)
                run.font.name = "宋体"
                run._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
                if i == 0:
                    run.bold = True

doc.add_paragraph()

# ---------- 三、主要功能 ----------
heading("三、主要功能")

heading("3.1 登录与身份认证", level=2, size=13)
body("用户通过邮箱与密码登录。系统对密码进行加盐哈希后存储，登录成功后创建服务端会话，并通过加密的会话凭证保持登录状态。会话支持服务端主动撤销，退出登录后立即失效。")
figure("prod-landing.png", "图 1  软件首页")

heading("3.2 办事大厅", level=2, size=13)
body("办事大厅按分类展示可办理的事项。每个事项由一张表单与一条审批流程组合而成。用户选择事项后进入填写页面，提交即创建流程实例并自动分派首个审批任务。")
figure("shot-hall.png", "图 2  办事大厅事项目录")

heading("3.3 表单填写与校验", level=2, size=13)
body("表单由结构化数据描述，界面按定义自动生成，支持文本、数字、日期、单选、多选、开关等字段类型。带星号的为必填项。部分字段会根据其他字段的取值动态显示，例如勾选“需要邮寄”后才会出现收件地址，且此时该字段变为必填。校验规则在浏览器与服务端各执行一次，前端提示便于填写，服务端校验防止绕过。")

heading("3.4 我的申请", level=2, size=13)
body("用户可在“我的申请”中查看本人发起的全部流程及当前状态，包括审批中、已办结与已驳回。点击条目可查看申请内容与完整流转记录。发起人只能查看自己的申请，且不显示审批操作按钮。")

heading("3.5 流程审批", level=2, size=13)
body("审批人进入“流程管理”后可看到分派给本人的待办任务，标题中显示待办数量。在详情页可核对申请内容、填写审批意见，并选择同意或驳回。系统按流程定义自动推进：例如请假类型为“病假”时，辅导员同意后将自动生成院系复核待办；事假则直接办结。")
figure("shot-workflow.png", "图 3  流程详情与流转记录")

heading("3.6 表单设计器", level=2, size=13)
body("管理员可在表单管理中新建或编辑表单。设计器左侧配置字段属性，右侧实时预览，保存后立即生效，无需重新部署。字段支持排序、必填设置、选项配置与联动条件。")
figure("designer.png", "图 4  可视化表单设计器")

heading("3.7 智能问答", level=2, size=13)
body("智能助手基于本地知识库回答制度类问题，答案下方列出依据文档与匹配度。当知识库中没有相关内容时，助手会明确回复未检索到，不生成虚构内容。若未配置大模型服务，系统自动降级为抽取式回答，保证离线环境可用。")
figure("assistant.png", "图 5  智能问答与依据引用")

doc.add_page_break()

# ---------- 四、权限 ----------
heading("四、角色与权限")
body("系统采用“租户 + 角色 + 权限码”模型。不同角色登录后看到的菜单不同，越权访问会被拦截并跳回工作台。")
t2 = doc.add_table(rows=5, cols=2)
t2.style = "Table Grid"
perm = [
    ("角色", "可见功能"),
    ("学生", "工作台、办事大厅、智能助手"),
    ("审批人", "上述功能 + 流程管理"),
    ("租户管理员", "上述功能 + 表单管理"),
    ("平台管理员", "全部功能 + 系统管理"),
]
for i, (k, v2) in enumerate(perm):
    cells = t2.rows[i].cells
    cells[0].text = k
    cells[1].text = v2
    for cell in cells:
        for p in cell.paragraphs:
            for run in p.runs:
                run.font.size = Pt(9.5)
                run.font.name = "宋体"
                run._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
                if i == 0:
                    run.bold = True

doc.add_paragraph()
heading("五、典型操作流程")
body("以学生请假为例：学生登录后在办事大厅选择“学生请假”，填写请假事由、起止日期与联系方式并提交；系统校验通过后创建流程实例，向辅导员分派待办；辅导员在流程管理中查看详情并同意；若请假类型为病假，系统自动生成院系复核待办，否则流程直接办结；学生可在“我的申请”中随时查看进度与流转记录。")

heading("六、常见问题")
faq = [
    ("登录后立即跳回登录页", "为浏览器拦截会话凭证所致，请关闭无痕模式的严格限制，或改用普通窗口重试。"),
    ("提交表单提示无权限", "当前账号所属角色不包含该功能权限，需由管理员分配。"),
    ("待办列表为空但流程未结束", "待办仅分派给当前节点的处理人。若流程停留在其他处理人节点，本人待办为空属正常现象。"),
    ("表单修改后未生效", "请确认已点击保存。保存后版本号自动递增，可在表单列表中核对。"),
]
for q, a in faq:
    p = doc.add_paragraph()
    rq = p.add_run("问：" + q)
    rq.bold = True
    rq.font.size = Pt(10.5)
    body("答：" + a)

heading("七、技术支持")
body("在线地址：http://101.37.32.204")
body("源码仓库：https://github.com/zy-yyu/nexbase")
body("联系邮箱：＿＿＿＿＿＿＿＿")

doc.save(OUT)
print("saved:", OUT, os.path.getsize(OUT), "bytes")
