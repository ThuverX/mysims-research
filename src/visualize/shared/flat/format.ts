const units = ['B', 'KB', 'MB', 'GB'] as const;

export function formatSize(bytes: number): string {
  const step = Math.min(units.length - 1, Math.floor(Math.log2(Math.max(1, bytes)) / 10));
  return `${Number((bytes / 1024 ** step).toFixed(1))} ${units[step] ?? 'B'}`;
}

export const countOf = (count: number, name: string, plural = `${name}s`): string => `${count.toLocaleString('en')} ${count === 1 ? name : plural}`;
