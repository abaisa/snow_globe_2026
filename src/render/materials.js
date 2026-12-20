import * as T from 'three'

// An equirectangular light rig shared by the glass, lacquer, ribbon and brass.
// Radiance above 1 keeps small warm bulbs bright even after mipmap filtering.
export function studioMap() {
  const width = 1024,
    height = 512
  const data = new Uint16Array(width * height * 4)
  const half = T.DataUtils.toHalfFloat
  for (let j = 0; j < height; j++) {
    const y = (j / height - 0.5) * Math.PI
    for (let i = 0; i < width; i++) {
      const x = (i / width - 0.5) * 2 * Math.PI
      let cool = 0.065 + 0.14 * Math.max(0, y)
      let warm = 0.08 + 0.37 * Math.max(0, -y)
      // Two softboxes, a frosted window, gold string lights and bounced tabletop light.
      const a = (x + 1.24) / 0.46,
        b = (y - 0.62) / 0.68
      const c = (x - 1.68) / 0.214,
        d = (y - 0.24) / 0.78
      cool += 3.25 * Math.exp(-(a ** 8) - b ** 8) + 2.1 * Math.exp(-(c ** 6) - d ** 8)
      cool += 2.7 * Math.exp(-((y - 1.24) ** 2) * 60)
      warm += 1.27 * Math.exp(-((y + 0.55) ** 2) * 36) * (0.62 + 0.38 * Math.sin(6 * x))
      const l = Math.round(x * 2.7)
      const dy = y + Math.sin(l * 0.73) * 0.14 - 0.24
      const dx = x - l / 2.7
      const r2 = (dx * dx + dy * dy) * (600 + 180 * Math.cos(l * 55))
      warm += 9 * Math.exp(-r2) + 0.96 * Math.exp(-r2 * 0.061)
      const idx = (j * width + i) * 4
      data[idx] = half(0.78 * cool + warm)
      data[idx + 1] = half(0.885 * cool + 0.49 * warm)
      data[idx + 2] = half(cool + 0.126 * warm)
      data[idx + 3] = half(1)
    }
  }
  const tex = new T.DataTexture(data, width, height, T.RGBAFormat, T.HalfFloatType)
  tex.wrapS = T.RepeatWrapping
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
const finishes = {
  Brass: [110, 0x6b4a21, 1.35],
  Lacquer: [85, 0x442f24, 1.65],
  Walnut: [30, 0x23170f, 3.25],
  Satin: [35, 0x4b1620, 3.8],
  Felt: [12, 0x080a0d, 4.8],
}
const surface = `
  vec3 V=normalize(vViewPosition);
  vec3 dir=inverseTransformDirection(reflect(-V,normal),viewMatrix);
  vec2 envUV=vec2(atan(dir.x,dir.z)*.15915494+.5,asin(clamp(dir.y,-1.,1.))*.31830989+.5);
  vec3 light=textureLod(studio,envUV,blur).rgb;
  float edge=pow(1.-clamp(dot(normal,V),0.,1.),3.);
  #ifdef BRASS
    outgoingLight=.44*outgoingLight+(diffuseColor.rgb*.84+vec3(.075,.046,.029))*light*.98;
    outgoingLight+=edge*vec3(.38,.204,.09);
  #endif
  #ifdef LACQUER
    outgoingLight=outgoingLight*1.18+light*(.074+.41*edge);
  #endif
  #ifdef SATIN
    float thread=sin(642.*worldPt.y-14.*sin(worldPt.x*4.));
    outgoingLight=(.95+.05*thread)*outgoingLight+light*(.027+.29*edge)*vec3(1.,.47,.33);
    outgoingLight+=.36*diffuseColor.rgb*edge;
  #endif
  #ifdef WALNUT
    float u=worldPt.x,v=worldPt.y;
    float w=sin(u*1.1+sin(.3*u)+v*3.)+.37*sin(5.*u+6.*v);
    float g=sin(38.*v+1.4*w)+.5*sin(100.*v+w)+.4*sin(49.*v+u);
    outgoingLight*=1.+.194*g;
    outgoingLight+=light*(.024+.13*edge);
  #endif
  #ifdef FELT
    float grain=fract(sin(dot(floor(worldPt*141.),vec3(37.91,78.233,111.5)))*43758.545);
    float powder=smoothstep(.28,.75,diffuseColor.b);
    outgoingLight*=.957+.086*grain;
    outgoingLight+=powder*vec3(.098,.17,.27)*edge;
    outgoingLight+=powder*step(.99,grain)*vec3(.2,.31,.36);
  #endif
  // Gentle filmic shoulder on bright specular highlights.
  vec3 high=max(outgoingLight-.67,0.);
  outgoingLight=min(outgoingLight,vec3(.67))+.33*high/(high+.33);
`

export function finishVillage(model, studio) {
  const materials = new Map()
  model.traverse((o) => {
    if (!o.isMesh) return
    const kind = o.material.name
    if (!materials.has(kind)) {
      if (kind === 'Light') {
        materials.set(
          kind,
          new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(1.55, 1.25, 1.05) }),
        )
      } else {
        const [shininess, specular, blur] = finishes[kind] ?? finishes.Felt
        const material = new T.MeshPhongMaterial({
          vertexColors: true,
          shininess,
          specular,
          side: kind === 'Satin' ? T.DoubleSide : T.FrontSide,
        })
        material.defines = { [kind.toUpperCase()]: 1 }
        material.onBeforeCompile = (shader) => {
          shader.uniforms.studio = { value: studio }
          shader.uniforms.blur = { value: blur }
          shader.vertexShader =
            'varying vec3 worldPt;\n' +
            shader.vertexShader.replace(
              '#include <project_vertex>',
              `
            #include <project_vertex>
            worldPt=(modelMatrix*vec4(transformed,1.)).xyz;
          `,
            )
          shader.fragmentShader =
            'uniform sampler2D studio;uniform float blur;varying vec3 worldPt;\n' +
            shader.fragmentShader.replace(
              '#include <opaque_fragment>',
              surface + '\n#include <opaque_fragment>',
            )
        }
        materials.set(kind, material)
      }
    }
    o.material = materials.get(kind)
    o.castShadow = kind !== 'Light' && kind !== 'Walnut'
    o.receiveShadow = true
  })
}
