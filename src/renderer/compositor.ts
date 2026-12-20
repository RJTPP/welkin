import type { Holiday } from '../scene/holidays'
import { decorations } from './decorations'
import decorationVertex from './decoration.vert?raw'
import decorationFragment from './decoration.frag?raw'
import type { Painting } from '../scene/calendar'
import type { Passage } from '../scene/passing'
import particleVertex from './particles.vert?raw'
import particleFragment from './particles.frag?raw'
import vertex from './quad.vert?raw'
import skyFragment from './sky.frag?raw'
import { materialMap, type Paintings } from '../scene/painting'
import { motionAt } from '../scene/motion'
import type { skyAt } from '../scene/time'

type Sky = Readonly<ReturnType<typeof skyAt>>

function link(gl: WebGL2RenderingContext, fragment: string, vertexSource = vertex) {
  const program = gl.createProgram()
  if (!program) throw new Error('Could not create a WebGL program.')
  try {
    function attach(kind: number, source: string) {
      const shader = gl.createShader(kind)
      if (!shader) throw new Error('Could not create a WebGL shader.')
      try {
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed.')
        }
        gl.attachShader(program, shader)
      } finally {
        // An attached shader stays alive until its program is deleted.
        gl.deleteShader(shader)
      }
    }
    attach(gl.VERTEX_SHADER, vertexSource)
    attach(gl.FRAGMENT_SHADER, fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'WebGL program link failed.')
    }
    return program
  } catch (error) {
    gl.deleteProgram(program)
    throw error
  }
}

function uniforms<K extends string>(gl: WebGL2RenderingContext, program: WebGLProgram, ...names: K[]) {
  const locations = {} as Record<K, WebGLUniformLocation>
  for (const name of names) {
    const location = gl.getUniformLocation(program, name)
    if (!location) throw new Error(`Missing WebGL uniform: ${name}`)
    locations[name] = location
  }
  return locations
}

/** Owns the canvas context. Recreate from source layers after webglcontextrestored. */
export class Compositor {
  private readonly gl: WebGL2RenderingContext
  private readonly program
  private readonly locations
  private readonly textures: WebGLTexture[] = []
  private lastSky?: Sky
  private viewportWidth = 0
  private viewportHeight = 0
  private season = 0
  private readonly particles
  private readonly particleLocations
  private baseBytes = 0
  private variant?: WebGLTexture

  private decor?: ReturnType<Compositor['createDecor']>
  private active: Holiday[] = []
  private layers: { texture: WebGLTexture; x: number; y: number; width: number; height: number }[] = []

  get textureBytes() {
    const extra = this.layers.reduce((sum, layer) => sum + layer.width * layer.height * 4, 0)
    return this.baseBytes + (this.variant ? 1536 * 1024 * 4 : 0) + extra
  }

  constructor(canvas: HTMLCanvasElement, paintings: Paintings) {
    const gl = canvas.getContext('webgl2', {
      alpha: false, depth: false, antialias: false, powerPreference: 'low-power',
    })
    if (!gl || gl.isContextLost()) throw new Error('WebGL 2 unavailable')
    this.gl = gl
    this.program = link(gl, skyFragment)
    let map: HTMLCanvasElement | undefined
    try {
      this.particles = link(gl, particleFragment, particleVertex)
      this.particleLocations = uniforms(gl, this.particles, 'season', 'seconds', 'vapor', 'master', 'regions', 'night', 'lamps')
      gl.useProgram(this.particles)
      gl.uniform1i(this.particleLocations.regions, 2)
      map = materialMap('rg')
      gl.useProgram(this.program)
      const loc = this.locations = uniforms(gl, this.program,
        'original', 'season', 'eventKind', 'flight', 'sun', 'moon', 'phase', 'altitude', 'cycle', 'cloudOrigins', 'day', 'night', 'morning', 'lamps',
        'master', 'daylight', 'regions')
      let bytes = 0
      const upload = (source: HTMLImageElement | HTMLCanvasElement, name: 'master' | 'daylight' | 'regions') => {
        const index = this.textures.length
        const regions = name === 'regions'
        this.textures.push(this.upload(index, source, regions))
        gl.uniform1i(loc[name], index)
        bytes += source.width * source.height * (regions ? 2 : 4)
      }
      upload(paintings.master, 'master')
      upload(paintings.daylight, 'daylight')
      upload(map, 'regions')
      gl.uniform1i(loc.original, 0)
      this.baseBytes = bytes
    } catch (error) {
      this.dispose()
      throw error
    } finally {
      if (map) map.width = 0
    }
  }

  private upload(index: number, source: HTMLImageElement | HTMLCanvasElement, regions = false) {
    const gl = this.gl
    const texture = gl.createTexture()
    if (!texture) throw new Error('Cannot allocate texture')
    try {
      gl.activeTexture(gl.TEXTURE0 + index)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D, 0, regions ? gl.RG8 : gl.RGBA8,
        regions ? gl.RG : gl.RGBA, gl.UNSIGNED_BYTE, source)
      if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL texture upload failed')
      return texture
    } catch (error) {
      gl.deleteTexture(texture)
      throw error
    }
  }

  // Unit zero always holds the sunset reference for the window mask.
  // Original and summer share its pixels but use different lighting.
  setPainting(choice: Painting, image?: HTMLImageElement) {
    const gl = this.gl
    if (gl.isContextLost()) return
    if (this.variant) gl.deleteTexture(this.variant)
    this.variant = undefined
    if (image) this.variant = this.upload(3, image)
    gl.uniform1i(this.locations.master, image ? 3 : 0)
    this.season = { original: 0, spring: 1, summer: 2, autumn: 3, winter: 4 }[choice]
    gl.uniform1i(this.locations.season, this.season)
  }

  private createDecor() {
    const gl = this.gl
    const program = link(gl, decorationFragment, decorationVertex)
    try {
      return { program, ...uniforms(gl, program, 'rect', 'detail', 'night') }
    } catch (error) {
      gl.deleteProgram(program)
      throw error
    }
  }

  private updateDecor(holidays: Holiday[]) {
    const gl = this.gl
    if (this.active.length === holidays.length && holidays.every((h, i) => this.active[i] === h)) return
    this.active = [...holidays]
    for (const layer of this.layers) gl.deleteTexture(layer.texture)
    this.layers = []
    if (!holidays.length) return
    try {
      this.decor ??= this.createDecor()
    } catch {
      return // Optional shader unavailable. Keep drawing the window.
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    try {
      for (const key of holidays) for (const { x, y, width, height, paint } of decorations[key]) {
        const cutout = document.createElement('canvas')
        try {
          cutout.width = width
          cutout.height = height
          const brush = cutout.getContext('2d')
          if (!brush) continue
          brush.translate(-x, -y)
          paint(brush)
          const texture = this.upload(4, cutout)
          this.layers.push({ x, y, width, height, texture })
        } catch {
          // Skip this prop until the next date/selection change or context restore.
        } finally {
          cutout.width = 0
        }
      }
    } finally {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    }
  }

  draw(sky: Sky, seconds: number, passage?: Passage, particles?: number, holidays: Holiday[] = []) {
    const { gl } = this
    if (gl.isContextLost() || !gl.drawingBufferWidth || !gl.drawingBufferHeight) return
    this.drawScene(sky, seconds, passage, particles)
    if (!holidays.length && !this.active.length) return
    this.updateDecor(holidays)
    if (!this.decor || !this.layers.length) return
    gl.useProgram(this.decor.program)
    gl.uniform1i(this.decor.detail, 4)
    gl.uniform1f(this.decor.night, sky.night)
    gl.activeTexture(gl.TEXTURE4)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    for (const layer of this.layers) {
      gl.bindTexture(gl.TEXTURE_2D, layer.texture)
      gl.uniform4f(this.decor.rect, layer.x, layer.y, layer.width, layer.height)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    gl.disable(gl.BLEND)
    gl.useProgram(this.program)
  }

  private drawScene(sky: Sky, seconds: number, passage?: Passage, particles?: number) {
    const { gl, locations } = this
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl
    if (width !== this.viewportWidth || height !== this.viewportHeight) {
      gl.viewport(0, 0, width, height)
      this.viewportWidth = width
      this.viewportHeight = height
    }
    // The scheduler reuses an immutable sky sample across motion frames.
    // Each new program starts with an empty cache, including after context loss.
    if (sky !== this.lastSky) {
      gl.uniform2f(locations.sun, sky.sunX, sky.sunY)
      gl.uniform2f(locations.moon, sky.moonX, sky.moonY)
      gl.uniform1f(locations.altitude, sky.elevation)
      gl.uniform1f(locations.day, sky.day)
      gl.uniform1f(locations.night, sky.night)
      gl.uniform1f(locations.morning, sky.morning)
      gl.uniform1f(locations.lamps, sky.lamps)
      gl.uniform1f(locations.phase, sky.phase)
      this.lastSky = sky
    }
    const motion = motionAt(seconds)
    gl.uniform1i(locations.eventKind, passage ? { birds: 1, steam: 0, traffic: 3, meteor: 4 }[passage.kind] : 0)
    gl.uniform1f(locations.flight, passage?.progress ?? -1)
    gl.uniform1f(locations.cycle, motion.angle)
    gl.uniform4f(locations.cloudOrigins, motion.bankX, motion.bankY, motion.wispsX, motion.wispsY)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    const showParticles = particles !== undefined && this.season !== 0 && (this.season !== 2 || sky.lamps > 0)
    if (!showParticles && passage?.kind !== 'steam') return

    const loc = this.particleLocations
    gl.useProgram(this.particles)
    gl.uniform1i(loc.master, this.variant ? 3 : 0)
    gl.uniform1i(loc.season, this.season)
    gl.uniform1f(loc.seconds, particles ?? 0)
    gl.uniform1f(loc.night, sky.night)
    gl.uniform1f(loc.lamps, sky.lamps)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
    if (showParticles) {
      gl.uniform1f(loc.vapor, -1)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, [0, 13, 12, 8, 112][this.season])
    }
    if (passage?.kind === 'steam') {
      gl.uniform1f(loc.vapor, passage.progress)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    gl.disable(gl.BLEND)
    gl.useProgram(this.program)
  }

  dispose() {
    this.gl.useProgram(null)
    if (this.decor) this.gl.deleteProgram(this.decor.program)
    for (const layer of this.layers) this.gl.deleteTexture(layer.texture)
    if (this.variant) this.gl.deleteTexture(this.variant)
    for (const texture of this.textures) this.gl.deleteTexture(texture)
    if (this.particles) this.gl.deleteProgram(this.particles)
    this.gl.deleteProgram(this.program)
  }
}
