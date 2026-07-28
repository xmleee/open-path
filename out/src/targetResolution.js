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
exports.isUriTarget = isUriTarget;
exports.findUnresolvedEnvironmentVariables = findUnresolvedEnvironmentVariables;
exports.parseLocalTargetLocation = parseLocalTargetLocation;
exports.resolveLocalTargetPath = resolveLocalTargetPath;
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const FRAGMENT_LINE_PATTERN = /^L(\d+)(?:-L\d+)?$/i;
const PATH_LOCATION_PATTERN = /^(.*?)(?::(\d+)(?:-\d+)?(?::(\d+))?)$/;
const ENVIRONMENT_VARIABLE_PATTERNS = {
    dollar: /\$([A-Za-z_][A-Za-z0-9_]*)/g,
    braced: /\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g,
    percent: /%([A-Za-z_][A-Za-z0-9_]*)%/g,
};
function getEnvironmentVariable(environment, name) {
    if (Object.prototype.hasOwnProperty.call(environment, name)) {
        return environment[name];
    }
    const lowerName = name.toLowerCase();
    const matchingKey = Object.keys(environment).find((key) => key.toLowerCase() === lowerName);
    return matchingKey ? environment[matchingKey] : undefined;
}
function replaceEnvironmentVariables(pathText, pattern, environment) {
    return pathText.replace(pattern, (match, name) => {
        const value = getEnvironmentVariable(environment, name);
        return typeof value === "string" ? value : match;
    });
}
function getEnvironmentVariablePatterns(format) {
    if (format === "all") {
        return [
            ENVIRONMENT_VARIABLE_PATTERNS.braced,
            ENVIRONMENT_VARIABLE_PATTERNS.dollar,
            ENVIRONMENT_VARIABLE_PATTERNS.percent,
        ];
    }
    return [ENVIRONMENT_VARIABLE_PATTERNS[format] ?? ENVIRONMENT_VARIABLE_PATTERNS.dollar];
}
function getLeadingEnvironmentVariablePatterns(format) {
    const patterns = {
        dollar: /^\$([A-Za-z_][A-Za-z0-9_]*)(?:[\\/](.*))?$/,
        braced: /^\$\{([A-Za-z_][A-Za-z0-9_]*)\}(?:[\\/](.*))?$/,
        percent: /^%([A-Za-z_][A-Za-z0-9_]*)%(?:[\\/](.*))?$/,
    };
    if (format === "all") {
        return [patterns.braced, patterns.dollar, patterns.percent];
    }
    return [patterns[format] ?? patterns.dollar];
}
function parseLeadingEnvironmentVariable(pathText, options) {
    if (!options.resolveEnvironmentVariables) {
        return undefined;
    }
    const format = options.environmentVariableFormat ?? "dollar";
    for (const pattern of getLeadingEnvironmentVariablePatterns(format)) {
        const match = pattern.exec(pathText);
        if (match) {
            return {
                name: match[1],
                remainder: match[2] ?? "",
            };
        }
    }
    return undefined;
}
function collectAncestorDirectories(documentPath) {
    const directories = [];
    let currentDirectory = path.dirname(documentPath);
    while (currentDirectory && !directories.includes(currentDirectory)) {
        directories.push(currentDirectory);
        const parentDirectory = path.dirname(currentDirectory);
        if (parentDirectory === currentDirectory) {
            break;
        }
        currentDirectory = parentDirectory;
    }
    return directories;
}
function inferEnvironmentVariablePath(pathText, documentPath, options) {
    if (options.inferEnvironmentVariablesFromPaths === false) {
        return pathText;
    }
    const leadingVariable = parseLeadingEnvironmentVariable(pathText, options);
    if (!leadingVariable || !leadingVariable.remainder) {
        return pathText;
    }
    const environment = options.environment ?? process.env;
    if (typeof getEnvironmentVariable(environment, leadingVariable.name) === "string") {
        return pathText;
    }
    const pathExists = options.pathExists ?? fs.existsSync;
    const candidateRoots = [];
    for (const directory of collectAncestorDirectories(documentPath)) {
        if (!candidateRoots.includes(directory)) {
            candidateRoots.push(directory);
        }
    }
    if (options.workspacePath && !candidateRoots.includes(options.workspacePath)) {
        candidateRoots.push(options.workspacePath);
    }
    const candidatePaths = candidateRoots.map((root) => path.resolve(root, leadingVariable.remainder));
    for (const candidatePath of candidatePaths) {
        if (pathExists(candidatePath)) {
            return candidatePath;
        }
    }
    const remainderDirectory = path.dirname(leadingVariable.remainder);
    if (remainderDirectory !== ".") {
        for (const candidatePath of candidatePaths) {
            if (pathExists(path.dirname(candidatePath))) {
                return candidatePath;
            }
        }
    }
    return pathText;
}
function findUnresolvedEnvironmentVariables(pathText, options = {}) {
    if (!options.resolveEnvironmentVariables) {
        return [];
    }
    const format = options.environmentVariableFormat ?? "dollar";
    const environment = options.environment ?? process.env;
    const missingNames = new Set();
    for (const pattern of getEnvironmentVariablePatterns(format)) {
        pattern.lastIndex = 0;
        for (const match of pathText.matchAll(pattern)) {
            const name = match[1];
            if (typeof getEnvironmentVariable(environment, name) !== "string") {
                missingNames.add(name);
            }
        }
    }
    return [...missingNames];
}
function expandEnvironmentVariables(pathText, options) {
    if (!options.resolveEnvironmentVariables) {
        return pathText;
    }
    const format = options.environmentVariableFormat ?? "dollar";
    const environment = options.environment ?? process.env;
    let expandedPath = pathText;
    if (format === "all" || format === "braced") {
        expandedPath = replaceEnvironmentVariables(expandedPath, ENVIRONMENT_VARIABLE_PATTERNS.braced, environment);
    }
    if (format === "all" || format === "dollar") {
        expandedPath = replaceEnvironmentVariables(expandedPath, ENVIRONMENT_VARIABLE_PATTERNS.dollar, environment);
    }
    if (format === "all" || format === "percent") {
        expandedPath = replaceEnvironmentVariables(expandedPath, ENVIRONMENT_VARIABLE_PATTERNS.percent, environment);
    }
    return expandedPath;
}
function splitTargetFragment(target) {
    const fragmentIndex = target.indexOf("#");
    if (fragmentIndex < 0) {
        return { pathWithoutFragment: target };
    }
    return {
        pathWithoutFragment: target.slice(0, fragmentIndex),
        fragment: target.slice(fragmentIndex + 1),
    };
}
function parseLineFragment(fragment) {
    if (!fragment) {
        return {};
    }
    const match = FRAGMENT_LINE_PATTERN.exec(fragment);
    if (!match) {
        return { fragment };
    }
    return {
        line: Number.parseInt(match[1], 10),
    };
}
function parsePathLocation(pathText) {
    const match = PATH_LOCATION_PATTERN.exec(pathText);
    if (!match) {
        return { path: pathText };
    }
    const [, targetPath, lineText, columnText] = match;
    if (!lineText) {
        return { path: pathText };
    }
    return {
        path: targetPath,
        line: Number.parseInt(lineText, 10),
        ...(columnText ? { column: Number.parseInt(columnText, 10) } : {}),
    };
}
function isUriTarget(target) {
    if (/^[a-zA-Z]:[\\/]/.test(target)) {
        return false;
    }
    return /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(target);
}
function parseLocalTargetLocation(target) {
    const { pathWithoutFragment, fragment } = splitTargetFragment(target);
    const pathFields = parsePathLocation(pathWithoutFragment);
    const fragmentFields = parseLineFragment(fragment);
    return { ...pathFields, ...fragmentFields };
}
function resolveLocalTargetPath(target, documentPath, options = {}) {
    const location = parseLocalTargetLocation(target);
    if (!location.path) {
        return documentPath;
    }
    const expandedTargetPath = expandEnvironmentVariables(location.path, options);
    const targetPath = inferEnvironmentVariablePath(expandedTargetPath, documentPath, options);
    if (targetPath.startsWith("~/")) {
        return path.join(os.homedir(), targetPath.slice(2));
    }
    const baseDirectory = path.dirname(documentPath);
    const documentRelativePath = path.resolve(baseDirectory, targetPath);
    if (!options.workspacePath ||
        !shouldTryWorkspaceFallback(targetPath)) {
        return documentRelativePath;
    }
    const workspaceRelativePath = path.resolve(options.workspacePath, targetPath);
    if (workspaceRelativePath === documentRelativePath) {
        return documentRelativePath;
    }
    const pathExists = options.pathExists ?? fs.existsSync;
    if (!pathExists(documentRelativePath) && pathExists(workspaceRelativePath)) {
        return workspaceRelativePath;
    }
    return documentRelativePath;
}
function shouldTryWorkspaceFallback(targetPath) {
    if (!targetPath) {
        return false;
    }
    if (path.isAbsolute(targetPath) || /^[a-zA-Z]:[\\/]/.test(targetPath)) {
        return false;
    }
    return !targetPath.startsWith("~/");
}
//# sourceMappingURL=targetResolution.js.map
