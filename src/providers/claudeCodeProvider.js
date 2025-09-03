const { mkdtempSync, readFileSync, rmSync, existsSync } = require('fs');
const { tmpdir } = require('os');
const { join } = require('path');
const { spawnSync } = require('child_process');

function sh(cmd, args, cwd) {
  const result = spawnSync(cmd, args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`[${cmd}] ${result.stderr || result.stdout}`);
  }
  return result.stdout.trim();
}

function gitWorktreeFrom(repoPath, ref) {
  const work = mkdtempSync(join(tmpdir(), 'claude-code-eval-'));
  // Create temp worktree at ref (or HEAD)
  sh('git', ['worktree', 'add', '--detach', work, ref || 'HEAD'], repoPath);
  return work;
}

function listChanges(cwd) {
  // Modified files
  const modifiedOut = sh('git', ['diff', '--name-only', '--diff-filter=M'], cwd);
  const modified = modifiedOut ? modifiedOut.split('\n').filter(Boolean) : [];
  
  // Created (untracked) files
  let created = [];
  try {
    const untracked = sh('git', ['ls-files', '--others', '--exclude-standard'], cwd);
    if (untracked) created = untracked.split('\n').filter(Boolean);
  } catch (e) {
    // Ignore errors - might be no untracked files
  }
  
  return { modified, created };
}

function readExpectedFiles(cwd, paths) {
  const out = {};
  (paths || []).forEach(p => {
    const abs = join(cwd, p);
    out[p] = existsSync(abs) ? readFileSync(abs, 'utf8') : null;
  });
  return out;
}

class ClaudeCodeProvider {
  constructor(options = {}) {
    this.providerId = options.id || 'claude-code-headless';
    this.config = options.config || {};
  }

  id() {
    return this.providerId;
  }

  async callApi(prompt, context) {
    const vars = context?.vars || {};
    const repoPath = vars.repoPath || process.cwd();
    const gitRef = vars.gitRef || null;

    // Get command info from test variables
    const command = vars.command;
    const args = vars.args || [];
    const subAgent = vars.subAgent;
    
    // Build the actual prompt based on command type
    let actualPrompt = prompt;
    if (command) {
      actualPrompt = `Execute the slash command: ${command}`;
      if (args.length > 0) {
        actualPrompt += ` with arguments: ${args.join(' ')}`;
      }
      if (vars.files && vars.files.length > 0) {
        actualPrompt += `\nFiles to process: ${vars.files.join(', ')}`;
      }
    } else if (subAgent) {
      actualPrompt = `Use the ${subAgent} sub-agent: ${prompt}`;
    }

    // Conservative default: only let Claude read & edit files (no git pushes)
    const allowedTools = this.config.allowedTools || [
      'Read', 'Write', 'Edit', 'Grep', 'Glob', 'LS'
    ];
    const model = this.config.model || process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';
    const maxTurns = `${this.config.maxTurns ?? 3}`;
    const permission = this.config.permissionMode || 'plan';
    const appendSys = vars.appendSystemPrompt || this.config.appendSystemPrompt || '';

    // Create isolated worktree at ref
    const worktree = gitWorktreeFrom(repoPath, gitRef);

    try {
      // Run Claude in headless mode, JSON out
      const cmdArgs = [
        '-p', actualPrompt,
        '--output-format', 'json',
        '--max-turns', maxTurns,
        '--model', model,
        '--permission-mode', permission,
      ];
      
      allowedTools.forEach(t => cmdArgs.push('--allowedTools', t));
      if (appendSys) cmdArgs.push('--append-system-prompt', appendSys);

      const run = spawnSync('claude', cmdArgs, { cwd: worktree, encoding: 'utf8' });

      if (run.status !== 0) {
        return {
          output: run.stdout || '',
          error: run.stderr || 'Claude CLI returned non-zero exit code',
          metadata: { 
            worktree, 
            gitRef, 
            command,
            subAgent,
            args: cmdArgs, 
            stdout: run.stdout, 
            stderr: run.stderr 
          },
        };
      }

      // Gather file changes
      const diff = listChanges(worktree);
      const expectedList = [
        ...(vars.expectedCreated || []),
        ...(vars.expectedModified || []),
        ...Object.keys(vars.expectedContains || {})
      ];
      const fileContents = readExpectedFiles(worktree, [...new Set(expectedList)]);

      // Best-effort: extract some text from JSON output
      let textOut = run.stdout.trim();
      try {
        const parsed = JSON.parse(run.stdout);
        // If parsed is array of messages, flatten any text fields
        if (Array.isArray(parsed)) {
          textOut = parsed.map(msg => msg.content || msg.text || JSON.stringify(msg)).join('\n');
        } else {
          textOut = parsed.content || parsed.text || JSON.stringify(parsed);
        }
      } catch {
        // Keep raw text if JSON parsing fails
      }

      return {
        output: textOut,
        metadata: {
          worktree,
          gitRef,
          command,
          subAgent,
          args: cmdArgs,
          changed: diff,
          fileContents,
        },
      };
    } finally {
      // Clean up temp worktree
      try {
        sh('git', ['worktree', 'remove', '--force', worktree], repoPath);
      } catch {
        try {
          rmSync(worktree, { recursive: true, force: true });
        } catch {}
      }
    }
  }
}

module.exports = ClaudeCodeProvider;