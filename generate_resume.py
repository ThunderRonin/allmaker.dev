"""Generate a concise, ATS-readable one-page PDF resume from portfolio data."""

import json
import os
import time
from pathlib import Path
from xml.sax.saxutils import escape

os.environ["TZ"] = "UTC"
time.tzset()

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "src" / "data" / "portfolio.json"
OUTPUT_PATH = ROOT / "src" / "assets" / "resume.pdf"
ACCENT = colors.HexColor("#a92f48")
INK = colors.HexColor("#17171b")
BODY = colors.HexColor("#292930")
MUTED = colors.HexColor("#5c5961")
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def format_period(item: dict) -> str:
    start = item.get("start")
    if not start:
        return ""
    def fmt(value: str) -> str:
        year, month = value.split("-")
        return f"{MONTHS[int(month) - 1]} {year}"
    end = fmt(item["end"]) if item.get("end") else "present"
    return f"{fmt(start)} – {end}"


def build_pdf(filename: Path = OUTPUT_PATH) -> Path:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    profile = data["profile"]
    experiences = data["experience"]
    projects = data["projects"]

    doc = SimpleDocTemplate(
        str(filename),
        pagesize=letter,
        leftMargin=0.55 * inch,
        rightMargin=0.55 * inch,
        topMargin=0.3 * inch,
        bottomMargin=0.3 * inch,
        title=f"{profile['name']} — Resume",
        author=profile["name"],
        subject=profile["headline"],
    )
    base = getSampleStyleSheet()
    styles = {
        "name": ParagraphStyle(
            "ResumeName", parent=base["Title"], fontName="Helvetica-Bold",
            fontSize=21, leading=24, alignment=TA_LEFT, textColor=INK,
            spaceAfter=1,
        ),
        "headline": ParagraphStyle(
            "ResumeHeadline", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=10.5, leading=13, textColor=ACCENT, spaceAfter=2,
        ),
        "contact": ParagraphStyle(
            "ResumeContact", parent=base["Normal"], fontName="Helvetica",
            fontSize=10, leading=13, textColor=BODY, spaceAfter=0,
        ),
        "heading": ParagraphStyle(
            "ResumeSection", parent=base["Heading2"], fontName="Helvetica-Bold",
            fontSize=11.5, leading=14, textColor=INK,
            spaceBefore=5, spaceAfter=2, keepWithNext=True,
        ),
        "body": ParagraphStyle(
            "ResumeBody", parent=base["BodyText"], fontName="Helvetica",
            fontSize=11, leading=13.5, textColor=BODY, spaceAfter=2,
        ),
        "role": ParagraphStyle(
            "ResumeRole", parent=base["BodyText"], fontName="Helvetica",
            fontSize=11, leading=13.5, textColor=BODY, spaceBefore=1.5,
            spaceAfter=1, keepWithNext=True,
        ),
        "bullet": ParagraphStyle(
            "ResumeBullet", parent=base["BodyText"], fontName="Helvetica",
            fontSize=11, leading=13, textColor=BODY,
            leftIndent=11, firstLineIndent=-8, spaceAfter=1.5,
        ),
        "project": ParagraphStyle(
            "ResumeProject", parent=base["BodyText"], fontName="Helvetica",
            fontSize=11, leading=13, textColor=BODY, spaceAfter=2.5,
        ),
    }

    contact_links = [
        escape(profile["location"]),
        f'<a href="mailto:{escape(profile["email"])}">{escape(profile["email"])}</a>',
        f'<a href="{escape(profile["linkedin"])}">LinkedIn</a>',
        f'<a href="{escape(profile["github"])}">GitHub</a>',
        f'<a href="{escape(profile["telegram"])}">Telegram</a>',
        '<a href="https://allmaker.dev">allmaker.dev</a>',
    ]
    story = [
        Paragraph(escape(profile["name"]), styles["name"]),
        Paragraph(escape(profile["headline"]), styles["headline"]),
        Paragraph(" · ".join(contact_links), styles["contact"]),
        Spacer(1, 4),
        HRFlowable(width="100%", thickness=0.8, color=colors.HexColor("#d4d1d3"), spaceAfter=2),
        Paragraph("PROFILE", styles["heading"]),
        Paragraph(escape(profile["summary"]), styles["body"]),
    ]

    all_skills = {skill for project in projects for skill in project["stack"]}
    skill_priority = [
        ".NET", "C#", "EF Core", "React Native", "SQL Server", "Docker Swarm",
        "Linux", "Go", "NestJS", "Flutter", "TypeScript", "WebRTC", "Redis",
        "PostgreSQL", "Elasticsearch", "OpenTelemetry", "Sentry", "Solana",
        "Web3", "Bun", "Zepp OS",
    ]
    skills = [skill for skill in skill_priority if skill in all_skills]
    story.extend([
        Paragraph("TECHNICAL SKILLS", styles["heading"]),
        Paragraph(escape(" · ".join(skills)), styles["body"]),
        Paragraph("EXPERIENCE", styles["heading"]),
    ])

    for item in experiences:
        organization = escape(item["organization"])
        role = escape(item["role"])
        period = escape(format_period(item))
        concurrent = " · concurrent" if item.get("concurrent") else ""
        story.append(Paragraph(
            f"<b>{organization}</b> — {role} <font color=\"#5c5961\">· {period}{concurrent}</font>",
            styles["role"],
        ))
        for bullet in item.get("resumeBullets", []):
            story.append(Paragraph(f"- {escape(bullet)}", styles["bullet"]))
        story.append(Spacer(1, 1))

    story.append(Paragraph("SELECTED PROJECTS", styles["heading"]))
    for project in [project for project in projects if project.get("featured")]:
        description = project["summary"]
        name = escape(project["name"])
        if project["links"]:
            name = f'<a href="{escape(project["links"][0]["url"])}">{name}</a>'
        period = format_period(project)
        period_suffix = f' <font color="#5c5961">· {escape(period)}</font>' if period else ""
        story.append(Paragraph(
            f"<b>{name}</b> — {escape(description)}{period_suffix}",
            styles["project"],
        ))

    doc.build(story)
    return filename


if __name__ == "__main__":
    result = build_pdf()
    print(f"Generated {result}")
