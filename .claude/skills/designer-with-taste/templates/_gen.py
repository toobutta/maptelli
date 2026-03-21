import pathlib
outpath = pathlib.Path(r"C:/Users/Andrew/DEVELLO/maptelli/.claude/skills/designer-with-taste/templates/component-starter.html")
# Read from stdin
import sys
outpath.write_text(sys.stdin.read(), encoding="utf-8")
print(f"Written {outpath.stat().st_size} bytes")
