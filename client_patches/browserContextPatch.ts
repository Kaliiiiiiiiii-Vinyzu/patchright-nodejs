import type { Project } from "ts-morph";


// ------------------------
// client/browserContext.ts
// ------------------------
export function patchBrowserContext(project: Project) {
	// Add source file to the project
	const browserContextSourceFile = project.addSourceFileAtPath("packages/playwright-core/src/client/browserContext.ts");

	// -- constructor: wrap auto-dismiss dialog in internal zone to avoid trace pollution --
	// Patchright always dispatches dialog events to the client (server patch). When no listener
	// is attached, the client auto-dismisses. Without this patch, the auto-dismiss creates a
	// "Dismiss dialog" trace entry. Wrapping in _wrapApiCall({ internal: true }) suppresses it.
	{
		let sourceText = browserContextSourceFile.getFullText();
		sourceText = sourceText.replace(
			"dialog.accept({}, kNoTimeout).catch(() => {});",
			"dialogObject._wrapApiCall(() => dialog.accept({}, kNoTimeout).catch(() => {}), { internal: true });"
		);
		sourceText = sourceText.replace(
			"dialog.dismiss({}, kNoTimeout).catch(() => {});",
			"dialogObject._wrapApiCall(() => dialog.dismiss({}, kNoTimeout).catch(() => {}), { internal: true });"
		);
		browserContextSourceFile.replaceWithText(sourceText);
	}
}
