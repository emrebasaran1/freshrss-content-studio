#!/usr/bin/env python3
"""Fail closed if distribution paths or content differ from the public manifest."""
import argparse
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
EXTENSION = "xExtension-ContentStudio/"
LOCALES = ("en", "tr", "de", "fr", "es", "zh")
EXT_FILES = {
    "metadata.json", "extension.php", "configure.phtml", "Reader.php", "Indicators.php", "StudioState.php",
    "Controllers/contentStudioController.php",
    "static/headlines.js", "static/appearance.js", "static/appearance.css", "static/cards.css",
    "static/streams.js", "static/launch.js",
    "static/playback.js", "static/features.js", "static/panels.css",
    *(f"i18n/{language}.json" for language in LOCALES),
}
DOCS = {
    "README.md", "README.tr.md", "CHANGELOG.md", "SECURITY.md", "LICENSE", "NOTICE",
    "docs/RELEASING.md", "docs/TEST-REPORT.md", "docs/MODELS.md", "docs/MODELS.tr.md",
}
SAMPLES = {"docs/screenshots/news.png", "docs/screenshots/podcasts-mobile.png"}
INSTALL = DOCS | SAMPLES | {EXTENSION + path for path in EXT_FILES} | {"tools/news_review.py"}
SOURCE = INSTALL | {
    ".gitignore", ".github/ISSUE_TEMPLATE/bug_report.md", ".github/workflows/check.yml",
    "tools/check_release.py", "tools/build_release.py",
    "tests/controller-case.php", "tests/controller.test.php", "tests/core.test.js", "tests/news_review.test.py",
    "tests/reader.test.php", "tests/settings.test.php", "tests/state.test.php", "tests/seed-demo.php",
}
TEXT_RULES = {
    "private deployment reference": re.compile(
        r"host[.]docker[.]internal|\.ts\.net\b|/(?:Users|Volumes)/|/home/(?!user/)|\b(?:192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+"
        r"|\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d+\.\d+|github_pat_|home[ -]?server", re.I
    ),
    "credential-like value": re.compile(
        r"\b(?:gh[pousr]_[A-Za-z0-9]{25,}|sk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}|AIza[A-Za-z0-9_-]{30,}|ya29\.[A-Za-z0-9_-]{20,})"
        r"|-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|(?:api[_-]?key|api[_-]?token|client[_-]?secret)\s*[:=]\s*['\"][A-Za-z0-9_\-.]{18,}", re.I
    ),
}


def repository_files():
    args = ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"]
    if not (ROOT / ".git").exists():
        return {p for p in SOURCE | SAMPLES if (ROOT / p).is_file()}
    output = subprocess.check_output(args, cwd=ROOT)
    return {p.decode() for p in output.split(b"\0") if p and (ROOT / p.decode()).is_file()}


def scan(path, content):
    if path in SAMPLES:
        if not content.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError(f"{path}: expected synthetic PNG")
        return
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        raise ValueError(f"{path}: unexpected binary file") from None
    if path == "tools/check_release.py":
        return
    if path == EXTENSION + "Reader.php":
        text = text.replace("['100.64.0.0',10]", "[reserved-range]")
    if path == "tests/reader.test.php":
        for fixture in ("192.168.1.1", "100.64.0.1"):
            text = text.replace("'" + fixture + "'", "[reserved-address-fixture]")
    for label, rule in TEXT_RULES.items():
        if rule.search(text):
            raise ValueError(f"{path}: {label}")
    if path.startswith(EXTENSION) and re.search(r"me[t]ube|[\w-]+-token\b|[\w-]+-(?:clusters|filters)\.json", text, re.I):
        raise ValueError(f"{path}: retired integration or deployment artifact")


def check_tree():
    files = repository_files()
    if SOURCE - files:
        raise ValueError(f"Missing source files: {', '.join(sorted(SOURCE - files))}")
    if files - SOURCE - SAMPLES:
        raise ValueError(f"Unexpected source files: {', '.join(sorted(files - SOURCE - SAMPLES))}")
    for path in sorted(files):
        file = ROOT / path
        if file.is_symlink() or not file.resolve().is_relative_to(ROOT):
            raise ValueError(f"{path}: unexpected link")
        scan(path, file.read_bytes())
    for path in EXT_FILES:
        if path.endswith(".json"):
            json.loads((ROOT / EXTENSION / path).read_text())
    messages = json.loads((ROOT / EXTENSION / "i18n/en.json").read_text())
    for language in LOCALES:
        localized = json.loads((ROOT / EXTENSION / f"i18n/{language}.json").read_text())
        if localized.keys() != messages.keys() or not all(isinstance(v, str) and v.strip() for v in localized.values()):
            raise ValueError(f"{language}: incomplete translations")
    return files


def check_zip(path, expected):
    with ZipFile(path) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)) or set(names) != expected or archive.testzip():
            raise ValueError(f"{path.name}: archive manifest or integrity check failed")
        for name in names:
            if PurePosixPath(name).is_absolute() or ".." in PurePosixPath(name).parts:
                raise ValueError(f"{path.name}: unsafe path")
            content = archive.read(name)
            if content != (ROOT / name).read_bytes():
                raise ValueError(f"{path.name}: archived file differs from the audited source: {name}")
            scan(name, content)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archives", action="store_true")
    args = parser.parse_args()
    files = check_tree()
    if args.archives:
        version = json.loads((ROOT / EXTENSION / "metadata.json").read_text())["version"]
        check_zip(ROOT / f"dist/content-studio-{version}.zip", INSTALL)
        check_zip(ROOT / f"dist/content-studio-source-{version}.zip", files)
    print(f"Release checks passed: {len(files)} allowed files, six complete locales"
          + (", two archives verified byte-for-byte." if args.archives else "."))


if __name__ == "__main__":
    main()
