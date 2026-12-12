import { create } from 'twrnc';

const _tw = create();

// Safety wrapper: filter out non-string args before passing to twrnc
// to prevent "str.trim is not a function" crash at runtime
const tw = new Proxy(_tw, {
  apply(target, thisArg, args) {
    const safeArgs = args.map((a: any) =>
      a == null ? '' : typeof a === 'string' || typeof a === 'object' ? a : String(a)
    );
    return Reflect.apply(target, thisArg, safeArgs);
  },
  get(target, prop) {
    if (prop === 'style') {
      const origStyle = target.style.bind(target);
      return (...args: any[]) => {
        const safeArgs = args.map((a: any) =>
          a == null ? '' : typeof a === 'string' || typeof a === 'object' ? a : String(a)
        );
        return origStyle(...safeArgs);
      };
    }
    const val = (target as any)[prop];
    if (typeof val === 'function') return val.bind(target);
    return val;
  },
}) as typeof _tw;

// Export the tw function for use in components
export { tw };

// Helper to combine class names
export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export default tw;
