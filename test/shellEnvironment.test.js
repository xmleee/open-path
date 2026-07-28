"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { createRequire } = require("node:module");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadShellTestHooks(activeTerminal) {
    const extensionPath = path.join(__dirname, "..", "out", "src", "extension.js");
    const source = `${fs.readFileSync(extensionPath, "utf8")}\nmodule.exports.__test = {\n` +
        "  getUnixShell,\n" +
        "  getActiveTerminalShellConfiguration,\n" +
        "  createShellEnvironmentCommand,\n" +
        "  createShellVariableReadCommand,\n" +
        "};";
    const moduleObject = { exports: {} };
    const vscode = {
        env: { shell: "/bin/tcsh" },
        window: { activeTerminal },
        workspace: {},
    };
    const extensionRequire = createRequire(extensionPath);
    const sandboxRequire = (name) => name === "vscode" ? vscode : extensionRequire(name);

    vm.runInNewContext(source, {
        Buffer,
        clearTimeout,
        console,
        exports: moduleObject.exports,
        module: moduleObject,
        process,
        require: sandboxRequire,
        setTimeout,
    }, { filename: extensionPath });
    return moduleObject.exports.__test;
}

test("detects csh from the active terminal name when shellPath is unavailable", () => {
    const hooks = loadShellTestHooks({ name: "tcsh", creationOptions: {} });
    const configuration = hooks.getActiveTerminalShellConfiguration();

    assert.equal(configuration.command, "tcsh");
    assert.deepEqual(Array.from(configuration.profileArgs), []);
    assert.equal(configuration.source, "activeTerminal:tcsh");
    assert.equal(hooks.getUnixShell(), "/bin/tcsh");
});

test("starts csh interactively when reading its environment", () => {
    const hooks = loadShellTestHooks({ name: "csh", creationOptions: {} });
    const command = hooks.createShellEnvironmentCommand({
        command: "csh",
        profileArgs: [],
        source: "activeTerminal:csh",
    });

    assert.equal(command.command, "csh");
    assert.deepEqual(Array.from(command.args), ["-i", "-c", "env"]);
});

test("reads a csh variable after interactive startup", () => {
    const hooks = loadShellTestHooks({ name: "tcsh", creationOptions: {} });
    const command = hooks.createShellVariableReadCommand(["PROJECT_ROOT"], {});

    assert.deepEqual(Array.from(command.args.slice(0, 2)), ["-i", "-c"]);
    assert.match(command.args[2], /if \(\$\?PROJECT_ROOT\) then/);
    assert.match(command.args[2], /echo PROJECT_ROOT="\$PROJECT_ROOT"/);
});
