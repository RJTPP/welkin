import vertex from './quad.vert?raw'
import skyFragment from './sky.frag?raw'
import { materialMap, type Paintings } from '../scene/painting'
import { motionAt } from '../scene/motion'
import type { skyAt } from '../scene/time'

type Frame = ReturnType<typeof skyAt> & { seconds: number }

function link(gl: WebGL2RenderingContext, fragment: string) {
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
    attach(gl.VERTEX_SHADER, vertex)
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
  readonly textureBytes: number

  constructor(canvas: HTMLCanvasElement, paintings: Paintings) {
    const gl = canvas.getContext('webgl2', {
      alpha: false, depth: false, antialias: false, powerPreference: 'low-power',
    })
    if (!gl || gl.isContextLost()) throw new Error('WebGL 2 unavailable')
    this.gl = gl
    this.program = link(gl, skyFragment)
    const map = materialMap()
    try {
      gl.useProgram(this.program)
      const loc = this.locations = uniforms(gl, this.program,
        'sun', 'moon', 'phase', 'altitude', 'cycle', 'cloudOrigins', 'day', 'night', 'morning', 'lamps',
        'master', 'daylight', 'regions')
      let bytes = 0
      const upload = (source: HTMLImageElement | HTMLCanvasElement, name: 'master' | 'daylight' | 'regions') => {
        const texture = gl.createTexture()
        if (!texture) throw new Error('Could not allocate texture')
        const index = this.textures.length
        this.textures.push(texture)
        gl.activeTexture(gl.TEXTURE0 + index)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source)
        if (gl.getError() !== gl.NO_ERROR) throw new Error('WebGL texture upload failed')
        gl.uniform1i(loc[name], index)
        bytes += source.width * source.height * 4
      }
      upload(paintings.master, 'master')
      upload(paintings.daylight, 'daylight')
      upload(map, 'regions')
      this.textureBytes = bytes
    } catch (error) {
      this.dispose()
      throw error
    } finally {
      map.width = 0
    }
  }

  draw(frame: Frame) {
    const { gl, locations } = this
    if (gl.isContextLost() || !gl.drawingBufferWidth || !gl.drawingBufferHeight) return
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.uniform2f(locations.sun, frame.sunX, frame.sunY)
    gl.uniform2f(locations.moon, frame.moonX, frame.moonY)
    gl.uniform1f(locations.altitude, frame.elevation)
    gl.uniform1f(locations.day, frame.day)
    gl.uniform1f(locations.night, frame.night)
    gl.uniform1f(locations.morning, frame.morning)
    gl.uniform1f(locations.lamps, frame.lamps)
    gl.uniform1f(locations.phase, frame.phase)
    const motion = motionAt(frame.seconds)
    gl.uniform1f(locations.cycle, motion.angle)
    gl.uniform4f(locations.cloudOrigins, motion.bankX, motion.bankY, motion.wispsX, motion.wispsY)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  dispose() {
    this.gl.useProgram(null)
    for (const texture of this.textures) this.gl.deleteTexture(texture)
    this.gl.deleteProgram(this.program)
  }
}
