import path from 'node:path';

/** Value of a single `--name value` option. */
export function option(args: string[], name: string) {
  const i = args.indexOf(name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined;
}
/** All values of a repeatable option, e.g. `--risk a --risk b`. */
export function options(args: string[], name: string) {
  return args.flatMap((a, i) => (a === name && i + 1 < args.length ? [args[i + 1]] : []));
}

/**
 * `add <offerId> --cv plik.pdf --company … --title … [--location …] [--url …] [--summary …]
 *  [--change …]… [--risk …]…` — builds the package without a temporary JSON file.
 * Validation happens in addPackage.
 */
export function packageFromArgs(args: string[], agent: string | undefined, cwd = process.cwd()) {
  const cv = option(args, '--cv');
  return {
    offerId: args[0],
    agent: option(args, '--agent') ?? agent,
    company: option(args, '--company'),
    title: option(args, '--title'),
    location: option(args, '--location'),
    url: option(args, '--url'),
    summary: option(args, '--summary'),
    risks: options(args, '--risk'),
    changes: options(args, '--change'),
    cv: cv && path.resolve(cwd, cv),
  };
}
