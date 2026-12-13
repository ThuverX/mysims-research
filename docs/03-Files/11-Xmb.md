import useBaseUrl from '@docusaurus/useBaseUrl';
import { PatternVisualizer } from 'imvisualizer';
import pattern from '!!raw-loader!/src/visualize/xmb/xmb.hexpat';
import { showXmb } from '/src/visualize/xmb/showXmb';

# XMB

XMB files are a binary XML format, it is not used everywhere and some files have even been switched to XML and back to XMB depending on the game version.

The neighbours and children here act like linked lists.

## Pattern & Preview

<PatternVisualizer pattern={pattern} file={useBaseUrl('/samples/example.xmb')} visualize={showXmb} />