"""Search in the laws and orders of genai/knowledge_base, for questions about rules.

The laws are about 1.6 MB, too long to send to the AI in full like genai/knowledge.json.
1. Each law is cut into articles ("39 дүгээр зүйл"). A long article is cut again into parts of about 1,500 characters.
2. TF-IDF on 3-5 letter pieces of words finds the parts that are most like the question. It needs no API and works
   for Mongolian, where one word has many endings.
3. Parts are searched only when the question is about rules (see RULE_WORDS), so questions about our data stay as before.
"""
import csv
import re
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KB = ROOT / "genai" / "knowledge_base"
ARTICLE = re.compile(r"^(\d+(?:\.\d+)?) ?(?:дүгээр|дугаар) зүйл", re.M)
ASKED = re.compile(r"(\d+(?:\.\d+)?) ?(?:дүгээр|дугаар|-р|р)? ?зүйл")
CLAUSE = re.compile(r"(?<![\d.])(\d+\.\d+(?:\.\d+)*)")  # a clause such as 39.3 or 39.1.4
SIZE = 1500
# Parts of orders that quote other laws' penalties. The 2015 method quotes the old Criminal Code (fines, prison), which
# has since been replaced, and the AI repeated it as if it were current. Penalties come only from the laws themselves.
OUTDATED = ("Эрүүгийн хууль”-ийн заалтаас", "хорих ял", "хөдөлмөрийн хөлсний доод хэмжээ")
# Chapter 9 of the 2015 method copies clauses of 12 laws and policies as they were in 2015. It names an inspection agency
# that the current Minerals Law does not, and the AI quoted 39.7 from it wrongly. Law clauses come only from the laws.
COPIED_LAWS = re.compile(r"^9\. НӨХӨН СЭРГЭЭЛТИЙН ХУУЛЬ, ЭРХЗҮЙН ОРЧИН$.*?(?=^Хүчин төгөлдөр мөрдөгдөж буй нөхөн сэргээлтийн стандартууд)", re.S | re.M)
PER_LAW = 2
HEADING = 0.5
# Word starts that show a question is about laws, rules, duties or fines.
# General words (шаардлага, эрх, хугацаа, тооцоо) are left out: they also appear in questions about our data,
# e.g. "шалгах шаардлагагүй юу?". An article number ("39 дүгээр зүйл", "39.7") is caught by about_rules below.
RULE_WORDS = ("хууль", "хуул", "журам", "журм", "тушаал", "торго", "торгу", "зөрчил", "зөрчи", "хариуцлага", "баталгаа",
              "данс", "үүрэг", "тусгай зөвшөөрөл", "заасан", "заалт", "хаалт", "аргачлал", "стандарт",
              # practical guides and reports in the knowledge base
              "зардал", "барьцаа", "бичил", "тарих", "тариа", "гарын авлага", "ОҮИТБС", "EITI", "АХБ", "ADB")


def sources_list() -> list[dict]:
    with open(KB / "sources.csv", encoding="utf-8") as f:
        return [r for r in csv.DictReader(f) if r["status"] == "added" and r["file"].endswith(".txt")]


def titles(dated: bool = True) -> dict[str, str]:
    """File -> title. Shown with the date the text was taken: laws change, so an answer must say which copy it read.
    The search uses the plain title: the date is noise there, and with it the closure article (45) was no longer found."""
    return {r["file"]: r["title"] + (f" (текст {r['retrieved']}-ны байдлаар)" if dated and r.get("retrieved") else "")
            for r in sources_list()}


# Shown under every answer that used a law or order: the AI reads a copy, which can be out of date.
NOTICE = ("Анхаар: энэ нь хуулийн зөвлөгөө биш. ReLand хууль, тушаалын {date}-ны байдлаарх хуулбараас хайсан. "
          "Хүчин төгөлдөр эхийг legalinfo.mn-ээс шалгаж, хуульч эсвэл байцаагчтай зөвлөнө үү.")


def notice() -> str:
    dates = sorted({r["retrieved"] for r in sources_list() if r.get("retrieved")})
    return NOTICE.format(date=dates[-1] if dates else "тодорхойгүй огноо")


def parts(text: str) -> list[str]:
    """Pieces of about SIZE characters that end where a sentence or a list item ends. Orders come from PDFs with wrapped
    lines, and a cut inside a sentence changed its meaning: "...preparing the project is | 3-5% of the budget"."""
    out, cur = [], ""
    for line in text.splitlines():
        if cur and len(cur) + len(line) > SIZE:
            ends = [m.end() for m in re.finditer(r"[.;:]\n", cur)]
            cut = ends[-1] if ends and ends[-1] > SIZE // 3 else len(cur)  # no sentence end in reach: cut at the line
            out.append(cur[:cut])
            cur = cur[cut:]
        cur += line + "\n"
    return out + [cur] if cur.strip() else out


def chunks() -> list[dict]:
    """One entry per article part: id, title and text. The id names the file and the article, e.g. law_minerals:39."""
    out = []
    shown = titles()
    for file, title in titles(dated=False).items():
        text = COPIED_LAWS.sub("", (KB / file).read_text(encoding="utf-8"))
        stem = file.removesuffix(".txt")
        heads = list(ARTICLE.finditer(text))
        if not heads:  # a short order: one part
            sections = [("", text)]
        else:
            sections = [(m.group(1), text[m.start(): heads[i + 1].start() if i + 1 < len(heads) else len(text)]) for i, m in enumerate(heads)]
        for no, body in sections:
            pieces = parts(body.strip())
            for k, piece in enumerate(pieces):
                if not no and any(w in piece for w in OUTDATED):
                    continue  # an order quoting an old penalty: left out (see OUTDATED)
                cid = stem + (f":{no}" if no else "") + (f"-{k + 1}" if len(pieces) > 1 else "")
                name = title + (f", {no} дүгээр зүйл" if no else "")
                out.append({"id": cid, "title": shown[file] + (f", {no} дүгээр зүйл" if no else ""), "name": name, "article": no, "heading": body.strip().splitlines()[0] if no else title,  # an order without articles: its title says what it is about
                            "text": " ".join(piece.split())})
    return out


@lru_cache(maxsize=1)
def index():
    """Built once, at the first question about rules (a few seconds)."""
    from sklearn.feature_extraction.text import TfidfVectorizer

    items = chunks()
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True, lowercase=True)
    head = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True, lowercase=True)
    return items, (vec, vec.fit_transform([c["name"] + " " + c["text"] for c in items])), (head, head.fit_transform([c["heading"] for c in items]))


def about_rules(question: str) -> bool:
    q = question.lower()
    return any(w.lower() in q for w in RULE_WORDS) or bool(ASKED.search(question))


# Words that frame a question or stand in dozens of articles ("licence holder", "must", "what"). They hid the words that
# matter: "Уурхайг хаахад тусгай зөвшөөрөл эзэмшигч ямар шаардлага..." no longer found the closure article (45).
FILLER = re.compile(r"тусгай зөвшөөрөл эзэмшигч\w*|\b(?:ямар|вэ|бэ|уу|үү|юу|хэн|хэрхэн|хэзээ|гэж|гэсэн|ёстой|бол|болох|хийх|биелүүлэх|"
                    r"шаардлага\w*|үүрэгтэй|хуульд|хуулиар|хууль ёсоор|заасан|одоо|аль)\b|\?", re.I)
# Rehabilitation that was not done is ReLand's main legal question, and the Minerals Law answers it in 39.3 and 39.7.
NOT_DONE = re.compile(r"нөхөн сэргээ.*(?:хийгээгүй|хийхгүй|биелүүлээгүй|торго)", re.I)
NOT_DONE_CLAUSES = ("39.3.", "39.7.")


def search(question: str, k: int = 6, min_score: float = 0.05) -> list[dict]:
    """The k law parts most like the question, or none if the question is not about rules. Six parts (about 9,000
    characters) find more of the right clauses than four, at little extra cost."""
    if not about_rules(question):
        return []
    items, (vec, X), (head, H) = index()
    # The article heading ("45 дугаар зүйл. Уурхайг хаах үед тавигдах шаардлага") counts extra: it says what the article is about.
    words = FILLER.sub(" ", question)
    words = words if words.strip() else question
    scores = (X @ vec.transform([words]).T).toarray().ravel() + HEADING * (H @ head.transform([words]).T).toarray().ravel()
    order = [int(i) for i in scores.argsort()[::-1]]
    # A clause ("39.3") or an article ("39 дүгээр зүйл") named in the question comes first, from the law the question is most like.
    if m := CLAUSE.search(question):
        at = re.compile(rf"(?:^| ){re.escape(m.group(1))}\.(?!\d)")
        named = [i for i in order if at.search(items[i]["text"])]
    elif m := ASKED.search(question):
        named = [i for i in order if items[i]["article"] == m.group(1)]
    else:
        named = []
    order = named[:2] + [i for i in order if i not in named[:2]]
    # At most PER_LAW parts from one law, so one long law cannot fill every place.
    out, used = [], {}
    for i in order:
        if len(out) == k:
            break
        if scores[i] < min_score and i not in named[:2]:
            continue
        law = items[i]["id"].split(":")[0].rsplit("-", 1)[0]
        if used.get(law, 0) < PER_LAW:
            used[law] = used.get(law, 0) + 1
            out.append({**items[i], "score": round(float(scores[i]), 3)})
    if NOT_DONE.search(question):  # added to the k parts, not instead of them
        have = {c["id"] for c in out}
        out += [{**c, "score": round(float(scores[i]), 3)} for i, c in enumerate(items)
                if c["id"].startswith("law_minerals:39") and c["id"] not in have and any(n in c["text"] for n in NOT_DONE_CLAUSES)]
    return out
