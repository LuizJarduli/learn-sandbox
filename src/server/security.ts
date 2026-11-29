import path from 'node:path';

export class UnsafePathError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafePathError';
  }
}

export function resolveSafeChildPath(rootDir: string, ...segments: string[]): string {
  const resolvedRoot = path.resolve(rootDir);

  for (const segment of segments) {
    if (!segment || segment.includes('\0') || path.isAbsolute(segment)) {
      throw new UnsafePathError(`Rejected unsafe path segment: "${segment}"`);
    }
    const parts = segment.split(/[/\\]/);
    if (parts.some((part) => part === '..' || part === '')) {
      throw new UnsafePathError(`Rejected traversal path segment: "${segment}"`);
    }
  }

  const resolvedTarget = path.resolve(resolvedRoot, ...segments);
  const relative = path.relative(resolvedRoot, resolvedTarget);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new UnsafePathError(`Resolved path escapes root directory: "${resolvedTarget}"`);
  }

  return resolvedTarget;
}
