import useBaseUrl from '@docusaurus/useBaseUrl';
import { PatternVisualizer } from 'imvisualizer';
import pattern from '!!raw-loader!/src/visualize/apt/big.hexpat';
import { showBig } from '/src/visualize/apt/showBig';

# Big file
Archive files using EA's BIG file format. For MySims they contain UI definition files using `.apt` files.

## Pattern & Preview

<PatternVisualizer pattern={pattern} file={useBaseUrl('/samples/frontend_load_and_welcome_english.big')} visualize={showBig} />
