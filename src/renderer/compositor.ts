import vertex from './quad.vert?raw';
import skyFragment from './sky.frag?raw';
import layerFragment from './layer.frag?raw';

export type Layer = {
  source: HTMLCanvasElement;
  /** Red channel controls light emission within the artwork. */
  mask?: HTMLCanvasElement;
  /** Left, top, width and height as fractions of the viewport. */
  rect: [number, number, number, number];
  /** Canvas widths per second. Drifting images must tile horizontally. */
  drift?: number;
};

export type Frame = {
  day: number;
  warmth: number;
  sunX: number;
  sunY: number;
  seconds: number;
};

type Surface = {
  image: WebGLTexture;
  mask: WebGLTexture | null;
  rect: Layer['rect'];
  cyclesPerSecond: number;
};

function link(gl: WebGL2RenderingContext, fragment: string) {
  const program = gl.createProgram();
  if (!program) throw new Error('Could not create a WebGL program.');
  try {
    function attach(kind: number, source: string) {
      const shader = gl.createShader(kind);
      if (!shader) throw new Error('Could not create a WebGL shader.');
      try {
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed.');
        }
        gl.attachShader(program, shader);
      } finally {
        // An attached shader stays alive until its program is deleted.
        gl.deleteShader(shader);
      }
    }
    attach(gl.VERTEX_SHADER, vertex);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'WebGL program link failed.');
    }
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  }
}

function uniforms<K extends string>(gl: WebGL2RenderingContext, program: WebGLProgram, ...names: K[]) {
  const locations = {} as Record<K, WebGLUniformLocation>;
  for (const name of names) {
    const location = gl.getUniformLocation(program, name);
    if (!location) throw new Error(`Missing WebGL uniform: ${name}`);
    locations[name] = location;
  }
  return locations;
}

/** Owns the canvas context. Recreate from source layers after webglcontextrestored. */
export class Compositor {
  private readonly gl: WebGL2RenderingContext;
  private readonly programs: WebGLProgram[] = [];
  private readonly textures: WebGLTexture[] = [];
  private readonly surfaces: Surface[] = [];
  private readonly sky;
  private readonly layer;
  private readonly skyUniforms;
  private readonly layerUniforms;
  /** Base texture storage, excluding framebuffer and implementation overhead. */
  readonly textureBytes: number;

  constructor(canvas: HTMLCanvasElement, layers: Layer[]) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      depth: false,
      antialias: false,
      powerPreference: 'low-power',
    });
    if (!gl || gl.isContextLost()) throw new Error('WebGL 2 unavailable.');
    this.gl = gl;

    try {
      this.sky = link(gl, skyFragment);
      this.programs.push(this.sky);
      this.layer = link(gl, layerFragment);
      this.programs.push(this.layer);
      this.skyUniforms = uniforms(gl, this.sky, 'rect', 'aspect', 'sun', 'day', 'warmth');
      this.layerUniforms = uniforms(
        gl, this.layer, 'rect', 'day', 'warmth', 'artwork', 'mask', 'hasMask', 'offsetX',
      );
      gl.useProgram(this.layer);
      gl.uniform1i(this.layerUniforms.artwork, 0);
      gl.uniform1i(this.layerUniforms.mask, 1);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

      let bytes = 0;
      const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
      const upload = (source: HTMLCanvasElement, repeat: boolean, mask: boolean) => {
        const { width, height } = source;
        if (!width || !height || width > limit || height > limit) {
          throw new Error(`Invalid texture size: ${width} × ${height}`);
        }
        const texture = gl.createTexture();
        if (!texture) throw new Error('Could not allocate WebGL texture.');
        this.textures.push(texture);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, mask ? gl.R8 : gl.RGBA8,
          mask ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, source);
        if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL texture upload failed.');
        bytes += width * height * (mask ? 1 : 4);
        return texture;
      };

      for (const { source, mask, rect, drift = 0 } of layers) {
        if (!rect.every(Number.isFinite) || rect[2] <= 0 || rect[3] <= 0) {
          throw new Error('Invalid layer rectangle.');
        }
        this.surfaces.push({
          image: upload(source, drift !== 0, false),
          mask: mask ? upload(mask, drift !== 0, true) : null,
          rect: [...rect],
          cyclesPerSecond: drift / rect[2],
        });
      }
      this.textureBytes = bytes;
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  draw({ day, warmth, sunX, sunY, seconds }: Frame): void {
    const { gl, skyUniforms: sky, layerUniforms: layer } = this;
    if (!this.programs.length || gl.isContextLost()) return;
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    if (!width || !height) return;
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    gl.useProgram(this.sky);
    gl.uniform4f(sky.rect, 0, 0, 1, 1);
    gl.uniform1f(sky.aspect, width / height);
    gl.uniform2f(sky.sun, sunX, sunY);
    gl.uniform1f(sky.day, day);
    gl.uniform1f(sky.warmth, warmth);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    gl.useProgram(this.layer);
    gl.uniform1f(layer.day, day);
    gl.uniform1f(layer.warmth, warmth);
    for (const surface of this.surfaces) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, surface.image);
      gl.activeTexture(gl.TEXTURE1);
      // The unused mask sampler must still have a complete texture.
      gl.bindTexture(gl.TEXTURE_2D, surface.mask ?? surface.image);
      gl.uniform1i(layer.hasMask, surface.mask ? 1 : 0);
      gl.uniform1f(layer.offsetX, (seconds * surface.cyclesPerSecond) % 1);
      gl.uniform4fv(layer.rect, surface.rect);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  dispose(): void {
    const gl = this.gl;
    if (this.programs.length) gl.useProgram(null);
    for (const texture of this.textures) gl.deleteTexture(texture);
    for (const program of this.programs) gl.deleteProgram(program);
    this.surfaces.length = this.textures.length = this.programs.length = 0;
  }
}
