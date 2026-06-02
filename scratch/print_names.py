import re

file_path = r"src/components/ProgressScreen.tsx"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

db_match = re.search(r"const NI_DATABASE:\s*NIFood\[\]\s*=\s*\[(.*?)\];", content, re.DOTALL)
if db_match:
    db_content = db_match.group(1)
    # Using regex to find name fields
    entries = re.findall(r'name:\s*"([^"]+)"', db_content)
    for i, name in enumerate(entries, 1):
        print(f"{i}. {name}")
else:
    print("Could not find NI_DATABASE")
