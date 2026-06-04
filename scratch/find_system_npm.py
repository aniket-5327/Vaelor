import os

search_paths = [
    r"C:\Program Files",
    r"C:\Program Files (x86)",
    r"C:\Users\anike\AppData\Local",
    r"C:\Users\anike\AppData\Roaming"
]

found = []
for p in search_paths:
    print(f"Scanning {p} for node/npm...")
    for root, dirs, files in os.walk(p):
        # Limit depth to keep it fast
        depth = root.replace(p, "").count(os.sep)
        if depth > 4:
            dirs.clear() # don't recurse deeper
            continue
        for f in files:
            if f.lower() in ["npm.cmd", "node.exe", "pnpm.cmd", "yarn.cmd"]:
                full_p = os.path.join(root, f)
                print(f"FOUND: {full_p}")
                found.append(full_p)

print("\nScan completed.")
print(f"Total matching executables found: {len(found)}")
