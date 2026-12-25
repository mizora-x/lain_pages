import * as THREE from "three";

/** Night window: the site's power-line sky seen through rain on the glass. */
export function rainWindow(sky: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { sky: { value: sky }, time: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW;
      void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform sampler2D sky; uniform float time; varying vec2 vUv; varying vec3 vW;
      vec3 h3(vec2 p){ vec3 q=vec3(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(419.2,371.9))); return fract(sin(q)*43758.5453); }
      // Still beads
      vec3 beads(vec2 uv,float n,float amt){ vec2 g=uv*n; vec2 id=floor(g); vec2 f=fract(g)-.5; vec3 r=h3(id);
        vec2 c=(r.xy-.5)*.6; float rad=.07+.2*r.z*r.z; float life=smoothstep(1.,.75,fract(time*.03*(.4+r.x)+r.y));
        vec2 d=f-c; float m=smoothstep(rad,rad*.72,length(d))*step(r.y,amt)*life; return vec3(d/rad*m,m); }
      // Running trails
      vec3 trails(vec2 uv,float n,float s){ vec2 g=vec2(uv.x*n,uv.y*1.3); float col=floor(g.x); vec3 r=h3(vec2(col,s));
        float wob=sin(uv.y*22.+r.x*40.)*.12+sin(uv.y*9.+r.y*20.)*.13; float fx=fract(g.x)-.5-wob*.8;
        float y=fract(g.y+time*(.035+.07*r.z)+r.y*7.); float on=step(.45,r.x);
        vec2 d=vec2(fx/n,(y-.08)/1.3); float rad=.0085+.004*r.z; d.y*=.72;
        float head=smoothstep(rad,rad*.7,length(d));
        float tail=smoothstep(rad*.55,rad*.2,abs(d.x))*smoothstep(.08,.12,y)*smoothstep(.62,.1,y);
        vec2 tn=d/rad; return vec3(tn*head+vec2(tn.x*.5,0.)*tail,max(head,tail*.55))*on; }
      void main(){
        vec2 uv=vUv; uv.x*=1.14;
        vec3 a=beads(uv,34.,.55), b=beads(uv+3.7,62.,.6), c=trails(uv,11.,1.), e=trails(uv+.37,17.,2.);
        vec3 drop=vec3(a.xy+b.xy+c.xy+e.xy, clamp(a.z+b.z+c.z+e.z,0.,1.));
        vec3 v=normalize(vW-cameraPosition);
        vec2 par=v.xy/max(.2,-v.z);
        vec2 suv=vec2(.60,.52)+(vUv-.5)*vec2(.44,.70)+par*vec2(.10,.12);
        suv-=drop.xy*vec2(.10,.17);
        float blur=mix(2.6,.4,drop.z);
        vec3 s=texture2D(sky,suv,blur).rgb;
        float l=dot(s,vec3(.3,.6,.1));
        vec3 nightc=mix(vec3(.006,.011,.022),vec3(.105,.18,.30),smoothstep(.05,.85,l))*(.72+.75*(1.-vUv.y)*.7);
        // Street lamp and town lights
        vec2 lp=(suv-vec2(.795,.497))*vec2(1.78,1.);
        nightc+=vec3(1.,.62,.28)*(.02/(dot(lp,lp)*26.+.012));
        vec2 tg=vec2(suv.x*88.,suv.y*50.); vec3 tr=h3(floor(tg)); vec2 tf=fract(tg)-.5;
        float town=step(.80,tr.x)*smoothstep(.30,.0,length(tf))*smoothstep(.20,.14,suv.y)*smoothstep(.02,.05,suv.y)*step(suv.x,.67);
        nightc+=town*mix(vec3(1.,.66,.32),vec3(.7,.85,1.),step(.8,tr.y))*1.2;
        nightc+=drop.z*pow(clamp(.5-drop.y*.6+drop.x*.2,0.,1.),4.)*vec3(.16,.24,.34);
        gl_FragColor=vec4(nightc,1.);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
}
