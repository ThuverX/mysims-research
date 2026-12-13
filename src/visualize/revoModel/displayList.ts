import type { PatternNode } from 'imvisualizer';

/** The GX commands that draw something. The others load matrices, or do nothing. */
const triangles = 0x90;
const triangleStrip = 0x98;

/** Replays a display list. Returns where each corner is in the file, three for every triangle. */
export function readTriangles(displayList: PatternNode): number[] {
  const cornerOffsets: number[] = [];
  for (const command of displayList.get('commands').children) {
    const opcode = command.get('opcode').number;
    if (opcode !== triangles && opcode !== triangleStrip) continue;

    const vertexCount = command.get('vertexCount').number;
    if (vertexCount === 0) continue;

    const vertices = command.get('vertices');
    const vertexStride = vertices.size / vertexCount;
    const vertexOffset = (index: number): number => vertices.offset + index * vertexStride;

    if (opcode === triangles) {
      for (let index = 0; index < vertexCount; index++) cornerOffsets.push(vertexOffset(index));
      continue;
    }

    for (let index = 0; index + 2 < vertexCount; index++) {
      // Every other triangle of a strip is the other way around.
      const isOdd = index % 2 === 1;
      cornerOffsets.push(
        vertexOffset(isOdd ? index + 1 : index),
        vertexOffset(isOdd ? index : index + 1),
        vertexOffset(index + 2),
      );
    }
  }
  return cornerOffsets;
}
