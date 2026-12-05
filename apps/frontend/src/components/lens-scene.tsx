import type { ReactNode } from 'react';
import type * as THREE from 'three';
import { Scene3D, type SceneBuilder } from './scene-3d';

// The macro colours match the chart tokens, so the beads read as protein, carbs and fat.
const MACROS = [0x3d5bff, 0xffa31a, 0xff5a3c];
// Radius, tilt around x and z, and speed of the three rings.
const RINGS = [
    { radius: 2.05, tiltX: 1.15, tiltZ: 0.2, speed: 0.55 },
    { radius: 2.65, tiltX: 0.35, tiltZ: -0.7, speed: -0.4 },
    { radius: 3.25, tiltX: -0.8, tiltZ: 0.95, speed: 0.3 },
];

/** A soft radial glow, drawn once on a canvas and used as an additive sprite. */
function glowTexture(THREE_: typeof THREE, rgb: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
        gradient.addColorStop(0, `rgba(${rgb},0.85)`);
        gradient.addColorStop(0.4, `rgba(${rgb},0.2)`);
        gradient.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 256, 256);
    }
    const texture = new THREE_.CanvasTexture(canvas);
    texture.colorSpace = THREE_.SRGBColorSpace;
    return texture;
}

const buildOrrery: SceneBuilder = ({ THREE, scene, camera }) => {
    const root = new THREE.Group();
    scene.add(root);
    const disposables: Array<{ dispose: () => void }> = [];
    const keep = <T extends { dispose: () => void }>(item: T): T => {
        disposables.push(item);
        return item;
    };

    // One glass sphere around a glowing cobalt core, three polished rings, one macro bead per ring.
    const glass = keep(
        new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            roughness: 0.02,
            transmission: 1,
            thickness: 1.6,
            ior: 1.45,
            iridescence: 0.6,
            iridescenceIOR: 1.3,
            iridescenceThicknessRange: [120, 420],
            clearcoat: 1,
            attenuationColor: new THREE.Color(0x8ea2ff),
            attenuationDistance: 3.2,
        }),
    );
    root.add(new THREE.Mesh(keep(new THREE.SphereGeometry(1.25, 128, 128)), glass));
    const core = new THREE.Mesh(
        keep(new THREE.SphereGeometry(0.55, 64, 64)),
        keep(
            new THREE.MeshStandardMaterial({
                color: 0x2039d4,
                emissive: 0x3d5bff,
                emissiveIntensity: 1.6,
                roughness: 0.4,
            }),
        ),
    );
    root.add(core);
    const halo = new THREE.Sprite(
        keep(
            new THREE.SpriteMaterial({
                map: keep(glowTexture(THREE, '80,110,255')),
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                transparent: true,
            }),
        ),
    );
    halo.scale.setScalar(4.2);
    root.add(halo);

    const chrome = keep(
        new THREE.MeshPhysicalMaterial({
            color: 0xe8ecf7,
            metalness: 1,
            roughness: 0.1,
            clearcoat: 1,
            clearcoatRoughness: 0.05,
        }),
    );
    const rings = RINGS.map((spec, i) => {
        const group = new THREE.Group();
        group.rotation.set(spec.tiltX, 0, spec.tiltZ);
        group.add(
            new THREE.Mesh(keep(new THREE.TorusGeometry(spec.radius, 0.032, 48, 320)), chrome),
        );
        const color = MACROS[i] ?? 0xffffff;
        const bead = new THREE.Group();
        bead.add(
            new THREE.Mesh(
                keep(new THREE.SphereGeometry(0.24, 64, 64)),
                keep(
                    new THREE.MeshPhysicalMaterial({
                        color,
                        roughness: 0.12,
                        clearcoat: 1,
                        emissive: color,
                        emissiveIntensity: 0.3,
                    }),
                ),
            ),
        );
        const rgb = `${(color >> 16) & 255},${(color >> 8) & 255},${color & 255}`;
        const glow = new THREE.Sprite(
            keep(
                new THREE.SpriteMaterial({
                    map: keep(glowTexture(THREE, rgb)),
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    transparent: true,
                }),
            ),
        );
        glow.scale.setScalar(1.5);
        bead.add(glow);
        group.add(bead);
        root.add(group);
        return { group, bead, spec, phase: i * 2.1 };
    });

    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(4, 5, 7);
    scene.add(key);
    camera.position.set(0, 0, 11);

    return {
        update(time, pointer) {
            // Tall panels are narrower than the scene is wide, so back the camera off to keep it whole.
            camera.position.z = Math.max(11, 14 / camera.aspect);
            root.rotation.y = pointer.x * 0.3 + time * 0.12;
            root.rotation.x = -pointer.y * 0.2;
            for (const { bead, spec, phase } of rings) {
                const angle = time * spec.speed + phase;
                bead.position.set(Math.cos(angle) * spec.radius, Math.sin(angle) * spec.radius, 0);
            }
            core.scale.setScalar(1 + Math.sin(time * 1.6) * 0.04);
        },
        dispose() {
            for (const item of disposables) item.dispose();
        },
    };
};

export function LensScene({ fallback, className }: { fallback: ReactNode; className?: string }) {
    // The inner Scene3D sets its own position, so sizing and placement live on this wrapper.
    return (
        <div className={className}>
            <Scene3D build={buildOrrery} fallback={fallback} className="h-full w-full" />
        </div>
    );
}
