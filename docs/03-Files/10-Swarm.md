import useBaseUrl from '@docusaurus/useBaseUrl';
import { PatternVisualizer } from 'imvisualizer';
import pattern from '!!raw-loader!/src/visualize/swarm/swarm.hexpat';
import { showSwarm } from '/src/visualize/swarm/showSwarm';

# Swarm

Swarm is the particle effect system used in many Maxis games. Swarm files (`.swm`) are plain text.
MySims starts with `GameData/Effects/config.swm`, which loads other Swarm files with `sinclude`.

## Structure

Lines starting with `#` are comments; `#` can also start a comment at the end of a command.
A `timeline realTime` block can contain named `particles` and `effect` blocks. Each block
closes with `end`. A `particles` block defines an emitter, and an `effect` block lists the
emitters that play together.

| Command | What it describes |
|---|---|
| `life`, `rate` | How long particles live and how often the emitter spawns them |
| `source`, `emit` | Where particles spawn and their initial direction and speed |
| `force` | Gravity, drag and wind after spawning |
| `size`, `alpha`, `color255` | Particle size, opacity and RGB color; lists of size or opacity values describe changes over a particle's lifetime |
| `texture`, `align`, `stretch` | Which texture particles use, how they’re oriented, and how much they stretch |

## Pattern & Preview

The preview draws particles as colored quads using the emitter settings in the loaded file.
It shows their motion, size, opacity, stretch, and alignment without using textures.

<PatternVisualizer pattern={pattern} file={useBaseUrl('/samples/FountianEffects.swm')} visualize={showSwarm} className="preview-tall" />
