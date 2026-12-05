import type { ReactNode } from 'react';
import type * as THREE from 'three';
import { Scene3D, type SceneBuilder } from './scene-3d';

// The macro colours match the chart tokens, so the orbs read as protein, carbs and fat.
const MACROS = [0x2039d4, 0xd98a00, 0xd4442a];

const buildLens: SceneBuilder = ({ THREE, scene, camera }) => {
    const root = new THREE.Group();
    scene.add(root);

    const metal = new THREE.MeshPhysicalMaterial({
        color: 0x1b1f2e,
        metalness: 1,
        roughness: 0.22,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
    });
    const accent = new THREE.MeshPhysicalMaterial({
        color: 0x6f9a00,
        metalness: 0.6,
        roughness: 0.25,
        clearcoat: 1,
    });
    const glass = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0,
        roughness: 0.04,
        transmission: 1,
        thickness: 1.2,
        ior: 1.45,
        clearcoat: 1,
        attenuationColor: new THREE.Color(0x9fb4ff),
        attenuationDistance: 3,
    });

    const ring = (radius: number, tube: number, material: THREE.Material, z: number) => {
        const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 64, 256), material);
        mesh.position.z = z;
        root.add(mesh);
        return mesh;
    };
    ring(2.2, 0.34, metal, 0);
    ring(1.72, 0.07, accent, 0.18);
    ring(1.38, 0.05, metal, -0.1);
    const front = new THREE.Mesh(new THREE.SphereGeometry(1.25, 96, 96), glass);
    front.scale.z = 0.55;
    front.position.z = 0.1;
    root.add(front);
    // Without something behind it the transmissive glass only shows the pale page, so a cobalt disc
    // gives the lens its depth and a colour to refract.
    const backdrop = new THREE.Mesh(
        new THREE.CircleGeometry(1.5, 96),
        new THREE.MeshBasicMaterial({ color: 0x1a2a9c }),
    );
    backdrop.position.z = -0.5;
    root.add(backdrop);
    const iris = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 64, 64),
        new THREE.MeshPhysicalMaterial({
            color: 0x0b0e1a,
            metalness: 0.2,
            roughness: 0.08,
            clearcoat: 1,
        }),
    );
    iris.position.z = -0.1;
    root.add(iris);

    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(4, 5, 6);
    scene.add(key);

    const orbs = MACROS.map((color, i) => {
        const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.34, 48, 48),
            new THREE.MeshPhysicalMaterial({
                color,
                roughness: 0.18,
                clearcoat: 1,
                metalness: 0.05,
            }),
        );
        root.add(mesh);
        return { mesh, phase: (i / MACROS.length) * Math.PI * 2 };
    });

    camera.position.set(0, 0, 9);

    return {
        update(time, pointer) {
            root.rotation.y = pointer.x * 0.35 + Math.sin(time * 0.4) * 0.12;
            root.rotation.x = -pointer.y * 0.25 + Math.cos(time * 0.3) * 0.06;
            for (const { mesh, phase } of orbs) {
                const angle = time * 0.55 + phase;
                mesh.position.set(
                    Math.cos(angle) * 3.05,
                    Math.sin(angle) * 1.15,
                    Math.sin(angle) * 1.6,
                );
            }
        },
        dispose() {
            root.traverse((object) => {
                if (object instanceof THREE.Mesh) {
                    object.geometry.dispose();
                    (object.material as THREE.Material).dispose();
                }
            });
        },
    };
};

export function LensScene({ fallback, className }: { fallback: ReactNode; className?: string }) {
    return <Scene3D build={buildLens} fallback={fallback} className={className} />;
}
