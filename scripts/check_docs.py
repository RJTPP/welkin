"""Check relative inline Markdown links and trailing whitespace from the repo root."""

import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit


def check():
    files = subprocess.check_output(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard", "*.md"]
    )
    errors = []
    count = 0
    for name in files.decode().split("\0"):
        path = Path(name)
        if not name or not path.is_file():
            continue
        count += 1
        for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if line != line.rstrip():
                errors.append(f"{path}:{number} trailing whitespace")
            for target in re.findall(r"\]\(([^)]+)\)", line):
                link = urlsplit(target.strip("<>"))
                if link.scheme or link.netloc or not link.path:
                    continue
                dest = (path.parent / unquote(link.path)).resolve()
                if Path.cwd() not in dest.parents or not dest.exists():
                    errors.append(f"{path}:{number} invalid local link {target}")
    if errors:
        sys.exit("\n".join(errors))
    print(f"Checked {count} Markdown files.")


if __name__ == "__main__":
    check()
