import useBaseUrl from '@docusaurus/useBaseUrl';
import { PatternVisualizer } from 'imvisualizer';
import pattern from '!!raw-loader!/src/visualize/str/str.hexpat';
import { showStr } from '/src/visualize/str/showStr';

# Str
String files are used to store translated pieces of game text. They also have an XML counterpart.

## Pattern & Preview

<PatternVisualizer pattern={pattern} file={useBaseUrl('/samples/example.str')} visualize={showStr} />
