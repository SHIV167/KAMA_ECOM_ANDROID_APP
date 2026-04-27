/**
 * Babel plugin to transform className to style using twrnc
 * Converts: <View className="flex-1 bg-white p-4">
 * To: <View style={tw.style('flex-1 bg-white p-4')}>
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
          // Remove empty className
          path.node.attributes = attributes.filter(attr => attr !== classNameAttr);
          return;
        }
        
        let styleExpr;
        
        if (t.isStringLiteral(value)) {
          // className="flex-1" -> style={tw.style('flex-1')}
          styleExpr = t.callExpression(
            t.memberExpression(t.identifier('tw'), t.identifier('style')),
            [t.stringLiteral(value.value)]
          );
        } else if (t.isJSXExpressionContainer(value)) {
          // className={cond ? 'a' : 'b'} -> style={tw.style(cond ? 'a' : 'b')}
          styleExpr = t.callExpression(
            t.memberExpression(t.identifier('tw'), t.identifier('style')),
            [value.expression]
          );
        } else {
          return;
        }
        
        // Replace className with style
        classNameAttr.name = t.jsxIdentifier('style');
        classNameAttr.value = t.jsxExpressionContainer(styleExpr);
      },
    },
  };
};
