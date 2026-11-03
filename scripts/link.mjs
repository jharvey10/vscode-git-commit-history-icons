import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { mkdir, readdir, rm, symlink } from 'node:fs/promises';

const extensionId = 'jharvey10.git-commit-history-icons';
const extensionDirectory = process.env.VSCODE_EXTENSIONS ?? join(homedir(), '.vscode', 'extensions');
const developmentLink = join(extensionDirectory, `${extensionId}-dev`);
const sourceDirectory = resolve('.');

await mkdir(extensionDirectory, { recursive: true });

for (const entry of await readdir(extensionDirectory, { withFileTypes: true })) {
	if (entry.name === `${extensionId}-dev` || entry.name.startsWith(`${extensionId}-`)) {
		await rm(join(extensionDirectory, entry.name), { recursive: true, force: true });
	}
}

await symlink(sourceDirectory, developmentLink, 'dir');
console.log(`Linked ${extensionId} to ${developmentLink}`);