import { type Project, SyntaxKind } from "ts-morph";
import { addChannelCallProperty, assertDefined } from "./utils.ts";

// -----------------
// client/locator.ts
// -----------------
export function patchLocator(project: Project) {
	// Add source file to the project
	const locatorSourceFile = project.addSourceFileAtPath("packages/playwright-core/src/client/locator.ts");

	// ------- Locator Class -------
	const locatorClass = locatorSourceFile.getClassOrThrow("Locator");
	
	// -- evaluateAll Method --
	const evaluateAllMethod = locatorClass.getMethodOrThrow("evaluateAll");
	evaluateAllMethod.addParameter({
		name: "options",
		type: "{ isolatedContext?: boolean }",
		hasQuestionToken: true,
	});
	const evaluateAllCall = assertDefined(
		evaluateAllMethod
			.getDescendantsOfKind(SyntaxKind.CallExpression)
			.find(call => call.getExpression().getText() === "this._frame.$$eval")
	);
	evaluateAllCall.addArgument("options");

	// -- waitForFunction Method --
	// Poll in the isolated world by default, like Frame.waitForFunction.
	const waitForFunctionMethod = locatorClass.getMethodOrThrow("waitForFunction");
	waitForFunctionMethod.getParameterOrThrow("options").setType("TimeoutOptions & { isolatedContext?: boolean }");
	addChannelCallProperty(
		assertDefined(
			waitForFunctionMethod
				.getDescendantsOfKind(SyntaxKind.CallExpression)
				.find(call => call.getExpression().getText() === "this._frame._channel.waitForFunction"),
		),
		"isolatedContext",
		"options?.isolatedContext ?? true",
	);
}
