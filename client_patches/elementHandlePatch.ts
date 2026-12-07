import { type Project, SyntaxKind } from "ts-morph";
import { addAssertEvaluateOptions, addChannelCallProperty, assertDefined } from "./utils.ts";

// -----------------------
// client/elementHandle.ts
// -----------------------
export function patchElementHandle(project: Project) {
	// Add source file to the project
	const elementHandleSourceFile = project.addSourceFileAtPath("packages/playwright-core/src/client/elementHandle.ts");

	// ------- ElementHandle Class -------
	const elementHandleClass = elementHandleSourceFile.getClassOrThrow("ElementHandle");
	elementHandleSourceFile.getImportDeclarationOrThrow("./jsHandle").addNamedImport("assertEvaluateOptions");

	// -- $eval Method --
	// -- $$eval Method --
	// Evaluate in the isolated world by default, like Page and Frame.
	for (const [methodName, channelMethodName] of [["$eval", "evalOnSelector"], ["$$eval", "evalOnSelectorAll"]]) {
		const method = elementHandleClass.getMethodOrThrow(methodName);
		method.addParameter({ name: "options", type: "{ isolatedContext?: boolean }", hasQuestionToken: true });
		addAssertEvaluateOptions(method);
		const channelCall = assertDefined(
			method
				.getDescendantsOfKind(SyntaxKind.CallExpression)
				.find(call => call.getExpression().getText() === `this._elementChannel.${channelMethodName}`),
		);
		addChannelCallProperty(channelCall, "isolatedContext", "options?.isolatedContext ?? true");
	}
}
