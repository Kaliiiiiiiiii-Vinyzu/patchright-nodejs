import { type Project, SyntaxKind } from "ts-morph";
import { addAssertEvaluateOptions, addChannelCallProperty, assertDefined, bumpAssertMaxArguments } from "./utils.ts";

// ---------------
// client/frame.ts
// ---------------
export function patchFrame(project: Project) {
	// Add source file to the project
	const frameSourceFile = project.addSourceFileAtPath("packages/playwright-core/src/client/frame.ts");

	// ------- Frame Class -------
	const frameClass = frameSourceFile.getClassOrThrow("Frame");
	
	// -- waitForURL Method --
	const waitForURLMethod = frameClass.getMethodOrThrow("waitForURL");
	waitForURLMethod.setBodyText(`
	  const waitOptions = options ?? {};
	  if (urlMatches(this._page?.context()._options.baseURL, this.url(), url))
	    return await this.waitForLoadState(waitOptions.waitUntil, waitOptions);
	  try {
	    await this.waitForNavigation({ url, ...waitOptions });
	  } catch (error) {
	    if (urlMatches(this._page?.context()._options.baseURL, this.url(), url)) {
	      await this.waitForLoadState(waitOptions.waitUntil, waitOptions);
	      return;
	    }
	    throw error;
	  }
	`);

	// -- evaluate Method --
	const evaluateMethod = frameClass.getMethodOrThrow("evaluate");
	// Modify the function call inside the return statement to include 'isolatedContext'
	const evaluateExpressionCall = assertDefined(
		evaluateMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getText().includes("this._channel.evaluateExpression")
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	addChannelCallProperty(evaluateExpressionCall, "isolatedContext", "options?.isolatedContext ?? true");

	// -- evaluateHandle Method --
	const evaluateHandleMethod = frameClass.getMethodOrThrow("evaluateHandle");
	// Modify the function call inside the return statement to include 'isolatedContext'
	const evaluateHandleExpressionCall = assertDefined(
		evaluateHandleMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getText().includes("this._channel.evaluateExpression")
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	addChannelCallProperty(evaluateHandleExpressionCall, "isolatedContext", "options?.isolatedContext ?? true");

	// -- $eval Method --
	const evalOnSelectorSingleMethod = frameClass.getMethodOrThrow("$eval");
	evalOnSelectorSingleMethod.addParameter({
		name: "options",
		type: "{ isolatedContext?: boolean }",
		hasQuestionToken: true,
	});
	const evalOnSelectorSingleAssertCall = assertDefined(
		evalOnSelectorSingleMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getText().includes("assertMaxArguments")
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	bumpAssertMaxArguments(evalOnSelectorSingleAssertCall);
	addAssertEvaluateOptions(evalOnSelectorSingleMethod);
	const evalOnSelectorSingleExpressionCall = assertDefined(
		evalOnSelectorSingleMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getExpression().getText() === "this._channel.evalOnSelector"
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	addChannelCallProperty(evalOnSelectorSingleExpressionCall, "isolatedContext", "options?.isolatedContext ?? true");

	// -- $$eval Method --
	const evalOnSelectorMethod = frameClass.getMethodOrThrow("$$eval");
	evalOnSelectorMethod.addParameter({
		name: "options",
		type: "{ isolatedContext?: boolean }",
		hasQuestionToken: true,
	});
	const evalOnSelectorAssertCall = assertDefined(
		evalOnSelectorMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getText().includes("assertMaxArguments")
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	bumpAssertMaxArguments(evalOnSelectorAssertCall);
	addAssertEvaluateOptions(evalOnSelectorMethod);
	// Modify the function call inside the return statement to include 'isolatedContext'
	const evalOnSelectorExpressionCall = assertDefined(
		evalOnSelectorMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getText().includes("this._channel.evalOnSelectorAll")
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	addChannelCallProperty(evalOnSelectorExpressionCall, "isolatedContext", "options?.isolatedContext ?? true");

	// -- waitForFunction Method --
	// Poll in the isolated world by default, like evaluate.
	const waitForFunctionMethod = frameClass.getMethodOrThrow("waitForFunction");
	waitForFunctionMethod.getParameterOrThrow("options").setType("WaitForFunctionOptions & { isolatedContext?: boolean }");
	const waitForFunctionCall = assertDefined(
		waitForFunctionMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getExpression().getText() === "this._channel.waitForFunction"
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	addChannelCallProperty(waitForFunctionCall, "isolatedContext", "options.isolatedContext ?? true");

	// -- _setupNavigationWaiter Method --
	// Tell the server which frame waits for a navigation.
	const createWaiterCall = assertDefined(
		frameClass
			.getMethodOrThrow("_setupNavigationWaiter")
			.getDescendantsOfKind(SyntaxKind.NewExpression)
			.find(call => call.getText() === "new Waiter(this._page!, '')"),
	);
	createWaiterCall.replaceWithText("new Waiter(this, '')");
}
