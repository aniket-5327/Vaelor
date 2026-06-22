import json
from collections import Counter

with open(r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\scratch\clean_candidates.json", "r", encoding="utf-8") as f:
    clean = json.load(f)

print(f"Total clean candidates: {len(clean)}")
categories = [c["category"] for c in clean]
counts = Counter(categories)

print("\nCategory Distribution:")
for cat, count in counts.items():
    print(f"  - {cat}: {count}")

print("\nList of all clean candidates by category:")
by_cat = {}
for c in clean:
    by_cat.setdefault(c["category"], []).append(c["name"])

for cat, names in by_cat.items():
    print(f"\n{cat} ({len(names)}):")
    for name in names:
        print(f"  - {name}")
