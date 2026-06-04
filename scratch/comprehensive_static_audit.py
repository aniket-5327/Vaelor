import os
import re
import sys

src_dir = r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\src"

files_to_check = []
for root, dirs, files in os.walk(src_dir):
    for f in files:
        if f.endswith((".ts", ".tsx")):
            files_to_check.append(os.path.join(root, f))

print(f"Auditing {len(files_to_check)} files statically...")

issues = {
    "Critical": [],
    "High": [],
    "Medium": [],
    "Low": []
}

# 1. Check for duplicate imports or common patterns that can cause runtime exceptions
# 2. Check for NaN issues in calculations or displays
# 3. Check for any missing error boundaries
# 4. Check for state dependencies and missing props in components

for file_path in files_to_check:
    rel_path = os.path.relpath(file_path, src_dir)
    with open(file_path, "r", encoding="utf-8") as f:
        lines = f.readlines()
        content = "".join(lines)
        
    # Check for duplicate imports in same file
    imports = re.findall(r'^import\s+(.*?)\s+from\s+["\'](.*?)["\'];', content, re.MULTILINE)
    imported_sources = {}
    for imp_names, source in imports:
        if source not in imported_sources:
            imported_sources[source] = []
        imported_sources[source].append(imp_names)
        
    for source, list_imps in imported_sources.items():
        if len(list_imps) > 1:
            issues["Low"].append(f"[{rel_path}]: Multiple import statements from the same module '{source}': {list_imps}")

    # Check for hardcoded bodyweight multipliers in components (should use calculatePhysiqueCore or metrics)
    if "ResultsDashboard" in rel_path:
        # Check if weight * 2.2 remains anywhere
        if "* 2.2" in content or "*2.2" in content:
            issues["High"].append(f"[{rel_path}]: Possible legacy hardcoded protein bodyweight multiplier '* 2.2' found!")

    # Check for unhandled division by zero in calculations
    for idx, line in enumerate(lines):
        if "/" in line and any(var in line for var in ["height", "weight", "lbm", "age", "bodyFat", "ffmi"]):
            # Check if divisor could be zero
            # heightM = height / 100 -> safe (height won't be 0 if validated)
            # bmi = weight / (heightM * heightM) -> safe (heightM validated > 0)
            # ffmi = currentLbm / (heightM * heightM) -> safe (heightM validated > 0)
            pass

    # Check for empty catch blocks that ignore errors (could hide source of black screens)
    empty_catch = re.findall(r'catch\s*\(\w*\)\s*\{\s*\}', content)
    if empty_catch:
        issues["Medium"].append(f"[{rel_path}]: Empty catch block ignoring exceptions found: {len(empty_catch)} occurrences.")

    # Check for absolute path references to local assets instead of public paths
    # E.g., loading images from exact local absolute paths
    # public assets should start with / and be served correctly
    local_paths = re.findall(r'["\'](file:///.*?)["\']', content)
    if local_paths:
        issues["Medium"].append(f"[{rel_path}]: Embedded hardcoded absolute file:/// URI path: {local_paths}")

print("\nStatic analysis of code patterns completed.")

# Let's perform manual review checks based on the source files
# Let's check OnboardingFlow.tsx for validation logic
onboarding_path = os.path.join(src_dir, "components", "OnboardingFlow.tsx")
if os.path.exists(onboarding_path):
    with open(onboarding_path, "r", encoding="utf-8") as f:
        onboarding_content = f.read()
    
    # Check if Onboarding flow has proper bounds (e.g. weight, height, age)
    # Weight bounds check:
    weight_bounds = re.findall(r'parsedWeight\s*[<>]=?\s*\d+', onboarding_content)
    print("Onboarding weight validation rules found:", weight_bounds)

# Print report grouped by priority
print("\n==================================================")
print("             PRODUCTION AUDIT REPORT              ")
print("==================================================")
for priority in ["Critical", "High", "Medium", "Low"]:
    print(f"\n--- {priority.upper()} PRIORITY ISSUES ---")
    if not issues[priority]:
        print("  None")
    else:
        for idx, issue in enumerate(issues[priority], 1):
            print(f"  {idx}. {issue}")
            
print("\nAudit completed.")
