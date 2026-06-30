export type EnvaultConfig = {
  activeProject?: string;
  projects: Record<string, LinkedProject>;
};

export type LinkedProject = {
  projectId: string;
  defaultEnv: string;
  defaultFile: string;
};

export type RepoConfig = {
  project: string;
  projectId: string;
  defaultEnv: string;
  defaultFile: string;
  files?: Record<string, string>;
};

export type AuthSession = {
  token: string;
  userId: string;
  email: string;
  createdAt: string;
};

export type VaultProject = {
  projectId: string;
  name: string;
  environments: Record<string, VaultEnvironment>;
};

export type VaultEnvironment = {
  name: string;
  version: number;
  values: Record<string, string>;
  updatedAt: string;
};

export type VaultSnapshot = {
  projects: Record<string, VaultProject>;
};

export type ParsedEnvFile = {
  values: Record<string, string>;
  keys: string[];
};

const envNamePattern = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function createEmptyConfig(): EnvaultConfig {
  return {
    projects: {},
  };
}

export function createEmptyVault(): VaultSnapshot {
  return {
    projects: {},
  };
}

export function parseEnvFile(content: string): ParsedEnvFile {
  const values: Record<string, string> = {};
  const keys: string[] = [];

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();

    if (!line || line.startsWith("#")) {
      continue;
    }

    const normalizedLine = line.startsWith("export ") ? line.slice(7).trimStart() : line;
    const equalsIndex = normalizedLine.indexOf("=");

    if (equalsIndex <= 0) {
      continue;
    }

    const key = normalizedLine.slice(0, equalsIndex).trim();

    if (!envNamePattern.test(key)) {
      continue;
    }

    const value = parseEnvValue(normalizedLine.slice(equalsIndex + 1));

    if (!(key in values)) {
      keys.push(key);
    }

    values[key] = value;
  }

  return { values, keys };
}

export function formatEnvFile(values: Record<string, string>): string {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${formatEnvValue(value)}`);
  return `${lines.join("\n")}\n`;
}

export function countEnvValues(values: Record<string, string>): number {
  return Object.keys(values).length;
}

function parseEnvValue(rawValue: string): string {
  const value = rawValue.trim();

  if (value.startsWith('"') && value.endsWith('"')) {
    return unescapeDoubleQuoted(value.slice(1, -1));
  }

  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1);
  }

  return stripInlineComment(value);
}

function stripInlineComment(value: string): string {
  const hashIndex = value.indexOf(" #");

  if (hashIndex === -1) {
    return value;
  }

  return value.slice(0, hashIndex).trimEnd();
}

function unescapeDoubleQuoted(value: string): string {
  return value.replace(/\\([nrt"\\])/g, (_, escaped: string) => {
    switch (escaped) {
      case "n":
        return "\n";
      case "r":
        return "\r";
      case "t":
        return "\t";
      case '"':
        return '"';
      case "\\":
        return "\\";
      default:
        return escaped;
    }
  });
}

function formatEnvValue(value: string): string {
  if (value === "" || /[\s#"']/.test(value)) {
    return JSON.stringify(value);
  }

  return value;
}
