/**
 * Babel plugin to transform className to style using twrnc
 * Converts: <View className="flex-1 bg-white p-4" style={{ height: 56 }}>
 * To: <View style={globalThis.tw.style('flex-1 bg-white p-4', { height: 56 })}>
 *
 * IMPORTANT: Merges with existing style prop instead of replacing it.
 * Uses globalThis.tw instead of bare tw because in Hermes release bundles,
 * each module has its own scope and bare 'tw' resolves to undefined.
 */
module.exports = function ({ types: t }) {
  return {
    name: 'twrnc-classname-transform',
    visitor: {
      JSXOpeningElement(path) {
        const attributes = path.node.attributes;
        const classNameAttr = attributes.find(
          attr => t.isJSXAttribute(attr) && attr.name.name === 'className'
        );

        if (!classNameAttr) return;

        const value = classNameAttr.value;
        if (!value) {
          path.node.attributes = attributes.filter(attr => attr !== classNameAttr);
          return;
        }

        let twStyleArgs = [];

        if (t.isStringLiteral(value)) {
          twStyleArgs.push(t.stringLiteral(value.value));
        } else if (t.isJSXExpressionContainer(value)) {
          // Wrap dynamic expressions in a safe fallback to prevent
          // str.trim crash when className evaluates to undefined/null/number
          const expr = value.expression;
          const safeExpr = t.callExpression(
            t.identifier('String'),
            [t.logicalExpression('??', expr, t.stringLiteral(''))]
          );
          twStyleArgs.push(safeExpr);
        } else {
          return;
        }

        // Find existing style attribute
        const styleAttr = attributes.find(
          attr => t.isJSXAttribute(attr) && attr.name.name === 'style'
        );

        if (styleAttr && styleAttr.value) {
          // Merge: tw.style('className', existingStyle)
          let existingStyleExpr;
          if (t.isJSXExpressionContainer(styleAttr.value)) {
            existingStyleExpr = styleAttr.value.expression;
          } else {
            existingStyleExpr = styleAttr.value;
          }
          twStyleArgs.push(existingStyleExpr);
          // Remove old style attr
          path.node.attributes = attributes.filter(attr => attr !== styleAttr);
        }

        // Use globalThis.tw instead of bare tw — in Hermes release bundles,
        // bare 'tw' is undefined because each module has its own scope.
        // globalThis.tw is set in index.ts at app startup.
        const styleExpr = t.callExpression(
          t.memberExpression(
            t.memberExpression(t.identifier('globalThis'), t.identifier('tw')),
            t.identifier('style')
          ),
          twStyleArgs
        );

        // Replace className with merged style
        classNameAttr.name = t.jsxIdentifier('style');
        classNameAttr.value = t.jsxExpressionContainer(styleExpr);
      },
    },
  };
};
