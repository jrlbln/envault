#!/usr/bin/env node

import { Command } from "commander";
import { randomUUID } from "node:crypto";
import { constants as fsConstants } from "node:fs";
import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import {
  type AuthSession,
  type EnvaultConfig,
  type LinkedProject,
  type RepoConfig,
  type VaultEnvironment,
  type VaultProject,
  type VaultSnapshot,
  countEnvValues,
  createEmptyConfig,
  createEmptyVault,
  formatEnvFile,
  parseEnvFile,
} from "@bln/envault-shared";

const cliVersion = "0.1.0";
const envaultDir = path.join(homedir(), ".envault");
const configPath = path.join(envaultDir, "config.json");
const authPath = path.join(envaultDir, "auth.json");
const vaultPath = path.join(envaultDir, "mock-vault.json");
const repoConfigName = ".envault.json";

const program = new Command();

program.name("envault").description("A versioned .env vault for developers and teams.").version(cliVersion);

program
  .command("login")
  .description("Create a local mock enVault CLI session.")
  .option("--email <email>", "Email to store in the mock session.", "developer@example.com")
  .action(async (options: { email: string }) => {
    const session: AuthSession = {
      token: `mock_${randomUUID()}`,
      userId: `user_${slugify(options.email)}`,
      email: options.email,
      createdAt: new Date().toISOString(),
    };

    await writeJson(authPath, session);
    console.log(`Logged in as ${session.email}.`);
  });

program
  .command("logout")
  .description("Remove the local enVault CLI session.")
  .action(async () => {
    await rm(authPath, { force: true });
    console.log("Logged out.");
  });

program
  .command("whoami")
  .description("Show the current enVault CLI session.")
  .action(async () => {
    const session = await readJson<AuthSession | null>(authPath, null);

    if (!session) {
      printLoggedOut();
      process.exitCode = 1;
      return;
    }

    console.log(`Logged in as ${session.email}.`);
  });

const project = program.command("project").description("Manage linked enVault projects.");

project
  .command("add")
  .argument("<project>", "Project name to link.")
  .description("Add or link a project in the local global enVault config.")
  .action(async (projectName: string) => {
    await requireAuth();

    const config = await loadConfig();
    const projectId = config.projects[projectName]?.projectId ?? `project_${slugify(projectName)}`;
    const linkedProject: LinkedProject = {
      projectId,
      defaultEnv: "dev",
      defaultFile: ".env",
    };

    config.projects[projectName] = linkedProject;
    await writeJson(configPath, config);
    await ensureVaultProject(projectName, projectId);

    console.log(`Linked project: ${projectName}`);
  });

project
  .command("use")
  .argument("<project>", "Project name to make active.")
  .description("Switch the active global enVault project.")
  .action(async (projectName: string) => {
    await requireAuth();

    const config = await loadConfig();

    if (!config.projects[projectName]) {
      throw new CliError(`Project "${projectName}" is not linked.\n\nRun:\n  envault project add ${projectName}`);
    }

    config.activeProject = projectName;
    await writeJson(configPath, config);
    console.log(`Now using project: ${projectName}`);
  });

project
  .command("list")
  .description("List linked enVault projects.")
  .action(async () => {
    await requireAuth();

    const config = await loadConfig();
    const names = Object.keys(config.projects);

    if (names.length === 0) {
      console.log("No projects linked.\n\nRun:\n  envault project add <project>");
      return;
    }

    console.log("Projects:\n");
    for (const name of names) {
      const marker = config.activeProject === name ? "*" : " ";
      console.log(`${marker} ${name}`);
    }
    console.log("\n* = active project");
  });

project
  .command("current")
  .description("Show the active enVault project.")
  .action(async () => {
    await requireAuth();

    const repoConfig = await findRepoConfig(process.cwd());

    if (repoConfig) {
      console.log(`Current repo project: ${repoConfig.config.project}`);
      console.log(`Default environment: ${repoConfig.config.defaultEnv}`);
      console.log(`Default file: ${repoConfig.config.defaultFile}`);
      printFileMappings(repoConfig.config.files);
      console.log(`Source: ${path.relative(process.cwd(), repoConfig.path) || repoConfigName}`);
      return;
    }

    const config = await loadConfig();

    if (!config.activeProject) {
      throw new CliError("No active project.\n\nRun:\n  envault init\n  envault project use <project>");
    }

    const activeProject = config.projects[config.activeProject];
    console.log(`Active global project: ${config.activeProject}`);
    console.log(`Default environment: ${activeProject.defaultEnv}`);
    console.log(`Default file: ${activeProject.defaultFile}`);
    console.log("Source: ~/.envault/config.json");
  });

program
  .command("init")
  .description("Link the current repo to an enVault project.")
  .option("--project <project>", "Project name to write into .envault.json.")
  .option("--default-env <environment>", "Default environment tag for the default env file.")
  .option("--file <file>", "Default env file.", ".env")
  .option("--map <environment=file>", "Map an environment to a file. Repeat for multiple environments.", collectOption, [])
  .option("--yes", "Overwrite .envault.json without prompting.")
  .action(async (options: { project?: string; defaultEnv?: string; file: string; map: string[]; yes?: boolean }) => {
    await requireAuth();

    const config = await loadConfig();
    const projectName = options.project ?? config.activeProject;
    const defaultEnv =
      options.defaultEnv ??
      (options.yes ? "dev" : await prompt(`Which environment tag should ${options.file} use?`, "dev"));
    const fileMappings = parseFileMappings(options.map);
    fileMappings[defaultEnv] ??= options.file;

    if (!projectName) {
      throw new CliError("No project selected.\n\nRun:\n  envault project add <project>\n  envault project use <project>");
    }

    const linkedProject = config.projects[projectName] ?? {
      projectId: `project_${slugify(projectName)}`,
      defaultEnv,
      defaultFile: options.file,
    };

    config.projects[projectName] = linkedProject;
    config.activeProject = projectName;
    await writeJson(configPath, config);
    await ensureVaultProject(projectName, linkedProject.projectId);

    const repoPath = path.join(process.cwd(), repoConfigName);

    if ((await fileExists(repoPath)) && !options.yes) {
      const overwrite = await confirm(`${repoConfigName} already exists. Overwrite?`);
      if (!overwrite) {
        console.log("Init cancelled.");
        return;
      }
    }

    const repoConfig: RepoConfig = {
      project: projectName,
      projectId: linkedProject.projectId,
      defaultEnv,
      defaultFile: options.file,
      files: fileMappings,
    };

    await writeJson(repoPath, repoConfig);
    console.log(`Linked this repo to project: ${projectName}`);
    console.log(`Created ${repoConfigName}`);
    printFileMappings(fileMappings);
  });

program
  .command("push")
  .argument("<environment>", "Environment to save, such as dev, staging, or prod.")
  .description("Read a local .env file and save it to the mock enVault vault.")
  .option("--file <file>", "Input .env file.")
  .action(async (environment: string, options: { file?: string }) => {
    await requireAuth();

    const resolved = await resolveProject();
    const inputFile = options.file ?? getEnvFile(resolved, environment);
    const envPath = path.resolve(process.cwd(), inputFile);
    const content = await readFile(envPath, "utf8").catch((error: unknown) => {
      if (isNodeError(error) && error.code === "ENOENT") {
        throw new CliError(`Env file not found: ${inputFile}`);
      }
      throw error;
    });
    const parsed = parseEnvFile(content);

    if (parsed.keys.length === 0) {
      throw new CliError(`No environment variables found in ${inputFile}.`);
    }

    const vault = await loadVault();
    const vaultProject = getOrCreateVaultProject(vault, resolved.project, resolved.projectId);
    const vaultEnvironment = getOrCreateVaultEnvironment(vaultProject, environment);

    vaultEnvironment.values = parsed.values;
    vaultEnvironment.version += 1;
    vaultEnvironment.updatedAt = new Date().toISOString();

    await writeJson(vaultPath, vault);
    console.log(`Saved ${countEnvValues(parsed.values)} variables to ${resolved.project} / ${environment}.`);
    console.log(`Version: ${vaultEnvironment.version}`);
  });

program
  .command("pull")
  .argument("<environment>", "Environment to restore, such as dev, staging, or prod.")
  .description("Restore an environment from the mock enVault vault into a local .env file.")
  .option("--out <file>", "Output .env file.")
  .option("--force", "Overwrite the output file without prompting.")
  .action(async (environment: string, options: { out?: string; force?: boolean }) => {
    await requireAuth();

    const resolved = await resolveProject();
    const outputFile = options.out ?? getEnvFile(resolved, environment);
    const outputPath = path.resolve(process.cwd(), outputFile);
    const vault = await loadVault();
    const vaultProject = vault.projects[resolved.projectId];
    const vaultEnvironment = vaultProject?.environments[environment];

    if (!vaultEnvironment) {
      throw new CliError(`No saved values found for ${resolved.project} / ${environment}.\n\nRun:\n  envault push ${environment}`);
    }

    if ((await fileExists(outputPath)) && !options.force) {
      const overwrite = await confirm(`${outputFile} already exists. Overwrite?`);
      if (!overwrite) {
        console.log("Pull cancelled.");
        return;
      }
    }

    await writeFile(outputPath, formatEnvFile(vaultEnvironment.values), "utf8");
    console.log(`Restored ${countEnvValues(vaultEnvironment.values)} variables into ${outputFile}.`);
  });

program.exitOverride();

program.parseAsync(process.argv).catch((error: unknown) => {
  if (error instanceof CliError) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  if (isCommanderHelpExit(error)) {
    process.exitCode = error.exitCode;
    return;
  }

  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

class CliError extends Error {}

type ResolvedProject = RepoConfig & {
  source: "repo" | "global";
};

async function requireAuth(): Promise<AuthSession> {
  const session = await readJson<AuthSession | null>(authPath, null);

  if (!session) {
    throw new CliError("You are not logged in.\n\nRun:\n  envault login");
  }

  return session;
}

function printLoggedOut(): void {
  console.log("You are not logged in.\n\nRun:\n  envault login");
}

async function resolveProject(): Promise<ResolvedProject> {
  const repoConfig = await findRepoConfig(process.cwd());

  if (repoConfig) {
    return {
      ...repoConfig.config,
      source: "repo",
    };
  }

  const config = await loadConfig();

  if (!config.activeProject) {
    throw new CliError("No active project.\n\nRun:\n  envault init\n  envault project use <project>");
  }

  const linkedProject = config.projects[config.activeProject];

  if (!linkedProject) {
    throw new CliError(`Active project "${config.activeProject}" is not linked.\n\nRun:\n  envault project add ${config.activeProject}`);
  }

  return {
    project: config.activeProject,
    projectId: linkedProject.projectId,
    defaultEnv: linkedProject.defaultEnv,
    defaultFile: linkedProject.defaultFile,
    source: "global",
  };
}

async function findRepoConfig(startDir: string): Promise<{ path: string; config: RepoConfig } | null> {
  let currentDir = startDir;

  while (true) {
    const candidate = path.join(currentDir, repoConfigName);

    if (await fileExists(candidate)) {
      return {
        path: candidate,
        config: await readJson<RepoConfig>(candidate, {
          project: "",
          projectId: "",
          defaultEnv: "dev",
          defaultFile: ".env",
          files: {
            dev: ".env",
          },
        }),
      };
    }

    const parent = path.dirname(currentDir);

    if (parent === currentDir) {
      return null;
    }

    currentDir = parent;
  }
}

function getEnvFile(project: RepoConfig, environment: string): string {
  return project.files?.[environment] ?? project.defaultFile;
}

function collectOption(value: string, previous: string[]): string[] {
  return [...previous, value];
}

function parseFileMappings(entries: string[]): Record<string, string> {
  const mappings: Record<string, string> = {};

  for (const entry of entries) {
    const separatorIndex = entry.indexOf("=");

    if (separatorIndex <= 0 || separatorIndex === entry.length - 1) {
      throw new CliError(`Invalid file mapping "${entry}". Use environment=file, for example dev=.env.dev.`);
    }

    const environment = entry.slice(0, separatorIndex).trim();
    const file = entry.slice(separatorIndex + 1).trim();

    if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(environment)) {
      throw new CliError(`Invalid environment name "${environment}" in mapping "${entry}".`);
    }

    mappings[environment] = file;
  }

  return mappings;
}

async function loadConfig(): Promise<EnvaultConfig> {
  return readJson(configPath, createEmptyConfig());
}

async function loadVault(): Promise<VaultSnapshot> {
  return readJson(vaultPath, createEmptyVault());
}

async function ensureVaultProject(name: string, projectId: string): Promise<void> {
  const vault = await loadVault();
  getOrCreateVaultProject(vault, name, projectId);
  await writeJson(vaultPath, vault);
}

function getOrCreateVaultProject(vault: VaultSnapshot, name: string, projectId: string): VaultProject {
  vault.projects[projectId] ??= {
    projectId,
    name,
    environments: {},
  };

  return vault.projects[projectId];
}

function getOrCreateVaultEnvironment(project: VaultProject, name: string): VaultEnvironment {
  project.environments[name] ??= {
    name,
    version: 0,
    values: {},
    updatedAt: new Date().toISOString(),
  };

  return project.environments[name];
}

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const content = await readFile(filePath, "utf8");
    return JSON.parse(content) as T;
  } catch (error: unknown) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return fallback;
    }

    throw error;
  }
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function confirm(question: string): Promise<boolean> {
  if (!input.isTTY) {
    return false;
  }

  const rl = createInterface({ input, output });

  try {
    const answer = await rl.question(`${question} [y/N] `);
    return ["y", "yes"].includes(answer.trim().toLowerCase());
  } finally {
    rl.close();
  }
}

async function prompt(question: string, defaultValue: string): Promise<string> {
  if (!input.isTTY) {
    return defaultValue;
  }

  const rl = createInterface({ input, output });

  try {
    const answer = await rl.question(`${question} [${defaultValue}] `);
    return answer.trim() || defaultValue;
  } finally {
    rl.close();
  }
}

function printFileMappings(files?: Record<string, string>): void {
  if (!files || Object.keys(files).length === 0) {
    return;
  }

  console.log("Environment files:");

  for (const [environment, file] of Object.entries(files)) {
    console.log(`  ${environment}: ${file}`);
  }
}

function slugify(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "project";
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

function isCommanderHelpExit(error: unknown): error is { code: string; exitCode: number } {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "exitCode" in error &&
    String((error as { code: unknown }).code).startsWith("commander.")
  );
}
