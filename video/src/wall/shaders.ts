/** The glaze, the clay and the plaster of the application's own wall, with what a film needs besides. */

const SPIN = /* glsl */ `
mat3 spin(vec3 a, float t){
  float s=sin(t), c=cos(t), o=1.-c;
  return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s,
              o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s,
              o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c);
}`;

export const TILE_VS = /* glsl */ `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in float aE;
layout(location=3) in vec2 aC;
layout(location=4) in vec2 aS;
layout(location=5) in vec3 aCol;
layout(location=6) in vec4 aM; // raw, delay, role, flip axis
uniform mat4 uVP, uModel;
uniform float uFall;   // seconds since the first piece came loose
uniform float uSpread; // seconds between the first piece and the last
uniform vec3 uLamp;
uniform bool uShadow;  // the piece is drawn as the shadow it throws on the wall
out vec3 vW, vN, vCol;
out vec2 vS, vL;
out float vE, vRaw;
${SPIN}

void main(){
  vec3 p = vec3(aP.xy-aC, aP.z);
  vec3 n = aN;
  float dir = aS.x*6.28318;
  // set by hand: every piece sits about a degree off true
  mat3 tilt = spin(vec3(cos(dir), sin(dir), 0.), (.3+.7*aS.y)*.026);
  p = tilt*p; n = tilt*n;
  p.z += (aS.y-.5)*.028;

  float late = uFall-aM.y*uSpread;
  if (late > 0.) {
    // it lets go slowly, tips forward off its lower edge, and falls in slow motion
    float a = fract(aS.x*17.3+aS.y*5.1), b = fract(aS.y*23.7+aS.x*3.9);
    float gone = late*late/(late+.35);
    mat3 turn = spin(normalize(vec3(1., (a-.5)*1.3, (b-.5)*.8)), gone*(1.1+2.6*b));
    p = turn*p; n = turn*n;
    p.z += min(late*2.2, .5)+gone*(1.1+1.7*a);
    p.x += (b-.5)*2.6*gone;
    p.y -= 7.5*gone*gone;
  }

  vec3 w = (uModel*vec4(p+vec3(aC, 0.), 1.)).xyz;
  if (uShadow) {
    if (late <= 0. || w.z > uLamp.z-.4) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float k = (uLamp.z-.11)/(uLamp.z-w.z);
    w = vec3(uLamp.xy+(w.xy-uLamp.xy)*k, .11);
  }
  vW=w; vN=mat3(uModel)*n; vCol=aCol; vS=aS; vL=aP.xy; vE=aE; vRaw=aM.x;
  gl_Position = uVP*vec4(w, 1.);
}`;

const LIGHT = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uLamp, uLampCol, uAmb, uSun, uSunDir, uEye;
`;

export const TILE_FS = /* glsl */ `#version 300 es
precision highp float;
in vec3 vW, vN, vCol;
in vec2 vS, vL;
in float vE, vRaw;
out vec4 o;
uniform bool uShadow;
${LIGHT}

const mat2 TURN = mat2(.80, .60, -.60, .80);

vec3 clay(vec2 p, vec3 N, vec3 L, float at){
  vec4 a = texture(uNoise, p*.13+.37);
  // seen this close, noise that repeats would show it: each finer one is turned its own way, and bent a little
  vec2 q = TURN*p+(a.rg-.5)*.7;
  vec4 b = mix(texture(uNoise, p*1.05), texture(uNoise, q*.71), .5);
  vec3 c = mix(vec3(.335,.105,.042), vec3(.545,.215,.100), a.b);
  c *= .78+.50*b.a;
  c *= 1.-.30*smoothstep(.62,.86, texture(uNoise, p*.62+.2).a);
  c *= 1.-.26*smoothstep(.66,.76, texture(uNoise, TURN*q*1.9+.6).b)*smoothstep(.40,.60, texture(uNoise, q*.33).a);
  return c*(uAmb+uSun*max(dot(N,uSunDir),0.)+uLampCol*max(dot(N,L),0.)*at);
}

void main(){
  if (uShadow) { o = vec4(0., 0., 0., .62); return; }
  vec3 N = normalize(vN);
  vec3 V = normalize(uEye-vW);
  bool back = dot(N, V) < 0.;
  if (back) N = -N;
  vec3 toL = uLamp-vW;
  float dist2 = dot(toL,toL);
  vec3 L = toL/sqrt(dist2);
  float at = 1./(1.+dist2*.010);
  vec4 slow = texture(uNoise, vL*.075+vS*7.);
  vec4 mid  = texture(uNoise, vL*.42+vS.yx*3.);

  // unglazed on the back, and all over when nobody has recorded the craft
  if (back || vRaw > .5) {
    vec3 Nc = normalize(N+vec3(mid.rg-.5, 0.)*.55);
    o = vec4(clay(vL+vS*31., Nc, L, at), 1.);
    return;
  }

  // hand-dipped glaze: slow swell, small ripples
  vec3 Ng = normalize(N+vec3((slow.rg-.5)*.62+(mid.rg-.5)*.20, 0.));
  float lum = dot(vCol, vec3(.3,.6,.1));
  float depth = mix(1., .45, smoothstep(.35,.75,lum));
  vec3 base = vCol*(.90+.20*(vS.x-.5)+depth*(.46*(slow.b-.5)+.22*(mid.b-.5)));
  base = mix(base, base*vec3(.93,1.,1.06), vS.y*.6*lum);
  float rim = 1.-smoothstep(0.,1.,vE);
  base = mix(base, base*1.28+vec3(.030,.016,.008), rim*.6);
  float chip = smoothstep(.76,.80, texture(uNoise, vL*.31+vS*13.).a+rim*.12)*step(.45, vS.x)*rim;
  // the same for the pinholes, and a slower noise leaves out most of them
  float some = smoothstep(.44,.58, texture(uNoise, vL*.23+vS.yx*9.).b);
  vec2 bent = TURN*vL+(slow.rg-.5)*.8;
  float pin = smoothstep(.84,.90, texture(uNoise, bent*1.35+vS*5.).a)*.4*step(.6,vS.y)*some;

  vec3 col = base*(uAmb+uSun*max(dot(Ng,uSunDir),0.)+uLampCol*max(dot(Ng,L),0.)*at);
  float nh = max(dot(Ng,normalize(L+V)),0.);
  col += uLampCol*(pow(nh,260.)*2.1+pow(nh,34.)*.10)*at;
  float ns = max(dot(Ng,normalize(uSunDir+V)),0.);
  col += uSun*(pow(ns,340.)*1.5+pow(ns,40.)*.06);
  vec3 R = reflect(-V,Ng);
  float sky = smoothstep(.02,.40,R.y+R.x*.22)*smoothstep(1.02,.60,R.y);
  float fr = .035+.45*pow(1.-max(dot(Ng,V),0.),4.);
  col += (uAmb*.9+uSun*.35)*vec3(.80,.92,1.08)*sky*fr*1.8;
  col = mix(col, clay(vL*1.6, N, L, at), clamp(chip+pin*.35,0.,1.));
  col *= mix(.62, 1., smoothstep(-.02,.055,vW.z)); // the joint keeps its shade
  o = vec4(col, 1.);
}`;

export const WALL_VS = /* glsl */ `#version 300 es
layout(location=0) in vec2 aP;
uniform mat4 uVP;
uniform float uDepth;
out vec2 vP;
void main(){ vP=aP; gl_Position=uVP*vec4(aP,uDepth,1.); }`;

export const WALL_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
out vec4 o;
uniform vec3 uBase;
uniform float uLampOnWall;
${LIGHT}
void main(){
  vec4 a = texture(uNoise, vP*.021);
  vec4 b = texture(uNoise, vP*.11);
  vec4 c = texture(uNoise, vP*.63);
  // trowel marks: relief that only shows under raking light
  vec3 N = normalize(vec3((a.rg-.5)*.50+(b.rg-.5)*.42+(c.rg-.5)*.18, 1.));
  vec3 toL = uLamp-vec3(vP,0.);
  float dist2 = dot(toL,toL);
  float lit = dot(N,normalize(toL))/(1.+dist2*.010);
  float relief = dot(N.xy, normalize(vec2(-.6,.8)));
  vec3 col = uBase*(1.+relief*.16+(b.b-.5)*.05+(c.a-.5)*.035);
  // the light of a lantern does not reach the end of the wall
  float near = 1.-smoothstep(24., 90., distance(vP, uEye.xy));
  o = vec4((col+uBase*uLampCol*lit*uLampOnWall)*near, 1.);
}`;

/** The pencil lines the setter worked from. They are under the pieces, and stay when the pieces are gone. */
export const LINE_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vP;
out vec4 o;
uniform vec4 uInk;
${LIGHT}
void main(){
  // like everything on the wall, a line is seen by the light that falls on it
  vec3 toL = uLamp-vec3(vP,0.);
  vec3 light = uAmb+uSun+uLampCol*.62/(1.+dot(toL,toL)*.012);
  float grain = .55+.75*texture(uNoise, vP*.9).a;
  float ink = clamp(uInk.a*grain, 0., 1.);
  o = vec4(uInk.rgb*light*ink, ink);
}`;

export const SCREEN_VS = /* glsl */ `#version 300 es
out vec2 vUv;
void main(){
  vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  vUv = p; gl_Position = vec4(p*2.-1., 0., 1.);
}`;

export const ADD_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uFrame; uniform float uShare;
void main(){ o = texture(uFrame, vUv)*uShare; }`;

/** From light to a picture: exposure, the shoulder of a film, a darker edge, and a grain finer than one step of 8 bits. */
export const DEVELOP_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uFrame; uniform float uExposure, uEdge, uSeed; uniform vec2 uSize;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec3 c = texture(uFrame, vUv).rgb*uExposure;
  vec2 d = (vUv-.5)*vec2(uSize.x/uSize.y, 1.);
  c *= 1.-uEdge*smoothstep(.35, 1.15, length(d));
  c = c/(1.+c*.22);
  c = pow(max(c,0.), vec3(1./2.2));
  float grain = hash(gl_FragCoord.xy+uSeed)+hash(gl_FragCoord.yx*1.7+uSeed*1.3)-1.;
  o = vec4(c+grain*(1.6/255.), 1.);
}`;
