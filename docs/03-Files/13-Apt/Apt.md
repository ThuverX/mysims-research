import useBaseUrl from '@docusaurus/useBaseUrl';
import { PatternVisualizer } from 'imvisualizer';
import pattern from '!!raw-loader!/src/visualize/apt/apt.hexpat';
import { showApt } from '/src/visualize/apt/showApt';

# Apt File

## Pattern & Preview

<PatternVisualizer pattern={pattern} file={useBaseUrl('/samples/frontend_load_and_welcome_english.apt')} visualize={showApt} className="preview-tall" />
