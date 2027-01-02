import { type Project, SyntaxKind } from "ts-morph";
import { assertDefined, bumpAssertMaxArguments } from "./utils.ts";

// --------------
// client/page.ts
// --------------
export function patchPage(project: Project) {
	// Add source file to the project
	const pageSourceFile = project.addSourceFileAtPath("packages/playwright-core/src/client/page.ts");

	// ------- Page Class -------
	const pageClass = pageSourceFile.getClassOrThrow("Page");

	// -- $eval Method --
	// -- $$eval Method --
	// Forward the isolatedContext option to the main frame.
	for (const methodName of ["$eval", "$$eval"]) {
		const method = pageClass.getMethodOrThrow(methodName);
		method.addParameter({
			name: "options",
			type: "{ isolatedContext?: boolean }",
			hasQuestionToken: true,
		});
		const calls = method.getDescendantsOfKind(SyntaxKind.CallExpression);
		bumpAssertMaxArguments(assertDefined(calls.find(call => call.getExpression().getText() === "assertMaxArguments")));
		assertDefined(calls.find(call => call.getExpression().getText() === `this._mainFrame.${methodName}`)).addArgument("options");
	}

	// -- Constructor --
	// The server only records requests while somebody listens to them.
	const requestFailedEvent = assertDefined(
		pageClass
			.getConstructors()[0]
			.getDescendantsOfKind(SyntaxKind.ArrayLiteralExpression)
			.find(event => event.getText() === "[Events.Page.RequestFailed, 'requestFailed']"),
	);
	requestFailedEvent.replaceWithText(`${requestFailedEvent.getText()}, [Events.Page.WebSocket, 'webSocket']`);
}
