import { finishVillage } from './materials.js'
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'

const center = 5.35
const radius = 10.5
export function makeGlass(scene, studio) {
  const geometry = new T.SphereGeometry(radius, 128, 96, 0, 2 * Math.PI, 0, Math.acos(-5.76 / radius))
  const vertexShader = `
    varying vec3 n,eye;
    void main(){
      n=normalMatrix*normal;
      vec4 v = modelViewMatrix*vec4(position,1.);
      eye=-v.xyz;
      gl_Position=projectionMatrix*v;
    }`
  const sky = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader,
      fragmentShader: `
      varying vec3 n,eye;
      void main(){
        vec3 norm=normalize(n);
        float h=norm.y;
        vec3 tint=mix(vec3(.006,.146,.263),vec3(.001,.005,.036),smoothstep(-.34,.66,h));
        tint=mix(tint,vec3(.003,.031,.106),smoothstep(.6,1.,abs(norm.x))*.7);
        float wave=sin(norm.x*8.+cos(norm.x*6.))*0.11;
        tint+=vec3(.001,.044,.051)*exp(-12.*abs(h-.44-wave))*(.5+.5*cos(53.*norm.x+3.*h));
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  const shell = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader,
      uniforms: { fade: { value: 1 }, studio: { value: studio } },
      fragmentShader: `
      varying vec3 n,eye;
      #include <common>
      uniform float fade; uniform sampler2D studio;
      float sq(float x){return x*x;}
      float blob(vec2 p, vec2 center, vec2 scale){
        vec2 d=p-center; d.x=mod(d.x+3.14159,6.28318)-3.14159; d/=scale; return exp(-dot(d,d));
      }
      void main(){
        vec3 N=normalize(n), V=normalize(eye);
        float f=clamp(dot(N,V),0.,1.);
        vec2 p=vec2(atan(N.y,N.x), f);
        float rim=pow(1.-f,2.1);
        vec3 dir=inverseTransformDirection(reflect(-V,N),viewMatrix);
        vec2 envUV=vec2(atan(dir.x,dir.z)*.15915494+.5,asin(clamp(dir.y,-1.,1.))*.31830989+.5);
        vec3 radiance=textureLod(studio,envUV,2.22).rgb;
        float glint=clamp(dot(radiance,vec3(.46,.44,.1))*.13,0.,1.);
        float body=.13*pow(1.-f,1.6)+.012*(1.+N.y);
        float ring=.84*exp(-sq((f-.063)*26.))+.34*exp(-sq((f-.178)*64.))
          +.29*exp(-sq((f-.277)*46.));
        float shine=blob(p,vec2(2.31,.45),vec2(.48,.128))*.39+
          blob(p,vec2(2.42,.47),vec2(.261,.058))*.72+
          blob(p,vec2(2.12,.56),vec2(.32,.017))*.46+
          blob(p,vec2(2.54,.307),vec2(.35,.019))*.51+
          blob(p,vec2(.61,.25),vec2(.57,.043))*.89+
          blob(p,vec2(.54,.34),vec2(.31,.023))*.64+
          blob(p,vec2(-.14,.39),vec2(.18,.062))*.26+
          blob(p,vec2(-2.88,.41),vec2(.24,.03))*.64;
        float spec=blob(p,vec2(1.7,.135),vec2(.849,.041))+
          blob(p,vec2(2.86,.21),vec2(.31,.036))+
          blob(p,vec2(.02,.154),vec2(.4,.054));
        float anti=.6*blob(p,vec2(-.58,.3),vec2(.44,.14))+
          .62*blob(p,vec2(-2.48,.32),vec2(.62,.15));
        vec3 tint=mix(vec3(.68,.39,.20),vec3(.48,.81,1.),smoothstep(-.69,-.18,N.y));
        vec3 col=mix(tint,vec3(.938,.984,1.),min(1.,spec+.9*shine+.36*ring));
        col=mix(col,vec3(1.,.55,.178),anti);
        col=mix(col,radiance/(.64+max(radiance.r,max(radiance.b,radiance.g))),min(.94,glint*2.76));
        float opacity=clamp(body+.32*rim+.74*ring+.88*spec+shine*.82+.56*anti+glint*(.26+.69*(1.-f)),0.,.99);
        gl_FragColor=vec4(col,opacity*fade);
        #include <colorspace_fragment>
      }`,
    }),
  )
  shell.position.y = sky.position.y = center
  shell.renderOrder = 7
  scene.add(sky, shell)
  return { sky, shell }
}

export function makeRink() {
  const shader = {
    ...Reflector.ReflectorShader,
    uniforms: { ...Reflector.ReflectorShader.uniforms, play: { value: 0 } },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec2 surface;
      void main(){
        vUv=textureMatrix*vec4(position,1.);
        surface=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float play;
      varying vec4 vUv;
      varying vec2 surface;
      float hash(vec2 uv){return fract(sin(dot(uv,vec2(74.23,125.81)))*14362.56);}
      void main(){
        vec2 p=surface;
        float r=length(p);
        vec2 uv=vUv.xy/vUv.w;
        float noise=hash(floor(p*360.));
        uv.y+=.0017*sin(p.y*190.+sin(p.x*23.))+.003*(noise-.5);
        vec3 ref=texture2D(tDiffuse,uv).rgb;
        ref+=texture2D(tDiffuse,uv+vec2(.002,.006)).rgb+texture2D(tDiffuse,uv-vec2(.002,.006)).rgb;
        vec3 ice=mix(vec3(.033,.237,.391),vec3(.254,.594,.77),r*r);
        ice+=vec3(.09,.08,.075)*noise;
        for(int i=1;i<=9;++i){
          float t=float(i);
          float d=length((p-vec2(.64*sin(t*13.),.6*cos(t*6.7)))*vec2(1.,.72));
          ice+=.14*(1.-smoothstep(.0,.0022,abs(d-(.32+.12*sin(t)))))*smoothstep(.1,.8,r);
        }
        vec3 col=mix(ice,ref/3.,.437);
        vec3 blue=mix(vec3(.022,.25,.42),vec3(.16,.62,.855),r*r);
        blue+=vec3(.06,.09,.09)*noise;
        col=mix(col,blue,.36*play);
        col=mix(col,vec3(.84,.92,1.),.8*smoothstep(.91,1.,r));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }
  const ice = new Reflector(new T.CircleGeometry(1, 112), {
    textureWidth: 896,
    textureHeight: 896,
    clipBias: 0.002,
    multisample: 0,
    shader,
  })
  ice.rotation.x = -Math.PI / 2
  ice.scale.set(6.29, 4.48, 1)
  ice.position.set(0, 0.035, 2.38)
  return ice
}

export function texture(draw, size = 128) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  c.translate(size / 2, size / 2)
  c.scale(size / 2, size / 2)
  draw(c)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
const glowMap = texture((c) => {
  const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  for (const [r, a] of [
    [0, 1],
    [0.06, 0.87],
    [0.14, 0.58],
    [0.28, 0.32],
    [0.46, 0.135],
    [0.72, 0.04],
    [1, 0],
  ])
    grad.addColorStop(r, `rgba(255,255,255,${a})`)
  c.fillStyle = grad
  c.fillRect(-1, -1, 2, 2)
})
export function halo(parent, x, y, z, size, color = 0xffa233, opacity = 0.8) {
  const flare = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      color,
      transparent: true,
      opacity,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  flare.position.set(x, y, z)
  flare.scale.setScalar(size)
  flare.renderOrder = 3
  parent.add(flare)
  return flare
}
export function shadow(obj, x, z, w, d, opacity = 0.75) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      color: 0x133065,
      transparent: true,
      opacity,
      map: glowMap,
      depthWrite: false,
    }),
  )
  mesh.position.set(x, 0.051, z)
  mesh.rotation.x = -Math.PI / 2
  obj.add(mesh)
  return mesh
}

export function lightVillage(scene, model, front, studio) {
  finishVillage(model, studio)
  scene.add(new T.HemisphereLight(0xb6d6ff, 0xffada3, 1.01))
  const sun = new T.DirectionalLight(0xffedd9, 1.92)
  sun.position.set(-8, 16, 10)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -12, right: 12, bottom: -10, top: 13, near: 0.5, far: 44 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.032
  sun.shadow.bias = -0.00025
  scene.add(sun)
  const rim = new T.DirectionalLight(0x79cbff, 2.73)
  rim.position.set(4, 8, -8)
  scene.add(rim)
  for (const [x, y, z, intensity] of [
    [-4, 2.1, 0.85, 17],
    [4, 2.1, 0.86, 17],
    [0.3, 5.5, 0.02, 15],
    [0, 1.1, 11, 29],
    [0, 2.48, 5.8, 5.5],
  ]) {
    const light = new T.PointLight(0xff9638, intensity, 7)
    light.position.set(x, y, z)
    const group = z > 4 ? front : model
    group.add(light)
  }
  for (const s of [-1, 1]) {
    halo(model, 5.69 * s, 3.23, 0.68, 3.2)
    halo(front, 4.87 * s, 2.51, 5.33, 3.5)
    halo(model, 4.46 * s, 1.25, -0.41, 4.4, 0xff8117, 0.6)
    halo(model, 4.22 * s, 3.27, -0.59, 2.5)
    shadow(front, 4.87 * s, 5.31, 2.15, 1.56)
    shadow(model, 6.17 * s, 4.6, 4.5, 3.6)
    shadow(model, 7.13 * s, 1.22, 4, 5)
  }
  halo(model, -1.64, 6.18, -1.96, 6.5, 0xff8720, 0.67)
  halo(model, -1.85, 10.29, -3.11, 3.4)
  halo(model, 1.94, 10.46, -2.48, 6.5, 0xff9318, 0.78)
  halo(model, 1.94, 10.46, -2.4, 2.6, 0xffd568, 0.61)
  shadow(model, 0, -0.63, 15, 5)
}

// Both layers are drawn in a single call. A seed controls drift, size and twinkle.
export function snowfall(scene) {
  const data = []
  for (let i = 0; i < 1650; i++) {
    let v = new T.Vector3().randomDirection().multiplyScalar(10.22 * Math.cbrt(Math.random()))
    data.push(v.x, v.y, v.z, Math.random())
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(data, 4))
  const material = new T.RawShaderMaterial({
    uniforms: { time: { value: 0 }, scale: { value: 1 }, outside: { value: 1 } },
    depthWrite: false,
    transparent: true,
    vertexShader: `
      precision highp float;
      uniform float time,scale,outside;
      uniform mat4 modelViewMatrix,projectionMatrix;
      attribute vec4 position;
      varying float opacity;
      void main(){
        float seed=position.w;
        vec3 p=position.xyz;
        float cap=sqrt(max(0.01,105.-dot(p.xz,p.xz)));
        float travel=cap+min(cap,5.25);
        p.y=cap-mod(cap-p.y+time*(.34+.63*seed),travel);
        p.x+=sin(time*.74+seed*75.)*.18;
        opacity=(.52+.427*sin(seed*26.+time*.92))*(.38+.62*outside);
        vec4 v=modelViewMatrix*vec4(p+vec3(0.,5.35,0.),1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(scale*(1.06+3.84*seed*seed)*44./max(1.,-v.z),1.,10.*scale);
      }`,
    fragmentShader: `
      precision highp float;
      varying float opacity;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.93,.98,1.,opacity*(1.-smoothstep(.08,.5,d)));
      }`,
  })
  const snow = new T.Points(geometry, material)
  snow.frustumCulled = false
  snow.renderOrder = 4
  scene.add(snow)
  return material.uniforms
}

// Glints are in world space, so the roofs, tree and snowman can occlude them as the globe turns.
export function holidayLights(model, front) {
  const star = texture((c) => {
    const radial = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    radial.addColorStop(0, '#fff')
    radial.addColorStop(0.28, '#fff8debd')
    radial.addColorStop(1, '#fff6db00')
    c.fillStyle = radial
    for (let j = 0; j < 4; j++) {
      c.beginPath()
      c.moveTo(-0.098, 0)
      c.quadraticCurveTo(0, -0.11, 0, -1)
      c.quadraticCurveTo(0, -0.11, 0.098, 0)
      c.fill()
      c.rotate(Math.PI / 2)
    }
  })
  const highlights = []
  function glint(x, y, z, size) {
    const sprite = halo(z > 4 ? front : model, x, y, z, size, 0xffedb2)
    sprite.material.map = star
    sprite.material.rotation = 0.18
    highlights.push(sprite)
  }
  glint(1.94, 10.47, -2.34, 3.26)
  for (const s of [-1, 1]) {
    // Place the glows just in front of the metal cages.
    halo(front, 4.87 * s, 2.515, 5.61, 3.25, 0xff992e, 0.73)
    halo(model, 5.69 * s, 3.235, 1, 2.83, 0xff982e, 0.74)
    glint(4.87 * s, 2.51, 5.61, 1.29)
    halo(model, 4.23 * s, 1.32, 0.07, 4.15, 0xff7412, 0.36)
    glint(4.32 * s, 1.49, -0.2, 0.87)
  }
  const glows = []
  for (let j = 0; j < 6; j++) {
    const r = (1 - (0.83 * j) / 6) * 2.73
    for (let k = 0; k < 10; k++) {
      const a = (k / 10 - 0.46) * Math.PI
      const x = 1.94 + Math.sin(a) * r
      const y = 1.47 + j * 1.275 + 0.16 * Math.sin(4 * a + j)
      const z = -2.79 + Math.cos(a) * r
      glows.push(halo(model, x, y, z, 1.33, 0xff9b21, 0.74))
      if ((k + 3 * j) % 7 === 0) glint(x, y, z + 0.07, 1.04)
    }
  }
  const chimney = []
  for (const side of [-1, 1]) {
    const x = side < 0 ? -5.8 : 4.35
    const y = side < 0 ? 5.16 : 5.5
    for (let j = 0; j < 5; j++) {
      const s = new T.Sprite(
        new T.SpriteMaterial({ map: glowMap, depthWrite: false, color: 0xd4e2ff, transparent: true }),
      )
      s.renderOrder = 2
      model.add(s)
      chimney.push({ sprite: s, x, y, phase: j / 5 + (side > 0 ? 0.17 : 0), z: side < 0 ? -2.14 : -3.06 })
    }
  }
  return (t, k) => {
    for (const { sprite, x, y, phase, z } of chimney) {
      const age = (t * 0.188 + phase) % 1
      sprite.scale.setScalar(0.57 + age * 1.65)
      sprite.position.set(x - 0.68 * age + 0.18 * Math.sin(age * 5 + t * 1.6), y + age * 2.38, z)
      sprite.material.opacity = Math.sin(age * Math.PI) * 0.33
    }
    glows.forEach(
      (s, i) => (s.material.opacity = (0.56 + 0.24 * Math.sin(t * 2.2 + i * 16)) * (1 - 0.4 * k)),
    )
    highlights.forEach((s, i) => {
      const flash = (0.5 + 0.5 * Math.sin(t * 1.69 + i * 3.78)) ** 5
      s.material.opacity = (i === 0 ? 0.52 : 0.06) + flash * 0.88
      s.material.rotation = 0.14 + 0.22 * Math.sin(t + i)
    })
  }
}
