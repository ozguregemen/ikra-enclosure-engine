/*
 * Gövde ve kapak yüzeyi (yalnızca görsel). Malzeme görünümünden (appearance.js) MeshStandardMaterial kurulur; üretim
 * yönteminin yüzey deseni gölgelendiricide parça koordinatından (mm) üretilir, görüntü dosyası ve UV gerekmez:
 *   layers   FDM katman izi: Z'ye dik, katman yüksekliği aralıklı yuvarlak boncuk (sinüs profil: harmoniği yok, örtüşmez)
 *   brushed  fırçalanmış metal: parça ekseni boyunca uzayan ince çizgiler ve 16 kat iri iz kümeleri (normal ve pürüzlülük
 *            oynaması; iz kümeleri normal bakış uzaklığında da seçilir)
 *   texture  kalıp dokusu: ince, yönsüz kum (kıvılcım aşındırma dokusuna benzer)
 *   plain    desensiz
 * Normal, desen yüksekliğinin yüzeye teğet eğimiyle eğilir (tümsek eşleme). Piksel başına düşen desen sıklığı arttıkça desen
 * söner (fwidth): periyot 5 pikselden kısalınca zayıflar, 2 pikselde (örnekleme sınırı) tamamen kaybolur; böylece yakından
 * görünür, uzaktan titremez ve hare yapmaz. Tutucularda yalnızca öteleme olduğundan (patlatma) parça
 * eksenindeki eğim görünüş uzayına viewMatrix'in dönme kısmıyla çevrilir.
 */
import * as THREE from 'three';

const KIND = { plain: 0, layers: 1, brushed: 2, texture: 3 };
/** Desenin en büyük eğimi (boyutsuz): katman izi belirgin, fırça ve kum ince */
const SLOPE = { layers: 0.6, brushed: 0.25, texture: 0.35 };

const PARS = /* glsl */ `
varying vec3 vIkraP;
uniform float uIkraScale;
uniform float uIkraSlope;
float ikraHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float ikraNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ikraHash(i), ikraHash(i + vec3(1.0, 0.0, 0.0)), f.x),
                 mix(ikraHash(i + vec3(0.0, 1.0, 0.0)), ikraHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(ikraHash(i + vec3(0.0, 0.0, 1.0)), ikraHash(i + vec3(1.0, 0.0, 1.0)), f.x),
                 mix(ikraHash(i + vec3(0.0, 1.0, 1.0)), ikraHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
/* Gürültü ve ileri farkla eğimi (kafes biriminde) */
float ikraNoiseGrad(vec3 q, out vec3 g) {
  const float e = 0.2;
  float n0 = ikraNoise(q);
  g = vec3(ikraNoise(q + vec3(e, 0.0, 0.0)) - n0, ikraNoise(q + vec3(0.0, e, 0.0)) - n0, ikraNoise(q + vec3(0.0, 0.0, e)) - n0) / e;
  return n0;
}
/* Desen sönümü: periyot 5 pikselden kısalınca zayıflar, ~2 pikselde (örnekleme sınırı) sıfır */
float ikraFade(float cyclesPerPixel) {
  return 1.0 - smoothstep(0.2, 0.45, cyclesPerPixel);
}
`;

const MAIN = /* glsl */ `
{
  vec3 gObj = vec3(0.0);
#if IKRA_SURFACE == 1
  float u = vIkraP.z / uIkraScale;
  gObj = vec3(0.0, 0.0, uIkraSlope * sin(6.2831853 * u)) * ikraFade(fwidth(u));
#else
#if IKRA_SURFACE == 2
  // Fırça izi parça eksenine paralel: X'e dik yüzlerde Y boyunca, diğerlerinde X boyunca uzar
  vec3 nW = (vec4(normal, 0.0) * viewMatrix).xyz;
  vec3 qs = abs(nW.x) > 0.7 ? vec3(1.0, 0.02, 1.0) : vec3(0.02, 1.0, 1.0);
#else
  vec3 qs = vec3(1.0);
#endif
  vec3 q = vIkraP * qs / uIkraScale;
  vec3 w = fwidth(q);
  float wq = max(max(w.x, w.y), w.z);
  float fade = ikraFade(wq);
  vec3 dn;
  float n0 = ikraNoiseGrad(q, dn);
  gObj = uIkraSlope * dn * qs * fade;
#if IKRA_SURFACE == 2
  // İz kümeleri (16 kat iri): normal bakış uzaklığında da seçilen uzun parlaklık şeritleri
  vec3 dm;
  float m0 = ikraNoiseGrad(q / 16.0 + 7.31, dm);
  float fade2 = ikraFade(wq / 16.0);
  gObj += 0.07 * dm * qs * fade2;
  roughnessFactor = clamp(roughnessFactor + 0.14 * (n0 - 0.5) * fade + 0.12 * (m0 - 0.5) * fade2, 0.05, 1.0);
#else
  roughnessFactor = clamp(roughnessFactor + 0.08 * (n0 - 0.5) * fade, 0.05, 1.0);
#endif
#endif
  vec3 gView = mat3(viewMatrix) * gObj;
  normal = normalize(normal - (gView - dot(gView, normal) * normal));
}
`;

/** sRGB onaltılık rengin bağıl parlaklığı (0–1) */
export function relLuminance(hex) {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

/**
 * app: appearanceFor çıktısı. Dönen malzemede userData.baseOpacity (malzemenin doğal opaklığı; yalnızca Şeffaflaştır
 * açıkken üst sınırdır, bkz. view-rules.js) ve userData.edgeColor (opak görünüşte kenar çizgisinin rengi: açık malzemede
 * koyu, koyu malzemede açık) bulunur.
 */
export function createSurfaceMaterial(app, { envMap = null } = {}) {
  const metal = app.metalness > 0.5;
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(app.color),
    roughness: app.roughness,
    metalness: app.metalness,
    side: THREE.DoubleSide,
    envMap,
    // Ortam haritası yansımanın yanında dağınık ışık da ekler: sahne ışığı tema rengine göre ayarlı olduğundan
    // açık renkli plastiklerin üst yüzü doymasın diye plastikte düşük tutulur (metalde görünüm yansımanın kendisidir)
    envMapIntensity: metal ? 1.0 : 0.12,
  });
  mat.userData.baseOpacity = app.opacity ?? 1;
  mat.userData.edgeColor = relLuminance(app.color) > 0.45 ? '#3a434c' : '#aab3bc';
  const kind = KIND[app.surface] ?? 0;
  if (kind > 0 && app.scale > 0) {
    const uniforms = { uIkraScale: { value: app.scale }, uIkraSlope: { value: SLOPE[app.surface] } };
    mat.defines = { ...mat.defines, IKRA_SURFACE: kind };
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vIkraP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvIkraP = transformed;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${PARS}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${MAIN}`);
    };
    mat.customProgramCacheKey = () => `ikra-surface-${kind}`;
  }
  return mat;
}
