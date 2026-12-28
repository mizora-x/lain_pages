import * as THREE from "three";
import { canvasTexture } from "@/components/three/materials";

/** What a monitor shows when it is not showing one of the works. */
export const CHANNELS = ["off", "noise", "log", "bars", "wave", "sky"] as const;
export type Channel = (typeof CHANNELS)[number];
const PICTURE = CHANNELS.length;

// Lines from this site's own git history.
const LOG = [
  "2024-10-21 Initial commit",
  "2024-10-23 change Font loveletter",
  "2025-05-28 add textdelta-page",
  "2025-05-28 add reading record",
  "2025-05-28 test",
  "2025-05-28 fix",
  "2025-08-25 some updates",
  "2025-12-07 VoidSpace mini-app",
  "2026-03-28 idea",
  "2026-05-03 fix: fix",
  "2026-05-17 rewrite /diary",
  "2026-05-18 real cork texture",
  "2026-08-23 fix rAF cleanup leak",
  "2026-09-10 Wired desktop homepage",
  "2026-09-13 tropical landing page",
  "2026-12-07 Remove experimental pages",
  "2026-12-26 3D night study",
];

export function logTexture() {
  return canvasTexture(512, 512, (g) => {
    g.fillStyle = "#020806";
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#6fe0b0";
    g.font = "21px monospace";
    LOG.forEach((line, i) => {
      g.fillText(line, 22, 24 + i * 30);
    });
  });
}

const vertexShader = `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-p.xyz;
    gl_Position=projectionMatrix*p; }`;

const fragmentShader = `uniform sampler2D map; uniform float time, seed, light; uniform int channel; uniform vec4 crop;
  varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  void main(){
    vec2 uv=vUv; vec2 c=uv-.5;
    float t=time+seed*17.;
    vec3 col=vec3(0.);
    if(channel==1){
      float n=hash(floor(uv*vec2(150.,112.))+floor(t*24.)*vec2(7.,13.));
      col=vec3(.62,.72,.8)*n*n*.75;
      col*=.75+.5*smoothstep(.12,.0,abs(fract(uv.y+t*.21)-.5));
    } else if(channel==2){
      col=texture2D(map,vec2(uv.x,uv.y*.72-floor(t*1.2)*.0586)).rgb;
    } else if(channel==3){
      float i=floor(uv.x*7.);
      col=vec3(step(mod(i,4.),1.5),step(i,3.5),step(mod(i,2.),.5))*.55+.02;
      if(uv.y<.22) col=vec3(uv.x*.5);
    } else if(channel==4){
      float y=.5+.2*sin(uv.x*11.+t*2.3)*sin(uv.x*3.1-t*.9);
      col=vec3(.25,1.,.62)*(.006/(abs(uv.y-y)+.004));
      vec2 g=abs(fract(uv*vec2(8.,6.))-.5); col+=vec3(.0,.09,.06)*step(.47,max(g.x,g.y));
    } else if(channel==5){
      col=texture2D(map,vec2(.5+c.x*.46+sin(t*.05)*.12,.5+c.y*.62)).rgb*vec3(.42,.58,.66);
      vec2 r=vec2(floor(uv.x*70.),0.); float d=fract(uv.y*.9+t*(1.1+hash(r))+hash(r+3.)*9.);
      col+=vec3(.2,.28,.3)*step(.86,hash(r+7.))*smoothstep(.12,.0,d);
    } else if(channel==6){
      col=texture2D(map,crop.xy+uv*crop.zw).rgb;
    }
    if(channel>0){
      // Scan lines fade out before they get fine enough to shimmer.
      float lines=vUv.y*220.; float fine=smoothstep(.6,.15,fwidth(lines));
      col*=1.-.22*fine*(.5+.5*sin(lines*6.2832));
      col*=.97+.03*sin(t*41.);
      col*=1.-.9*pow(length(c*vec2(1.,.95))*1.32,5.);
      col*=light;
    }
    // The room's ceiling light on the glass
    vec3 n=normalize(vN), v=normalize(vV);
    vec3 r=reflect(-v,n);
    col+=vec3(.05,.065,.075)*smoothstep(.35,.9,r.y+.35)+vec3(.02,.026,.03)*pow(1.-max(dot(n,v),0.),2.);
    gl_FragColor=vec4(col,1.);
  }`;

export type ScreenMaterial = ReturnType<typeof screenMaterial>;

export function screenMaterial(seed: number) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      map: { value: null as THREE.Texture | null },
      crop: { value: new THREE.Vector4(0, 0, 1, 1) },
      channel: { value: 0 },
      time: { value: 0 },
      light: { value: 1 },
      seed: { value: seed },
    },
  });
}

export function showPicture(screen: ScreenMaterial, texture: THREE.Texture) {
  screen.uniforms.map.value = texture;
  screen.uniforms.channel.value = PICTURE;
}
