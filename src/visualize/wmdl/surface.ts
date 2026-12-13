import type { Camera } from './camera';
import type { Drawable } from './drawable';
import { attributes, createShader } from './shader';

const vertexSource = `#version 300 es
in vec3 position;
in vec3 normal;
uniform mat4 view;
uniform mat4 projection;
out vec3 facing;

void main() {
  facing = mat3(view) * normal;
  gl_Position = projection * view * vec4(position, 1.0);
}`;

const fragmentSource = `#version 300 es
precision highp float;
in vec3 facing;
uniform vec3 color;
out vec4 result;

void main() {
  float light = 0.5 + 0.5 * max(dot(normalize(facing), normalize(vec3(0.4, 0.7, 0.6))), 0.0);
  result = vec4(color * light, 1.0);
}`;

export interface Surface {
  readonly draw: (drawables: readonly Drawable[], camera: Camera) => void;
}

/** Draws the faces of drawables, each in its own color. */
export function createSurface(gl: WebGL2RenderingContext): Surface {
  const { program, uniforms } = createShader(gl, vertexSource, fragmentSource, ['view', 'projection', 'color']);
  // Used by drawables that have no normals.
  gl.vertexAttrib3f(attributes.normal, 0, 1, 0);

  return {
    draw: (drawables, camera) => {
      gl.useProgram(program);
      gl.uniformMatrix4fv(uniforms.view, false, camera.view);
      gl.uniformMatrix4fv(uniforms.projection, false, camera.projection);
      for (const drawable of drawables) {
        gl.uniform3f(uniforms.color, ...drawable.color);
        gl.bindVertexArray(drawable.vertexArray);
        gl.drawElements(gl.TRIANGLES, drawable.faces.length, gl.UNSIGNED_SHORT, 0);
      }
    },
  };
}
