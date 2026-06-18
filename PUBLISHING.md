# Publishing

## Current status

- GitHub repository: `https://github.com/xmleee/open-path`
- Extension package name: `open-path`
- Current publisher in `package.json`: `xmleee`

## One-time setup

1. Create or choose an Azure DevOps organization
   - `https://dev.azure.com`
2. Create a Personal Access Token (PAT)
   - In Azure DevOps, go to User Settings -> Personal Access Tokens
   - Create a token with `Marketplace > Manage`
3. Create a Visual Studio Marketplace publisher
   - `https://marketplace.visualstudio.com/manage`
   - The publisher ID must match `package.json`

## Local publish flow

```bash
npm test
npm run package
npx @vscode/vsce login <publisher-id>
npm run publish:marketplace
```

`vsce publish` uses the publisher from `package.json`.

## Notes

- If you prefer not to store a login locally, you can also publish with a PAT
  via the `VSCE_PAT` environment variable.
- Open Path is based on `https://github.com/danbi2990/open-target`; keep the
  MIT license and attribution in the Marketplace description.
