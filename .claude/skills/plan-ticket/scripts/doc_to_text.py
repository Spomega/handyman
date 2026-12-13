"""Convert a saved Claude Docs read result (JSON with an XML document) to plain text.

Usage: python3 -I doc_to_text.py <saved-read-result> <output.txt>

Headings become Markdown headings, table rows start with "|", list items with "-".
"""

import html
import json
import re
import sys


def main() -> None:
    source, target = sys.argv[1], sys.argv[2]
    raw = open(source, encoding="utf-8").read()
    data, _ = json.JSONDecoder().raw_decode(raw)
    xml = data["data"]["xml"]

    text = re.sub(
        r"<paragraph[^>]*heading='(\d)'[^>]*>", lambda m: "\n\n" + "#" * int(m.group(1)) + " ", xml
    )
    text = re.sub(r"<paragraph[^>]*>", "\n", text)
    text = re.sub(r"<(row|tr)[^>]*>", "\n| ", text)
    text = re.sub(r"<(cell|td|th)[^>]*>", " | ", text)
    text = re.sub(r"<item[^>]*>", "\n- ", text)
    text = re.sub(r"<[^>]+>", "", text)
    text = html.unescape(text)
    text = re.sub(r"\n{3,}", "\n\n", text)

    with open(target, "w", encoding="utf-8") as out:
        out.write(text)
    print(f"{len(text)} characters written to {target}")


if __name__ == "__main__":
    main()
