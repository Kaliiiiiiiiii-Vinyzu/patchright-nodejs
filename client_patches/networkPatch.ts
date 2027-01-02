import { type Project, SyntaxKind } from "ts-morph";
import { assertDefined } from "./utils.ts";

// -----------------
// client/network.ts
// -----------------
export function patchNetwork(project: Project) {
	// Add source file to the project
	const networkSourceFile = project.addSourceFileAtPath("packages/playwright-core/src/client/network.ts");

	// Imports
	const errorsImport = networkSourceFile.getImportDeclaration((decl) => decl.getModuleSpecifierValue() === "./errors");
	const alreadyImported = errorsImport?.getNamedImports().some(i => i.getName() === "TargetClosedError");

	if (errorsImport && !alreadyImported) {
    errorsImport.addNamedImport("TargetClosedError");
	}

	// ------- Request Class -------
	const requestClass = networkSourceFile.getClassOrThrow("Request");

	// -- allHeaders Method --
	const allHeadersMethod = requestClass.getMethodOrThrow("allHeaders");
	allHeadersMethod.setBodyText(`
		const headers = await this._actualHeaders();
		const page = this._safePage();
		if (page?._closeWasCalled)
			throw new TargetClosedError();
		return headers.headers();
	`);

	// ------- RouteHandler Class -------
	// -- _handleImpl Method --
	// Nobody waits for the answer of route.fetch() anymore once the page has aborted the request.
	const ignoreExceptionStatement = assertDefined(
		networkSourceFile
			.getClassOrThrow("RouteHandler")
			.getMethodOrThrow("_handleImpl")
			.getDescendantsOfKind(SyntaxKind.IfStatement)
			.find(statement => statement.getExpression().getText() === "this._ignoreException"),
	);
	ignoreExceptionStatement.replaceWithText(`
		${ignoreExceptionStatement.getText()}
		if (e.message.endsWith('Request was aborted by the page'))
			return true;
	`);
}
