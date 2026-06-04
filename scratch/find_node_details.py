import json

log_path = r"C:\Users\anike\.gemini\antigravity\brain\ebb75b82-89ad-4e03-867f-e1d33d960ec1\.system_generated\logs\transcript.jsonl"

target_steps = {1877, 1878, 1879, 3809, 3810, 3811, 5428, 5429, 5430}

with open(log_path, "r", encoding="utf-8") as f:
    for line in f:
        try:
            step = json.loads(line)
            s_idx = step.get("step_index")
            if s_idx in target_steps or (s_idx and any(abs(s_idx - t) <= 1 for t in target_steps)):
                print(f"Step {s_idx} ({step.get('source')}, {step.get('type')}):")
                print("Content:", step.get("content", "")[:300])
                if "tool_calls" in step:
                    print("Tool Calls:", step["tool_calls"])
                print("-" * 50)
        except Exception as e:
            pass
