const fs = require('fs-extra');
const path = require('path');
const glob = require('glob');

// Common locations where Claude Code slash commands might be defined
const SLASH_COMMAND_LOCATIONS = [
  '.claude/commands/**/*.json',
  '.claude/commands/**/*.yaml',
  '.claude/commands/**/*.yml',
  'claude-commands/**/*.json',
  'claude-commands/**/*.yaml', 
  'claude-commands/**/*.yml',
  '.config/claude/commands/**/*.json',
  '.config/claude/commands/**/*.yaml',
  '.config/claude/commands/**/*.yml'
];

// Common locations for sub-agent configurations
const SUB_AGENT_LOCATIONS = [
  '.claude/agents/**/*.json',
  '.claude/agents/**/*.yaml',
  '.claude/agents/**/*.yml',
  'claude-agents/**/*.json',
  'claude-agents/**/*.yaml',
  'claude-agents/**/*.yml',
  '.config/claude/agents/**/*.json',
  '.config/claude/agents/**/*.yaml',
  '.config/claude/agents/**/*.yml'
];

async function discoverSlashCommands(repoPath = process.cwd()) {
  const commands = [];
  
  for (const pattern of SLASH_COMMAND_LOCATIONS) {
    try {
      const files = await glob(pattern, { cwd: repoPath });
      
      for (const file of files) {
        try {
          const filePath = path.join(repoPath, file);
          const content = await fs.readFile(filePath, 'utf8');
          
          let config;
          if (file.endsWith('.json')) {
            config = JSON.parse(content);
          } else if (file.endsWith('.yaml') || file.endsWith('.yml')) {
            const YAML = require('yaml');
            config = YAML.parse(content);
          }
          
          // Extract command info
          if (config && (config.command || config.name)) {
            commands.push({
              name: config.command || config.name,
              description: config.description || '',
              file: file,
              type: 'slash-command',
              config: config
            });
          }
        } catch (e) {
          // Skip files that can't be parsed
          console.warn(`Warning: Could not parse command file ${file}: ${e.message}`);
        }
      }
    } catch (e) {
      // Skip patterns that don't match anything
    }
  }
  
  return commands;
}

async function discoverSubAgents(repoPath = process.cwd()) {
  const agents = [];
  
  for (const pattern of SUB_AGENT_LOCATIONS) {
    try {
      const files = await glob(pattern, { cwd: repoPath });
      
      for (const file of files) {
        try {
          const filePath = path.join(repoPath, file);
          const content = await fs.readFile(filePath, 'utf8');
          
          let config;
          if (file.endsWith('.json')) {
            config = JSON.parse(content);
          } else if (file.endsWith('.yaml') || file.endsWith('.yml')) {
            const YAML = require('yaml');
            config = YAML.parse(content);
          }
          
          // Extract agent info
          if (config && (config.agent || config.name || config.type)) {
            agents.push({
              name: config.agent || config.name || path.basename(file, path.extname(file)),
              description: config.description || '',
              type: config.type || 'sub-agent',
              file: file,
              config: config
            });
          }
        } catch (e) {
          // Skip files that can't be parsed
          console.warn(`Warning: Could not parse agent file ${file}: ${e.message}`);
        }
      }
    } catch (e) {
      // Skip patterns that don't match anything
    }
  }
  
  return agents;
}

async function discoverCommands(repoPath = process.cwd()) {
  const [slashCommands, subAgents] = await Promise.all([
    discoverSlashCommands(repoPath),
    discoverSubAgents(repoPath)
  ]);
  
  return {
    slashCommands,
    subAgents,
    all: [...slashCommands, ...subAgents]
  };
}

function filterCommandsByNames(commands, nameFilters) {
  if (!nameFilters || nameFilters.length === 0) {
    return commands;
  }
  
  const filters = nameFilters.map(f => f.toLowerCase().trim());
  
  return commands.filter(cmd => {
    const cmdName = cmd.name.toLowerCase();
    return filters.some(filter => 
      cmdName === filter || 
      cmdName === filter.replace(/^\//, '') || // Handle with/without slash prefix
      cmdName.includes(filter)
    );
  });
}

module.exports = {
  discoverSlashCommands,
  discoverSubAgents,
  discoverCommands,
  filterCommandsByNames
};