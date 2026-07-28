# Changelog

## 0.0.15

- Read csh/tcsh variables through an interactive shell so interactive startup configuration is applied
- Use the active terminal name and VS Code's default shell when the terminal creation path is unavailable

## 0.0.14

- Infer a leading environment-variable root when the target file is generated later but its parent directory already exists

## 0.0.13

- Load the animated README demonstration from its public GitHub URL

## 0.0.12

- Add an animated usage demonstration to the Marketplace README

## 0.0.11

- Enable environment variable resolution by default

## Unreleased

- Rename the fork to Open Path under publisher xmleee
- Attribute the original danbi2990/open-target extension in the Marketplace description
- Open resolved folder targets in a new VS Code window
- Detect the integrated terminal shell from VS Code terminal profiles before reading shell variables
- Support cmd.exe, PowerShell, bash/zsh/sh, fish, and csh/tcsh shell-specific variable reads
- Support csh/tcsh when asking the user's shell to expand variables
- Infer unresolved leading environment variables from existing ancestor paths
- Resolve missing environment variables by asking the user's shell to expand the specific variable names
- Merge `terminal.integrated.env.*` settings into local path environment variable resolution
- Stop opening unresolved environment-variable paths as relative paths
- Read environment variables from the user's shell when resolving local paths
- Added optional environment variable resolution for local file paths
- Added `open-path.resolveEnvironmentVariables` and `open-path.environmentVariableFormat` settings
- Renamed the fork from `Open Target` to `Open Path`
- Added support for resolving relative paths from the containing workspace folder when the document-relative path does not exist
- Refined the README and Marketplace metadata around AI-agent navigation workflows
- Added an extension icon for Marketplace presentation

## 0.0.4

- Prefer the link under the cursor when a line contains multiple links

## 0.0.3

- Changed behavior to open the first link on the current line even when the cursor is not on the link

## 0.0.2

- Added support for plain URLs under the cursor
- Added a default `Cmd+Enter` / `Ctrl+Enter` keybinding

## 0.0.1

- Initial scaffold for opening a markdown link under the cursor
- Added inline link parsing and command skeleton
- Added unit tests for parser and command flow
