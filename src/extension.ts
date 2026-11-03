import * as vscode from 'vscode';
import { execFile as execFileCallback } from 'node:child_process';
import { dirname, relative } from 'node:path';
import { promisify } from 'node:util';

const execFile = promisify(execFileCallback);
const historyScheme = 'git-commit-history';
const trackedFileContext = 'gitCommitHistoryIcons.fileIsTracked';

type HistoryTarget = {
	file: vscode.Uri;
	revision: string;
};

export function activate(context: vscode.ExtensionContext) {
	context.subscriptions.push(
		vscode.workspace.registerTextDocumentContentProvider(historyScheme, {
			provideTextDocumentContent: async (uri) => {
				const target = parseHistoryUri(uri);
				const repositoryRoot = await getRepositoryRoot(target.file);
				const relativePath = relativePathInRepository(repositoryRoot, target.file);
				return git(repositoryRoot, ['show', `${target.revision}:${relativePath}`]);
			},
		}),
		vscode.commands.registerCommand('git-commit-history-icons.previousCommit', () => navigateHistory(1)),
		vscode.commands.registerCommand('git-commit-history-icons.nextCommit', () => navigateHistory(-1)),
		vscode.window.onDidChangeActiveTextEditor(updateTrackedFileContext),
	);
	void updateTrackedFileContext(vscode.window.activeTextEditor);
}

async function updateTrackedFileContext(editor: vscode.TextEditor | undefined): Promise<void> {
	await vscode.commands.executeCommand('setContext', trackedFileContext, false);
	if (!editor) {
		return;
	}

	const uri = editor.document.uri;
	if (uri.scheme === historyScheme) {
		await vscode.commands.executeCommand('setContext', trackedFileContext, true);
		return;
	}
	if (uri.scheme !== 'file') {
		return;
	}

	try {
		const repositoryRoot = await getRepositoryRoot(uri);
		const relativePath = relativePathInRepository(repositoryRoot, uri);
		await git(repositoryRoot, ['ls-files', '--error-unmatch', '--', relativePath]);
		if (vscode.window.activeTextEditor?.document.uri.toString() === uri.toString()) {
			await vscode.commands.executeCommand('setContext', trackedFileContext, true);
		}
	} catch {
		// The default false context value hides controls for untracked files and non-Git folders.
	}
}

async function navigateHistory(direction: 1 | -1): Promise<void> {
	const editor = vscode.window.activeTextEditor;
	if (!editor) {
		return;
	}

	try {
		const target = targetFromEditor(editor.document.uri);
		const repositoryRoot = await getRepositoryRoot(target.file);
		const relativePath = relativePathInRepository(repositoryRoot, target.file);
		const revisions = (await git(repositoryRoot, ['log', '--follow', '--format=%H', '--', relativePath]))
			.split('\n')
			.filter(Boolean);
		const currentIndex = target.revision ? revisions.indexOf(target.revision) : -1;
		const nextIndex = currentIndex + direction;

		if (nextIndex < 0) {
			await vscode.window.showTextDocument(target.file, { preview: true, selection: editor.selection });
			return;
		}

		if (nextIndex >= revisions.length) {
			vscode.window.showInformationMessage('There is no earlier commit for this file.');
			return;
		}

		const historyDocument = await vscode.workspace.openTextDocument(createHistoryUri(target.file, revisions[nextIndex]));
		const document = await vscode.languages.setTextDocumentLanguage(historyDocument, editor.document.languageId);
		await vscode.window.showTextDocument(document, { preview: true, selection: editor.selection });
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		vscode.window.showErrorMessage(`Unable to read this file's Git history: ${message}`);
	}
}

function targetFromEditor(uri: vscode.Uri): HistoryTarget {
	return uri.scheme === historyScheme ? parseHistoryUri(uri) : { file: uri, revision: '' };
}

function createHistoryUri(file: vscode.Uri, revision: string): vscode.Uri {
	return vscode.Uri.from({
		scheme: historyScheme,
		path: `${file.path} (${revision.slice(0, 8)})`,
		query: new URLSearchParams({ file: file.toString(), revision }).toString(),
	});
}

function parseHistoryUri(uri: vscode.Uri): HistoryTarget {
	const parameters = new URLSearchParams(uri.query);
	const file = parameters.get('file');
	const revision = parameters.get('revision');
	if (!file || !revision) {
		throw new Error('The history document URI is invalid.');
	}
	return { file: vscode.Uri.parse(file), revision };
}

async function getRepositoryRoot(file: vscode.Uri): Promise<string> {
	return (await git(dirname(file.fsPath), ['rev-parse', '--show-toplevel'])).trim();
}

function relativePathInRepository(repositoryRoot: string, file: vscode.Uri): string {
	const relativePath = relative(repositoryRoot, file.fsPath);
	if (!relativePath || relativePath.startsWith('..')) {
		throw new Error('The file is outside its Git repository.');
	}
	return relativePath.replaceAll('\\', '/');
}

async function git(workingDirectory: string, args: string[]): Promise<string> {
	const { stdout } = await execFile('git', args, { cwd: workingDirectory, encoding: 'utf8' });
	return stdout;
}
