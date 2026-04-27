import tw from 'twrnc';

// Export the tw function for use in components
export { tw };

// Helper to combine class names
export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export default tw;
