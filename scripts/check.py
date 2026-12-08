#!/usr/bin/env python3
"""Consistency checks for the Flow specification. Standard library only.

Run from anywhere:  python3 scripts/check.py
Exits 1 if any check fails.
"""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LANGS = ("ko", "en")
PAIRED_ROOT_FILES = [("README.md", "README.en.md")]
SKIP_DIRS = {".git", "node_modules"}

RULE_DEF = re.compile(r"^(?:[-*] )?\*\*\[([A-Z]+-\d+)\]\*\*")
RULE_REF = re.compile(r"\[([A-Z]+-\d+)\](?!\()")
HEADING = re.compile(r"^(#{1,6})\s+(.*?)\s*#*\s*$")
FENCE = re.compile(r"^\s*(```|~~~)")
LINK = re.compile(r"(?<!\!)\[[^\]\n]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
INLINE_CODE = re.compile(r"`[^`\n]*`")

errors: list[str] = []


def err(path: Path | str, msg: str) -> None:
    rel = path.relative_to(ROOT) if isinstance(path, Path) else path
    errors.append(f"{rel}: {msg}")


class Doc:
    """A parsed markdown file: prose lines (outside code fences), headings, rules."""

    def __init__(self, path: Path):
        self.path = path
        self.prose: list[tuple[int, str]] = []
        self.headings: list[tuple[int, str]] = []
        self.fences = 0
        self.rule_defs: list[str] = []
        in_fence = False
        for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if FENCE.match(line):
                if not in_fence:
                    self.fences += 1
                in_fence = not in_fence
                continue
            if in_fence:
                continue
            self.prose.append((n, line))
            m = HEADING.match(line)
            if m:
                self.headings.append((len(m.group(1)), m.group(2)))
            m = RULE_DEF.match(line)
            if m:
                self.rule_defs.append(m.group(1))
        if in_fence:
            err(path, "unclosed code fence")

    @property
    def rule_refs(self) -> list[tuple[int, str]]:
        out = []
        for n, line in self.prose:
            for m in RULE_REF.finditer(INLINE_CODE.sub("", line)):
                out.append((n, m.group(1)))
        return out

    @property
    def anchors(self) -> set[str]:
        seen: dict[str, int] = {}
        out = set()
        for _, text in self.headings:
            s = slug(text)
            k = seen.get(s, 0)
            seen[s] = k + 1
            out.add(s if k == 0 else f"{s}-{k}")
        return out


def slug(heading: str) -> str:
    """Approximation of GitHub's heading anchor algorithm."""
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", heading)
    text = re.sub(r"[`*_]", "", text).strip().lower()
    text = re.sub(r"[^\w\- ]", "", text, flags=re.UNICODE)
    return text.replace(" ", "-")


def all_markdown() -> list[Path]:
    out = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not os.path.islink(os.path.join(dirpath, d))]
        for f in filenames:
            p = Path(dirpath) / f
            if f.endswith(".md") and not p.is_symlink():
                out.append(p)
    return sorted(out)


def check_symlinks() -> None:
    link = ROOT / "CLAUDE.md"
    if not link.is_symlink() or os.readlink(link) != "AGENTS.md":
        err("CLAUDE.md", "must be a symlink to AGENTS.md")
    skills = ROOT / ".claude" / "skills"
    if not skills.is_symlink() or os.readlink(skills) != "../.agents/skills":
        err(".claude/skills", "must be a symlink to ../.agents/skills")


def check_pair(a: Path, b: Path, docs: dict[Path, Doc]) -> None:
    da, db = docs[a], docs[b]
    la, lb = [h[0] for h in da.headings], [h[0] for h in db.headings]
    if la != lb:
        err(b, f"heading structure differs from {a.relative_to(ROOT)} ({la} vs {lb})")
    if da.fences != db.fences:
        err(b, f"code block count differs from {a.relative_to(ROOT)} ({da.fences} vs {db.fences})")
    if da.rule_defs != db.rule_defs:
        only_a = [r for r in da.rule_defs if r not in db.rule_defs]
        only_b = [r for r in db.rule_defs if r not in da.rule_defs]
        detail = f"missing {only_a}, extra {only_b}" if only_a or only_b else "same IDs, different order"
        err(b, f"rule IDs differ from {a.relative_to(ROOT)}: {detail}")


def check_translation_parity(docs: dict[Path, Doc]) -> None:
    names = {lang: {p.name for p in (ROOT / "docs" / lang).glob("*.md")} for lang in LANGS}
    base = LANGS[0]
    for lang in LANGS[1:]:
        for name in sorted(names[base] - names[lang]):
            err(f"docs/{lang}/{name}", f"missing (exists in docs/{base})")
        for name in sorted(names[lang] - names[base]):
            err(f"docs/{base}/{name}", f"missing (exists in docs/{lang})")
        for name in sorted(names[base] & names[lang]):
            check_pair(ROOT / "docs" / base / name, ROOT / "docs" / lang / name, docs)
    for a, b in PAIRED_ROOT_FILES:
        if (ROOT / a).exists() and (ROOT / b).exists():
            check_pair(ROOT / a, ROOT / b, docs)
        else:
            err(b, f"{a} and {b} must both exist")


def check_rules(docs: dict[Path, Doc]) -> None:
    defined_any: set[str] = set()
    for lang in LANGS:
        where: dict[str, Path] = {}
        for p, d in docs.items():
            if (ROOT / "docs" / lang) not in p.parents:
                continue
            for r in d.rule_defs:
                if r in where:
                    err(p, f"rule [{r}] already defined in {where[r].relative_to(ROOT)}")
                where[r] = p
        for p, d in docs.items():
            if (ROOT / "docs" / lang) not in p.parents:
                continue
            for n, r in d.rule_refs:
                if r not in where:
                    err(p, f"line {n}: reference to undefined rule [{r}]")
        defined_any |= set(where)
    # Files outside docs/<lang> (notes, README) may cite rules too.
    for p, d in docs.items():
        if any((ROOT / "docs" / lang) in p.parents for lang in LANGS):
            continue
        if p.name == "AGENTS.md" or ".agents" in p.parts:
            continue  # these mention rule IDs only as format examples
        for n, r in d.rule_refs:
            if r not in defined_any:
                err(p, f"line {n}: reference to undefined rule [{r}]")


def check_terms(docs: dict[Path, Doc]) -> None:
    path = ROOT / "terms.json"
    try:
        terms = json.loads(path.read_text(encoding="utf-8"))["terms"]
    except (OSError, ValueError, KeyError) as e:
        err("terms.json", f"cannot read: {e}")
        return
    ids = [t["id"] for t in terms]
    for i in {i for i in ids if ids.count(i) > 1}:
        err("terms.json", f"duplicate term id '{i}'")
    for lang in LANGS:
        glossary = ROOT / "docs" / lang / "glossary.md"
        if glossary not in docs:
            err(f"docs/{lang}/glossary.md", "missing")
            continue
        text = "\n".join(line for _, line in docs[glossary].prose)
        bold = set(re.findall(r"\*\*([^*]+)\*\*", text))
        expected = {t[lang] for t in terms}
        for name in sorted(expected - bold):
            err(glossary, f"term '{name}' from terms.json is not defined (expected **{name}**)")
        for name in sorted(bold - expected):
            err(glossary, f"term '{name}' is not in terms.json")
        avoid = [(w, t[lang]) for t in terms for w in t.get("avoid", {}).get(lang, [])]
        targets = [p for p in docs if (ROOT / "docs" / lang) in p.parents]
        targets += [ROOT / (a if lang == LANGS[0] else b) for a, b in PAIRED_ROOT_FILES]
        for p in targets:
            if p not in docs:
                continue
            for n, line in docs[p].prose:
                for w, canonical in avoid:
                    if w in line:
                        err(p, f"line {n}: avoid '{w}', use '{canonical}'")


def check_links(docs: dict[Path, Doc]) -> None:
    for p, d in docs.items():
        for n, line in d.prose:
            for m in LINK.finditer(INLINE_CODE.sub("", line)):
                target = m.group(1)
                if re.match(r"^[a-z][a-z0-9+.-]*:", target):
                    continue  # absolute URL, mailto:, etc.
                file_part, _, anchor = target.partition("#")
                dest = (p.parent / file_part).resolve() if file_part else p
                if not dest.exists():
                    err(p, f"line {n}: broken link '{target}'")
                    continue
                if anchor and dest.suffix == ".md":
                    dd = docs.get(dest) or Doc(dest)
                    if anchor.lower() not in dd.anchors:
                        err(p, f"line {n}: no heading for anchor '#{anchor}' in {dest.relative_to(ROOT)}")


def main() -> int:
    docs = {p: Doc(p) for p in all_markdown()}
    check_symlinks()
    check_translation_parity(docs)
    check_rules(docs)
    check_terms(docs)
    check_links(docs)
    if errors:
        for e in errors:
            print(f"FAIL  {e}")
        print(f"\n{len(errors)} problem(s)")
        return 1
    rules = sum(len(d.rule_defs) for p, d in docs.items() if (ROOT / "docs" / LANGS[0]) in p.parents)
    print(f"OK  {len(docs)} markdown files, {rules} rules")
    return 0


if __name__ == "__main__":
    sys.exit(main())
