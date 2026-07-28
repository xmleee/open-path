"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const child_process = __importStar(require("node:child_process"));
const node_util_1 = require("node:util");
const vscode = __importStar(require("vscode"));
const commands_1 = require("./commands");
const markdownHeadings_1 = require("./markdownHeadings");
const targetResolution_1 = require("./targetResolution");
const SHELL_ENVIRONMENT_TIMEOUT_MS = 10000;
const SHELL_ENVIRONMENT_MAX_BUFFER = 8 * 1024 * 1024;
const SHELL_UNSET_VALUE = "__OPEN_TARGET_UNSET__";
const shellEnvironmentPromises = new Map();
function getActiveLinkContext() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        return undefined;
    }
    return {
        languageId: editor.document.languageId,
        documentPath: editor.document.uri.fsPath,
        lineText: editor.document.lineAt(editor.selection.active.line).text,
        cursorCharacter: editor.selection.active.character,
    };
}
function getWorkspacePath(documentPath) {
    return vscode.workspace.getWorkspaceFolder(vscode.Uri.file(documentPath))?.uri.fsPath;
}
function getTerminalEnvironmentPlatformKey() {
    if (process.platform === "win32") {
        return "windows";
    }
    if (process.platform === "darwin") {
        return "osx";
    }
    return "linux";
}
function parseEnvironmentOutput(output) {
    const environment = {};
    for (const line of output.split(/\r?\n/)) {
        const separatorIndex = line.indexOf("=");
        if (separatorIndex <= 0) {
            continue;
        }
        environment[line.slice(0, separatorIndex)] = line.slice(separatorIndex + 1);
    }
    return environment;
}
function normalizeShellArgs(args) {
    if (Array.isArray(args)) {
        return args.filter((arg) => typeof arg === "string");
    }
    return typeof args === "string" ? [args] : [];
}
function normalizeShellPath(shellPath) {
    if (Array.isArray(shellPath)) {
        return shellPath.find((candidate) => typeof candidate === "string" && candidate.length > 0);
    }
    return typeof shellPath === "string" && shellPath.length > 0 ? shellPath : undefined;
}
function getShellName(shell) {
    return shell.split(/[\\/]/).pop()?.replace(/\.exe$/i, "").toLowerCase() ?? "";
}
function getUnixShell() {
    return vscode.env.shell || process.env.SHELL || (process.platform === "darwin" ? "/bin/zsh" : "/bin/bash");
}
function getShellCommandFromProfileSource(source) {
    if (typeof source !== "string") {
        return undefined;
    }
    const normalizedSource = source.toLowerCase();
    if (normalizedSource.includes("powershell")) {
        return "powershell.exe";
    }
    if (normalizedSource.includes("pwsh")) {
        return "pwsh.exe";
    }
    if (normalizedSource.includes("command prompt") || normalizedSource === "cmd") {
        return process.env.ComSpec ?? "cmd.exe";
    }
    if (normalizedSource.includes("git bash") || normalizedSource.includes("bash")) {
        return "bash.exe";
    }
    return undefined;
}
function getShellCommandFromProfileName(profileName) {
    if (typeof profileName !== "string") {
        return undefined;
    }
    const normalizedName = profileName.toLowerCase();
    if (normalizedName.includes("powershell")) {
        return "powershell.exe";
    }
    if (normalizedName.includes("pwsh")) {
        return "pwsh.exe";
    }
    if (normalizedName.includes("cmd") || normalizedName.includes("command prompt")) {
        return process.env.ComSpec ?? "cmd.exe";
    }
    if (normalizedName.includes("tcsh")) {
        return "tcsh";
    }
    if (normalizedName.includes("csh")) {
        return "csh";
    }
    if (normalizedName.includes("fish")) {
        return "fish";
    }
    if (normalizedName.includes("zsh")) {
        return "zsh";
    }
    if (normalizedName.includes("bash")) {
        return "bash";
    }
    return undefined;
}
function getActiveTerminalShellConfiguration() {
    const activeTerminal = vscode.window.activeTerminal;
    if (!activeTerminal) {
        return undefined;
    }
    const options = activeTerminal.creationOptions;
    const shellPath = (options && typeof options === "object"
        ? normalizeShellPath(options.shellPath)
        : undefined) ?? getShellCommandFromProfileName(activeTerminal.name);
    if (!shellPath) {
        return undefined;
    }
    return {
        command: shellPath,
        profileArgs: options && typeof options === "object" ? normalizeShellArgs(options.shellArgs) : [],
        source: `activeTerminal:${activeTerminal.name}`,
    };
}
function getConfiguredTerminalShell(documentUri) {
    const activeTerminalShell = getActiveTerminalShellConfiguration();
    if (activeTerminalShell) {
        return activeTerminalShell;
    }
    const platformKey = getTerminalEnvironmentPlatformKey();
    const configuration = vscode.workspace.getConfiguration("terminal.integrated", documentUri);
    const defaultProfile = configuration.get(`defaultProfile.${platformKey}`);
    const profiles = configuration.get(`profiles.${platformKey}`, {});
    if (defaultProfile &&
        profiles &&
        typeof profiles === "object" &&
        Object.prototype.hasOwnProperty.call(profiles, defaultProfile)) {
        const profile = profiles[defaultProfile];
        if (profile && typeof profile === "object") {
            const command = normalizeShellPath(profile.path) ??
                getShellCommandFromProfileSource(profile.source) ??
                getShellCommandFromProfileName(defaultProfile);
            if (command) {
                return {
                    command,
                    profileArgs: normalizeShellArgs(profile.args),
                    source: profile.source ?? defaultProfile,
                };
            }
        }
    }
    const legacyShell = configuration.get(`shell.${platformKey}`);
    if (typeof legacyShell === "string" && legacyShell.length > 0) {
        return {
            command: legacyShell,
            profileArgs: normalizeShellArgs(configuration.get(`shellArgs.${platformKey}`, [])),
            source: "terminal.integrated.shell",
        };
    }
    if (process.platform === "win32") {
        return {
            command: process.env.ComSpec ?? "cmd.exe",
            profileArgs: [],
            source: "ComSpec",
        };
    }
    return {
        command: getUnixShell(),
        profileArgs: [],
        source: "SHELL",
    };
}
function getShellKind(shellConfiguration) {
    const shellText = `${getShellName(shellConfiguration.command)} ${shellConfiguration.source ?? ""}`.toLowerCase();
    if (shellText.includes("powershell") || shellText.includes("pwsh")) {
        return "powershell";
    }
    if (shellText.includes("command prompt") || /\bcmd\b/.test(shellText)) {
        return "cmd";
    }
    if (shellText.includes("tcsh") || /\bcsh\b/.test(shellText)) {
        return "csh";
    }
    if (shellText.includes("fish")) {
        return "fish";
    }
    return "posix";
}
function getShellCacheKey(shellConfiguration) {
    return JSON.stringify({
        command: shellConfiguration.command,
        profileArgs: shellConfiguration.profileArgs,
        source: shellConfiguration.source,
    });
}
function createShellEnvironmentCommand(shellConfiguration) {
    const kind = getShellKind(shellConfiguration);
    if (kind === "cmd") {
        return { command: shellConfiguration.command, args: ["/d", "/s", "/c", "set"] };
    }
    if (kind === "powershell") {
        return {
            command: shellConfiguration.command,
            args: [
                "-NoLogo",
                "-NoProfile",
                "-Command",
                "Get-ChildItem Env: | ForEach-Object { Write-Output ($_.Name + '=' + $_.Value) }",
            ],
        };
    }
    if (kind === "csh") {
        return { command: shellConfiguration.command, args: [...shellConfiguration.profileArgs, "-i", "-c", "env"] };
    }
    if (kind === "fish") {
        return { command: shellConfiguration.command, args: [...shellConfiguration.profileArgs, "-lc", "env"] };
    }
    if (shellConfiguration.profileArgs.length > 0) {
        return { command: shellConfiguration.command, args: [...shellConfiguration.profileArgs, "-c", "env"] };
    }
    const shellName = getShellName(shellConfiguration.command);
    return {
        command: shellConfiguration.command,
        args: [shellName === "sh" ? "-lc" : "-lic", "env"],
    };
}
function readShellEnvironment(shellConfiguration) {
    const { command, args } = createShellEnvironmentCommand(shellConfiguration);
    return new Promise((resolve) => {
        child_process.execFile(command, args, {
            timeout: SHELL_ENVIRONMENT_TIMEOUT_MS,
            maxBuffer: SHELL_ENVIRONMENT_MAX_BUFFER,
            windowsHide: true,
        }, (error, stdout) => {
            if (error) {
                resolve({});
                return;
            }
            resolve(parseEnvironmentOutput(stdout));
        });
    });
}
function getShellEnvironment(documentUri) {
    const shellConfiguration = getConfiguredTerminalShell(documentUri);
    const cacheKey = getShellCacheKey(shellConfiguration);
    if (!shellEnvironmentPromises.has(cacheKey)) {
        shellEnvironmentPromises.set(cacheKey, readShellEnvironment(shellConfiguration));
    }
    return shellEnvironmentPromises.get(cacheKey);
}
function createShellVariableReadCommand(names, documentUri) {
    const shellConfiguration = getConfiguredTerminalShell(documentUri);
    const kind = getShellKind(shellConfiguration);
    if (kind === "cmd") {
        const command = names.map((name) => `if defined ${name} echo ${name}=!${name}!`).join(" & ");
        return { command: shellConfiguration.command, args: ["/d", "/s", "/v:on", "/c", command] };
    }
    if (kind === "powershell") {
        const command = names
            .map((name) => `$value = [Environment]::GetEnvironmentVariable('${name}'); if ($null -ne $value) { Write-Output ('${name}=' + $value) }`)
            .join("; ");
        return {
            command: shellConfiguration.command,
            args: ["-NoLogo", "-NoProfile", "-Command", command],
        };
    }
    if (kind === "csh") {
        const cshCommands = names
            .map((name) => `if ($?${name}) then\n  echo ${name}="$${name}"\nendif`)
            .join("\n");
        return { command: shellConfiguration.command, args: [...shellConfiguration.profileArgs, "-i", "-c", cshCommands] };
    }
    if (kind === "fish") {
        const fishCommands = names
            .map((name) => `set -q ${name}; and printf '%s\\n' "${name}=$${name}"`)
            .join("; ");
        return { command: shellConfiguration.command, args: [...shellConfiguration.profileArgs, "-lc", fishCommands] };
    }
    const printfArguments = names.map((name) => `"${name}=\${${name}-${SHELL_UNSET_VALUE}}"`).join(" ");
    if (shellConfiguration.profileArgs.length > 0) {
        return { command: shellConfiguration.command, args: [...shellConfiguration.profileArgs, "-c", `printf '%s\\n' ${printfArguments}`] };
    }
    const shellName = getShellName(shellConfiguration.command);
    return {
        command: shellConfiguration.command,
        args: [shellName === "sh" ? "-lc" : "-lic", `printf '%s\\n' ${printfArguments}`],
    };
}
function readShellVariableValues(names, documentUri) {
    const safeNames = names.filter((name) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(name));
    if (safeNames.length === 0) {
        return Promise.resolve({});
    }
    const { command, args } = createShellVariableReadCommand(safeNames, documentUri);
    return new Promise((resolve) => {
        child_process.execFile(command, args, {
            timeout: SHELL_ENVIRONMENT_TIMEOUT_MS,
            maxBuffer: SHELL_ENVIRONMENT_MAX_BUFFER,
            windowsHide: true,
        }, (error, stdout) => {
            if (error) {
                resolve({});
                return;
            }
            const values = parseEnvironmentOutput(stdout);
            const shellKind = getShellKind(getConfiguredTerminalShell(documentUri));
            if (shellKind === "cmd") {
                for (const name of safeNames) {
                    if (values[name] === `!${name}!`) {
                        delete values[name];
                    }
                }
            }
            else if (shellKind !== "powershell" && shellKind !== "csh" && shellKind !== "fish") {
                for (const name of safeNames) {
                    if (values[name] === SHELL_UNSET_VALUE) {
                        delete values[name];
                    }
                }
            }
            resolve(values);
        });
    });
}
function resolveSettingVariables(value, environment, documentPath) {
    const workspacePath = getWorkspacePath(documentPath);
    return value
        .replace(/\$\{env:([^}]+)\}/g, (match, name) => {
        const envValue = environment[name];
        return typeof envValue === "string" ? envValue : match;
    })
        .replace(/\$\{workspaceFolder\}/g, workspacePath ?? "");
}
function applyEnvironmentOverrides(environment, overrides, documentPath) {
    for (const [name, value] of Object.entries(overrides)) {
        if (value === null) {
            delete environment[name];
            continue;
        }
        if (typeof value === "string") {
            environment[name] = resolveSettingVariables(value, environment, documentPath);
        }
    }
}
function getTerminalConfigurationEnvironment(documentUri) {
    const platformKey = getTerminalEnvironmentPlatformKey();
    const configuration = vscode.workspace.getConfiguration("terminal.integrated", documentUri);
    const environment = configuration.get(`env.${platformKey}`, {});
    return environment && typeof environment === "object" ? environment : {};
}
async function getTargetResolutionOptions(documentPath) {
    const documentUri = vscode.Uri.file(documentPath);
    const configuration = vscode.workspace.getConfiguration("open-path", documentUri);
    const resolveEnvironmentVariables = configuration.get("resolveEnvironmentVariables", false);
    const environment = { ...process.env };
    if (resolveEnvironmentVariables) {
        Object.assign(environment, await getShellEnvironment(documentUri));
        applyEnvironmentOverrides(environment, getTerminalConfigurationEnvironment(documentUri), documentPath);
    }
    return {
        workspacePath: getWorkspacePath(documentPath),
        resolveEnvironmentVariables,
        environmentVariableFormat: configuration.get("environmentVariableFormat", "dollar"),
        inferEnvironmentVariablesFromPaths: configuration.get("inferEnvironmentVariablesFromPaths", true),
        environment,
    };
}
async function resolveTargetUri(target, documentPath, targetOptions) {
    if ((0, targetResolution_1.isUriTarget)(target)) {
        return vscode.Uri.parse(target);
    }
    return vscode.Uri.file((0, targetResolution_1.resolveLocalTargetPath)(target, documentPath, {
        ...(targetOptions ?? (await getTargetResolutionOptions(documentPath))),
    }));
}
const textDecoder = new node_util_1.TextDecoder();
function createSelection(line, character) {
    const selection = new vscode.Range(line, character, line, character);
    return { selection };
}
async function createHeadingSelection(targetUri, fragment) {
    if (targetUri.scheme !== "file") {
        return undefined;
    }
    try {
        const fileContents = await vscode.workspace.fs.readFile(targetUri);
        const headingLocation = (0, markdownHeadings_1.findMarkdownHeadingLocation)(textDecoder.decode(fileContents), fragment);
        if (!headingLocation) {
            return undefined;
        }
        return createSelection(headingLocation.line, headingLocation.character);
    }
    catch {
        return undefined;
    }
}
async function createOpenOptions(target, targetUri) {
    if ((0, targetResolution_1.isUriTarget)(target)) {
        return undefined;
    }
    const location = (0, targetResolution_1.parseLocalTargetLocation)(target);
    if (!location.line) {
        if (!location.fragment) {
            return undefined;
        }
        return createHeadingSelection(targetUri, location.fragment);
    }
    const line = Math.max(location.line - 1, 0);
    const character = Math.max((location.column ?? 1) - 1, 0);
    return createSelection(line, character);
}
async function isDirectoryUri(targetUri) {
    if (targetUri.scheme !== "file") {
        return false;
    }
    try {
        const stat = await vscode.workspace.fs.stat(targetUri);
        return (stat.type & vscode.FileType.Directory) !== 0;
    }
    catch {
        return false;
    }
}
function createHost() {
    return {
        getActiveLinkContext,
        async openPath(target, documentPath) {
            const targetOptions = await getTargetResolutionOptions(documentPath);
            let targetUri;
            if (!(0, targetResolution_1.isUriTarget)(target)) {
                const location = (0, targetResolution_1.parseLocalTargetLocation)(target);
                let unresolvedVariables = location.path
                    ? (0, targetResolution_1.findUnresolvedEnvironmentVariables)(location.path, targetOptions)
                    : [];
                if (unresolvedVariables.length > 0) {
                    const documentUri = vscode.Uri.file(documentPath);
                    Object.assign(targetOptions.environment, await readShellVariableValues(unresolvedVariables, documentUri));
                    unresolvedVariables = location.path
                        ? (0, targetResolution_1.findUnresolvedEnvironmentVariables)(location.path, targetOptions)
                        : [];
                }
                if (unresolvedVariables.length > 0) {
                    targetUri = await resolveTargetUri(target, documentPath, targetOptions);
                    unresolvedVariables = (0, targetResolution_1.findUnresolvedEnvironmentVariables)(targetUri.fsPath, targetOptions);
                    if (unresolvedVariables.length > 0) {
                        const names = unresolvedVariables.join(", ");
                        vscode.window.showWarningMessage(`Open Path could not resolve environment variable(s): ${names}`);
                        return;
                    }
                }
            }
            targetUri ??= await resolveTargetUri(target, documentPath, targetOptions);
            if (targetUri.scheme === "http" || targetUri.scheme === "https") {
                await vscode.env.openExternal(targetUri);
                return;
            }
            if (await isDirectoryUri(targetUri)) {
                await vscode.commands.executeCommand("vscode.openFolder", targetUri, { forceNewWindow: true });
                return;
            }
            const openOptions = await createOpenOptions(target, targetUri);
            await vscode.commands.executeCommand("vscode.open", targetUri, openOptions);
        },
        showWarningMessage(message) {
            void vscode.window.showWarningMessage(message);
        },
    };
}
function activate(context) {
    const host = createHost();
    const handlers = (0, commands_1.createCommandHandlers)(host);
    const openPathDisposable = vscode.commands.registerCommand(commands_1.COMMANDS.openPathUnderCursor, handlers.openPathUnderCursor);
    context.subscriptions.push(openPathDisposable);
}
function deactivate() { }
//# sourceMappingURL=extension.js.map
