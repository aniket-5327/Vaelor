import re

file_path = r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\src\components\ProgressScreen.tsx"

with open(file_path, "r", encoding="utf-8") as f:
    lines = f.readlines()

# Let's find the line containing "const NI_DATABASE"
start_idx = -1
end_idx = -1
bracket_count = 0

for idx, line in enumerate(lines):
    if "const NI_DATABASE:" in line:
        start_idx = idx
    if start_idx != -1:
        bracket_count += line.count("[") - line.count("]")
        if bracket_count == 0 and idx > start_idx:
            # We found the closing bracket of the list definition
            end_idx = idx
            break

print(f"NI_DATABASE starts at line {start_idx + 1} and ends at line {end_idx + 1}")
print("Line containing end:")
print(lines[end_idx])
print("Previous 5 lines:")
for i in range(end_idx - 5, end_idx):
    print(f"{i+1}: {lines[i]}", end="")
