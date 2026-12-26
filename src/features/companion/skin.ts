// Surface nets over a smooth union. The bones are only control volumes:
// a cell crossed by the coat contributes one shared vertex, even at a joint.
const n = 88, plane = n*n, spacing = 2, half = n/2
const steps = [1,n,plane]
const corners = [0,1,n,n+1,plane,plane+1,plane+n,plane+n+1]
// A cell has only 256 possible inside/outside patterns. Only interpolate
// edges that actually cross the coat, in the same order for every frame.
const crossings = Array.from({ length: 256 }, (_, mask) => {
  const edges: number[] = []
  for (let i=0; i<8; i++) for (let axis=0; axis<3; axis++) {
    const j = i ^ (1<<axis)
    if (i < j && ((mask >> i) & 1) !== ((mask >> j) & 1)) edges.push(i,j,axis)
  }
  return edges
})

export function createSkin() {
  const field = new Float32Array(plane*n)
  // Each triangle references only the current and preceding Z slices.
  const ids = new Uint16Array(plane*2)
  const left = new Uint8Array(plane), right = new Uint8Array(plane)
  const vertices = new Float32Array(24000*6)
  const faces = new Uint16Array(24000*6)
  const values = new Float32Array(8)
  let vertexCount = 0, indexCount = 0

  function reset() {
    field.fill(12)
    left.fill(n)
    right.fill(0)
    vertexCount = indexCount = 0
  }

  function add(m: Float32Array, taper: number, softness: number, capsule = false) {
    const w = Math.hypot(m[0],m[1],m[2]), h = Math.hypot(m[4],m[5],m[6]), d = Math.hypot(m[8],m[9],m[10])
    const radius = Math.min(w,h,d)
    const cx = half+m[12]/spacing, cy = half+(m[13]-30)/spacing, cz = half+m[14]/spacing
    // The inverse is the scaled transpose for these orthogonal local axes.
    const a = spacing/(w*w), b = spacing/(h*h), c = spacing/(d*d)
    const ux = m[0]*a, vx = m[4]*b, wx = m[8]*c
    // A capsule is a sphere swept down the local Y axis. Include both
    // round ends in the grid bounds even when the limb is almost horizontal.
    const shaft = capsule ? Math.max(0,1-radius/h) : 0
    const extent = (i: number) => ((capsule
      ? Math.abs(m[i+4])*shaft + radius*(1+Math.abs(taper))
      : Math.hypot(m[i],m[i+4],m[i+8])*(1+Math.abs(taper)*.4)) + softness + 2)/spacing
    const ex = extent(0), ey = extent(1), ez = extent(2)
    const blend = 1 / (4 * softness)
    const capScale = h / radius
    const x0 = Math.max(2,Math.floor(cx-ex)), x1 = Math.min(n-3,Math.ceil(cx+ex))
    const y0 = Math.max(2,Math.floor(cy-ey)), y1 = Math.min(n-3,Math.ceil(cy+ey))
    const z0 = Math.max(2,Math.floor(cz-ez)), z1 = Math.min(n-3,Math.ceil(cz+ez))
    for (let z=z0; z<=z1; z++) for (let y=y0; y<=y1; y++) {
      const row = z*n+y
      left[row] = Math.min(left[row],x0-1)
      right[row] = Math.max(right[row],x1)
      let u = (x0-cx)*ux + ((y-cy)*m[1] + (z-cz)*m[2])*a
      let v = (x0-cx)*vx + ((y-cy)*m[5] + (z-cz)*m[6])*b
      let q = (x0-cx)*wx + ((y-cy)*m[9] + (z-cz)*m[10])*c
      for (let i=row*n+x0; i<=row*n+x1; i++,u+=ux,v+=vx,q+=wx) {
        let distance
        if (capsule) {
          const end = Math.max(0,Math.abs(v)-shaft)*capScale
          distance = (Math.sqrt(u*u+q*q+end*end)-1+taper*Math.max(-shaft,Math.min(shaft,v)))*radius
        } else if (taper) {
          const width = Math.max(.16,1-taper*v)
          distance = (Math.sqrt((u*u+q*q)/(width*width)+v*v)-1)*radius
        } else {
          distance = (Math.sqrt(u*u+q*q+v*v)-1)*radius
        }
        const previous = field[i]
        if (distance >= previous + softness) continue
        const overlap = Math.max(0, softness - Math.abs(distance-previous))
        field[i] = Math.min(distance,previous) - overlap*overlap*blend
      }
    }
  }

  function build() {
    for (let z=1; z<n-1; z++) for (let y=1; y<n-1; y++) {
      const row = z*n+y
      const start = Math.min(left[row],left[row+1],left[row+n],left[row+n+1])
      const end = Math.max(right[row],right[row+1],right[row+n],right[row+n+1])
      if (start > end) continue
      // The right face of each cell is the left face of its neighbour.
      const first = row*n+start
      let mask = (field[first]<0 ? 2 : 0) | (field[first+n]<0 ? 8 : 0)
        | (field[first+plane]<0 ? 32 : 0) | (field[first+plane+n]<0 ? 128 : 0)
      for (let x=start; x<=end; x++) {
        const cell = row*n+x
        mask = ((mask & 0xaa) >> 1) | (field[cell+1]<0 ? 2 : 0) | (field[cell+n+1]<0 ? 8 : 0)
          | (field[cell+plane+1]<0 ? 32 : 0) | (field[cell+plane+n+1]<0 ? 128 : 0)
        if (!mask || mask===255) continue
        for (let k=0; k<8; k++) values[k] = field[cell+corners[k]]
        const edges = crossings[mask]
        let sx=0, sy=0, sz=0, count=0
        for (let k=0; k<edges.length; k+=3) {
          const i=edges[k], j=edges[k+1], axis=edges[k+2]
          const t=values[i]/(values[i]-values[j])
          sx += axis===0 ? t : i&1
          sy += axis===1 ? t : (i>>1)&1
          sz += axis===2 ? t : i>>2
          count++
        }
        const id = vertexCount++
        ids[cell % ids.length] = id
        const p = id*6, f = values
        vertices[p] = (x+sx/count-half)*spacing
        vertices[p+1] = (y+sy/count-half)*spacing+30
        vertices[p+2] = (z+sz/count-half)*spacing
        // Gradient of the same field across the three pairs of cell faces.
        vertices[p+3] = f[1]+f[3]+f[5]+f[7]-f[0]-f[2]-f[4]-f[6]
        vertices[p+4] = f[2]+f[3]+f[6]+f[7]-f[0]-f[1]-f[4]-f[5]
        vertices[p+5] = f[4]+f[5]+f[6]+f[7]-f[0]-f[1]-f[2]-f[3]
        for (let axis=0; axis<3; axis++) {
          if ((f[0]<0)===(f[1<<axis]<0)) continue
          const a = steps[(axis+(f[0]<0 ? 1 : 2))%3]
          const b = steps[(axis+(f[0]<0 ? 2 : 1))%3]
          faces[indexCount++] = id
          faces[indexCount++] = ids[(cell-a) % ids.length]
          faces[indexCount++] = ids[(cell-a-b) % ids.length]
          faces[indexCount++] = id
          faces[indexCount++] = ids[(cell-a-b) % ids.length]
          faces[indexCount++] = ids[(cell-b) % ids.length]
        }
      }
    }
    return { vertices, faces, vertexCount, indexCount }
  }
  return { reset, add, build, vertices, faces }
}
