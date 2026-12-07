import { type Project, SyntaxKind } from "ts-morph";
import { addAssertEvaluateOptions, addChannelCallProperty, assertDefined, bumpAssertMaxArguments } from "./utils.ts";

// ----------------
// client/worker.ts
// ----------------
export function patchWorker(project: Project) {
	// Add source file to the project
	const workerSourceFile = project.addSourceFileAtPath("packages/playwright-core/src/client/worker.ts");

	// ------- Worker Class -------
	const workerClass = workerSourceFile.getClassOrThrow("Worker");
	workerSourceFile.getImportDeclarationOrThrow("./jsHandle").addNamedImport("assertEvaluateOptions");
	
	// -- evaluate Method --
	const evaluateMethod = workerClass.getMethodOrThrow("evaluate");
	evaluateMethod.addParameter({
		name: "options",
		type: "{ isolatedContext?: boolean }",
		hasQuestionToken: true,
	});
	const evaluateAssertCall = assertDefined(
		evaluateMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getText().includes("assertMaxArguments")
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	bumpAssertMaxArguments(evaluateAssertCall);
	addAssertEvaluateOptions(evaluateMethod);
	// Modify the function call inside the return statement to include 'isolatedContext'
	const evaluateExpressionCall = assertDefined(
		evaluateMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getText().includes("this._channel.evaluateExpression")
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	addChannelCallProperty(evaluateExpressionCall, "isolatedContext", "options?.isolatedContext ?? true");
	
	// -- evaluateHandle Method --
	const evaluateHandleMethod = workerClass.getMethodOrThrow("evaluateHandle");
	evaluateHandleMethod.addParameter({
		name: "options",
		type: "{ isolatedContext?: boolean }",
		hasQuestionToken: true,
	});
	const evaluateHandleAssertCall = assertDefined(
		evaluateHandleMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getText().includes("assertMaxArguments")
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	bumpAssertMaxArguments(evaluateHandleAssertCall);
	addAssertEvaluateOptions(evaluateHandleMethod);
	// Modify the function call inside the return statement to include 'isolatedContext'
	const evaluateHandleExpressionCall = assertDefined(
		evaluateHandleMethod.getFirstDescendant(node =>
			node.isKind(SyntaxKind.CallExpression) &&
			node.getText().includes("this._channel.evaluateExpression")
		)
	).asKindOrThrow(SyntaxKind.CallExpression);
	addChannelCallProperty(evaluateHandleExpressionCall, "isolatedContext", "options?.isolatedContext ?? true");
}
