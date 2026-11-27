import { boneCount, createCatModel, createCatRig, vertexStride, type CatPose } from '../../../assets/source/mascot/character.ts'
import { catPalette } from './catSprites'
import { matrix, type Quaternion } from './spatialMath'

// A single tiny, nearest-sampled surface. There is no runtime scene engine,
// texture atlas for directions, transparency crossfade, or CSS card rotation.
const vertexSource = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aDark;
attribute vec3 aBase;
attribute vec3 aLight;
attribute float aBone;
attribute float aEmission;
uniform mat4 uBones[${boneCount}];
uniform mat4 uRoot;
uniform mat4 uProjection;
varying vec3 vNormal;
varying vec3 vDark;
varying vec3 vBase;
varying vec3 vLight;
varying float vEmission;
void main() {
  mat4 bone = uBones[int(aBone)];
  gl_Position = uProjection * uRoot * bone * vec4(aPosition, 1.0);
  vNormal = mat3(uRoot) * mat3(bone) * aNormal;
  vDark = aDark; vBase = aBase; vLight = aLight; vEmission = aEmission;
}`
const fragmentSource = `
precision mediump float;
varying vec3 vNormal;
varying vec3 vDark;
varying vec3 vBase;
varying vec3 vLight;
varying float vEmission;
void main() {
  float light = dot(normalize(vNormal), vec3(-.38,.63,.67));
  vec3 color = vEmission > .45 || light > .45 ? vLight : light > -.25 ? vBase : vDark;
  gl_FragColor = vec4(color, 1.0);
}`
const screenVertex = `attribute vec2 aPosition; varying vec2 vUV;
void main() { gl_Position = vec4(aPosition,0.,1.); vUV = aPosition * .5 + .5; }`
const screenFragment = `precision mediump float; uniform sampler2D uImage; uniform vec2 uPixel; varying vec2 vUV;
void main() {
  vec4 c = texture2D(uImage, vUV);
  if (c.a < .5) {
    float a = max(max(texture2D(uImage,vUV+vec2(uPixel.x,0.)).a,texture2D(uImage,vUV-vec2(uPixel.x,0.)).a),
      max(texture2D(uImage,vUV+vec2(0.,uPixel.y)).a,texture2D(uImage,vUV-vec2(0.,uPixel.y)).a));
    c = vec4(.0784,.1059,.1961,a);
  }
  gl_FragColor = vec4(c.rgb * c.a, c.a);
}`

export function createCatRenderer(canvas: HTMLCanvasElement, onLost: () => void) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: true, premultipliedAlpha: true, powerPreference: 'low-power' })
  if (!gl) return null
  const buffers: WebGLBuffer[] = [], shaders: WebGLShader[] = [], programs: WebGLProgram[] = []
  let texture: WebGLTexture | null = null, depth: WebGLRenderbuffer | null = null, target: WebGLFramebuffer | null = null
  function dispose() {
    buffers.forEach(b => gl!.deleteBuffer(b)); shaders.forEach(s => gl!.deleteShader(s)); programs.forEach(p => gl!.deleteProgram(p))
    gl!.deleteTexture(texture); gl!.deleteRenderbuffer(depth); gl!.deleteFramebuffer(target)
    canvas.removeEventListener('webglcontextlost', lost)
  }
  function lost(event: Event) { event.preventDefault(); onLost() }
  try {
    function program(vertex: string, fragment: string) {
      const program = gl!.createProgram()!
      programs.push(program)
      for (const [type, source] of [[gl!.VERTEX_SHADER, vertex], [gl!.FRAGMENT_SHADER, fragment]] as const) {
        const shader = gl!.createShader(type)!
        shaders.push(shader); gl!.shaderSource(shader, source); gl!.compileShader(shader)
        if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(shader) ?? 'Mascot shader unavailable')
        gl!.attachShader(program, shader)
      }
      gl!.linkProgram(program)
      if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) throw new Error('Mascot shader link failed')
      return program
    }
    const modelProgram = program(vertexSource, fragmentSource), screenProgram = program(screenVertex, screenFragment)
    const mesh = createCatModel(catPalette), vertexCount = mesh.length / vertexStride
    const rig = createCatRig(), root = new Float32Array(16)
    const projection = new Float32Array(16), focal = 1 / Math.tan(26 * Math.PI / 360)
    projection[0] = focal; projection[5] = focal; projection[10] = -410 / 390; projection[11] = -1; projection[14] = -8000 / 390
    const meshBuffer = gl.createBuffer()!, screenBuffer = gl.createBuffer()!
    buffers.push(meshBuffer, screenBuffer)
    gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW)
    const attributes = [['aPosition', 3, 0], ['aNormal', 3, 3], ['aDark', 3, 6], ['aBase', 3, 9], ['aLight', 3, 12], ['aBone', 1, 15], ['aEmission', 1, 16]] as const
    const locations = attributes.map(([name, count, offset]) => ({ location: gl.getAttribLocation(modelProgram, name), count, offset }))
    gl.bindBuffer(gl.ARRAY_BUFFER, screenBuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW)
    const screenLocation = gl.getAttribLocation(screenProgram, 'aPosition')
    const bonesLocation = gl.getUniformLocation(modelProgram, 'uBones[0]'), rootLocation = gl.getUniformLocation(modelProgram, 'uRoot')
    const projectionLocation = gl.getUniformLocation(modelProgram, 'uProjection')
    gl.useProgram(modelProgram); gl.uniformMatrix4fv(projectionLocation, false, projection)
    texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, canvas.width, canvas.height)
    target = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth)
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Mascot surface unavailable')
    gl.useProgram(screenProgram); gl.uniform1i(gl.getUniformLocation(screenProgram, 'uImage'), 0)
    gl.uniform2f(gl.getUniformLocation(screenProgram, 'uPixel'), 1 / canvas.width, 1 / canvas.height)
    gl.viewport(0, 0, canvas.width, canvas.height)
    canvas.addEventListener('webglcontextlost', lost)
    return {
      render(pose: CatPose, orientation: Quaternion, depth = 0) {
        if (gl.isContextLost()) return
        gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND)
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.useProgram(modelProgram); gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer)
        locations.forEach(({ location, count, offset }) => { gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location, count, gl.FLOAT, false, vertexStride * 4, offset * 4) })
        gl.uniformMatrix4fv(bonesLocation, false, rig.update(pose))
        // The button follows the projected center and scales its hit region. Cancel
        // that CSS magnification here while changing real camera distance, so
        // internal foreshortening also responds to depth rather than scaling a view.
        const distance = 1 - depth
        projection[0] = focal * distance; projection[5] = focal * distance
        gl.uniformMatrix4fv(projectionLocation, false, projection)
        gl.uniformMatrix4fv(rootLocation, false, matrix(root, orientation, 0, 3, -200 * distance))
        gl.drawArrays(gl.TRIANGLES, 0, vertexCount)
        locations.forEach(({ location }) => gl.disableVertexAttribArray(location))
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.DEPTH_TEST)
        gl.useProgram(screenProgram); gl.bindBuffer(gl.ARRAY_BUFFER, screenBuffer)
        gl.enableVertexAttribArray(screenLocation); gl.vertexAttribPointer(screenLocation, 2, gl.FLOAT, false, 0, 0)
        gl.bindTexture(gl.TEXTURE_2D, texture); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disableVertexAttribArray(screenLocation)
      },
      dispose,
      triangles: vertexCount / 3,
    }
  } catch {
    dispose()
    return null
  }
}
