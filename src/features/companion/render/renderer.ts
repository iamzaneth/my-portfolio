import { coat, createRig, poseOrbit } from './rig'
import { createSkin } from './skin'
import type { Companion } from '../simulation/companion.ts'

// The coat is a single dynamic mesh. Only facial details and accessories
// use the instanced geometry.
const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in mat4 model;
layout(location=5) in vec4 material;
layout(location=6) in float taper;
layout(location=7) in vec3 gradient;
uniform float view;
uniform bool skin;
uniform float contour;
out vec3 normal;
out vec4 color;
void main(){
  if (skin) {
    gl_Position = vec4(point.xy * view, -point.z / 180., 1.);
    normal = normalize(gradient);
    color = material;
    if (contour > 0.) {
      gl_Position.xy += normal.xy * view * contour;
      gl_Position.z = .9;
      color = vec4(mix(vec3(.76,.87,1.), vec3(.91,.82,1.), normal.x*.5+.5),1.);
    }
    return;
  }
  float width = 1.0 - taper * point.y;
  vec3 p = point * vec3(width,1.,width);
  vec3 n = vec3(point.x, point.y * width + taper * dot(point.xz,point.xz), point.z);
  vec3 position = (model * vec4(p,1.)).xyz;
  gl_Position = vec4(position.xy * view, -position.z / 180., 1.);
  normal = normalize(transpose(inverse(mat3(model))) * n);
  color = material;
}`
const fragment = `#version 300 es
precision highp float;
in vec3 normal;
in vec4 color;
uniform vec3 flight;
out vec4 pixel;
void main(){
  vec3 n = normalize(normal);
  vec3 light = normalize(vec3(-.45,.82,.62));
  float diffuse = max(0.,dot(n,light));
  float rim = pow(1.-clamp(n.z,0.,1.), 1.8);
  float sheen = pow(max(0.,dot(n,normalize(light+vec3(0.,0.,1.)))), 16.);
  vec3 edge = mix(vec3(.39,.69,1.),vec3(.78,.51,1.),n.x*.5+.5);
  vec3 sky = mix(vec3(.047,.024,.085), vec3(.032,.064,.12), n.y*.5+.5);
  float reflection = max(0.,dot(n.xy,flight.xy)*flight.z);
  vec3 shaded = color.rgb * (.62 + diffuse * .76) + sky * (.22 + .32 * diffuse)
    + edge * (rim*(.34+.42*reflection) + .068*sheen + .085*reflection);
  pixel = vec4(mix(shaded, color.rgb, color.a), 1.);
}`

export function createOrbitRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!gl) return null

  const program = gl.createProgram()!
  const surface = gl.createVertexArray(), details = gl.createVertexArray()
  const skinVertices = gl.createBuffer(), skinFaces = gl.createBuffer()
  const vertices = gl.createBuffer(), indices = gl.createBuffer(), transforms = gl.createBuffer()
  function dispose() {
    gl!.deleteProgram(program)
    for (const buffer of [vertices, indices, transforms, skinVertices, skinFaces]) gl!.deleteBuffer(buffer)
    gl!.deleteVertexArray(surface)
    gl!.deleteVertexArray(details)
  }
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose()
    return null
  }
  gl.useProgram(program)
  const rig = createRig()
  const skin = createSkin()
  const view = gl.getUniformLocation(program, 'view')
  const flight = gl.getUniformLocation(program, 'flight')
  const skinMode = gl.getUniformLocation(program, 'skin')
  const contour = gl.getUniformLocation(program, 'contour')
  gl.bindVertexArray(surface)
  gl.bindBuffer(gl.ARRAY_BUFFER, skinVertices)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, skinFaces)
  gl.bufferData(gl.ARRAY_BUFFER, skin.vertices.byteLength, gl.DYNAMIC_DRAW)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, skin.faces.byteLength, gl.DYNAMIC_DRAW)
  for (const location of [0,7]) {
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 24, location ? 12 : 0)
  }
  gl.bindVertexArray(details)
  const positions = [], faces = []
  const rings = 16, segments = 24
  for (let row = 0; row <= rings; row++) {
    const a = row * Math.PI / rings
    for (let col = 0; col <= segments; col++) {
      const b = col * Math.PI * 2 / segments
      positions.push(Math.sin(a)*Math.cos(b), Math.cos(a), Math.sin(a)*Math.sin(b))
      if (row && col) {
        const i = row * (segments+1) + col, j = i - segments - 1
        faces.push(j-1, j, i, j-1, i, i-1)
      }
    }
  }
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW)
  const stride = 21, instances = new Float32Array(96 * stride)
  gl.bindBuffer(gl.ARRAY_BUFFER, transforms)
  gl.bufferData(gl.ARRAY_BUFFER, instances.byteLength, gl.DYNAMIC_DRAW)
  for (let i = 1; i <= 6; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, i === 6 ? 1 : 4, gl.FLOAT, false, stride*4, (i-1)*16)
    gl.vertexAttribDivisor(i, 1)
  }
  return {
    dispose,
    draw(cat: Companion, lookX: number, lookY: number, size: number) {
      let offset = 0
      skin.reset()
      poseOrbit(cat, lookX, lookY, (transform, color, emission, taper, softness, capsule) => {
        if (softness) return skin.add(transform, taper, softness, capsule)
        instances.set(transform, offset)
        offset += 16
        instances[offset++] = (color >> 16) / 255
        instances[offset++] = ((color >> 8) & 255) / 255
        instances[offset++] = (color & 255) / 255
        instances[offset++] = emission
        instances[offset++] = taper
      }, rig)
      const body = skin.build()
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform1f(view, 2 * cat.scale / size)
      const strength = .46*cat.swim.burst+.5*cat.swim.kick-.82*cat.swim.brake
      const inverse = 1/Math.max(100,cat.speed)
      gl.uniform3f(flight,-cat.vx*inverse,cat.vy*inverse,strength)
      gl.uniform1i(skinMode, 1)
      gl.bindVertexArray(surface)
      gl.vertexAttrib4f(5, (coat>>16)/255, ((coat>>8)&255)/255, (coat&255)/255, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, skinVertices)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, body.vertices, 0, body.vertexCount*6)
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, body.faces, 0, body.indexCount)
      // Keep the expanded silhouette behind the whole coat so it never
      // outlines an individual joint or an overlapping paw.
      gl.uniform1f(contour,1.8)
      gl.cullFace(gl.FRONT)
      gl.drawElements(gl.TRIANGLES, body.indexCount, gl.UNSIGNED_SHORT, 0)
      gl.cullFace(gl.BACK)
      gl.uniform1f(contour,0)
      gl.drawElements(gl.TRIANGLES, body.indexCount, gl.UNSIGNED_SHORT, 0)
      gl.uniform1i(skinMode, 0)
      gl.bindVertexArray(details)
      gl.bindBuffer(gl.ARRAY_BUFFER, transforms)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, instances, 0, offset)
      gl.drawElementsInstanced(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0, offset / stride)
    },
  }
}
