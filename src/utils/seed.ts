const BACKSLASH = '\x00BACKSLASH\x00';

export const parseSeedArg = (raw: unknown): string | undefined => {
  if (raw === undefined || raw === null) return undefined;
  const value = String(raw);
  if (value === '') return undefined;
  return value
    .replace(/\\\\/g, BACKSLASH)
    .replace(/\\e/g, '\x1b')
    .replace(/\\x1b/g, '\x1b')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r')
    .replace(new RegExp(BACKSLASH, 'g'), '\\');
};
