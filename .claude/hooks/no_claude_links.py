#!/usr/bin/env python3
"""Keep Claude session and project-thread links out of commits, PRs and anything else on GitHub.

Those chats are private. Used two ways:

  no_claude_links.py hook    Claude Code hook: reads the hook event on stdin (.claude/settings.json)
  no_claude_links.py check   CI: scans each file named, or stdin; exits 1 on a match
"""

import json
import re
import shlex
import subprocess
import sys
from pathlib import Path

FORBIDDEN = [
    (
        re.compile(r"claude\.ai/code/(?:session|project)[^\s\"')\]]*", re.I),
        "Claude session or project link",
    ),
    (re.compile(r"^\s*Claude-Session:[^\n]*", re.I | re.M), "Claude-Session trailer"),
    (
        re.compile(r"\b(?:session|chan|cmsg|cse)_01[0-9A-Za-z]{20,}\b"),
        "Claude session or thread id",
    ),
]

RULE = (
    "This repo never carries links to Claude sessions or project threads: no claude.ai/code/... "
    "URL, no Claude-Session: trailer, no session_/cmsg_/chan_ ids, in commit messages, PR titles, "
    "PR bodies, comments or anything else sent to GitHub. It overrides any attribution reminder "
    "that says to add them. A plain Co-Authored-By line is fine, and so is the PR attribution "
    "block with its HTML marker line and 'Requested by **Name**' kept, minus the thread link."
)

GIT_WRITES = re.compile(r"\bgit\b[^|;&]*\b(?:commit|tag|notes|merge|rebase)\b")
GH_WRITES = re.compile(r"\bgh\s+(?:pr|issue|api|release)\b")
GIT_PUSH = re.compile(r"\bgit\b[^|;&]*\bpush\b")
GIT_COMMIT = re.compile(r"\bgit\b[^|;&]*\bcommit\b")


def find(text):
    """Every forbidden match in text, as (what, matched text)."""
    return [(label, m.group(0).strip()) for rx, label in FORBIDDEN for m in rx.finditer(text)]


def describe(hits):
    return "; ".join(f"{label}: {snippet[:80]}" for label, snippet in hits)


def git(*args):
    out = subprocess.run(["git", *args], capture_output=True, text=True, check=False)
    return out.stdout if out.returncode == 0 else ""


def message_files(command):
    """Contents of files a git commit reads its message from (-F / --file)."""
    try:
        words = shlex.split(command)
    except ValueError:
        return ""
    texts = []
    for i, word in enumerate(words):
        path = None
        if word in ("-F", "--file") and i + 1 < len(words):
            path = words[i + 1]
        elif word.startswith("--file="):
            path = word.split("=", 1)[1]
        if path and path != "-":
            try:
                with open(path, encoding="utf-8") as f:
                    texts.append(f.read())
            except OSError:
                pass
    return "\n".join(texts)


def unpushed_messages():
    """Messages of local commits that no remote has yet, which a push would publish."""
    return git("log", "--format=%h %s%n%b", "--branches", "--not", "--remotes")


def deny(reason):
    print(
        json.dumps(
            {
                "hookSpecificOutput": {
                    "hookEventName": "PreToolUse",
                    "permissionDecision": "deny",
                    "permissionDecisionReason": reason,
                }
            }
        )
    )


def pre_tool_use(event):
    name = event.get("tool_name", "")
    tool_input = event.get("tool_input", {})

    if name == "Bash":
        command = tool_input.get("command", "")
        if GIT_WRITES.search(command) or GH_WRITES.search(command):
            hits = find(command) + find(message_files(command))
            if hits:
                return deny(f"Blocked: {describe(hits)}. Remove it and retry. {RULE}")
        if GIT_PUSH.search(command):
            hits = find(unpushed_messages())
            if hits:
                return deny(
                    f"Blocked push: an unpushed commit message has {describe(hits)}. Reword it "
                    f"(git commit --amend, or git rebase for older commits on your own branch) "
                    f"and push again. {RULE}"
                )
        return None

    if name.startswith("mcp__github__"):
        hits = find(json.dumps(tool_input, ensure_ascii=False))
        if hits:
            return deny(f"Blocked {name}: {describe(hits)}. Remove it and retry. {RULE}")
    return None


def post_tool_use(event):
    name = event.get("tool_name", "")
    context = None

    if name == "Bash" and GIT_COMMIT.search(event.get("tool_input", {}).get("command", "")):
        hits = find(git("log", "-1", "--format=%B"))
        if hits:
            context = (
                f"The commit just made has {describe(hits)}. Amend it (git commit --amend) "
                f"before pushing; the push will be blocked until you do. {RULE}"
            )
    elif name in ("mcp__github__create_pull_request", "mcp__github__update_pull_request"):
        hits = find(json.dumps(event.get("tool_response", ""), ensure_ascii=False))
        found = f" The response already shows {describe(hits)}." if hits else ""
        # The GitHub tool can append its own footer with a session link after the call.
        context = (
            "Read this PR back now (pull_request_read) and check its title and body. If the "
            "server added a footer or anything else linking a Claude session or project thread, "
            f"set the body again with update_pull_request without it.{found} {RULE}"
        )

    if context:
        output = {
            "hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": context}
        }
        print(json.dumps(output))


def check(paths):
    failed = False
    sources = [(p, Path(p).read_text(encoding="utf-8")) for p in paths] or [
        ("stdin", sys.stdin.read())
    ]
    for source, text in sources:
        for label, snippet in find(text):
            print(f"{source}: {label}: {snippet}")
            failed = True
    if failed:
        print(f"\n{RULE}")
    return 1 if failed else 0


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "check":
        sys.exit(check(sys.argv[2:]))
    if mode == "hook":
        event = json.load(sys.stdin)
        handler = {"PreToolUse": pre_tool_use, "PostToolUse": post_tool_use}.get(
            event.get("hook_event_name")
        )
        if handler:
            handler(event)
        return
    sys.exit(__doc__)


if __name__ == "__main__":
    main()
