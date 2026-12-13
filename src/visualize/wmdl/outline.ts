import type { Camera } from './camera';
import type { Drawable } from './drawable';
import type { Vector } from './matrix';
import { createShader } from './shader';

const maskVertexSource = `#version 300 es
in vec3 position;
uniform mat4 view;
uniform mat4 projection;

void main() {
  gl_Position = projection * view * vec4(position, 1.0);
}`;

const maskFragmentSource = `#version 300 es
precision mediump float;
out vec4 result;

void main() {
  result = vec4(1.0);
}`;

/** One triangle that covers the whole canvas. */
const screenVertexSource = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

/** Colors the pixels outside of the mask that are closer to it than the width of the line. */
const outlineFragmentSource = `#version 300 es
precision highp float;
uniform sampler2D mask;
uniform vec3 color;
uniform float width;
uniform float opacity;
out vec4 result;

void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  ivec2 last = textureSize(mask, 0) - 1;
  if (texelFetch(mask, pixel, 0).r > 0.5) discard;
  int reach = int(ceil(width));
  float nearest = width + 1.0;
  for (int y = -reach; y <= reach; y++) {
    for (int x = -reach; x <= reach; x++) {
      ivec2 neighbor = clamp(pixel + ivec2(x, y), ivec2(0), last);
      if (texelFetch(mask, neighbor, 0).r > 0.5) nearest = min(nearest, length(vec2(x, y)));
    }
  }
  result = vec4(color, 1.0) * clamp(width + 0.5 - nearest, 0.0, 1.0) * opacity;
}`;

export interface OutlineStyle {
  /** Thickness in pixels. */
  readonly width: number;
  readonly color: Vector;
  readonly opacity: number;
}

export interface Outline {
  /** Draws a line around the silhouette of a drawable, also where others cover it. */
  readonly draw: (drawable: Drawable, camera: Camera, style: OutlineStyle) => void;
}

export function createOutline(gl: WebGL2RenderingContext): Outline {
  const mask = createShader(gl, maskVertexSource, maskFragmentSource, ['view', 'projection']);
  const line = createShader(gl, screenVertexSource, outlineFragmentSource, ['color', 'width', 'opacity']);
  const noVertices = gl.createVertexArray();

  const texture = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  let size = { width: 0, height: 0 };
  const matchCanvasSize = (): void => {
    const { width, height } = gl.canvas;
    if (size.width === width && size.height === height) return;
    size = { width, height };
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, width, height, 0, gl.RED, gl.UNSIGNED_BYTE, null);
  };

  return {
    draw: (drawable, camera, { width, color, opacity }) => {
      gl.disable(gl.DEPTH_TEST);

      matchCanvasSize();
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(mask.program);
      gl.uniformMatrix4fv(mask.uniforms.view, false, camera.view);
      gl.uniformMatrix4fv(mask.uniforms.projection, false, camera.projection);
      gl.bindVertexArray(drawable.vertexArray);
      gl.drawElements(gl.TRIANGLES, drawable.faces.length, gl.UNSIGNED_SHORT, 0);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(line.program);
      gl.uniform3f(line.uniforms.color, ...color);
      gl.uniform1f(line.uniforms.width, width);
      gl.uniform1f(line.uniforms.opacity, opacity);
      gl.bindVertexArray(noVertices);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST);
    },
  };
}
