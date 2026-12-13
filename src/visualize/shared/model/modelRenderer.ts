import type { Camera } from '../../wmdl/camera';
import type { Vector } from './matrix';
import { loadPart, type LoadedPart, type Part } from './part';
import { RenderTarget } from './renderTarget';
import {
  createIdProgram,
  createMeshProgram,
  createOutlineProgram,
  type IdProgram,
  type MeshProgram,
  type OutlineProgram,
} from './shaders';

const outlineWidth = 1.5;

export interface Look {
  readonly hovered: Part | undefined;
  readonly selected: Part | undefined;
  readonly outline: Vector;
  readonly colorOf: (index: number) => Vector;
}

/** Draws parts with WebGL, with an outline around the ones that are hovered or selected. */
export class ModelRenderer {
  private readonly parts: readonly LoadedPart[];
  private readonly mesh: MeshProgram;
  private readonly ids: IdProgram;
  private readonly outline: OutlineProgram;
  /** Holds the number of the part at each pixel, to find what the mouse points at. */
  private readonly idImage: RenderTarget;
  /** Holds the shapes of the parts that get an outline. */
  private readonly maskImage: RenderTarget;
  private idsAreOld = true;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly camera: Camera,
    parts: readonly Part[],
  ) {
    this.mesh = createMeshProgram(gl);
    this.ids = createIdProgram(gl);
    this.outline = createOutlineProgram(gl);
    this.idImage = new RenderTarget(gl);
    this.maskImage = new RenderTarget(gl);
    this.parts = parts.map((part) => loadPart(gl, part));
  }

  resize(): void {
    const { width, height } = this.gl.canvas;
    this.idImage.resize(width, height);
    this.maskImage.resize(width, height);
    this.idsAreOld = true;
  }

  /** Has to be called after the camera moved. */
  moved(): void {
    this.idsAreOld = true;
  }

  draw(look: Look): void {
    const { gl, mesh } = this;
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.useCamera(mesh);
    this.parts.forEach((part, index) => {
      gl.uniform3fv(mesh.uniforms.color, [...look.colorOf(index)]);
      gl.uniform1f(mesh.uniforms.glow, part.target === look.hovered?.target ? 0.16 : 0);
      this.drawPart(part);
    });
    if (look.hovered || look.selected) this.drawOutline(look);
  }

  /** Finds the part at a pixel, counted from the bottom left. */
  partAt(x: number, y: number): number | undefined {
    if (this.idsAreOld) {
      this.drawIds();
      this.idsAreOld = false;
    }
    const [low = 0, high = 0] = this.idImage.readPixel(x, y);
    const partId = low + high * 256;
    return partId > 0 ? partId - 1 : undefined;
  }

  private useCamera({ program, uniforms }: MeshProgram | IdProgram): void {
    const { gl, camera } = this;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.useProgram(program);
    gl.uniformMatrix4fv(uniforms.view, false, camera.view);
    gl.uniformMatrix4fv(uniforms.projection, false, camera.projection);
  }

  private drawPart(part: LoadedPart): void {
    const { gl } = this;
    gl.bindVertexArray(part.vertexArray);
    gl.drawElements(gl.TRIANGLES, part.indices.length, gl.UNSIGNED_INT, 0);
  }

  private drawIds(): void {
    const { gl, ids } = this;
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    this.idImage.draw(() => {
      this.useCamera(ids);
      this.parts.forEach((part, index) => {
        const partId = index + 1;
        gl.uniform4f(ids.uniforms.id, (partId % 256) / 255, Math.floor(partId / 256) / 255, 0, 1);
        this.drawPart(part);
      });
    });
  }

  private drawOutline(look: Look): void {
    const { gl, ids, outline } = this;
    const { width, height } = gl.canvas;
    // Without the depth test, the outline also goes around what is behind other parts.
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.maskImage.draw(() => {
      this.useCamera(ids);
      for (const part of this.parts) {
        const hovered = part.target === look.hovered?.target;
        const selected = part.target === look.selected?.target;
        if (!hovered && !selected) continue;
        gl.uniform4f(ids.uniforms.id, hovered ? 1 : 0, selected ? 1 : 0, 0, 1);
        this.drawPart(part);
      }
    });

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(outline.program);
    gl.bindTexture(gl.TEXTURE_2D, this.maskImage.texture);
    gl.uniform1i(outline.uniforms.mask, 0);
    gl.uniform2f(outline.uniforms.pixel, (outlineWidth * devicePixelRatio) / width, (outlineWidth * devicePixelRatio) / height);
    gl.uniform3fv(outline.uniforms.color, [...look.outline]);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
