"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");

const { findBestLinkInLine } = require("../out/src/markdownLinks.js");
const { resolveLocalTargetPath } = require("../out/src/targetResolution.js");

const testRoot = path.join(path.parse(process.cwd()).root, "repo");
const documentPath = path.join(testRoot, "units", "block", "config", "config.tcl");

function createOptions(existingPaths) {
    const normalizedPaths = new Set(existingPaths.map((value) => path.normalize(value)));
    return {
        resolveEnvironmentVariables: true,
        environmentVariableFormat: "dollar",
        inferEnvironmentVariablesFromPaths: true,
        environment: {},
        workspacePath: testRoot,
        pathExists: (candidate) => normalizedPaths.has(path.normalize(candidate)),
    };
}

test("extracts an environment-variable path from a quoted Tcl assignment", () => {
    const target = "$PROJECT_ROOT/units/block/source/generated.filelist.syn.f";
    const line = `set RTL_SOURCE_FILES "${target}" ;# generated file list`;

    assert.equal(findBestLinkInLine(line, 0).target, target);
});

test("infers a variable root when the target parent exists", () => {
    const target = "$PROJECT_ROOT/units/block/source/generated.filelist.syn.f";
    const expected = path.join(testRoot, "units", "block", "source", "generated.filelist.syn.f");
    const parent = path.dirname(expected);

    assert.equal(resolveLocalTargetPath(target, documentPath, createOptions([parent])), expected);
});

test("does not turn an ordinary relative path into a root-based path", () => {
    const target = "source/generated.f";
    const expected = path.resolve(path.dirname(documentPath), target);

    assert.equal(resolveLocalTargetPath(target, documentPath, createOptions([])), expected);
});
