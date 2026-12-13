# -*- coding: utf-8 -*-
import os
from docx import Document
from docx.shared import Pt, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn

ROOT = r"F:\Project\nexbase"
OUT = os.path.join(ROOT, "docs", "07-软著", "源程序清单.docx")
SOFTWARE = "云枢NexBase通用智能应用底座软件"
VERSION = "V1.0"
LINES_PER_PAGE = 50
HEAD_PAGES = 30
TAIL_PAGES = 30

GROUPS = [("prisma", (".prisma", ".ts")), ("src", (".ts", ".tsx", ".css")), ("scripts", (".mjs",))]

files = []
for base, exts in GROUPS:
    for dirpath, dirnames, filenames in os.walk(os.path.join(ROOT, base)):
        if "generated" in dirpath.replace("\\", "/"):
            continue
        for fn in sorted(filenames):
            if fn.endswith(exts):
                files.append(os.path.join(dirpath, fn))

files.sort(key=lambda p: p.replace(ROOT, "").replace("\\", "/").lower())

lines = []
for path in files:
    rel = path.replace(ROOT, "").replace("\\", "/").lstrip("/")
    lines.append("// ===== %s =====" % rel)
    with open(path, "r", encoding="utf-8", errors="replace") as fh:
        for raw in fh.read().splitlines():
            lines.append(raw.rstrip())

total_pages = (len(lines) + LINES_PER_PAGE - 1) // LINES_PER_PAGE
pages = [lines[i:i + LINES_PER_PAGE] for i in range(0, len(lines), LINES_PER_PAGE)]
if len(pages) > HEAD_PAGES + TAIL_PAGES:
    selected = pages[:HEAD_PAGES] + pages[-TAIL_PAGES:]
    note = "前30页+后30页"
else:
    selected = pages
    note = "全部%d页" % len(pages)

doc = Document()

# 页面设置：A4
section = doc.sections[0]
section.page_width = Cm(21)
section.page_height = Cm(29.7)
section.top_margin = Cm(2.0)
section.bottom_margin = Cm(1.8)
section.left_margin = Cm(2.4)
section.right_margin = Cm(1.8)

# 默认字体
style = doc.styles["Normal"]
style.font.name = "Consolas"
style.font.size = Pt(8.5)
style._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
pf = style.paragraph_format
pf.space_before = Pt(0)
pf.space_after = Pt(0)
pf.line_spacing_rule = WD_LINE_SPACING.EXACTLY
pf.line_spacing = Pt(13)

# 页眉
header = section.header
hp = header.paragraphs[0]
hp.text = ""
run = hp.add_run(SOFTWARE + "  " + VERSION)
run.font.size = Pt(9)
run.font.name = "宋体"
run._element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")
hp.add_run("\t" * 3)
page_run = hp.add_run("第 页")
page_run.font.size = Pt(9)
page_run.font.name = "宋体"

from docx.enum.text import WD_TAB_ALIGNMENT
hp.paragraph_format.tab_stops.add_tab_stop(Cm(16.8), WD_TAB_ALIGNMENT.RIGHT)

for idx, page in enumerate(selected, start=1):
    # 页眉页码用域代码实现
    for line in page:
        p = doc.add_paragraph(line if line else " ")
    if idx != len(selected):
        doc.add_page_break()

# 页码域：替换页眉里的“第 页”为域
from docx.oxml import OxmlElement
def add_page_field(paragraph):
    run = paragraph.add_run()
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), "PAGE")
    run._r.addnext(fld)

# 简化：直接在每个 section header 写入 PAGE 域
for p in header.paragraphs:
    if "第 页" in p.text:
        p.text = p.text.replace("第 页", "")
        run = p.add_run("第 ")
        r2 = p.add_run()
        fld = OxmlElement("w:fldSimple")
        fld.set(qn("w:instr"), "PAGE")
        r2._r.addnext(fld)
        p.add_run(" 页")

doc.save(OUT)
print("files:", len(files))
print("lines:", len(lines))
print("total pages:", total_pages, "-> selected:", len(selected), note)
print("saved:", OUT, os.path.getsize(OUT), "bytes")
