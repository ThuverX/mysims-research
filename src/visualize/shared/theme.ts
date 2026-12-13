/** The colors of a preview. They follow the light or dark mode of the page. */
export interface Theme {
  readonly surface: string;
  readonly raised: string;
  readonly text: string;
  readonly muted: string;
  readonly line: string;
  /** Vibrant colors that stay apart from each other, also for color blind readers. */
  readonly palette: readonly string[];
}

const light: Theme = {
  surface: '#ffffff',
  raised: '#f4f5f7',
  text: '#191919',
  muted: '#666666',
  line: '#dcdfe3',
  palette: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
};

const dark: Theme = {
  surface: '#1b1b1d',
  raised: '#2a2b2e',
  text: '#efefef',
  muted: '#a3a3a3',
  line: '#44464b',
  palette: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
};

export const currentTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? dark : light);

/** Calls `listener` when the reader switches between light and dark mode. Returns a function that stops this. */
export function onThemeChange(listener: () => void): () => void {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

/** The color at a position of the palette, which starts over at the end. */
export const paletteColor = (theme: Theme, index: number): string => theme.palette[index % theme.palette.length] ?? theme.text;
