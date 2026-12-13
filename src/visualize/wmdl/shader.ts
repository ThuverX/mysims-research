/** The locations of the vertex attributes, which are the same in every program. */
export const attributes = { position: 0, normal: 1 };

/** A linked program, with the locations of its uniforms by name. */
export interface Shader<Name extends string> {
  readonly program: WebGLProgram;
  readonly uniforms: Readonly<Record<Name, WebGLUniformLocation | null>>;
}

export function createShader<Name extends string>(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
  uniformNames: readonly Name[],
): Shader<Name> {
  const program = gl.createProgram();
  if (!program) throw new Error('The shader program could not be created');
  const parts = [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]] as const;
  for (const [type, source] of parts) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('The shader could not be created');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'The shader is not valid');
    gl.attachShader(program, shader);
  }
  for (const [name, location] of Object.entries(attributes)) gl.bindAttribLocation(program, location, name);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'The shader is not valid');

  const locations = uniformNames.map((name) => [name, gl.getUniformLocation(program, name)] as const);
  return { program, uniforms: Object.fromEntries(locations) as Record<Name, WebGLUniformLocation | null> };
}
