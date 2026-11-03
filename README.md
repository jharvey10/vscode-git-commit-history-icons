# Git Commit History Icons

Adds left and right arrow buttons to the editor title bar for files in a Git repository.

- Left arrow: open the next older committed version of the current file.
- Right arrow: move toward the latest version, returning to the working file after the newest commit.

The extension uses your local `git` executable. It does not require a GitHub account or network access.

## Linked development install

Run this once to remove any installed copies of this extension and replace them with a symlink to this repository:

```sh
npm run link
```

Then leave this running while you work:

```sh
npm run watch
```

After each source change, run **Developer: Reload Window** in VS Code (or restart it). The watcher rebuilds the extension and VS Code loads the current repository through the symlink, so there is no VSIX installation step for subsequent changes.

## Install a VSIX

1. Clone this repository and run `npm install`.
2. Run `npm run vsix` to create an installable `.vsix` archive.
3. In VS Code, run **Extensions: Install from VSIX...** and select the generated archive.

For development, open this repository in VS Code and press `F5` to start an Extension Development Host.

## Limitations

The file must be tracked by Git. History is resolved using the file's current repository-relative path, so navigating versions from before a file rename is not currently supported.
