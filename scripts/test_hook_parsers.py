#!/usr/bin/env python3
"""
test_hook_parsers.py
Unit tests for AntiGravity hook parsers:
1. Preamble operating-rules extraction (.agents/hooks/pre-invocation-context.sh)
2. Transcript command counting and failure detection (.agents/hooks/session-memory.sh)
3. Gradle build verification detection (.agents/hooks/session-memory.sh)
"""

import unittest
import json
import os
import re
import sys
import tempfile

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PREAMBLE_PATH = os.path.join(REPO_ROOT, ".agents", "PROMPT_PREAMBLE.md")

# Core parser functions mirroring the logic in hooks
def extract_operating_rules(preamble_path):
    with open(preamble_path, encoding='utf-8') as f:
        text = f.read()
    m = re.search(r'```(?:\w+)?\s*\n(## Operating rules[\s\S]*?)```', text)
    if m:
        return m.group(1).strip()
    return ""

def parse_transcript_commands(transcript_path):
    total = 0
    failed = []
    bg = []
    last_cmd = ""
    with open(transcript_path, encoding='utf-8') as f:
        for line in f:
            try:
                d = json.loads(line)
            except Exception:
                continue
            t = d.get('type')
            idx = d.get('step_index')
            c = d.get('content') or ''

            if t == 'PLANNER_RESPONSE':
                for tc in d.get('tool_calls', []):
                    if tc.get('name') == 'run_command':
                        total += 1
                        args = tc.get('args', {})
                        last_cmd = args.get('toolSummary') or args.get('CommandLine') or ''
                        if last_cmd.startswith('"') and last_cmd.endswith('"'):
                            last_cmd = last_cmd[1:-1]

            elif t == 'RUN_COMMAND':
                total += 1
                if 'command completed successfully' not in c:
                    m = re.search(r'Task Description:\s*(.+)', c)
                    if m:
                        bg.append((idx, ' '.join(m.group(1).split())[:120]))
                    else:
                        first = ' '.join(c.split('\n')[:8])
                        failed.append((idx, ' '.join(first.split())[:160]))

            elif t in ('GENERIC', 'SYSTEM_MESSAGE'):
                if 'Tool is running as a background task' in c:
                    m = re.search(r'Task Description:\s*(.+)', c)
                    desc = m.group(1).strip() if m else last_cmd
                    if desc and desc not in [b[1] for b in bg]:
                        bg.append((idx, desc[:120]))

                fail_match = re.search(r'Command (?:exited with code|failed with exit code:?)\s*([1-9]\d*)', c)
                if fail_match:
                    code = fail_match.group(1)
                    snippet = f"Exit code {code}: {last_cmd}" if last_cmd else f"Exit code {code}"
                    out_match = re.search(r'Command output:\s*\n(.*)', c)
                    if out_match:
                        out_line = out_match.group(1).strip()
                        if out_line:
                            snippet += f" ({out_line[:80]})"
                    failed.append((idx, snippet[:160]))

    return total, failed, bg

def parse_transcript_gradle(transcript_path):
    pat = re.compile(r'BUILD SUCCESSFUL|BUILD FAILED|^> Task :|\[gradle\] JAVA_HOME=|actionable tasks:', re.M)
    found = 0
    parsed = 0
    try:
        with open(transcript_path, encoding='utf-8') as f:
            for line in f:
                try:
                    d = json.loads(line)
                except Exception:
                    continue
                t = d.get('type')
                if t == 'PLANNER_RESPONSE':
                    for tc in d.get('tool_calls', []):
                        if tc.get('name') == 'run_command':
                            parsed += 1
                elif t == 'RUN_COMMAND':
                    parsed += 1

                c = d.get('content') or ''
                if t in ('GENERIC', 'SYSTEM_MESSAGE', 'RUN_COMMAND') and c:
                    if pat.search(c):
                        found = 1
                        break
    except Exception:
        return -1
    return found if (found or parsed) else -1


class TestHookParsers(unittest.TestCase):

    def test_preamble_rule_extraction(self):
        """Verify operating rules are cleanly extracted from PROMPT_PREAMBLE.md."""
        rules = extract_operating_rules(PREAMBLE_PATH)
        self.assertTrue(len(rules) > 1000, "Rules should be non-empty and substantial")
        self.assertTrue(rules.startswith("## Operating rules"))
        for rule_num in range(1, 11):
            self.assertIn(f"{rule_num}. ", rules, f"Rule {rule_num} must be in extracted operating rules")

    def test_transcript_antigravity_command_counting(self):
        """Verify AntiGravity PLANNER_RESPONSE + GENERIC records count correctly."""
        fixtures = [
            {"step_index": 0, "type": "USER_INPUT", "content": "Run tests"},
            {"step_index": 1, "type": "PLANNER_RESPONSE", "tool_calls": [
                {"name": "run_command", "args": {"CommandLine": "npm test", "toolSummary": "Run test suite"}}
            ]},
            {"step_index": 2, "type": "GENERIC", "content": "Command exited with code 0.\n\nCommand output:\nAll passed"},
            {"step_index": 3, "type": "PLANNER_RESPONSE", "tool_calls": [
                {"name": "run_command", "args": {"CommandLine": "npm run lint", "toolSummary": "Run linter"}}
            ]},
            {"step_index": 4, "type": "GENERIC", "content": "Command exited with code 0.\n\nCommand output:\nClean"}
        ]
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False, suffix=".jsonl") as f:
            for item in fixtures:
                f.write(json.dumps(item) + "\n")
            f_path = f.name

        try:
            total, failed, bg = parse_transcript_commands(f_path)
            self.assertEqual(total, 2)
            self.assertEqual(len(failed), 0)
            self.assertEqual(len(bg), 0)
        finally:
            os.remove(f_path)

    def test_transcript_antigravity_command_failure_detection(self):
        """Verify non-zero exit codes in GENERIC and SYSTEM_MESSAGE are captured."""
        fixtures = [
            {"step_index": 1, "type": "PLANNER_RESPONSE", "tool_calls": [
                {"name": "run_command", "args": {"CommandLine": "npm run lint", "toolSummary": "Run lint"}}
            ]},
            {"step_index": 2, "type": "GENERIC", "content": "Command exited with code 1.\n\nCommand output:\nError TS2304: Cannot find name 'foo'"},
            {"step_index": 3, "type": "PLANNER_RESPONSE", "tool_calls": [
                {"name": "run_command", "args": {"CommandLine": "npm run build", "toolSummary": "Run build"}}
            ]},
            {"step_index": 4, "type": "GENERIC", "content": "Command exited with code 0.\n\nCommand output:\nBuilt"}
        ]
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False, suffix=".jsonl") as f:
            for item in fixtures:
                f.write(json.dumps(item) + "\n")
            f_path = f.name

        try:
            total, failed, bg = parse_transcript_commands(f_path)
            self.assertEqual(total, 2)
            self.assertEqual(len(failed), 1)
            self.assertEqual(failed[0][0], 2)
            self.assertIn("Exit code 1", failed[0][1])
            self.assertIn("Run lint", failed[0][1])
            self.assertIn("Error TS2304", failed[0][1])
        finally:
            os.remove(f_path)

    def test_transcript_background_task_detection(self):
        """Verify background tasks and their completions are tracked."""
        fixtures = [
            {"step_index": 10, "type": "PLANNER_RESPONSE", "tool_calls": [
                {"name": "run_command", "args": {"CommandLine": "npm run build", "toolSummary": "Vite build"}}
            ]},
            {"step_index": 11, "type": "GENERIC", "content": "Created At: ...\nTool is running as a background task with task id: conv/task-11\nTask Description: npm run build\nLog output:"},
            {"step_index": 12, "type": "SYSTEM_MESSAGE", "content": "[Message] task conv/task-11 finished with result:\nCommand exited with code 0."}
        ]
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False, suffix=".jsonl") as f:
            for item in fixtures:
                f.write(json.dumps(item) + "\n")
            f_path = f.name

        try:
            total, failed, bg = parse_transcript_commands(f_path)
            self.assertEqual(total, 1)
            self.assertEqual(len(failed), 0)
            self.assertEqual(len(bg), 1)
            self.assertEqual(bg[0][0], 11)
            self.assertIn("npm run build", bg[0][1])
        finally:
            os.remove(f_path)

    def test_transcript_legacy_run_command_compatibility(self):
        """Verify legacy RUN_COMMAND format is still parsed correctly."""
        fixtures = [
            {"step_index": 1, "type": "RUN_COMMAND", "content": "The command completed successfully\nAll tests passed"},
            {"step_index": 2, "type": "RUN_COMMAND", "content": "The command failed with exit code: 2\nSyntax error"}
        ]
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False, suffix=".jsonl") as f:
            for item in fixtures:
                f.write(json.dumps(item) + "\n")
            f_path = f.name

        try:
            total, failed, bg = parse_transcript_commands(f_path)
            self.assertEqual(total, 2)
            self.assertEqual(len(failed), 1)
            self.assertEqual(failed[0][0], 2)
        finally:
            os.remove(f_path)

    def test_gradle_detection_variants(self):
        """Verify Gradle execution produces 1 (confirmed), 0 (none ran), -1 (unknown)."""
        # Case 1: Gradle executed
        g_fixtures = [
            {"step_index": 1, "type": "PLANNER_RESPONSE", "tool_calls": [
                {"name": "run_command", "args": {"CommandLine": "npm run android:compile", "toolSummary": "Gradle build"}}
            ]},
            {"step_index": 2, "type": "GENERIC", "content": "Command output:\n> Task :app:compileDebugJavaWithJavac\nBUILD SUCCESSFUL in 12s"}
        ]
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False, suffix=".jsonl") as f:
            for item in g_fixtures:
                f.write(json.dumps(item) + "\n")
            f_path = f.name

        try:
            self.assertEqual(parse_transcript_gradle(f_path), 1)
        finally:
            os.remove(f_path)

        # Case 2: Commands ran, but no Gradle
        no_g_fixtures = [
            {"step_index": 1, "type": "PLANNER_RESPONSE", "tool_calls": [
                {"name": "run_command", "args": {"CommandLine": "npm test", "toolSummary": "Run test"}}
            ]},
            {"step_index": 2, "type": "GENERIC", "content": "Command exited with code 0.\n\nCommand output:\nAll tests passed"}
        ]
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False, suffix=".jsonl") as f:
            for item in no_g_fixtures:
                f.write(json.dumps(item) + "\n")
            f_path = f.name

        try:
            self.assertEqual(parse_transcript_gradle(f_path), 0)
        finally:
            os.remove(f_path)

        # Case 3: Empty transcript (unknown)
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", delete=False, suffix=".jsonl") as f:
            f_path = f.name

        try:
            self.assertEqual(parse_transcript_gradle(f_path), -1)
        finally:
            os.remove(f_path)


if __name__ == "__main__":
    unittest.main()
