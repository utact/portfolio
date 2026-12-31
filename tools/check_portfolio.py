"""Check the project facts shared by the portfolio, detail pages and timeline."""
import re
from html.parser import HTMLParser
from pathlib import Path
from xml.etree.ElementTree import TreeBuilder


WEB = Path(__file__).resolve().parents[1] / "web"
VOID = set("area base br col embed hr img input link meta param source track wbr".split())


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tree = TreeBuilder()

    def handle_starttag(self, tag, attrs):
        self.tree.start(tag, {key: value or "" for key, value in attrs})
        if tag in VOID:
            self.tree.end(tag)

    def handle_endtag(self, tag):
        if tag not in VOID:
            self.tree.end(tag)

    def handle_data(self, data):
        self.tree.data(data)

    @classmethod
    def read(cls, path):
        parser = cls()
        parser.feed(path.read_text(encoding="utf-8"))
        parser.close()
        return parser.tree.close()


def text(node):
    if node is None:
        return ""
    return " ".join("".join(node.itertext()).split())


def check(web=WEB):
    home = Page.read(web / "index.html")
    cards = home.findall(".//div[@class='projects']/article/a")
    events = [row for row in home.findall(".//ol[@class='chron-events']/li")
              if "tone-project" in row.get("class", "").split()]
    timeline = {row.find("a").get("href", ""): row for row in events if row.find("a") is not None}
    errors = []
    links = sorted(card.get("href", "") for card in cards)
    if not links or len(events) != len(timeline) or links != sorted(timeline):
        errors.append("프로젝트 목록과 타임라인의 상세 링크가 다릅니다.")

    for card in cards:
        name = card.get("href")
        if not name or not (web / name).is_file():
            errors.append(f"프로젝트 상세 파일을 찾을 수 없습니다. {name}")
            continue
        detail = Page.read(web / name)
        meta = card.find("header/p")
        facts = detail.findall(".//ul[@class='facts']/li")
        fields = [e.get("class") for e in meta] if meta is not None else []
        if (fields not in (["team-size", "languages"], ["team-size", "position", "languages"])
                or text(meta) != " ".join(map(text, meta))):
            errors.append(f"{name}: 제목 위 항목은 개발 인원, 직책(선택), 주요 언어 순서입니다.")
            continue
        labels = [item.find("svg").get("aria-label") for item in facts if item.find("svg") is not None]
        if len(labels) != len(facts) or labels != ["기간", "개발 인원", "담당 역할", "결과 및 상태"]:
            errors.append(f"{name}: 상세 정보 항목 확인 필요 {labels}")
            continue
        title = text(card.find("header/h3"))
        if not title or title != text(detail.find(".//h1")):
            errors.append(f"{name}: 프로젝트명이 목록과 상세에서 다릅니다.")
        work = card.find("div[@class='contributions']/h4")
        if work is None or text(work) != text(facts[2]):
            errors.append(f"{name}: 기여 항목 제목과 상세 담당 역할을 확인하세요.")
        size = text(meta[0])
        if not re.fullmatch(r"[1-9][0-9]*인 개발", size) or size != text(facts[1]):
            errors.append(f"{name}: 개발 인원 확인 필요 ({size}, {text(facts[1])})")
        position = meta.find("span[@class='position']")
        if position is not None and (size == "1인 개발" or text(position) != "(팀장)"):
            errors.append(f"{name}: 팀장 표기 확인 필요")
        if not text(detail.find(".//p[@class='lead']")):
            errors.append(f"{name}: 프로젝트 개요가 비어 있습니다.")
        stack = detail.findall(".//ul[@class='stack']/li[@data-language]")
        languages = [text(item.find("button") if item.find("button") is not None else item) for item in stack]
        if not languages or text(meta[-1]) != ", ".join(languages):
            errors.append(f"{name}: 상세 기술 목록과 주요 언어가 다릅니다. {languages}")
        if name in timeline:
            row = timeline[name]
            end = "현재" if "data-ongoing" in row.attrib else row.get("data-end")
            period = f"{row.get('data-start')} — {end}".replace("-", ".")
            if period != text(row.find("span")) or period != text(facts[0]):
                errors.append(f"{name}: 타임라인과 상세의 기간 확인 필요 ({period})")

    for row in home.findall(".//*[@id='coach']/article/dl/div"):
        if [node.tag for node in row] != ["dt", "dd"] or len(row[0]):
            errors.append("경력 각 행은 업무명과 설명으로 구성합니다.")
    return errors


if __name__ == "__main__":
    problems = check()
    if problems:
        raise SystemExit("\n".join(problems))
    print("포트폴리오 항목 검사 통과")
