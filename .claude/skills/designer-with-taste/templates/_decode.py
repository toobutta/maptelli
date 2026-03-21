import pathlib, base64, sys
data = base64.b64decode(sys.stdin.read())
p = pathlib.Path(r"C:/Users/Andrew/DEVELLO/maptelli/.claude/skills/designer-with-taste/templates/component-starter.html")
p.write_bytes(data)
print(f"Written {len(data)} bytes")
