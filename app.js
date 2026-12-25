{
const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
/* ---------- words ---------- */
const T = { hint: 'Brisez le sceau pour ouvrir votre carte', lights: 'Lumières', shake: 'Secouer', note: 'Message', close: 'Retour à la neige', to: 'Pour ', drag: 'Glissez pour tourner, pincez pour zoomer', back: 'Touchez pour ramener les boutons', modes: ['Chaleureux', 'Classique', 'Clair de lune', 'Aurores boréales', 'Chandelles'], egg: 'Regardez en haut!', off: 'Cette carte a besoin de la 3D (WebGL), que ce navigateur ne permet pas. Voici quand même le message.' };
$('hint').textContent = T.hint;
document.querySelectorAll('[data-t]').forEach(e => e.textContent = T[e.dataset.t]);
// a link ending in #Grand-maman greets that person by name (two hyphens make a space: #Oncle--Marc)
const who = (location.hash.slice(1).match(/^[A-Za-z0-9-]{1,40}$/) || [''])[0].replace(/--+/g, ' ').trim();
if (who) $('to').textContent = T.to + who;
let toastT; const toast = (s, ms = 3600) => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms) };

/* ---------- renderer ---------- */
let R; try { R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }) } catch (e) { $('cover').hidden = $('title').hidden = $('grain').hidden = true; $('msg').hidden = false; $('close').textContent = T.off; $('close').disabled = true; throw e }
let dpr = Math.min(devicePixelRatio || 1, 2); R.setPixelRatio(dpr);
R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, 1, 2400), G = new THREE.Group(); scene.add(G);
const U = { t: { value: 0 }, snow: { value: 1 }, pal: { value: [0, 1, 2, 3, 4].map(() => new THREE.Color()) }, bulb: { value: 1 }, flick: { value: 0 }, on: { value: 0 }, win: { value: new THREE.Color() }, winI: { value: 1 }, px: { value: 1 }, top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, aur: { value: 0 }, tint: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, tree: { value: 0 }, play: { value: 0 } };
const NOISE = `\nfloat h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}\n`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';

/* one material for every solid: boards, shingles, stripes and lying snow are drawn in the shader */
const solid = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
solid.onBeforeCompile = s => {
  s.uniforms.uSnow = U.snow;
  s.vertexShader = 'attribute vec2 kd;varying vec2 vK;varying vec3 vP,vNo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=kd;vP=position;vNo=normal;');
  s.fragmentShader = 'uniform float uSnow;varying vec2 vK;varying vec3 vP,vNo;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float k=floor(vK.x+.5); vec3 an=abs(vNo); float across=an.x>an.z?vP.z:vP.x;
    #define LINE(c,wd) (1.-(1.-smoothstep(0.,wd+fwidth(c),fract(c)))*clamp(1.3-fwidth(c)*2.,0.,1.))
    if(k==1.){float c=vP.y/.23;diffuseColor.rgb*=mix(.6,1.,LINE(c,.1));}
    else if(k==2.){float c=vP.y/.17;diffuseColor.rgb*=mix(.65,1.,LINE(c,.15))*(.8+.4*h2(floor(vec2(across/.3,c))));}
    else if(k==3.){float c=(an.x>an.z?vP.z:vP.x)/.5;diffuseColor.rgb*=mix(.55,1.1,LINE(c,.07));}
    else if(k==4.){float f=fract((vP.y+(vP.x+vP.z)*.45)/.36),w=fwidth(vP.y/.36);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.02,.035),smoothstep(.62-w,.62+w,f)*(1.-smoothstep(1.-w,1.,f)));}
    else if(k==5.){diffuseColor.rgb*=1.-.75*smoothstep(.68,.75,ns(vec2(across*3.,vP.y*13.)));}
    else if(k==6.){float c=(an.y>.5?vP.z:vP.y)/.16;diffuseColor.rgb*=mix(.6,1.,LINE(c,.1));}
    else if(k==7.){float c=vP.y/.58;diffuseColor.rgb*=mix(.55,1.1,LINE(c,.04));}
    float n=ns(vP.xz*1.1)*.55+ns(vP.xz*4.3)*.45, up=smoothstep(.3,.62,vNo.y);
    if(k==8.) up=smoothstep(.25,.7,vNo.y*.8+(n-.5)*1.3)*.72;
    if(!gl_FrontFacing&&k!=8.) up=0.;
    float cov=up*vK.y*smoothstep(n-.12,n+.14,uSnow*1.22-.12);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.92,1.),clamp(cov,0.,1.)); }`);
};

/* ---------- build the scene ---------- */
const hb = new Build(); bOff.z = HZ; buildHouse(hb); bOff.z = 0;
const gb = new Build(); buildGrounds(gb);
const houseBulbs = bulbs.p.length;
const house = hb.mesh(solid); house.position.z = HZ; const yard = gb.mesh(solid); G.add(house, yard);
const vane = buildVane().mesh(solid); vane.position.set(-7.5, 10.4, 2.6 + HZ); vane.scale.setScalar(1.25); vane.rotation.y = .3; G.add(vane);
const sleigh = buildSleigh().mesh(solid); sleigh.visible = false; sleigh.castShadow = false; G.add(sleigh);
// split the snowman's hop out by moving a light marker only: the hop is done by the puff of snow
{ // ground
  const RN = 64, AN = 128, p = [], n = [], c = [], ix = [], a = new THREE.Color();
  for (let i = 0; i <= RN; i++) for (let j = 0; j <= AN; j++) {
    const q = j / AN * 6.28318, f = i / RN, r0 = 23.2 * f, y0 = ground(Math.sin(q) * r0, Math.cos(q) * r0), r = f * Math.sqrt(GR * GR - (y0 - GC) ** 2) * .994, x = Math.sin(q) * r, z = Math.cos(q) * r, y = ground(x, z), e = .15;
    p.push(x, y, z); const nn = V(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize(); n.push(nn.x, nn.y, nn.z);
    const drive = smooth(1.5, 0, Math.abs(x + 7.4 - Math.max(0, z - 12) * .55) - 3.6) * smooth(6.5, 8.5, z), track = drive * (.5 + .5 * Math.sin((x - Math.max(0, z - 12) * .55) * 4.2)); a.setRGB(.86, .9, .97).multiplyScalar(1 - .16 * track - .05 * drive);
    if (y < -1.52) a.setRGB(.35, .36, .38); c.push(a.r, a.g, a.b);
    if (i < RN && j < AN) { const k = i * (AN + 1) + j; ix.push(k, k + AN + 1, k + 1, k + 1, k + AN + 1, k + AN + 2) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.receiveShadow = true; G.add(m);
}
// night reflections for glass, brass, baubles and the lake
const envTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#0d1c40'); g.addColorStop(.48, '#46618f'); g.addColorStop(.52, '#1a2438'); g.addColorStop(1, '#8fa3c4'); x.fillStyle = g; x.fillRect(0, 0, 256, 128); for (const [a, b, r, k] of [[60, 34, 9, '#fff'], [150, 54, 7, '#ffd08a'], [205, 58, 5, '#ffc070'], [100, 60, 5, '#ff9a5a']]) { const q = x.createRadialGradient(a, b, 0, a, b, r * 2); q.addColorStop(0, k); q.addColorStop(1, '#0000'); x.fillStyle = q; x.fillRect(0, 0, 256, 128) } const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.PMREMGenerator(R), e = pm.fromEquirectangular(t).texture; pm.dispose(); return e })();
{ // lake with a skin of ice
  const m = new THREE.Mesh(new THREE.PlaneGeometry(44, 13, 1, 1), new THREE.ShaderMaterial({ uniforms: { t: U.t, top: U.top, tint: U.tint, glow: U.glow, aur: U.aur }, vertexShader: 'varying vec3 p,w;void main(){p=position;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: `uniform float t,aur;uniform vec3 top,tint,glow;varying vec3 p,w;${NOISE}void main(){if(length(vec3(w.x,w.y-${GC}.,w.z))>${GR - .1})discard;vec2 q=w.xz;float r=ns(q*vec2(1.2,4.)+t*vec2(.25,.5))+ns(q*vec2(2.7,8.)-t*vec2(.3,.4));float ice=smoothstep(.5,.56,ns(q*.32+3.)+ns(q*1.7)*.13);vec3 V=normalize(cameraPosition-w);float f=pow(1.-abs(V.y),3.);
    vec3 c=top*.6+vec3(.004,.012,.022)+tint*.07*f;c+=tint*.5*smoothstep(1.28,1.5,r)*(.3+f);c+=glow*.5*smoothstep(1.2,1.5,r)*exp(-pow((w.z+15.5)/2.2,2.));c+=vec3(.05,.5,.32)*aur*.12*(.4+r*.5);c=mix(c,tint*.33+vec3(.03),ice*.85);gl_FragColor=vec4(c,1.);${END}}` }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, -1.62, -19); G.add(m);
}
{ // glowing windows: they come on one by one
  const g = new THREE.BufferGeometry(), all = k => [...hb.g[k], ...gb.g[k]], hp = hb.g.p.map((v, i) => i % 3 === 2 ? v + HZ : v);
  g.setAttribute('position', new THREE.Float32BufferAttribute([...hp, ...gb.g.p], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(all('uv'), 2)); g.setAttribute('a', new THREE.Float32BufferAttribute(all('a'), 4)); g.setAttribute('b', new THREE.Float32BufferAttribute(all('b'), 2));
  G.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: U.t, on: U.on, win: U.win, I: U.winI, fl: U.flick, tint: U.tint }, vertexShader: 'attribute vec4 a;attribute vec2 b;varying vec4 A;varying vec2 u,B;void main(){A=a;B=b;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,on,I,fl;uniform vec3 win,tint;varying vec4 A;varying vec2 u,B;${NOISE}
    void main(){float s=A.z,o=smoothstep(s*.85,s*.85+.06,on);vec2 q=u*A.xy,d=abs(fract(q+.5)-.5)/A.xy*B,e=min(u,1.-u)*B;float w=.022;vec2 aa=fwidth(u*B);
    float bar=1.-smoothstep(w,w+aa.x,min(d.x,e.x))*smoothstep(w,w+aa.y,min(d.y,e.y));
    float warm=.55+.6*exp(-pow((u.y-.62)*2.1,2.))+.25*ns(u*3.+s*40.);float cur=smoothstep(.2,.13,min(u.x,1.-u.x))*step(A.w,.5)*step(.4,s);
    float f=1.+fl*(.34*(ns(vec2(t*3.2+s*70.,s*9.))-.5)+.2*(ns(vec2(t*9.,s*30.))-.5));
    vec3 c=win*warm*(1.-.45*cur)*I*f;
    if(A.w>1.5)c*=.42;
    if(A.w>.5&&A.w<1.5){vec2 p=(u-vec2(.68,.03))*B/vec2(1.,1.25);float tr=smoothstep(.02,-.02,abs(p.x)-(1.-p.y)*.38+.03*sin(p.y*40.))*step(0.,p.y)*step(p.y,.97);c=mix(c,vec3(.02,.09,.05),tr);vec2 g=floor(p*13.),h=fract(p*13.)-.5;float r=h2(g+3.);vec3 k=r<.25?vec3(1.,.15,.1):r<.5?vec3(.2,.5,1.):r<.75?vec3(1.,.75,.2):vec3(.2,1.,.4);c+=tr*k*smoothstep(.36,.1,length(h))*step(.35,h2(g+9.))*(1.6+sin(t*2.+r*40.));}
    if(fl>.01&&A.w<.5){vec2 p=(u-vec2(.5,.2))*B;c+=fl*vec3(3.,1.5,.4)*(exp(-dot(p*vec2(16.,8.),p*vec2(16.,8.)))*1.6+.35*exp(-dot(p,p)*14.));}
    c=mix(tint*.05+vec3(.012,.016,.025)*(1.+u.y),c,o);c=mix(c,vec3(.55)*(tint*.5+.05),bar);gl_FragColor=vec4(c,1.);${END}}` })));
}
{ // baubles hanging along the porch
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 14, 10), new THREE.MeshStandardMaterial({ metalness: .75, roughness: .22, envMap: envTex, envMapIntensity: 2.2 }), 18), o = new THREE.Object3D(), pts = [], a = new THREE.Color();
  for (let i = 0; i < 18; i++) { const bay = i / 6 | 0, x = .75 + bay * 3.35 + (i % 6) * .44, y = 2.62 - .16 * ((i * 5) % 4) / 3; o.position.set(x, y, 3.35 + HZ); o.scale.setScalar(i % 3 === 1 ? 1.12 : 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, a.set(i % 2 ? 0xd8dde6 : 0xd01a24)); pts.push(o.position.clone(), V(x, 3, 3.35 + HZ)) }
  G.add(m, new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x8a2028 })));
}
// soft dots: bulbs, snow, smoke, fire
const vsPts = body => `uniform float px,t;varying vec4 C;varying float K;${body}`;
const bulbGeo = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', bulbs.p, 3], ['slot', bulbs.c, 1], ['size', bulbs.s, 1], ['ph', bulbs.ph, 1]]) bulbGeo.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
G.add(new THREE.Points(bulbGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: U.px, t: U.t, pal: U.pal, I: U.bulb, fl: U.flick, on: U.on, tr: U.tree, pl: U.play },
  vertexShader: vsPts(`attribute float slot,size,ph;uniform vec3 pal[5];uniform float I,fl,on,tr,pl;void main(){vec3 c=slot>8.?vec3(1.,.62,.26):slot<.5?pal[0]:slot<1.5?pal[1]:slot<2.5?pal[2]:slot<3.5?pal[3]:pal[4];
  float tw=.72+.28*sin(t*(1.1+fract(ph)*1.3)+ph);tw=mix(tw,.75+.35*sin(t*7.+ph*3.)*sin(t*4.3+ph),fl);
  tw+=tr*1.6*(.5+.5*sin(t*14.+ph*5.))*smoothstep(2.2,1.2,distance(position.xz,vec2(${TREE})));tw+=pl*1.5*(.5+.5*sin(t*11.+ph*4.))*smoothstep(4.,3.,distance(position.xz,vec2(${PH[0]},${PH[1]})));
  C=vec4(c*tw*I*smoothstep(0.,.25,on*1.5-fract(ph*3.7)*.9),1.);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=max(3.,px*size*1.25/-p.z);}`),
  fragmentShader: `varying vec4 C;void main(){float d=length(gl_PointCoord-.5)*2.;float g=pow(max(0.,1.-d),2.6)*.6+smoothstep(.3,.1,d)*1.5;gl_FragColor=vec4(C.rgb*g+vec3(.5)*C.rgb*smoothstep(.17,.05,d),1.);${END}}` })));

const pl = (x, y, z, d, k = 1) => { const l = new THREE.PointLight(0xffb060, 1, d, 1.7); l.position.set(x, y, z); l.k = k; G.add(l); return l };
const warm = [pl(5, 2.5, 7, 13, 17), pl(-7.5, 3.6, 10.2, 13, 18), pl(4.5, 2.2, -8.8, 13, 18), pl(-6, 2, -10.2, 12, 18), pl(13, 2.5, 7.6, 12, 14)], treeL = pl(8.6, 3, 11.6, 8, 11), fireL = pl(FIRE[0], .2, FIRE[1] + .3, 9, 26); fireL.color.set(0xff7a28);
const hemi = new THREE.HemisphereLight(0x8fb0ff, 0x35405c, 1), moon = new THREE.DirectionalLight(0xbdd2ff, 1); moon.position.set(16, 34, 24); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 5, far: 85 }); moon.shadow.bias = -.0012; moon.shadow.normalBias = .06; G.add(hemi, moon, moon.target);

/* ---------- where snow can land: read the scene's height from above ---------- */
const HN = 192, HE = 24, heights = new Float32Array(HN * HN);
{ const o = new THREE.OrthographicCamera(-HE, HE, HE, -HE, 1, 41), rt = new THREE.WebGLRenderTarget(HN, HN), px = new Uint8Array(HN * HN * 4); o.position.set(0, 35, 0); o.up.set(0, 0, -1); o.lookAt(0, 0, 0);
  scene.overrideMaterial = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float y;void main(){vec4 w=modelMatrix*vec4(position,1.);y=w.y;gl_Position=projectionMatrix*viewMatrix*w;gl_PointSize=0.;}', fragmentShader: 'varying float y;void main(){float v=clamp((y+6.)/40.,0.,.9999)*255.;gl_FragColor=vec4(floor(v)/255.,fract(v),0.,1.);}' });
  const hide = G.children.filter(c => c.isPoints || c.isLineSegments); hide.forEach(c => c.visible = false); R.setRenderTarget(rt); R.render(scene, o); R.readRenderTargetPixels(rt, 0, 0, HN, HN, px); R.setRenderTarget(null); hide.forEach(c => c.visible = true); scene.overrideMaterial = null; rt.dispose();
  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) { const k = ((HN - 1 - j) * HN + i) * 4; heights[j * HN + i] = (px[k] + px[k + 1] / 255) / 255 * 40 - 6 } }
const landing = (x, z) => { const i = (x / HE * .5 + .5) * HN | 0, j = (z / HE * .5 + .5) * HN | 0; return i < 0 || j < 0 || i >= HN || j >= HN ? -1 : Math.max(-1.6, heights[j * HN + i]) };

/* ---------- glass, wooden stand, brass plaque ---------- */
const glass = new THREE.Mesh(new THREE.SphereGeometry(GR, 64, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: U.tint, glow: U.glow, aur: U.aur }, vertexShader: 'varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
  fragmentShader: `uniform vec3 tint,glow;uniform float aur;varying vec3 n,w;void main(){vec3 V=normalize(cameraPosition-w),N=normalize(n);float s=dot(N,V);float f=pow(1.-abs(s),4.2);vec3 c=mix(tint,glow,smoothstep(.2,-.6,N.y)*.6)*f*.3+vec3(.1,.8,.5)*aur*f*.1;
  if(s>0.){vec3 r=reflect(-V,N);vec3 L=normalize(vec3(-.5,.72,.5));vec3 vr=(viewMatrix*vec4(r,0.)).xyz;float a=dot(normalize(vr),normalize(vec3(-.62,.66,.42)));c+=vec3(.85,.92,1.)*(smoothstep(.985,.997,a)*.42*smoothstep(50.,95.,length(cameraPosition))+smoothstep(.75,1.,a)*.07);float b=dot(normalize(vr),normalize(vec3(.7,-.42,.5)));c+=glow*smoothstep(.8,1.,b)*.12;}
  gl_FragColor=vec4(c,1.);${END}}` })); glass.position.y = GC; glass.renderOrder = 5; G.add(glass);
{ const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#6b3d22'; x.fillRect(0, 0, 1024, 256); for (let i = 0; i < 420; i++) { x.strokeStyle = `rgba(${Math.random() > .5 ? '35,14,5' : '180,112,62'},${Math.random() * .3})`; x.lineWidth = Math.random() * 3; const y = Math.random() * 256; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(340, y + Math.random() * 14 - 7, 680, y + Math.random() * 14 - 7, 1024, y); x.stroke() }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const prof = [[22, -.35], [23.3, -.35], [23.9, -.8], [23.9, -2.7], [23.1, -3.4], [23.5, -3.8], [24.3, -4], [24.3, -8.6], [24.8, -8.9], [26.2, -9.4], [26.7, -10.2], [26.5, -11], [0, -11]].map(q => new THREE.Vector2(...q));
  G.add(new THREE.Mesh(new THREE.LatheGeometry(prof.reverse(), 96), new THREE.MeshStandardMaterial({ map: t, roughness: .42, metalness: 0, envMap: envTex, envMapIntensity: 1.1, side: THREE.DoubleSide })));
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: .28, envMap: envTex, envMapIntensity: 2.6 }); const ring = new THREE.Mesh(new THREE.TorusGeometry(23.4, .27, 10, 96), brass); ring.rotation.x = Math.PI / 2; ring.position.y = -.2; G.add(ring);
  const plate = (txt, back) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const x = c.getContext('2d'); const draw = () => { const g = x.createLinearGradient(0, 0, 1024, 200); g.addColorStop(0, '#c08a35'); g.addColorStop(.35, '#f2cf80'); g.addColorStop(.6, '#d6a24a'); g.addColorStop(1, '#a87328'); x.fillStyle = g; x.fillRect(0, 0, 1024, 200); x.strokeStyle = '#6a4310'; x.lineWidth = 5; x.strokeRect(16, 16, 992, 168); x.fillStyle = '#4a2c08'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 104px Elsie, Georgia, serif'; x.fillText(txt, 512, 106, 900) }; draw(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; document.fonts?.load('900 104px Elsie').then(() => { draw(); t.needsUpdate = true }).catch(() => { });
    const L = .82, m = new THREE.Mesh(new THREE.CylinderGeometry(24.45, 24.45, 3.75, 40, 1, true, -L / 2 + (back ? Math.PI : 0), L), new THREE.MeshStandardMaterial({ map: t, roughness: .45, metalness: .35, envMap: envTex, envMapIntensity: 1.6, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .16 })); m.position.y = -6.3; G.add(m) };
  plate('Joyeux Noël 2026', 0); plate('Paix, amour et joie', 1);
  const pLight = new THREE.PointLight(0xffd9a8, 900, 60, 1.6); pLight.position.set(-16, 6, 46); pLight.k = 0; scene.add(pLight);
}

/* ---------- the night outside: a panorama made from photos of the real lake, forest and playhouse ----------
   foret.jpg packs three pictures: red = how bright the land is, green = where the sky shows, blue = lamps */
const forest = new THREE.TextureLoader().load('foret.jpg'); forest.wrapS = THREE.RepeatWrapping; forest.minFilter = forest.magFilter = THREE.LinearFilter; forest.generateMipmaps = false;
const sky3 = new THREE.Mesh(new THREE.SphereGeometry(1500, 64, 40), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { map: { value: forest }, t: U.t, top: U.top, bot: U.bot, aur: U.aur, tint: U.tint, lamp: U.glow, on: U.on, b: U.bulb }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D map;uniform float t,aur,on,b;uniform vec3 top,bot,tint,lamp;varying vec3 d;${NOISE}
  float fb(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.15+ns(p*9.1)*.08;}
  void main(){vec3 D=normalize(d);float el=degrees(asin(D.y)),th=atan(D.x,-D.z);vec2 q=vec2(.170+(th+.32)/6.28318,1.-(27.119-max(el,-8.2))/35.593);vec3 P=texture2D(map,q).rgb;
  vec3 c=mix(bot*1.15,top*.9,smoothstep(-.02,.5,D.y));
  vec2 g=vec2(th*41.4*cos(floor(el/12.)*.2094),el*.7227);vec2 id=floor(g),f=fract(g)-.5;float r=h2(id);vec2 o=(vec2(h2(id+1.7),h2(id+5.1))-.5)*.7;float st=smoothstep(.075,.0,length((f-o)*vec2(cos(radians(el)),1.)))*step(.74,r);float mag=pow(fract(r*97.),3.);c+=mix(vec3(1.,.86,.7),vec3(.75,.87,1.),fract(r*31.))*st*(.18+2.*mag)*(.75+.25*sin(t*1.7+r*400.));
  vec3 M=normalize(vec3(-.378,.216,-.888));float m=dot(D,M);vec3 X=normalize(cross(vec3(0,1,0),M)),Y=cross(M,X);vec2 mp=vec2(dot(D,X),dot(D,Y))*64.;float R2=dot(mp,mp);float disc=smoothstep(1.03,.97,R2);
  float sea=smoothstep(.42,.6,fb(mp*1.5+vec2(4.2,1.7)))*.42+.16*fb(mp*7.);vec3 moon=vec3(1.5,1.42,1.24)*(1.-sea)*(.72+.28*sqrt(max(0.,1.-R2)));
  float cl=fb(vec2(th*5.+t*.004,el*.16))*fb(vec2(th*11.-t*.006,el*.3)+4.);float cloud=smoothstep(.17,.42,cl);float hal=pow(max(m,0.),420.);
  c=mix(c,moon,disc*(1.-cloud*.55));c+=tint*(hal*.55+pow(max(m,0.),36.)*.11);c=mix(c,tint*(.05+.5*hal+.1*pow(max(m,0.),30.))+bot*.55,cloud*.55*(1.-disc));
  if(aur>.01){float x=th*3.;float a=0.;for(int i=0;i<3;i++){float k=float(i);float w=.2+.055*k+.03*sin(x*(1.7+k*.5)+t*.13+k*2.)+.035*ns(vec2(x*1.6+k*9.,t*.1));float h=D.y-w;a+=smoothstep(-.03,.03,h)*exp(-max(h,0.)*(11.-k))*(.35+.65*ns(vec2(x*13.+k*40.+sin(t*.2)*2.,t*.35)))*(.55-.1*k);}c+=aur*a*mix(vec3(.05,.7,.36),vec3(.45,.16,.8),smoothstep(.22,.5,D.y));}
  float L=pow(P.r,2.3);float water=smoothstep(-6.,-4.5,el)*smoothstep(-.2,-1.2,el);float dm=th+.4025;
  vec3 land=tint*L*.62+bot*.05;land*=mix(vec3(1.),vec3(.96,.99,1.04),.5);land+=tint*water*exp(-dm*dm*90.)*smoothstep(.035,.11,L)*(.35+.65*ns(vec2(th*420.,el*9.+t*.8)))*.55;land+=vec3(.05,.6,.35)*aur*water*L*.35;
  c=mix(land,c,smoothstep(.04,.96,P.g));float haze=exp(-abs(el)*.42);c+=bot*haze*.16;
  c+=(lamp*.9+vec3(.5,.27,.09))*P.b*P.b*2.6*smoothstep(.2,1.,on)*(.7+.3*b);gl_FragColor=vec4(c,1.);${END}}` })); sky3.renderOrder = -2; sky3.frustumCulled = false; scene.add(sky3);
const field = new THREE.Mesh(new THREE.CircleGeometry(1400, 96), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, bot: U.bot, tint: U.tint, glow: U.glow, aur: U.aur }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: `uniform float t,aur;uniform vec3 bot,tint,glow;varying vec3 w;${NOISE}
  float H(vec2 p){float a=ns(p*.028)*5.+ns(p*.075+9.)*1.9+ns(p*.21)*.62;float f=length(p);a+=(ns(p*.62+3.)*.13+ns(p*1.7)*.035+ns(p*4.4)*.012)*smoothstep(260.,60.,f);return a;}
  void main(){float r=length(w.xz),h=cameraPosition.y+11.,fade=1.-smoothstep(h*5.2,h*11.,r);if(fade<=0.)discard;vec2 p=w.xz;float e=max(.12,length(cameraPosition-w)*.0028);
  float z=H(p);vec3 N=normalize(vec3(z-H(p+vec2(e,0.)),e*1.9,z-H(p+vec2(0.,e))));vec3 Lm=normalize(vec3(-.42,.34,-.72)),V=normalize(cameraPosition-w);
  float dif=max(0.,dot(N,Lm)),wrap=max(0.,dot(N,Lm)*.6+.4);vec3 c=tint*(.055+.3*wrap*wrap+.2*dif)+bot*.1*N.y;
  vec3 G=vec3(-w.x,9.,-w.z);float gd=length(G);c+=glow*(1.1*max(0.,dot(N,G/gd)*.8+.2))*exp(-max(r-26.,0.)*.026)*1.15;
  float ao=smoothstep(25.5,33.,r);c*=mix(.16,1.,ao);
  vec2 cell=floor(p*3.1);float s=h2(cell),sp=step(.985,s)*smoothstep(.45,.1,length(fract(p*3.1)-.5));float tw=pow(.5+.5*sin(s*900.+dot(V.xz,vec2(60.,47.))*4.),14.);c+=(tint+glow*.6)*sp*tw*1.6*smoothstep(170.,40.,length(cameraPosition-w));
  c+=vec3(.05,.5,.3)*aur*.05*wrap;gl_FragColor=vec4(c,fade);${END}}` })); field.rotation.x = -Math.PI / 2; field.position.y = -11; field.renderOrder = -1; scene.add(field);

/* ---------- falling snow ---------- */
const N = 4600, sp = new Float32Array(N * 3), sv = new Float32Array(N * 3), sr = new Float32Array(N), sz = new Float32Array(N);
const land = i => landing(sp[i * 3], sp[i * 3 + 2]) + .05;
function sky(i, any) { const y = any ? rr(2, 28) : rr(20, 28.5), r = Math.sqrt(rnd()) * Math.sqrt(Math.max(1, 22.6 ** 2 - (y - GC) ** 2)), q = rnd() * 6.283; sp[i * 3] = Math.cos(q) * r; sp[i * 3 + 1] = y; sp[i * 3 + 2] = Math.sin(q) * r; sv[i * 3] = sv[i * 3 + 1] = sv[i * 3 + 2] = 0; sr[i] = -1 }
for (let i = 0; i < N; i++) { sky(i, 1); sz[i] = rr(.14, .32); if (i % 5 > 1) { sp[i * 3 + 1] = land(i); sr[i] = 1e9 } }
const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage)); snowGeo.setAttribute('size', new THREE.BufferAttribute(sz, 1));
const flakes = new THREE.Points(snowGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: U.px, t: U.t, tint: U.tint, glow: U.glow }, vertexShader: vsPts('attribute float size;uniform vec3 tint,glow;void main(){float w=exp(-max(position.y,0.)*.16);C=vec4(tint*.8+vec3(.2)+glow*w*.9,1.);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;float s=px*size/-p.z;K=clamp(s/3.,.45,1.);gl_PointSize=clamp(s,3.,40.);}'), fragmentShader: `varying vec4 C;varying float K;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(C.rgb,smoothstep(1.,.35,d)*.92*K);${END}}` })); flakes.frustumCulled = false; flakes.renderOrder = 3; G.add(flakes);
let gust = 0, shakeT = 9, spin = 1, snowGoal = 1;
function shake(pow = 1) {
  gust = Math.min(1.25, gust + pow); shakeT = pow > .6 ? 0 : shakeT; spin = rnd() > .5 ? 1 : -1; if (pow > .6) { snowGoal = 1; U.snow.value = Math.min(U.snow.value, .3); try { navigator.vibrate?.(60) } catch (e) { } Music.bells(8) }
  for (let i = 0; i < N; i++) if (rnd() < pow) { const k = i * 3; if (sr[i] >= 0) sp[k + 1] += .2; sr[i] = -1; sv[k] += rr(-9, 9) * pow; sv[k + 1] += rr(6, 26) * pow; sv[k + 2] += rr(-9, 9) * pow }
}
function snowStep(dt, t) {
  gust *= Math.exp(-dt / 2.4); const w = gust * 11 * spin, dr = Math.min(1, dt * 2.6);
  for (let i = 0; i < N; i++) {
    const k = i * 3; if (sr[i] >= 0) { sr[i] -= dt; if (sr[i] < 0) sky(i); continue }
    const x = sp[k], y = sp[k + 1], z = sp[k + 2], r = Math.hypot(x, z) + .1, s = i * 1.7;
    const tx = -z / r * w + Math.sin(t * .7 + s + y * .3) * (.45 + gust * 5), tz = x / r * w + Math.cos(t * .6 + s * 1.3 + y * .27) * (.45 + gust * 5), ty = -(1.15 + sz[i] * 5) + gust * (7 * Math.sin(t * 2.1 + s) + 3.4);
    sv[k] += (tx - sv[k]) * dr; sv[k + 1] += (ty - sv[k + 1]) * dr; sv[k + 2] += (tz - sv[k + 2]) * dr;
    let nx = x + sv[k] * dt, ny = y + sv[k + 1] * dt, nz = z + sv[k + 2] * dt; const d = Math.hypot(nx, ny - GC, nz), L = GR - .7;
    if (d > L) { const f = L / d; nx *= f; nz *= f; ny = GC + (ny - GC) * f; sv[k] *= .4; sv[k + 1] *= .3; sv[k + 2] *= .4 }
    sp[k] = nx; sp[k + 1] = ny; sp[k + 2] = nz; const h = land(i);
    if (ny < h) { if (h - ny > 1.2 && gust > .08) { sv[k] *= -.5; sv[k + 2] *= -.5; sp[k] = x; sp[k + 2] = z; sp[k + 1] = y } else { sp[k + 1] = h; sr[i] = i % 5 < 2 ? rr(1, 7) : 1e9 } }
  }
  snowGeo.attributes.position.needsUpdate = true;
}
/* chimney smoke and the fire */
const mkRise = (n, blend, frag, vert) => { const g = new THREE.BufferGeometry(), a = [], o = []; for (let i = 0; i < n; i++) { a.push(i / n, rnd(), rnd()); o.push(0, 0, 0) } g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(a, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: blend, uniforms: { px: U.px, t: U.t, tint: U.tint, glow: U.glow, f: { value: 1 } }, vertexShader: vsPts('attribute vec3 q;uniform vec3 tint,glow;uniform float f;' + vert), fragmentShader: `varying vec4 C;void main(){float d=length(gl_PointCoord-.5)*2.;${frag}${END}}` })); m.frustumCulled = false; m.renderOrder = 2; G.add(m); return m };
mkRise(54, THREE.NormalBlending, 'gl_FragColor=vec4(C.rgb,C.a*smoothstep(1.,0.,d));', `void main(){float a=fract(q.x+t*.07),i=mod(floor(q.x*54.+.5),3.);vec3 b=i<.5?vec3(10.45,10.95,${-3.7 + HZ}):i<1.5?vec3(-.45,10.25,${-3.9 + HZ}):vec3(-3.6,9.25,${-5.6 + HZ});b+=vec3(a*a*2.6+sin(a*9.+q.y*6.+t*.4)*.35*a,a*5.2,cos(a*7.+q.z*6.)*.4*a);C=vec4(tint*.55+.06,.36*smoothstep(0.,.1,a)*(1.-a));vec4 p=modelViewMatrix*vec4(b,1.);gl_Position=projectionMatrix*p;gl_PointSize=px*(.5+a*2.3)/-p.z;}`);
const fire = mkRise(46, THREE.AdditiveBlending, 'gl_FragColor=vec4(C.rgb*pow(max(0.,1.-d),1.5),1.);', `void main(){float a=fract(q.x+t*(.55+q.y*.5));float s=sin(q.z*40.);vec3 b=vec3(${FIRE[0].toFixed(2)}+s*.42*(1.-a*.75)+sin(t*5.+q.y*9.)*.07*a,${(ground(...FIRE) + .25).toFixed(2)}+a*(1.+q.y*1.)*f,${FIRE[1].toFixed(2)}+cos(q.z*31.)*.36*(1.-a*.7));C=vec4(mix(vec3(1.5,.75,.18),vec3(.9,.12,.02),a)*(1.-a),1.);vec4 p=modelViewMatrix*vec4(b,1.);gl_Position=projectionMatrix*p;gl_PointSize=px*(.85-a*.5)*(.6+f*.4)/-p.z;}`);

/* ---------- old Christmas film finish: halation, warm print colours, grain, a breath of gate weave ---------- */
const film = (() => {
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(); fsq.frustumCulled = false; sc.add(fsq);
  const rt = (s = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: s, depthBuffer: !!s, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const main = rt(4), a1 = rt(), b1 = rt(), a2 = rt(), b2 = rt(), vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const blur = new THREE.ShaderMaterial({ uniforms: { m: { value: null }, d: { value: new THREE.Vector2() }, k: { value: 0 } }, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: 'uniform sampler2D m;uniform vec2 d;uniform float k;varying vec2 v;vec3 g(vec2 p){vec3 c=min(texture2D(m,p).rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));return k>0.?c*smoothstep(k,k*2.2,l):c;}void main(){vec3 c=g(v)*.196;c+=(g(v+d*1.41)+g(v-d*1.41))*.297;c+=(g(v+d*3.29)+g(v-d*3.29))*.094;c+=(g(v+d*5.18)+g(v-d*5.18))*.0105;gl_FragColor=vec4(c,1.);}' });
  const out = new THREE.ShaderMaterial({ uniforms: { m: { value: main.texture }, a: { value: a1.texture }, b: { value: a2.texture }, t: U.t, ex: { value: 1 }, asp: { value: 1 }, px: { value: 800 } }, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: `uniform sampler2D m,a,b;uniform float t,ex,asp,px;varying vec2 v;${NOISE}
  vec3 aces(vec3 x){x*=ex/.6;const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(B*x,0.,1.);}
  void main(){float fr=floor(t*18.);vec2 wv=vec2(h2(vec2(fr*.013,1.))-.5,h2(vec2(2.,fr*.017))-.5)*.0011;vec2 q=v+wv;vec2 c0=v-.5;vec2 ca=c0*dot(c0,c0)*.0032;
  vec3 c=vec3(texture2D(m,q+ca).r,texture2D(m,q).g,texture2D(m,q-ca).b);vec3 g1=texture2D(a,q).rgb,g2=texture2D(b,q).rgb;c=c*.95+g1*vec3(.36,.29,.24)+g2*vec3(.62,.36,.22);
  c=aces(c*(1.+.018*(h2(vec2(fr*.031,5.))-.5)*2.));c=pow(c,vec3(1./2.2));
  float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.1);c=mix(c,c*c*(3.-2.*c),.24);c=c*vec3(1.045,1.0,.93)+vec3(.026,.017,.012)*(1.-l);c.g+=.012*(1.-l)*l*4.*.5;
  float vg=length(c0*vec2(min(asp,1.)*.9+.1,min(1./asp,1.)*.55+.45));c*=1.-.62*smoothstep(.3,.78,vg);
  vec2 gp=gl_FragCoord.xy*(800./px);float n=h2(floor(gp*1.05)+fr*vec2(3.7,1.9))*.6+ns(gp*.55+fr*7.3)*.4-.5;c+=n*(.075*(1.-l*.65));
  float du=h2(vec2(fr,9.));if(du>.965){vec2 dp=vec2(h2(vec2(fr,3.)),h2(vec2(fr,4.)));float dd=length((v-dp)*vec2(asp,1.));c+=.22*smoothstep(.0035,.001,dd);}
  gl_FragColor=vec4(c,1.);}` });
  const pass = (mat, to) => { fsq.material = mat; R.setRenderTarget(to); R.render(sc, cam2) };
  const go = (from, to, x, y, k = 0) => { blur.uniforms.m.value = from.texture; blur.uniforms.d.value.set(x, y); blur.uniforms.k.value = k; pass(blur, to) };
  return { ex: out.uniforms.ex, size(w, h) { main.setSize(w, h); const q = [w >> 2, h >> 2], e = [w >> 4, h >> 4]; a1.setSize(...q); b1.setSize(...q); a2.setSize(...e); b2.setSize(...e); out.uniforms.asp.value = w / h; out.uniforms.px.value = h },
    render() { R.setRenderTarget(main); R.render(scene, cam); R.shadowMap.autoUpdate = false; const w = a1.width, h = a1.height; go(main, b1, 1 / w, 0, .95); go(b1, a1, 0, 1 / h); go(a1, b2, 1 / a2.width, 0); go(b2, a2, 0, 1 / a2.height); go(a2, b2, 2.2 / a2.width, 0); go(b2, a2, 0, 2.2 / a2.height); pass(out, null) } };
})();

/* ---------- light settings ---------- */
const hex = a => a.map(h => new THREE.Color(h));
const MODES = [
  { sw: '#ffb648', pal: hex(['#ffb45a', '#ffc070', '#ffab4a', '#ffcf8a', '#ffb45a']), top: '#07112b', bot: '#2c4676', tint: '#8fb0e8', glow: '#a85a1c', hemi: ['#86a6ea', '#58506a', .95], moon: 1.05, win: '#ffa03c', winI: 1.45, warm: ['#ffab58', 1], bulb: 1.0, aur: 0, flick: 0, exp: 1.12 },
  { sw: 'conic-gradient(#e8323a 0 20%,#2f7bff 0 40%,#ffc02e 0 60%,#26b85a 0 80%,#e44bc0 0)', pal: hex(['#ff1f1a', '#1e62ff', '#ffb01e', '#12d44a', '#ff3fae']), top: '#0a1030', bot: '#34406f', tint: '#93a6e4', glow: '#8a4530', hemi: ['#8d9fe6', '#5c506c', .95], moon: .95, win: '#ffab4e', winI: 1.35, warm: ['#ffa05c', .85], bulb: 1.35, aur: 0, flick: 0, exp: 1.12 },
  { sw: '#a9c8ff', pal: hex(['#7fb2ff', '#cfe2ff', '#5a94ff', '#e8f1ff', '#8ec5ff']), top: '#0a1c42', bot: '#4e78ac', tint: '#b4d2ff', glow: '#2a3f68', hemi: ['#a8c8ff', '#4a5c86', 1.25], moon: 2.1, win: '#ffbe78', winI: .75, warm: ['#a8c4ff', .3], bulb: .85, aur: 0, flick: 0, exp: 1.1 },
  { sw: 'linear-gradient(#7a4be0,#1fd08a)', pal: hex(['#28ffa0', '#8a5cff', '#22d8c8', '#c04cff', '#5affb0']), top: '#040c20', bot: '#163c50', tint: '#8fb8cc', glow: '#3a5058', hemi: ['#86cdc4', '#4a4274', 1], moon: .8, win: '#ffa850', winI: 1.15, warm: ['#ffb070', .55], bulb: 1.15, aur: 1, flick: 0, exp: 1.12 },
  { sw: 'radial-gradient(#ffd27a,#c2491a)', pal: hex(['#ff7e22', '#ff8e30', '#ff701a', '#ffa040', '#ff7e22']), top: '#080a1a', bot: '#2a2a48', tint: '#7f86ac', glow: '#a04812', hemi: ['#6a76b0', '#5a4248', .72], moon: .5, win: '#ff7a22', winI: .85, warm: ['#ff8a35', .95], bulb: .6, aur: 0, flick: 1, exp: 1.1 }];
let mode = 0; const cur = { hs: new THREE.Color('#86a6ea'), hg: new THREE.Color('#58506a'), w: new THREE.Color('#ffab58'), hi: 0, moon: 0, wi: 0, ex: 1.12 }, tmp = new THREE.Color();
function blend(k) {
  const m = MODES[mode], L = (o, key, v) => o[key] += (v - o[key]) * k; m.pal.forEach((c, i) => U.pal.value[i].lerp(c, k));
  for (const n of ['top', 'bot', 'tint', 'glow', 'win']) U[n].value.lerp(tmp.set(m[n]), k); L(U.winI, 'value', m.winI); L(U.bulb, 'value', m.bulb); L(U.aur, 'value', m.aur); L(U.flick, 'value', m.flick);
  cur.hs.lerp(tmp.set(m.hemi[0]), k); cur.hg.lerp(tmp.set(m.hemi[1]), k); cur.w.lerp(tmp.set(m.warm[0]), k); L(cur, 'hi', m.hemi[2]); L(cur, 'moon', m.moon); L(cur, 'wi', m.warm[1]); L(cur, 'ex', m.exp);
}
blend(1);
$('modes').innerHTML = MODES.map((m, i) => `<button id="m${i}" aria-pressed="${!i}"><i style="background:${m.sw}"></i>${T.modes[i]}</button>`).join('');
const setMode = i => { mode = i; MODES.forEach((_, j) => $('m' + j).setAttribute('aria-pressed', j === i)) };
MODES.forEach((_, i) => $('m' + i).onclick = () => { setMode(i); Music.chime() });
$('lights').onclick = () => { const h = $('modes').hidden = !$('modes').hidden; $('lights').setAttribute('aria-expanded', !h) };

/* ---------- camera: drag to orbit, pinch or wheel to zoom, flick to stir the snow ---------- */
const view = { az: .32, el: .2, d: 200, vaz: 0, vel: 0, fit: 120, ty: 3 }, goal = { d: 120 }, HOME = { az: .32, el: .125 };
let opened = false, wait = 2.3, intro = 0, idle = 0;
function size() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); film.size(Math.round(w * dpr), Math.round(h * dpr)); cam.aspect = w / h; const v = Math.tan(cam.fov * Math.PI / 360); view.fit = Math.max(28.3 / (v * cam.aspect), 30 / v); goal.d = view.fit; cam.updateProjectionMatrix(); U.px.value = h * dpr / v / 2 }
size(); addEventListener('resize', () => { const k = goal.d / view.fit; size(); goal.d = view.fit * k });
const ptr = new Map(); let pin = 0, moved = 0, downT = 0, lastX = 0, flick = 0;
const cv = $('c');
cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId) } catch (_) { } ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) { moved = 0; downT = performance.now(); flick = 0; lastX = 0 } else moved = 99; pin = 0; view.vaz = view.vel = 0; idle = 0 });
cv.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p || !opened) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy); idle = 0;
  if (ptr.size === 1) { const z = Math.min(1, view.d / view.fit) * .0062 + .0008; view.az -= dx * z; view.el += dy * z; view.vaz = -dx * z; view.vel = dy * z; if (Math.abs(dx) > 26 && dx * lastX < 0) { flick++; if (flick > 2) { flick = 0; shake(1) } } if (Math.abs(dx) > 26) lastX = dx }
  else { const [a, b] = [...ptr.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) goal.d *= pin / q; pin = q }
});
const up = e => { if (!ptr.delete(e.pointerId)) return; pin = 0; if (e.type === 'pointerup' && !ptr.size && moved < 9 && performance.now() - downT < 450) tap(e.clientX, e.clientY) };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); goal.d *= Math.exp(e.deltaY * .0011); idle = 0 }, { passive: false });
addEventListener('keydown', e => { if (!opened || !$('msg').hidden) { if (e.key === 'Escape' && opened) $('close').click(); return } const k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k) { view.az += k[0]; view.el += k[1] } else if (e.key === '+' || e.key === '=') goal.d *= .88; else if (e.key === '-') goal.d *= 1.14; idle = 0 });

/* ---------- little secrets ---------- */
let fly = -1, flare = 0, vaneSpin = 0; const puffAt = (x, y, z, n) => { for (let i = 0; i < n; i++) { const j = i * 5 + 2, k = j * 3; sp[k] = x + rr(-.4, .4); sp[k + 1] = y + rr(.2, 1.6); sp[k + 2] = z + rr(-.4, .4); sv[k] = rr(-4, 4); sv[k + 1] = rr(4, 11); sv[k + 2] = rr(-4, 4); sr[j] = -1 } };
const spots = [[V(-7.5, 10.6, 2.6 + HZ), 2.1, () => { vaneSpin = 14; if (fly < 0) { fly = 0; toast(T.egg); Music.bells(26, .16) } }], [V(SNOWMAN[0], 1.3, SNOWMAN[1]), 1.5, () => { puffAt(SNOWMAN[0], .6, SNOWMAN[1], 90); Music.chime() }], [V(PH[0], 1.2, PH[1]), 2.6, () => { U.play.value = 1; Music.chime() }], [V(FIRE[0], -.8, FIRE[1]), 1.7, () => { flare = 1; Music.chime() }], [V(TREE[0], 0, TREE[1]), 1.9, () => { U.tree.value = 1; Music.chime() }]];
const ray = new THREE.Raycaster(), hit = V(0, 0, 0);
function tap(x, y) {
  if (!opened) return; if (document.body.classList.contains('quiet')) return setQuiet(false);
  if (!$('modes').hidden) { $('modes').hidden = true; $('lights').setAttribute('aria-expanded', false); return }
  ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, cam); let best = 1e9, fn; const slack = view.d * .008;
  for (const [c, r, f] of spots) if (ray.ray.intersectSphere(new THREE.Sphere(c, r + slack), hit)) { const d = ray.ray.distanceSqToPoint(c); if (d < best) { best = d; fn = f } } fn?.();
}

/* ---------- buttons ---------- */
const setQuiet = q => { if (q) toast(T.back, 2400); $('modes').hidden = true; setTimeout(() => document.body.classList.toggle('quiet', q), q ? 1500 : 0) };
$('shake').onclick = () => { shake(1); idle = 0 }; $('quiet').onclick = () => setQuiet(true);
$('music').onclick = () => { const on = Music.toggle(); $('music').setAttribute('aria-pressed', on); $('mute').toggleAttribute('hidden', on) };
$('note').onclick = () => { $('msg').hidden = false; $('close').focus({ preventScroll: true }) }; $('close').onclick = () => { $('msg').hidden = true };
$('msg').onclick = e => { if (e.target === $('msg')) $('msg').hidden = true };
// opening titles, like an old picture show
const endTitle = () => { if ($('title').classList.contains('gone')) return; $('title').classList.add('gone'); setTimeout(() => { $('title').hidden = true }, 1500) }; $('title').onclick = endTitle; setTimeout(endTitle, 4300);
$('open').onclick = () => { if (opened) return; opened = true; Music.start(); $('cover').classList.add('open'); intro = 0; setTimeout(() => { $('cover').hidden = true; $('grain').hidden = true }, 4300); setTimeout(() => { for (const i of ['top', 'bar']) $(i).hidden = false; toast(T.drag, 5000) }, 6600); setTimeout(() => shake(.55), 4700) };
document.addEventListener('visibilitychange', () => { if (opened) Music.pause(document.hidden) });

/* ---------- frame ---------- */
let last = 0, slow = 0, frames = 0;
function step(dt) {
  const t = U.t.value += dt; blend(1 - Math.exp(-dt * 3.2)); idle += dt;
  if (opened) { wait -= dt; if (wait < 0) intro = Math.min(1, intro + dt / 4.6); U.on.value = Math.min(1.1, U.on.value + dt / 4.2 * (intro > .3 ? 1 : 0)) }
  const e = 1 - (1 - smooth(.12, 1, intro)) ** 2, lit = Math.min(1, U.on.value * 1.2);
  // camera
  goal.d = Math.min(view.fit * 1.25, Math.max(17, goal.d)); view.d += (goal.d - view.d) * (1 - Math.exp(-dt * 7));
  if (!ptr.size) { view.az += view.vaz * dt * 60; view.el += view.vel * dt * 60; const f = Math.exp(-dt * 3.4); view.vaz *= f; view.vel *= f; if (!still && idle > 5) view.az += dt * .055 * Math.min(1, (idle - 5) / 3) }
  view.el = Math.min(1.35, Math.max(-.02, view.el)); const near = smooth(view.fit * .75, 30, view.d), el = view.el, ty = (10.5 * (1 - near) + 3.6 * near);
  const D = view.d * (1 + .5 * (1 - e)), up = (1 - e) * 46; cam.position.set(Math.sin(view.az) * Math.cos(el) * D, ty + Math.sin(el) * D + up, Math.cos(view.az) * Math.cos(el) * D); cam.lookAt(0, ty + up, 0);
  // globe rocking
  shakeT += dt; const a = still ? 0 : Math.exp(-shakeT * 2.6) * (shakeT < 3 ? 1 : 0); G.position.set(Math.sin(shakeT * 27) * 1.5 * a, Math.abs(Math.sin(shakeT * 21)) * 1.1 * a, Math.cos(shakeT * 23) * .7 * a); G.rotation.set(Math.sin(shakeT * 19) * .035 * a, 0, Math.sin(shakeT * 25) * .06 * a); if (a > .002) R.shadowMap.needsUpdate = true;
  U.snow.value += (snowGoal - U.snow.value) * dt * .075 * (gust > .15 ? 0 : 1);
  snowStep(dt, t);
  // lights
  const fl = 1 + U.flick.value * (.16 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + .1 * Math.sin(t * 13.7)); for (const l of warm) { l.color.copy(cur.w); l.intensity = l.k * cur.wi * lit * fl } hemi.color.copy(cur.hs); hemi.groundColor.copy(cur.hg); hemi.intensity = cur.hi; moon.intensity = cur.moon; film.ex.value = cur.ex; sky3.position.copy(cam.position);
  treeL.color.copy(U.pal.value[Math.floor(t * .5) % 5]); treeL.color.lerp(cur.w, .5); treeL.intensity = treeL.k * U.bulb.value * lit; flare *= Math.exp(-dt * .8); fire.material.uniforms.f.value = lit * (1 + flare * 1.5); fireL.intensity = lit * (24 + 40 * flare) * (.85 + .2 * Math.sin(t * 11) * Math.sin(t * 6.3)); U.tree.value *= Math.exp(-dt * .5); U.play.value *= Math.exp(-dt * .5);
  vane.rotation.y += dt * (vaneSpin + .12 * Math.sin(t * .4)); vaneSpin *= Math.exp(-dt * .7);
  if (fly >= 0) { fly += dt; const q = fly * .62 - 2.6, rad = 15.5, y = 15.5 + Math.sin(fly * 1.4) * .8; sleigh.visible = true; sleigh.scale.setScalar(Math.min(1, fly * 1.5, (13 - fly) * 1.5) * .95 + .001); sleigh.position.set(Math.sin(q) * rad, y, Math.cos(q) * rad); sleigh.rotation.set(0, q, Math.cos(fly * 1.4) * .09); if (frames % 2 === 0) { const j = (frames * 5 + 2) % N, k = j * 3; sp[k] = sleigh.position.x; sp[k + 1] = y; sp[k + 2] = sleigh.position.z; sv[k] = sv[k + 1] = sv[k + 2] = 0; sr[j] = -1 } if (fly > 13) { fly = -1; sleigh.visible = false } }
}
function frame(ms) {
  requestAnimationFrame(frame); const raw = (ms - last) / 1000; last = ms; if (document.hidden) return; step(Math.min(.05, Math.max(.001, raw)));
  film.render(); frames++;
  if (frames > 40 && raw < .5) { slow += ((raw > .03 ? 1 : 0) - slow) * .03; if (slow > .7 && dpr > 1) { dpr = Math.max(1, dpr * .8); R.setPixelRatio(dpr); size0(); slow = .2 } }
}
const size0 = () => { const d = goal.d; size(); goal.d = d };
R.shadowMap.needsUpdate = true; view.d = view.fit; view.az = HOME.az; view.el = HOME.el;
window.card = { step, view, goal, setMode, shake, U, R, scene, cam, render: () => film.render(), open() { opened = true; wait = 0; intro = 1; $('title').hidden = $('grain').hidden = true; $('grain').hidden = true; U.on.value = 1.1; blend(1); $('cover').hidden = true; for (const i of ['top', 'bar']) $(i).hidden = false }, secret: i => spots[i][2](), blend };
if (!window.__still) requestAnimationFrame(frame);
}
