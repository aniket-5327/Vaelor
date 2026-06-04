import json

log_path = r"C:\Users\anike\.gemini\antigravity\brain\ebb75b82-89ad-4e03-867f-e1d33d960ec1\.system_generated\logs\transcript.jsonl"

commands = []
with open(log_path, "r", encoding="utf-8") as f:
    for line in f:
        try:
            step = json.loads(line)
            # Find run_command calls
            if "tool_calls" in step:
                for call in step["tool_calls"]:
                    if call.get("name") == "run_command":
                        cmd = call.get("args", {}).get("CommandLine")
                        if cmd:
                            commands.append(cmd)
        except Exception as e:
            pass

# Print the last 20 commands run
print("Last 30 commands run in the conversation:")
for cmd in commands[-30:]:
    print("-", cmd)
