import {
  INSTANCE_SIZE,
  LETTER_SIZE,
  VERTEX_SIZE,
  buildDayMarkers,
  buildLettering,
  buildMeshes,
  buildScenery,
  buildTape,
  colour,
  type Arch,
  type Instances,
  type MeshName,
  type TrackDay,
} from './trackMesh';
import { BEND, BEND_START, LAP_LENGTH, cameraAt, lookAt, multiply, trackPoint, unit, type Screen, type Vec3 } from './trackPath';

export type TrackRenderer = {
  setDays(days: TrackDay[], todayZ: number, arch: Arch): void;
  /** `pixels` is the size of the view. The size that the context reports does not change when the view does. */
  draw(view: { z: number; sway: number; seconds: number; tape: number; pixels: Screen }): void;
};

const SHADOW_SIZE = 1024;
const SHADOW_REACH = 23;
const VIEW_DISTANCE = 80;
const LIGHT = unit([-0.62, 0.85, -0.5]);
const SKY = colour('#FFC670');
const FLOAT = 4;

const PLACE = `
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aNormal; layout(location=2) in vec3 aColour; layout(location=3) in float aPaint;
layout(location=4) in vec4 iPlace; layout(location=5) in vec4 iPaint;
uniform float uLap, uTime;
vec3 turn(vec3 v) { float c = cos(iPaint.w), s = sin(iPaint.w); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
vec3 place() {
  vec3 at = aAt;
  if (aPaint > 1.5) at.z += sin(uTime * 4. + at.x * 7. + iPlace.z) * at.x * .16;
  return iPlace.xyz + turn(at) * iPlace.w + vec3(0., 0., uLap);
}`;
const BEND_GLSL = `
uniform vec3 uEye;
vec3 bend(vec3 p) { float far = max(0., p.z - uEye.z - ${BEND_START.toFixed(1)}); p.y += ${BEND.toFixed(5)} * far * far; return p; }`;

const SOLID_VERTEX = `#version 300 es
precision highp float;
${PLACE}
${BEND_GLSL}
uniform mat4 uCamera, uLight;
out vec3 vNormal, vColour, vToEye; out vec4 vShadow;
void main() {
  vec3 at = place();
  vNormal = turn(aNormal);
  vColour = aPaint > .5 ? iPaint.rgb : aColour;
  vShadow = uLight * vec4(at, 1.);
  vToEye = uEye - at;
  gl_Position = uCamera * vec4(bend(at), 1.);
}`;

const SOLID_FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vNormal, vColour, vToEye; in vec4 vShadow;
uniform vec3 uSun, uSky; uniform sampler2DShadow uShadow;
out vec4 oColour;
void main() {
  vec3 n = normalize(vNormal), v = normalize(vToEye);
  if (dot(n, v) < 0.) n = -n;
  vec3 s = vShadow.xyz * .5 + .5;
  float lit = 0.;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
    lit += texture(uShadow, vec3(s.xy + vec2(i, j) / ${SHADOW_SIZE.toFixed(1)}, s.z - .0022));
  lit /= 9.;
  if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. || s.z > .99) lit = 1.;
  float rim = pow(1. - max(dot(n, v), 0.), 3.), shine = pow(max(dot(n, normalize(uSun + v)), 0.), 40.);
  vec3 c = vColour * (mix(vec3(.42, .2, .22), vec3(.62, .46, .36), n.y * .5 + .5) + vec3(1.12, 1., .8) * max(dot(n, uSun), 0.) * lit)
    + vec3(1., .72, .38) * rim * .16 + shine * lit * .14;
  oColour = vec4(pow(mix(c, uSky, smoothstep(26., 74., -vToEye.z)), vec3(1. / 2.2)), 1.);
}`;

const SHADOW_VERTEX = `#version 300 es
precision highp float;
${PLACE}
uniform mat4 uLight;
void main() { gl_Position = uLight * vec4(place(), 1.); }`;

const SHADOW_FRAGMENT = `#version 300 es
precision lowp float;
void main() {}`;

const LETTER_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 aAt; layout(location=1) in vec2 aImage; layout(location=2) in vec3 aColour;
${BEND_GLSL}
uniform mat4 uCamera;
out vec2 vImage; out vec3 vColour; out float vFar;
void main() {
  vec3 at = bend(aAt);
  vImage = aImage; vColour = aColour; vFar = at.z - uEye.z;
  gl_Position = uCamera * vec4(at, 1.);
  gl_Position.z -= .002 * gl_Position.w;
}`;

const LETTER_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vImage; in vec3 vColour; in float vFar;
uniform sampler2D uLetters; uniform vec3 uSky;
out vec4 oColour;
void main() {
  float ink = texture(uLetters, vImage).r;
  if (ink < .1) discard;
  oColour = vec4(pow(mix(vColour, uSky, smoothstep(26., 74., vFar)), vec3(1. / 2.2)), ink);
}`;

function makeProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('No shader');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed');
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Program failed');
  const found = new Map<string, WebGLUniformLocation | null>();
  const uniform = (name: string) => {
    if (!found.has(name)) found.set(name, gl.getUniformLocation(program, name));
    return found.get(name) ?? null;
  };
  return { program, uniform };
}

function attributes(gl: WebGL2RenderingContext, first: number, sizes: number[], perInstance: boolean) {
  const stride = sizes.reduce((sum, size) => sum + size, 0) * FLOAT;
  let offset = 0;
  sizes.forEach((size, i) => {
    gl.enableVertexAttribArray(first + i);
    gl.vertexAttribPointer(first + i, size, gl.FLOAT, false, stride, offset * FLOAT);
    if (perInstance) gl.vertexAttribDivisor(first + i, 1);
    offset += size;
  });
}

const lightBox = (reach: number, near: number, far: number) =>
  new Float32Array([
    1 / reach, 0, 0, 0,
    0, 1 / reach, 0, 0,
    0, 0, -2 / (far - near), 0,
    0, 0, -(far + near) / (far - near), 1,
  ]);

function sunView(z: number): Float32Array {
  const centre: Vec3 = [trackPoint(0, z + 11)[0], 0, z + 11];
  const sun: Vec3 = [centre[0] + LIGHT[0] * 45, centre[1] + LIGHT[1] * 45, centre[2] + LIGHT[2] * 45];
  const matrix = multiply(lightBox(SHADOW_REACH, 1, 90), lookAt(sun, centre));
  // Whole shadow pixels only. Without this the shadow edges shimmer while you travel.
  const pixel = 2 / SHADOW_SIZE;
  matrix[12] = Math.round(matrix[12] / pixel) * pixel;
  matrix[13] = Math.round(matrix[13] / pixel) * pixel;
  return matrix;
}

/** Draws the track. Throws when the phone cannot do it. */
export function createTrackRenderer(gl: WebGL2RenderingContext, letters: TexImageSource): TrackRenderer {
  const solid = makeProgram(gl, SOLID_VERTEX, SOLID_FRAGMENT);
  const shadow = makeProgram(gl, SHADOW_VERTEX, SHADOW_FRAGMENT);
  const lettering = makeProgram(gl, LETTER_VERTEX, LETTER_FRAGMENT);

  const lettersTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, lettersTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, letters);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const shadowTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  const shadowBuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTexture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const makeShape = (name: MeshName, repeats: boolean) => {
    const { vertices, indices } = meshes[name];
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    attributes(gl, 0, [3, 3, 3, VERTEX_SIZE - 9], false);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    const instances = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    attributes(gl, 4, [4, INSTANCE_SIZE - 4], true);
    gl.bindVertexArray(null);
    return { array, instances, indices: indices.length, count: 0, repeats };
  };
  const meshes = buildMeshes();
  const shapes = {
    land: makeShape('land', true),
    track: makeShape('track', true),
    roundTree: makeShape('roundTree', true),
    pineTree: makeShape('pineTree', true),
    stone: makeShape('stone', true),
    flag: makeShape('flag', false),
    post: makeShape('post', false),
    banner: makeShape('banner', false),
    tape: makeShape('tape', false),
  } satisfies Record<MeshName, ReturnType<typeof makeShape>>;
  const setInstances = (name: MeshName, items: Instances) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, shapes[name].instances);
    gl.bufferData(gl.ARRAY_BUFFER, items, gl.STATIC_DRAW);
    shapes[name].count = items.length / INSTANCE_SIZE;
  };
  const once = new Float32Array([0, 0, 0, 1, 1, 1, 1, 0]);
  const scenery = buildScenery();
  setInstances('land', once);
  setInstances('track', once);
  setInstances('roundTree', scenery.roundTree);
  setInstances('pineTree', scenery.pineTree);
  setInstances('stone', scenery.stone);

  const letterArray = gl.createVertexArray();
  const letterBuffer = gl.createBuffer();
  let letterCount = 0;
  let archZ = 0;
  let tapeShown = -1;
  gl.bindVertexArray(letterArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, letterBuffer);
  attributes(gl, 0, [3, 2, LETTER_SIZE - 5], false);
  gl.bindVertexArray(null);

  const drawShapes = (lapUniform: WebGLUniformLocation | null, from: number, to: number) => {
    const [first, last] = [Math.floor(from / LAP_LENGTH), Math.floor(to / LAP_LENGTH)];
    for (const { array, indices, count, repeats } of Object.values(shapes)) {
      if (!count) continue;
      gl.bindVertexArray(array);
      for (let lap = repeats ? first : 0; lap <= (repeats ? last : 0); lap++) {
        gl.uniform1f(lapUniform, lap * LAP_LENGTH);
        gl.drawElementsInstanced(gl.TRIANGLES, indices, gl.UNSIGNED_SHORT, 0, count);
      }
    }
  };

  return {
    setDays(days, todayZ, arch) {
      const markers = buildDayMarkers(days, todayZ, arch);
      setInstances('flag', markers.flag);
      setInstances('post', markers.post);
      setInstances('banner', markers.banner);
      archZ = todayZ;
      tapeShown = -1;
      const vertices = buildLettering(days, todayZ);
      gl.bindBuffer(gl.ARRAY_BUFFER, letterBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      letterCount = vertices.length / LETTER_SIZE;
    },

    draw({ z, sway, seconds, tape, pixels }) {
      if (tape !== tapeShown) {
        setInstances('tape', buildTape(archZ, tape));
        tapeShown = tape;
      }
      const { eye, matrix } = cameraAt(z, pixels, sway);
      const light = sunView(z);

      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBuffer);
      gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shadow.program);
      gl.uniformMatrix4fv(shadow.uniform('uLight'), false, light);
      gl.uniform1f(shadow.uniform('uTime'), seconds);
      drawShapes(shadow.uniform('uLap'), eye[2], z + 11 + SHADOW_REACH);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, pixels.width, pixels.height);
      gl.clearColor(1, 0.776, 0.439, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(solid.program);
      gl.uniformMatrix4fv(solid.uniform('uCamera'), false, matrix);
      gl.uniformMatrix4fv(solid.uniform('uLight'), false, light);
      gl.uniform3fv(solid.uniform('uEye'), eye);
      gl.uniform3fv(solid.uniform('uSun'), LIGHT);
      gl.uniform3fv(solid.uniform('uSky'), SKY);
      gl.uniform1f(solid.uniform('uTime'), seconds);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadowTexture);
      gl.uniform1i(solid.uniform('uShadow'), 0);
      drawShapes(solid.uniform('uLap'), eye[2], eye[2] + VIEW_DISTANCE);

      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(lettering.program);
      gl.uniformMatrix4fv(lettering.uniform('uCamera'), false, matrix);
      gl.uniform3fv(lettering.uniform('uEye'), eye);
      gl.uniform3fv(lettering.uniform('uSky'), SKY);
      gl.bindTexture(gl.TEXTURE_2D, lettersTexture);
      gl.uniform1i(lettering.uniform('uLetters'), 0);
      gl.bindVertexArray(letterArray);
      gl.drawArrays(gl.TRIANGLES, 0, letterCount);
      gl.bindVertexArray(null);
    },
  };
}
