'use client';
// The hero's real 3D crown (modelled in Blender, /brand/crown.glb), rendered
// as chrome with three.js. The live orb is a separate canvas behind it; both
// follow one camera so the ring always frames the orb:
//   anchor  an element whose box is the crown's footprint (centre = orb)
//   zoom    the group holding the poster + orb, scaled as the camera flies in
// three.js loads after first paint; until then a Blender render stands in.
import { useEffect } from 'react';

const CROWN_W = 8.6; // crown width in model units
const FOV = 30;

export function useCrownScene({ stageRef, anchorRef, zoomRef, orbBoxRef, canvasRef, progressRef, levelRef, reduced, onReady }) {
    useEffect(() => {
        const stage = stageRef.current;
        const canvas = canvasRef.current;
        if (!stage || !canvas) return undefined;
        let disposed = false;
        let raf = 0;
        let cleanup = () => {};

        (async () => {
            let THREE, GLTFLoader, RoomEnvironment;
            try {
                THREE = await import('three');
                ({ GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'));
                ({ RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js'));
            } catch (e) {
                console.warn('3D crown unavailable', e);
                return;
            }
            if (disposed) return;

            let renderer;
            try {
                renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
            } catch (e) {
                console.warn('WebGL unavailable', e);
                return;
            }
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.outputColorSpace = THREE.SRGBColorSpace;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.0;

            const scene = new THREE.Scene();
            const pmrem = new THREE.PMREMGenerator(renderer);
            const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
            scene.environment = env;

            const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
            const crown = new THREE.Group();
            scene.add(crown);

            const chrome = new THREE.MeshPhysicalMaterial({ color: 0xe8eaf3, metalness: 1, roughness: 0.17, clearcoat: 0.7, clearcoatRoughness: 0.1, envMapIntensity: 1.15 });
            let gltf;
            try {
                gltf = await new GLTFLoader().loadAsync('/brand/crown.glb');
            } catch (e) {
                console.warn('crown model failed to load', e);
                renderer.dispose();
                return;
            }
            if (disposed) { renderer.dispose(); return; }
            gltf.scene.traverse((o) => { if (o.isMesh) o.material = chrome; });
            gltf.scene.rotation.x = Math.PI / 2; // Blender's XY drawing plane, exported Y-up
            crown.add(gltf.scene);

            // the orb lights the chrome around it
            const orbLight = new THREE.PointLight(0x8a63ff, 7, 7, 1.4);
            orbLight.position.set(0, 0, 0.6);
            scene.add(orbLight);
            const rim = new THREE.DirectionalLight(0xdfe3ff, 0.8);
            rim.position.set(-4, 6, 5);
            scene.add(rim);

            const finePointer = window.matchMedia('(pointer: fine)').matches;
            const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
            const onMove = (e) => {
                tilt.tx = (e.clientX / window.innerWidth - 0.5) * 2;
                tilt.ty = (e.clientY / window.innerHeight - 0.5) * 2;
            };
            if (finePointer && !reduced) window.addEventListener('pointermove', onMove, { passive: true });

            let W = 1;
            let H = 1;
            const resize = () => {
                const r = stage.getBoundingClientRect();
                W = Math.max(1, r.width);
                H = Math.max(1, r.height);
                renderer.setSize(W, H, false);
                camera.aspect = W / H;
            };
            const ro = new ResizeObserver(resize);
            ro.observe(stage);
            resize();

            let shown = false;
            let orbLevel = 1;
            let visible = true;
            let last = performance.now();
            let t = 0;
            const tan = Math.tan((FOV * Math.PI) / 360);

            const frame = (now) => {
                const dt = Math.min(0.05, (now - last) / 1000);
                last = now;
                t += dt;
                const p = reduced ? 0 : Math.max(0, Math.min(1, progressRef.current || 0));
                const s = stage.getBoundingClientRect();
                const a = anchorRef.current?.getBoundingClientRect();
                if (!a || !a.width) { raf = requestAnimationFrame(frame); return; }
                const ax = a.left - s.left + a.width / 2;
                const ay = a.top - s.top + a.height / 2;

                // distance where the crown is exactly the anchor's width, then fly in
                const d0 = (CROWN_W * (H / 2)) / (a.width * tan);
                const fly = p * p * (3 - 2 * p);
                const d = d0 + (2.8 - d0) * fly;
                // keep the orb where the anchor puts it, drifting to centre as we fly
                const ox = ax + (W / 2 - ax) * fly;
                const oy = ay + (H / 2 - ay) * fly;
                camera.position.set(0, 0, d);
                camera.lookAt(0, 0, 0);
                camera.setViewOffset(W, H, W / 2 - ox, H / 2 - oy, W, H);
                camera.updateProjectionMatrix();

                tilt.x += (tilt.tx - tilt.x) * Math.min(1, dt * 2.5);
                tilt.y += (tilt.ty - tilt.y) * Math.min(1, dt * 2.5);
                const calm = 1 - fly;
                crown.rotation.y = reduced ? -0.12 : (Math.sin(t * 0.3) * 0.16 + tilt.x * 0.22) * calm;
                crown.rotation.x = reduced ? 0.04 : (Math.sin(t * 0.23) * 0.04 + tilt.y * 0.08) * calm;

                const voice = levelRef?.current || 0;
                orbLight.intensity = 6 + voice * 16;

                // the poster + orb group follows the same camera
                const scale = d0 / d;
                if (zoomRef.current) {
                    zoomRef.current.style.transform = `translate3d(${ox - ax}px, ${oy - ay}px, 0) scale(${scale.toFixed(4)})`;
                }
                // Render the orb canvas larger (then shrink it) as the camera closes in,
                // so it stays sharp instead of being stretched.
                const lvl = scale < 1.6 ? 1 : scale < 3.2 ? 2 : 3;
                if (lvl !== orbLevel && orbBoxRef?.current) {
                    orbLevel = lvl;
                    orbBoxRef.current.style.width = `${(38.2 * lvl).toFixed(1)}%`;
                    orbBoxRef.current.style.transform = `scale(${(1 / lvl).toFixed(4)})`;
                }

                renderer.render(scene, camera);
                if (!shown) {
                    shown = true;
                    canvas.style.opacity = '1';
                    onReady?.();
                }
                if (visible && !document.hidden) raf = requestAnimationFrame(frame);
            };

            const start = () => {
                cancelAnimationFrame(raf);
                last = performance.now();
                raf = requestAnimationFrame(frame);
            };
            const io = new IntersectionObserver(([e]) => {
                visible = e.isIntersecting;
                if (visible) start(); else cancelAnimationFrame(raf);
            });
            io.observe(stage);
            const onVis = () => (document.hidden ? cancelAnimationFrame(raf) : start());
            document.addEventListener('visibilitychange', onVis);
            start();

            cleanup = () => {
                cancelAnimationFrame(raf);
                ro.disconnect();
                io.disconnect();
                document.removeEventListener('visibilitychange', onVis);
                window.removeEventListener('pointermove', onMove);
                chrome.dispose();
                env.dispose();
                pmrem.dispose();
                renderer.dispose();
            };
        })();

        return () => {
            disposed = true;
            cleanup();
        };
    }, [stageRef, anchorRef, zoomRef, orbBoxRef, canvasRef, progressRef, levelRef, reduced, onReady]);
}
