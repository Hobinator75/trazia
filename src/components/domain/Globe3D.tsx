/* eslint-disable react/no-unknown-property -- r3f intrinsics use Three.js prop names not known to React's DOM type rule */
import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber/native';
import { Asset } from 'expo-asset';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image as RNImage, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import * as THREE from 'three';

import type { JourneyWithRefs } from '@/db/repositories/journey.repository';
import { useResolvedScheme } from '@/hooks/useResolvedScheme';
import { greatCirclePath, type LatLng } from '@/lib/geo';
import { latLngToVec3 } from '@/lib/geo/sphere';
import { colors, modeColors, type ResolvedScheme } from '@/theme/colors';

const EARTH_TEXTURE_MODULE = require('../../../assets/textures/earth-day.jpg');

const SPHERE_RADIUS = 1;
const ROUTE_RADIUS = 1.005;
const ATMOSPHERE_RADIUS = 1.05;
const TUBE_RADIUS = 0.005;
const POINTS_PER_ARC = 48;

const AUTO_ROTATE_RAD_PER_FRAME = 0.005;
const PAN_SENSITIVITY = 0.005;
const PAN_MAX_PITCH = 1.2;
const RESUME_AUTO_ROTATE_AFTER_MS = 3000;

interface Globe3DProps {
  journeys: JourneyWithRefs[];
  // When false the Canvas keeps its GL context + uploaded texture alive but
  // stops rendering (frameloop "never"), so toggling 2D/3D doesn't tear down
  // and rebuild the expensive WebGL context / re-upload the earth texture.
  active?: boolean;
}

interface RoutePayload {
  id: string;
  color: string;
  curve: THREE.CatmullRomCurve3;
}

interface InteractionState {
  autoRotate: boolean;
  dragging: boolean;
  pendingRotY: number;
  pendingRotX: number;
}

function buildRoutes(journeys: JourneyWithRefs[]): RoutePayload[] {
  const routes: RoutePayload[] = [];
  for (const journey of journeys) {
    if (!journey.fromLocation || !journey.toLocation) continue;
    const from: LatLng = {
      latitude: journey.fromLocation.lat,
      longitude: journey.fromLocation.lng,
    };
    const to: LatLng = {
      latitude: journey.toLocation.lat,
      longitude: journey.toLocation.lng,
    };
    const path = greatCirclePath(from, to, POINTS_PER_ARC);
    if (path.length < 2) continue;

    const points: THREE.Vector3[] = [];
    for (const p of path) {
      const v = latLngToVec3(p.latitude, p.longitude, ROUTE_RADIUS);
      points.push(new THREE.Vector3(v.x, v.y, v.z));
    }

    routes.push({
      id: journey.id,
      color: (modeColors[journey.mode as keyof typeof modeColors] ?? colors.primary) as string,
      curve: new THREE.CatmullRomCurve3(points),
    });
  }
  return routes;
}

// Build the texture manually instead of routing through THREE.TextureLoader
// + useLoader + Suspense — that pipeline crashes in the Hermes Release
// bundle for reasons we can't easily diagnose remotely. Going direct
// matches what @react-three/fiber/native's TextureLoader polyfill does
// internally: download the asset via expo-asset, read its pixel size
// via RNImage.getSize, then attach the EXGLImageUtils-readable shape
// (`{data: {localUri}, width, height}`) and mark the texture as a
// DataTexture so the GL upload path takes the file:// uri instead of
// trying to copy from a DOM image.
async function buildEarthTexture(): Promise<THREE.Texture> {
  const asset = await Asset.fromModule(EARTH_TEXTURE_MODULE).downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  if (!uri) throw new Error('Earth texture has no resolvable URI');
  const { width, height } = await new Promise<{ width: number; height: number }>(
    (resolve, reject) => {
      RNImage.getSize(
        uri,
        (w, h) => resolve({ width: w, height: h }),
        (err) => reject(err instanceof Error ? err : new Error(String(err))),
      );
    },
  );
  const texture = new THREE.Texture();
  texture.image = {
    data: { localUri: uri },
    width,
    height,
  } as unknown as THREE.Texture['image'];
  texture.flipY = true;
  texture.needsUpdate = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  // expo-gl's EXGLImageUtils requires DataTexture flag to follow the
  // `image.data.localUri` path. The TextureLoader polyfill sets this
  // flag too; mirror it here.
  (texture as unknown as { isDataTexture: boolean }).isDataTexture = true;
  return texture;
}

function Earth({ texture }: { texture: THREE.Texture }) {
  return (
    <mesh>
      <sphereGeometry args={[SPHERE_RADIUS, 64, 32]} />
      {/* Unlit material: the day texture is always shown at full brightness
          regardless of scene lighting, so the globe can never render as a
          dark/night-side sphere. (A lit meshStandardMaterial left most of the
          rotating hemisphere in shadow under the weak ambient light, and the
          expo-gl light setup is unreliable on device.) The sphere still reads
          as 3D via its spherical UV mapping, the atmosphere rim glow, and the
          rotation. */}
      <meshBasicMaterial map={texture} />
    </mesh>
  );
}

// Inverted-sphere fresnel rim glow. The fragment intensity peaks at the
// sphere's silhouette and fades toward the side facing the camera, which
// reads as a soft blue atmosphere. In light mode the rim shifts to a
// darker slate-blue with a lower intensity scalar — full primary blue
// looks ghostly against the light background.
function Atmosphere({ scheme }: { scheme: ResolvedScheme }) {
  const material = useMemo(() => {
    const tint = scheme === 'dark' ? new THREE.Color(colors.primary) : new THREE.Color('#1E3A8A');
    const intensityScale = scheme === 'dark' ? 1.0 : 0.55;
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        glowColor: { value: tint },
        intensityScale: { value: intensityScale },
      },
      vertexShader: /* glsl */ `
          varying vec3 vNormal;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
      fragmentShader: /* glsl */ `
          varying vec3 vNormal;
          uniform vec3 glowColor;
          uniform float intensityScale;
          void main() {
            float intensity = pow(0.65 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.5);
            gl_FragColor = vec4(glowColor, 1.0) * intensity * intensityScale;
          }
        `,
    });
  }, [scheme]);

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh>
      <sphereGeometry args={[ATMOSPHERE_RADIUS, 64, 32]} />
      <primitive attach="material" object={material} />
    </mesh>
  );
}

interface JourneyTubeProps {
  route: RoutePayload;
  opacity: number;
  onTap: (journeyId: string) => void;
}

function JourneyTube({ route, opacity, onTap }: JourneyTubeProps) {
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onTap(route.id);
  };

  return (
    <mesh onClick={handleClick}>
      <tubeGeometry args={[route.curve, 64, TUBE_RADIUS, 8, false]} />
      <meshBasicMaterial color={route.color} transparent opacity={opacity} />
    </mesh>
  );
}

interface SceneProps {
  routes: RoutePayload[];
  texture: THREE.Texture;
  scheme: ResolvedScheme;
  interaction: React.MutableRefObject<InteractionState>;
  onTap: (journeyId: string) => void;
}

function Scene({ routes, texture, scheme, interaction, onTap }: SceneProps) {
  const tubeOpacity = scheme === 'dark' ? 0.85 : 0.7;
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const state = interaction.current;

    if (state.pendingRotY !== 0 || state.pendingRotX !== 0) {
      group.rotation.y += state.pendingRotY;
      group.rotation.x += state.pendingRotX;
      state.pendingRotY = 0;
      state.pendingRotX = 0;
    } else if (state.autoRotate && !state.dragging) {
      group.rotation.y += AUTO_ROTATE_RAD_PER_FRAME;
    }

    if (group.rotation.x > PAN_MAX_PITCH) group.rotation.x = PAN_MAX_PITCH;
    else if (group.rotation.x < -PAN_MAX_PITCH) group.rotation.x = -PAN_MAX_PITCH;
  });

  return (
    <group ref={groupRef}>
      <Earth texture={texture} />
      <Atmosphere scheme={scheme} />
      {routes.map((r) => (
        <JourneyTube key={r.id} route={r} opacity={tubeOpacity} onTap={onTap} />
      ))}
    </group>
  );
}

export function Globe3D({ journeys, active = true }: Globe3DProps) {
  const router = useRouter();
  const scheme = useResolvedScheme();
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [textureError, setTextureError] = useState<string | null>(null);

  const interaction = useRef<InteractionState>({
    autoRotate: true,
    dragging: false,
    pendingRotY: 0,
    pendingRotX: 0,
  });
  const lastPan = useRef({ x: 0, y: 0 });
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The texture is also tracked in a ref so the unmount cleanup can release
  // its GPU upload — previously only the cancelled-before-set path disposed
  // it and a normal unmount leaked the GL resource (audit B-17).
  const textureRef = useRef<THREE.Texture | null>(null);

  useEffect(() => {
    let cancelled = false;
    buildEarthTexture()
      .then((tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        textureRef.current = tex;
        setTexture(tex);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setTextureError(err instanceof Error ? err.message : 'Texture-Load fehlgeschlagen.');
        }
      });
    return () => {
      cancelled = true;
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
      if (textureRef.current) {
        textureRef.current.dispose();
        textureRef.current = null;
      }
    };
  }, []);

  const routes = useMemo(() => buildRoutes(journeys), [journeys]);

  const handleTap = (journeyId: string) => {
    router.push({ pathname: '/journeys/[id]', params: { id: journeyId } });
  };

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .onBegin(() => {
          interaction.current.dragging = true;
          interaction.current.autoRotate = false;
          lastPan.current = { x: 0, y: 0 };
          if (resumeTimer.current) {
            clearTimeout(resumeTimer.current);
            resumeTimer.current = null;
          }
        })
        .onUpdate((e) => {
          const dx = e.translationX - lastPan.current.x;
          const dy = e.translationY - lastPan.current.y;
          interaction.current.pendingRotY += dx * PAN_SENSITIVITY;
          interaction.current.pendingRotX += dy * PAN_SENSITIVITY;
          lastPan.current = { x: e.translationX, y: e.translationY };
        })
        .onEnd(() => {
          interaction.current.dragging = false;
          if (resumeTimer.current) clearTimeout(resumeTimer.current);
          resumeTimer.current = setTimeout(() => {
            interaction.current.autoRotate = true;
            resumeTimer.current = null;
          }, RESUME_AUTO_ROTATE_AFTER_MS);
        }),
    [],
  );

  if (textureError) {
    return (
      <View className="flex-1 items-center justify-center bg-background-light p-6 dark:bg-background-dark">
        <Text className="text-center text-sm text-danger">{textureError}</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background-light dark:bg-background-dark">
      <GestureDetector gesture={pan}>
        <View style={{ flex: 1 }}>
          <Canvas
            camera={{ position: [0, 0, 2.6], fov: 50, near: 0.1, far: 100 }}
            gl={{ antialias: true }}
            frameloop={active ? 'always' : 'never'}
          >
            {/* No lights: every material in the scene is unlit
                (meshBasicMaterial / ShaderMaterial), so the globe is fully
                and uniformly visible without depending on the flaky on-device
                GL lighting path. */}
            {texture ? (
              <Scene
                routes={routes}
                texture={texture}
                scheme={scheme}
                interaction={interaction}
                onTap={handleTap}
              />
            ) : null}
          </Canvas>
        </View>
      </GestureDetector>

      {!texture ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : null}
    </View>
  );
}
