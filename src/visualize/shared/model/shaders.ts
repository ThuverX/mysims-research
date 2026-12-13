/** The places of the vertex attributes, which are the same in every program. */
export const attributes = { position: 0, normal: 1 } as const;

const meshVertex = `#version 300 es
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;
uniform mat4 view;
uniform mat4 projection;
out vec3 place;
out vec3 facing;

void main() {
  vec4 seen = view * vec4(position, 1.0);
  place = seen.xyz;
  facing = mat3(view) * normal;
  gl_Position = projection * seen;
}`;

const meshFragment = `#version 300 es
precision highp float;
in vec3 place;
in vec3 facing;
uniform vec3 color;
uniform float glow;
out vec4 result;

void main() {
  // Without a normal, the side that the triangle faces is used.
  vec3 flatNormal = cross(dFdx(place), dFdy(place));
  vec3 normal = normalize(dot(facing, facing) > 0.0 ? facing : flatNormal);
  if (dot(normal, place) > 0.0) normal = -normal;
  float key = max(dot(normal, normalize(vec3(0.4, 0.8, 0.6))), 0.0);
  float fill = max(dot(normal, normalize(vec3(-0.7, 0.1, 0.5))), 0.0);
  vec3 lit = color * (0.5 + 0.5 * key + 0.18 * fill);
  result = vec4(mix(lit, vec3(1.0), glow), 1.0);
}`;

const idFragment = `#version 300 es
precision highp float;
uniform vec4 id;
out vec4 result;

void main() {
  result = id;
}`;

/** One triangle that covers the whole canvas. */
const screenVertex = `#version 300 es
out vec2 corner;

void main() {
  corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Draws a line around everything in the mask: red holds the hovered part, green the selected one. */
const outlineFragment = `#version 300 es
precision highp float;
in vec2 corner;
uniform sampler2D mask;
uniform vec2 pixel;
uniform vec3 color;
out vec4 result;

void main() {
  vec2 inside = texture(mask, corner).rg;
  vec2 around = vec2(0.0);
  for (int step = 0; step < 16; step++) {
    float angle = float(step) * 0.3926991;
    around = max(around, texture(mask, corner + vec2(cos(angle), sin(angle)) * pixel).rg);
  }
  vec2 edge = around * (1.0 - inside);
  float strength = max(edge.r, edge.g) * 0.75;
  if (strength < 0.05) discard;
  result = vec4(color * strength, strength);
}`;

export interface Program<Name extends string> {
  readonly program: WebGLProgram;
  readonly uniforms: Readonly<Record<Name, WebGLUniformLocation | null>>;
}

function createProgram<Name extends string>(gl: WebGL2RenderingContext, vertex: string, fragment: string, names: readonly Name[]): Program<Name> {
  const program = gl.createProgram();
  if (!program) throw new Error('The shader could not be created');
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('The shader could not be created');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'The shader is not valid');
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'The shader is not valid');
  const uniforms = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Program<Name>['uniforms'];
  return { program, uniforms };
}

export type MeshProgram = Program<'view' | 'projection' | 'color' | 'glow'>;
export type IdProgram = Program<'view' | 'projection' | 'id'>;
export type OutlineProgram = Program<'mask' | 'pixel' | 'color'>;

export const createMeshProgram = (gl: WebGL2RenderingContext): MeshProgram =>
  createProgram(gl, meshVertex, meshFragment, ['view', 'projection', 'color', 'glow']);

export const createIdProgram = (gl: WebGL2RenderingContext): IdProgram => createProgram(gl, meshVertex, idFragment, ['view', 'projection', 'id']);

export const createOutlineProgram = (gl: WebGL2RenderingContext): OutlineProgram =>
  createProgram(gl, screenVertex, outlineFragment, ['mask', 'pixel', 'color']);
