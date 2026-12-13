/**
 * Prop type for a callback that returns nothing, written once so component
 * prop types do not repeat parameter names.
 *
 * Generic JavaScript linters (for example Codacy's core `no-unused-vars`)
 * read parameter names inside a TypeScript function *type* as unused
 * variables. Keeping the only such name here confines that false positive to
 * one line. TypeScript's own checks still apply to every call site.
 */
// eslint-disable-next-line no-unused-vars -- `args` names a type-only parameter; nothing is declared at runtime.
export type Callback<Args extends readonly unknown[]> = (...args: Args) => void;
