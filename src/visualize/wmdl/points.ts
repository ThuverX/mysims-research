import type { Camera } from './camera';
import type { Drawable } from './drawable';
import type { Vector } from './matrix';
import { createShader } from './shader';

const vertexSource = `#version 300 es
in vec3 position;
uniform mat4 view;
uniform mat4 projection;
uniform float size;

void main() {
  gl_Position = projection * view * vec4(position, 1.0);
  gl_PointSize = size;
}`;

/** A round dot with a border. */
const fragmentSource = `#version 300 es
precision highp float;
uniform highp float size;
uniform float border;
uniform vec3 color;
uniform vec3 borderColor;
out vec4 result;

void main() {
  float inside = size * (0.5 - length(gl_PointCoord - 0.5));
  vec3 shade = mix(borderColor, color, clamp(inside - border + 0.5, 0.0, 1.0));
  result = vec4(shade, 1.0) * clamp(inside, 0.0, 1.0);
}`;

export interface PointStyle {
  /** Diameter in pixels, with the border. */
  readonly size: number;
  readonly border: number;
  readonly color: Vector;
  readonly borderColor: Vector;
}

export interface Points {
  /** Draws one vertex, also when faces cover it. */
  readonly draw: (drawable: Drawable, vertex: number, camera: Camera, style: PointStyle) => void;
}

export function createPoints(gl: WebGL2RenderingContext): Points {
  const { program, uniforms } = createShader(gl, vertexSource, fragmentSource, ['view', 'projection', 'size', 'border', 'color', 'borderColor']);

  return {
    draw: (drawable, vertex, camera, style) => {
      gl.useProgram(program);
      gl.uniformMatrix4fv(uniforms.view, false, camera.view);
      gl.uniformMatrix4fv(uniforms.projection, false, camera.projection);
      gl.uniform1f(uniforms.size, style.size);
      gl.uniform1f(uniforms.border, style.border);
      gl.uniform3f(uniforms.color, ...style.color);
      gl.uniform3f(uniforms.borderColor, ...style.borderColor);
      gl.bindVertexArray(drawable.vertexArray);
      gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.POINTS, vertex, 1);
      gl.enable(gl.DEPTH_TEST);
    },
  };
}
