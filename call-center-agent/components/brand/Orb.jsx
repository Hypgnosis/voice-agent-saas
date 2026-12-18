'use client';
// ═══════════════════════════════════════════════════════════════════════════
// THE ORB — the violet network sphere from the crown, rendered live in WebGL.
// One fragment shader, no libraries. A CSS poster shows first and stays as
// the fallback (no WebGL, lost context, reduced motion before first frame).
//
//   level      0..1, how loudly the agent is "speaking" (or a ref to it)
//   follow     lean toward the pointer (fine pointers only)
// Rendering pauses whenever the orb is offscreen or the tab is hidden.
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useRef } from 'react';

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform float uTime;
uniform float uLevel;
uniform vec2 uTilt;

float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x);vec3 f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
vec3 hash3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
// distances to the three nearest cell points: edges = network lines, junctions = nodes
vec3 worley(vec3 p){vec3 i=floor(p),f=fract(p);float d1=9.,d2=9.,d3=9.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
    vec3 g=vec3(float(x),float(y),float(z));vec3 r=g+hash3(i+g)*.85-f;float d=dot(r,r);
    if(d<d1){d3=d2;d2=d1;d1=d;}else if(d<d2){d3=d2;d2=d;}else if(d<d3){d3=d;}}
  return sqrt(vec3(d1,d2,d3));}
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}

void main(){
  float side=min(uRes.x,uRes.y);
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/(.5*side);
  float r=length(uv);
  float R=.56*(1.+uLevel*.07+.012*sin(uTime*1.6));
  vec3 glowCol=vec3(.43,.29,1.);
  float g=exp(-max(r-R,0.)*6.5)*(.5+uLevel*.35);
  g*=smoothstep(1.,.62,r);
  vec3 sphere=vec3(0.);
  float px=3./side;
  float aa=1.-smoothstep(R-px,R,r);
  if(r<R){
    vec2 q=uv/R;
    float z=sqrt(max(1.-dot(q,q),0.));
    vec3 n=vec3(q,z);
    vec3 p=rotY(uTime*.16+uTilt.x*.55)*rotX(-.3-uTilt.y*.4)*n;
    float f=fbm(p*1.9+vec3(0.,uTime*.16,uTime*.05));
    float f2=fbm(p*3.7-vec3(uTime*.12)+f);
    vec3 deep=vec3(.12,.05,.36);
    vec3 mid=vec3(.42,.27,.98);
    vec3 hi=vec3(.86,.8,1.);
    vec3 c=mix(deep,mid,smoothstep(.2,.8,f));
    c=mix(c,hi,smoothstep(.62,.97,f2)*(.35+uLevel*.35));
    c*=.62+.38*z;
    c+=vec3(.6,.48,1.)*pow(z,1.8)*.34;
    vec3 w=worley(p*3.1);
    float edge=1.-smoothstep(.005,.026,w.y-w.x);
    float sparse=.25+.75*smoothstep(.38,.62,noise(p*2.3+vec3(3.,1.,7.)));
    float jn=w.z-w.x;
    float node=1.-smoothstep(.0,.04,jn);
    float halo=exp(-jn*26.);
    float front=.3+.7*z;
    c+=vec3(.8,.74,1.)*edge*sparse*front*(.38+uLevel*.7);
    c+=vec3(1.,.97,1.)*(node*node*1.5+halo*.22)*sparse*front*(1.+uLevel*.8);
    c+=vec3(.68,.58,1.)*pow(1.-z,2.4)*1.05;
    c+=vec3(1.)*pow(max(dot(n,normalize(vec3(-.45,.55,.7))),0.),28.)*.35;
    sphere=c;
  }
  vec3 col=mix(glowCol*g,sphere,aa);
  float a=mix(g,1.,aa);
  gl_FragColor=vec4(col,a);
}`;

function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn('Orb shader:', gl.getShaderInfoLog(s));
        return null;
    }
    return s;
}

export default function Orb({ level = 0, levelRef = null, follow = true, className = '', style, label }) {
    const wrapRef = useRef(null);
    const canvasRef = useRef(null);
    const levelPropRef = useRef(level);

    useEffect(() => { levelPropRef.current = level; }, [level]);

    useEffect(() => {
        const wrap = wrapRef.current;
        const canvas = canvasRef.current;
        if (!wrap || !canvas) return undefined;
        const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
        if (!gl) return undefined;

        const vs = compile(gl, gl.VERTEX_SHADER, VERT);
        const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
        if (!vs || !fs) return undefined;
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return undefined;
        gl.useProgram(prog);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'p');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const uRes = gl.getUniformLocation(prog, 'uRes');
        const uTime = gl.getUniformLocation(prog, 'uTime');
        const uLevel = gl.getUniformLocation(prog, 'uLevel');
        const uTilt = gl.getUniformLocation(prog, 'uTilt');
        gl.clearColor(0, 0, 0, 0);

        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const finePointer = window.matchMedia('(pointer: fine)').matches;
        let raf = 0;
        let running = false;
        let onScreen = true;
        let shown = false;
        let lost = false;
        let time = 8.0; // start mid-rotation so the first frame is already composed
        let last = performance.now();
        let lvl = 0;
        const tilt = [0, 0];
        const tiltTarget = [0, 0];

        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
            const w = Math.max(1, Math.round(wrap.clientWidth * dpr));
            const h = Math.max(1, Math.round(wrap.clientHeight * dpr));
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
            gl.viewport(0, 0, canvas.width, canvas.height);
        };

        const draw = () => {
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform2f(uRes, canvas.width, canvas.height);
            gl.uniform1f(uTime, time);
            gl.uniform1f(uLevel, lvl);
            gl.uniform2f(uTilt, tilt[0], tilt[1]);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (!shown) {
                shown = true;
                canvas.style.opacity = '1';
            }
        };

        const frame = (now) => {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            time += dt;
            const src = levelRef ? levelRef.current : levelPropRef.current;
            const target = Math.max(0, Math.min(1, Number(src) || 0));
            lvl += (target - lvl) * Math.min(1, dt * 9);
            tilt[0] += (tiltTarget[0] - tilt[0]) * Math.min(1, dt * 3);
            tilt[1] += (tiltTarget[1] - tilt[1]) * Math.min(1, dt * 3);
            draw();
            if (running) raf = requestAnimationFrame(frame);
        };

        const start = () => {
            if (running || lost || reduced || !onScreen || document.hidden) return;
            running = true;
            last = performance.now();
            raf = requestAnimationFrame(frame);
        };
        const stop = () => {
            running = false;
            cancelAnimationFrame(raf);
        };

        const ro = new ResizeObserver(() => { resize(); if (!running) draw(); });
        ro.observe(wrap);
        resize();
        draw();

        const io = new IntersectionObserver(([e]) => {
            onScreen = e.isIntersecting;
            if (onScreen) start(); else stop();
        });
        io.observe(wrap);

        const onVis = () => (document.hidden ? stop() : start());
        document.addEventListener('visibilitychange', onVis);

        const onMove = (e) => {
            const r = wrap.getBoundingClientRect();
            const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(320, window.innerWidth / 2);
            const dy = (e.clientY - (r.top + r.height / 2)) / Math.max(320, window.innerHeight / 2);
            tiltTarget[0] = Math.max(-1, Math.min(1, dx));
            tiltTarget[1] = Math.max(-1, Math.min(1, dy));
        };
        if (follow && finePointer && !reduced) window.addEventListener('pointermove', onMove, { passive: true });

        const onLost = (e) => {
            e.preventDefault();
            lost = true;
            stop();
            canvas.style.opacity = '0';
        };
        canvas.addEventListener('webglcontextlost', onLost);

        start();
        return () => {
            stop();
            ro.disconnect();
            io.disconnect();
            document.removeEventListener('visibilitychange', onVis);
            window.removeEventListener('pointermove', onMove);
            canvas.removeEventListener('webglcontextlost', onLost);
        };
    }, [follow, levelRef]);

    return (
        <div ref={wrapRef} className={`relative aspect-square ${className}`} style={style} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
            {/* Poster: the same sphere in CSS, visible until the shader's first frame */}
            <div
                className="absolute inset-0"
                style={{
                    background:
                        'radial-gradient(circle closest-side at 50% 50%, #d7caff 0%, #9273ff 18%, #5d38e6 36%, #2c1278 52%, #1d0c55 55.4%, transparent 56%),' +
                        'radial-gradient(circle closest-side at 50% 50%, rgba(110,74,255,.34) 54%, rgba(110,74,255,.08) 78%, transparent 100%)',
                }}
            />
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" style={{ opacity: 0, transition: 'opacity 600ms ease-out' }} />
        </div>
    );
}
