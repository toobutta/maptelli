# Maptelli — Claude Code Hooks Guide

This file documents recommended hooks for the Maptelli project, how to configure them in `.claude/settings.json`, and setup instructions for the most useful community hook tools.

---

## What Are Hooks?

Hooks are shell commands that Claude Code runs automatically at specific points in its lifecycle. They let you enforce quality gates, security checks, and notifications without relying on Claude to remember to do them.

Claude Code's hook lifecycle (in execution order):

| Event | When it fires | Can block? |
|---|---|---|
| `SessionStart` | Once, when a session begins | No |
| `UserPromptSubmit` | Before Claude processes each user message | Yes (exit 2) |
| `PreToolUse` | Before every tool call | Yes (exit 2) |
| `PostToolUse` | After every tool call completes | No |
| `Notification` | When Claude sends a notification | No |
| `Stop` | When Claude finishes a response | Yes (exit 2) |
| `SubagentStop` | When a Task-spawned subagent finishes | Yes (exit 2) |
| `PreCompact` | Before context compaction | No |

**Exit codes**:
- `0` — allow, continue normally
- `1` — log the output but continue
- `2` — **block** the action; Claude receives your stdout as the reason

---

## Settings.json Hook Configuration

Hooks are defined in `.claude/settings.json` (project-level, checked in) or `.claude/settings.local.json` (machine-local, gitignored). Prefer `settings.local.json` for hooks that reference absolute paths on your machine.

### Basic structure

```json
{
  "enabledMcpjsonServers": ["MCP_DOCKER"],
  "mcpServers": {},
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "bun run C:/Users/Andrew/.claude/scripts/validation/pre-bash-check.ts"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "bun run C:/Users/Andrew/.claude/scripts/hooks/auto-format.js"
          }
        ]
      }
    ]
  }
}
```

The `matcher` field is a regex matched against the tool name. Use `".*"` to match all tools.

### Reading hook context

Hooks receive a JSON payload on stdin. Read it in your script:

```typescript
// Bun / Node.js
const input = JSON.parse(await Bun.stdin.text());
// input.tool_name       — e.g. "Bash"
// input.tool_input      — the tool's parameters
// input.tool_response   — (PostToolUse only) the result
```

---

## Recommended Hooks for This Project

### Hook 1: Python Auto-Format (PostToolUse — Write/Edit)

Runs `black` and `ruff --fix` whenever Claude writes or edits a Python file.

```json
{
  "PostToolUse": [
    {
      "matcher": "Write|Edit",
      "hooks": [
        {
          "type": "command",
          "command": "node -e \"\nconst i = JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'));\nconst p = i.tool_input?.file_path || i.tool_input?.path || '';\nif (p.endsWith('.py')) {\n  const {execSync} = require('child_process');\n  try { execSync('black ' + JSON.stringify(p) + ' && ruff check --fix ' + JSON.stringify(p), {stdio:'inherit'}); } catch(e){}\n}\n\""
        }
      ]
    }
  ]
}
```

A cleaner version using a Bun script at `.claude/hooks/py-format.ts`:

```typescript
#!/usr/bin/env bun
import { execSync } from "child_process";

const input = JSON.parse(await Bun.stdin.text());
const filePath: string = input.tool_input?.file_path ?? input.tool_input?.path ?? "";

if (filePath.endsWith(".py")) {
  try {
    execSync(`black "${filePath}" && ruff check --fix "${filePath}"`, { stdio: "inherit" });
  } catch {
    // Format failure is non-fatal; let Claude know via stderr
    process.stderr.write(`[py-format hook] Format failed for ${filePath}\n`);
  }
}
```

Register in `settings.local.json`:
```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [{ "type": "command", "command": "bun run C:/Users/Andrew/DEVELLO/maptelli/.claude/hooks/py-format.ts" }]
      }
    ]
  }
}
```

---

### Hook 2: Migration Safety Gate (PreToolUse — Bash)

Blocks any Bash command that drops a table or column without an explicit `--allow-destructive` flag in the prompt. Protects against accidental schema destruction during Alembic work.

Create `.claude/hooks/migration-guard.ts`:

```typescript
#!/usr/bin/env bun
const input = JSON.parse(await Bun.stdin.text());
const cmd: string = input.tool_input?.command ?? "";

const DESTRUCTIVE_PATTERNS = [
  /DROP\s+TABLE/i,
  /DROP\s+COLUMN/i,
  /TRUNCATE\s+TABLE/i,
  /alembic downgrade\s+base/i,
  /alembic downgrade\s+-\d/i,
];

const isDangerous = DESTRUCTIVE_PATTERNS.some((p) => p.test(cmd));

if (isDangerous) {
  console.log(
    "BLOCKED: Destructive migration command detected.\n" +
    "Command: " + cmd + "\n" +
    "If this is intentional, confirm explicitly before proceeding."
  );
  process.exit(2);
}
```

---

### Hook 3: Secret Leak Prevention (PreToolUse — Write/Edit)

Blocks any file write that contains a hardcoded API key or secret pattern.

Create `.claude/hooks/secret-guard.ts`:

```typescript
#!/usr/bin/env bun
const input = JSON.parse(await Bun.stdin.text());
const content: string = input.tool_input?.content ?? input.tool_input?.new_string ?? "";
const filePath: string = input.tool_input?.file_path ?? "";

// Skip .env.example files (they intentionally contain placeholder patterns)
if (filePath.endsWith(".env.example") || filePath.endsWith(".env.sample")) {
  process.exit(0);
}

const SECRET_PATTERNS: RegExp[] = [
  /AKIA[0-9A-Z]{16}/,                         // AWS Access Key
  /sk-[a-zA-Z0-9]{20,}/,                       // OpenAI / Anthropic key
  /AIza[0-9A-Za-z\-_]{35}/,                    // Google API key
  /(?:password|secret|api_key)\s*=\s*["'][^"'${}]{8,}["']/i,  // generic assignment
  /Bearer\s+[a-zA-Z0-9\-._~+/]+=*/i,           // raw Bearer token
];

for (const pattern of SECRET_PATTERNS) {
  if (pattern.test(content)) {
    console.log(
      "BLOCKED: Possible secret detected in file write.\n" +
      "File: " + filePath + "\n" +
      "Pattern matched: " + pattern.toString() + "\n" +
      "Use environment variables via app/core/config.py (backend) or process.env (frontend)."
    );
    process.exit(2);
  }
}
```

---

### Hook 4: TypeScript Build Check (PostToolUse — Write/Edit)

After any `.tsx` or `.ts` write, runs `tsc --noEmit` on the frontend to catch type errors early.

Create `.claude/hooks/ts-check.ts`:

```typescript
#!/usr/bin/env bun
import { execSync } from "child_process";

const input = JSON.parse(await Bun.stdin.text());
const filePath: string = input.tool_input?.file_path ?? "";
const FRONTEND_ROOT = "C:/Users/Andrew/DEVELLO/maptelli/frontend";

if ((filePath.endsWith(".ts") || filePath.endsWith(".tsx")) && filePath.includes("frontend")) {
  try {
    execSync(`cd "${FRONTEND_ROOT}" && npx tsc --noEmit 2>&1`, { stdio: "inherit", timeout: 30_000 });
  } catch {
    // tsc exits non-zero on errors — output is already printed via inherit
    // Do not block; this is informational
  }
}
```

---

### Hook 5: Task Completion Notification (SubagentStop)

Announces when a long-running subagent finishes. Useful for `/feature-ship` and `/ai-product-sprint` which spawn multiple agents.

Create `.claude/hooks/notify-done.ts`:

```typescript
#!/usr/bin/env bun
const input = JSON.parse(await Bun.stdin.text());

// Windows toast notification via PowerShell
const message = `Claude subagent finished`;
const body = `Task complete. Check Claude Code for results.`;

try {
  const { execSync } = await import("child_process");
  execSync(
    `powershell -Command "` +
    `[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType=WindowsRuntime] | Out-Null;` +
    `$template = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02);` +
    `$template.GetElementsByTagName('text')[0].AppendChild($template.CreateTextNode('${message}'));` +
    `$template.GetElementsByTagName('text')[1].AppendChild($template.CreateTextNode('${body}'));` +
    `$toast = [Windows.UI.Notifications.ToastNotification]::new($template);` +
    `[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('Claude Code').Show($toast)"`,
    { stdio: "ignore" }
  );
} catch {
  // Notification failure is non-fatal
}
```

---

## parry — Prompt Injection Scanner

**parry** is a community hook that scans user prompts and tool outputs for prompt injection attacks before Claude processes them.

### Setup

```bash
npm install -g @anthropic-labs/parry
# or with bun:
bun add -g @anthropic-labs/parry
```

### Register as UserPromptSubmit hook

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "matcher": ".*",
        "hooks": [
          {
            "type": "command",
            "command": "parry scan --stdin --exit-code 2"
          }
        ]
      }
    ]
  }
}
```

parry reads the prompt from stdin, runs heuristic and LLM-based injection detection, and exits with code 2 if an injection is detected — blocking Claude from processing the malicious prompt.

**Why this matters for Maptelli**: The `bulk-import` endpoint accepts CSV/Excel files from users. A malicious file could contain prompt injection content in cell values that Claude reads during import analysis. parry catches this before Claude acts on it.

---

## lasso-security — Policy Enforcement Hook

**lasso** enforces declarative security policies for tool use. Define allowed/denied patterns in a YAML policy file and lasso enforces them at the PreToolUse boundary.

### Setup

```bash
pip install lasso-security
# or
bun add -g lasso-security
```

### Policy file `.claude/lasso-policy.yaml`

```yaml
version: 1
policies:
  - name: no-prod-db-writes
    event: PreToolUse
    tool: Bash
    condition:
      pattern: "(INSERT|UPDATE|DELETE|DROP).*DATABASE_URL.*prod"
      flags: IGNORECASE
    action: block
    message: "Direct production DB writes are not allowed from Claude Code. Use migrations."

  - name: no-env-file-reads
    event: PreToolUse
    tool: Read|Bash
    condition:
      pattern: "\\.env$"
    action: block
    message: "Reading .env files is blocked. Secrets are managed via environment variables."

  - name: no-force-push-main
    event: PreToolUse
    tool: Bash
    condition:
      pattern: "git push.*--force.*(main|master)"
    action: block
    message: "Force-pushing to main is not allowed."

  - name: warn-large-deletions
    event: PreToolUse
    tool: Bash
    condition:
      pattern: "rm -rf"
    action: warn
    message: "Destructive deletion detected. Confirm this is intentional."
```

### Register in settings.json

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": ".*",
        "hooks": [
          {
            "type": "command",
            "command": "lasso enforce --policy C:/Users/Andrew/DEVELLO/maptelli/.claude/lasso-policy.yaml"
          }
        ]
      }
    ]
  }
}
```

---

## CCNotify — Long-Running Task Completion

**CCNotify** sends a system notification (or plays a sound) when Claude finishes a long response or when a subagent completes. Useful when running `/ai-product-sprint` in the background.

### Setup (Windows)

CCNotify uses PowerShell's `New-BurntToastNotification` under the hood on Windows:

```powershell
Install-Module -Name BurntToast -Scope CurrentUser
```

Then create `.claude/hooks/ccnotify.ps1`:

```powershell
param([string]$Message = "Claude Code task complete")
New-BurntToastNotification -Text "Claude Code", $Message -AppLogo "C:/Users/Andrew/.claude/claude-icon.png"
```

Register for both Stop and SubagentStop events:

```json
{
  "hooks": {
    "Stop": [
      {
        "matcher": ".*",
        "hooks": [
          {
            "type": "command",
            "command": "powershell -File C:/Users/Andrew/DEVELLO/maptelli/.claude/hooks/ccnotify.ps1 -Message 'Claude finished a response'"
          }
        ]
      }
    ],
    "SubagentStop": [
      {
        "matcher": ".*",
        "hooks": [
          {
            "type": "command",
            "command": "powershell -File C:/Users/Andrew/DEVELLO/maptelli/.claude/hooks/ccnotify.ps1 -Message 'Subagent task complete'"
          }
        ]
      }
    ]
  }
}
```

---

## Applying Hooks to settings.json

The current `.claude/settings.json` only configures MCP servers. Here is the recommended production configuration with all hooks enabled. Since hooks reference absolute machine paths, put them in `settings.local.json` (already gitignored):

```json
{
  "permissions": {
    "allow": [
      "WebSearch",
      "WebFetch(domain:github.com)"
    ]
  },
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          { "type": "command", "command": "bun run C:/Users/Andrew/DEVELLO/maptelli/.claude/hooks/secret-guard.ts" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "bun run C:/Users/Andrew/DEVELLO/maptelli/.claude/hooks/migration-guard.ts" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          { "type": "command", "command": "bun run C:/Users/Andrew/DEVELLO/maptelli/.claude/hooks/py-format.ts" },
          { "type": "command", "command": "bun run C:/Users/Andrew/DEVELLO/maptelli/.claude/hooks/ts-check.ts" }
        ]
      }
    ],
    "SubagentStop": [
      {
        "matcher": ".*",
        "hooks": [
          { "type": "command", "command": "bun run C:/Users/Andrew/DEVELLO/maptelli/.claude/hooks/notify-done.ts" }
        ]
      }
    ]
  }
}
```

### Priority order for hook placement

1. Security-blocking hooks (`secret-guard`, `migration-guard`, lasso) → always `PreToolUse`
2. Quality-assurance hooks (`py-format`, `ts-check`) → `PostToolUse` (informational, non-blocking)
3. Notification hooks (`notify-done`, CCNotify) → `Stop` / `SubagentStop`
4. Prompt scanning (parry) → `UserPromptSubmit`

Do not put slow hooks in `PreToolUse` — they block every tool call and will make Claude feel sluggish. If a hook takes more than ~500ms, move it to `PostToolUse` or trigger it only on specific file types.

---

## Hook Script Directory

Suggested layout for this project:

```
.claude/
  hooks/
    py-format.ts          # Python black + ruff on write
    ts-check.ts           # tsc --noEmit on frontend TS writes
    secret-guard.ts       # Block hardcoded secrets in writes
    migration-guard.ts    # Block destructive Alembic/SQL commands
    notify-done.ts        # Windows toast on SubagentStop
    ccnotify.ps1          # BurntToast notification helper
  lasso-policy.yaml       # lasso security policy rules
  hooks-guide.md          # This file
  commands/
    feature-ship.md
    ai-product-sprint.md
    sync-check.md
    debugging.md
    tdd.md
  settings.json           # Shared config (MCP servers, no secrets)
  settings.local.json     # Machine-local config (hooks, permissions)
```

Create the `hooks/` directory when you are ready to activate a hook:

```bash
mkdir -p C:/Users/Andrew/DEVELLO/maptelli/.claude/hooks
```
