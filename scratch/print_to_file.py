import re

file_path = r"src/components/ProgressScreen.tsx"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

db_match = re.search(r"const NI_DATABASE:\s*NIFood\[\]\s*=\s*\[(.*?)\];", content, re.DOTALL)
if db_match:
    db_content = db_match.group(1)
    entries = re.findall(r'name:\s*"([^"]+)"', db_content)
    with open("scratch/names.txt", "w", encoding="utf-8") as out:
        for name in entries:
            out.write(name + "\n")
    print(f"Successfully wrote {len(entries)} food names to scratch/names.txt")
else:
    # Let's try searching for ANY NIFood database/array in the code just in case the name is different
    # or the type annotation is slightly different.
    db_match = re.search(r"const\s+(\w+):\s*NIFood\[\]\s*=\s*\[(.*?)\];", content, re.DOTALL)
    if db_match:
        db_content = db_match.group(2)
        entries = re.findall(r'name:\s*"([^"]+)"', db_content)
        with open("scratch/names.txt", "w", encoding="utf-8") as out:
            for name in entries:
                out.write(name + "\n")
        print(f"Successfully wrote {len(entries)} food names from {db_match.group(1)} to scratch/names.txt")
    else:
        print("Could not find food database array")
