import useBaseUrl from '@docusaurus/useBaseUrl';
import { PatternVisualizer } from 'imvisualizer';
import pattern from '!!raw-loader!/src/visualize/apt/const.hexpat';
import { showConst } from '/src/visualize/apt/showConst';

# Apt const

Describes constants used in the main `.apt` file. Also contains the read offset for the main `.apt` file, requiring this to be read first.

## Pattern & Preview

<PatternVisualizer pattern={pattern} file={useBaseUrl('/samples/frontend_load_and_welcome_english.const')} visualize={showConst} />
