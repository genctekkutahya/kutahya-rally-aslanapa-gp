import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  CameraMode,
  GameMode,
  GamePhase,
  MapSettings,
  MinimapActor,
  RaceFinishResult,
  RadarTrapEvent,
  TelemetrySnapshot,
  TimeOfDay,
  TOTAL_RACE_LAPS,
  TrackId,
  WeatherMode,
} from '../config/constants';
import { getTrackById, getZoneForT, TrackDefinition } from '../config/kutahyaGeoData';
import { getRivalsForPlayerVehicle, getVehicleById, VehicleSpec } from '../config/vehicles';
import { ProceduralAudioEngine } from '../audio/ProceduralAudioEngine';
import { AIRacerController } from '../entities/AIRacerController';
import { CarMeshRig, createCarMesh } from '../entities/CarMeshFactory';
import { ParticleSystem } from '../entities/ParticleSystem';
import { TractorTrafficController } from '../entities/TractorTrafficController';
import { CollidableCar, resolveCarCollisions } from '../physics/CollisionSystem';
import { RoadSpline } from '../physics/RoadSpline';
import { VehiclePhysics } from '../physics/VehiclePhysics';
import { buildEnvironmentProps, BuiltEnvironment } from '../world/EnvironmentProps';
import { PlacedLandmarkPOI } from '../world/AslanapaLandmarks';
import { worldToLatLon, worldYToElevationM } from '../world/GeoProjection';
import { buildRoadNetwork, BuiltRoadNetwork } from '../world/RoadNetworkBuilder';
import { SatelliteTileManager } from '../world/SatelliteTileManager';
import { buildTurkishRoadSigns, BuiltSignSystem } from '../world/SignFactory';
import { buildSatelliteTerrain, BuiltTerrain } from '../world/TerrainBuilder';
import { WeatherPrecipitationSystem } from '../world/WeatherPrecipitationSystem';
import { CameraController } from './CameraController';
import { InputManager, TouchInputState } from './InputManager';
import { detectSoftwareWebGL, GameLoop } from './Loop';

export interface DriverInteractionToast {
  id: string;
  kind: 'tractor_yield';
  title: string;
  subtitle: string;
}

export interface GameEngineCallbacks {
  onTelemetry: (snapshot: TelemetrySnapshot) => void;
  onZoneChanged: (zoneName: string, subtitle: string) => void;
  onLandmarkPassed?: (landmark: PlacedLandmarkPOI) => void;
  onRadarTrap?: (event: RadarTrapEvent) => void;
  onDriverToast?: (toast: DriverInteractionToast) => void;
  onWeatherChanged?: (weather: WeatherMode) => void;
  onSatelliteTilesUpdated: () => void;
  onPhaseChanged: (phase: GamePhase) => void;
}

interface AtmospherePreset {
  // Physical Sky Shader Uniforms
  turbidity: number;
  rayleigh: number;
  mieCoefficient: number;
  mieDirectionalG: number;
  elevationDeg: number;
  azimuthDeg: number;
  // Horizon Fog & Aerial Perspective
  horizonHex: number;
  fogHex: number;
  fogDensity: number;
  // Direct Sun/Moon Light & Hemisphere Fill
  sunColor: number;
  sunIntensity: number;
  lightDirOverride?: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  envIntensity: number;
  // Filmic Exposure & Selective Bloom
  exposure: number;
  bloomThreshold: number;
  bloomStrength: number;
  bloomRadius: number;
  starOpacity: number;
  skyGain: number;
  isNight: boolean;
}

const ATMOSPHERE_PRESETS: Record<TimeOfDay, AtmospherePreset> = {
  noon: {
    turbidity: 2.1,
    rayleigh: 1.85,
    mieCoefficient: 0.0032,
    mieDirectionalG: 0.78,
    elevationDeg: 40,
    azimuthDeg: 142,
    horizonHex: 0x8ab6dc,
    fogHex: 0x97bfe0,
    fogDensity: 0.00028,
    sunColor: 0xfff4e0,
    sunIntensity: 2.05,
    hemiSky: 0x7ab4e6,
    hemiGround: 0x5c4e3c,
    hemiIntensity: 0.64,
    envIntensity: 0.68,
    exposure: 0.92,
    bloomThreshold: 1.12,
    bloomStrength: 0.14,
    bloomRadius: 0.3,
    starOpacity: 0,
    skyGain: 0.22,
    isNight: false,
  },
  sunset: {
    turbidity: 7.6,
    rayleigh: 3.15,
    mieCoefficient: 0.0072,
    mieDirectionalG: 0.88,
    elevationDeg: 4.8,
    azimuthDeg: -124,
    horizonHex: 0xd98048,
    fogHex: 0xd4814c,
    fogDensity: 0.0005,
    sunColor: 0xff923e,
    sunIntensity: 2.5,
    hemiSky: 0xea9860,
    hemiGround: 0x392922,
    hemiIntensity: 0.66,
    envIntensity: 0.92,
    exposure: 1.0,
    bloomThreshold: 0.9,
    bloomStrength: 0.34,
    bloomRadius: 0.44,
    starOpacity: 0.18,
    skyGain: 0.72,
    isNight: false,
  },
  night: {
    turbidity: 1.6,
    rayleigh: 0.38,
    mieCoefficient: 0.002,
    mieDirectionalG: 0.72,
    elevationDeg: -5.5,
    azimuthDeg: -145,
    horizonHex: 0x0b1325,
    fogHex: 0x0b1324,
    fogDensity: 0.00074,
    sunColor: 0x93c5fd,
    sunIntensity: 0.58,
    lightDirOverride: [-95, 165, -120],
    hemiSky: 0x203766,
    hemiGround: 0x0e131e,
    hemiIntensity: 0.5,
    envIntensity: 0.62,
    exposure: 1.03,
    bloomThreshold: 0.86,
    bloomStrength: 0.42,
    bloomRadius: 0.48,
    starOpacity: 0.95,
    skyGain: 1.0,
    isNight: true,
  },
};

function computeSunVector(elevationDeg: number, azimuthDeg: number, radius = 1): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
  const theta = THREE.MathUtils.degToRad(azimuthDeg);
  return new THREE.Vector3().setFromSphericalCoords(radius, phi, theta);
}

function createNightStarfield(): {
  group: THREE.Group;
  starMat: THREE.PointsMaterial;
  moonMat: THREE.MeshBasicMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const count = 1450;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  let seed = 43291;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const tintPalette = [
    new THREE.Color(0xf8fafc),
    new THREE.Color(0xdbeafe),
    new THREE.Color(0xfef3c7),
    new THREE.Color(0xe2e8f0),
  ];

  for (let i = 0; i < count; i++) {
    const u = rand();
    const v = rand();
    const theta = u * Math.PI * 2;
    // Concentrate stars smoothly from 5 deg above horizon to zenith
    const phi = Math.acos(0.08 + v * 0.92);
    const r = 3400;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const c = tintPalette[Math.floor(rand() * tintPalette.length)];
    const brightness = 0.5 + rand() * 0.5;
    colors[i * 3] = c.r * brightness;
    colors[i * 3 + 1] = c.g * brightness;
    colors[i * 3 + 2] = c.b * brightness;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starMat = new THREE.PointsMaterial({
    size: 15,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });

  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  group.add(stars);

  // Subtle Anatolian Highland Moon disc
  const moonGeo = new THREE.CircleGeometry(72, 24);
  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xe6effc,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const moon = new THREE.Mesh(moonGeo, moonMat);
  moon.position.set(-1450, 2150, -1800);
  moon.lookAt(0, 0, 0);
  group.add(moon);

  return {
    group,
    starMat,
    moonMat,
    dispose: () => {
      starGeo.dispose();
      starMat.dispose();
      moonGeo.dispose();
      moonMat.dispose();
    },
  };
}

/**
 * Decoupled 3D WebGL Game Engine for KÜTAHYA RALLY: ASLANAPA GP.
 * Owns Three.js scene, renderer, physics simulation, AI rivals, satellite terrain,
 * Turkish KGM road signage, procedural Web Audio, and throttled HUD telemetry emission.
 */
export class GameEngine {
  public spline: RoadSpline;
  public satelliteManager: SatelliteTileManager;
  private track: TrackDefinition;
  private latestMapSettings: MapSettings;

  private readonly container: HTMLElement;
  private readonly callbacks: GameEngineCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly envScene: THREE.Scene;
  private readonly envSky: Sky;
  private readonly envNightFill: THREE.HemisphereLight;
  private readonly envNightDomeMat: THREE.MeshBasicMaterial;
  private readonly envNightDome: THREE.Mesh;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private readonly cameraController: CameraController;
  private readonly inputManager: InputManager;
  private readonly audio: ProceduralAudioEngine;
  private readonly loop: GameLoop;

  // Post-processing (EffectComposer + UnrealBloomPass + OutputPass on hardware GPUs)
  private readonly composer: EffectComposer | null;
  private readonly bloomPass: UnrealBloomPass | null;
  private graphicsQuality: 'high' | 'performance';

  // Lighting & Physical Sky
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly playerHeadlight: THREE.SpotLight;
  private readonly playerHeadlightTarget: THREE.Object3D;
  private readonly sky: Sky;
  private readonly starfield: ReturnType<typeof createNightStarfield>;
  private readonly activeSunOffset = new THREE.Vector3(140, 220, 95);

  // World Systems (rebuilt cleanly in place when switching tracks)
  private terrain: BuiltTerrain;
  private roadNet: BuiltRoadNetwork;
  private signs: BuiltSignSystem;
  private envProps: BuiltEnvironment;
  private readonly particles: ParticleSystem;
  private readonly weatherSystem: WeatherPrecipitationSystem;

  // Player, AI & Rural Tractor Traffic
  private vehicleSpec: VehicleSpec;
  private activePaintHex: string;
  private playerRig: CarMeshRig;
  private readonly playerPhysics: VehiclePhysics;
  private readonly aiRacers: AIRacerController[] = [];
  private readonly tractorTraffic: TractorTrafficController;
  private readonly exhaustWorldPos = new THREE.Vector3();

  // Game State
  private phase: GamePhase = 'title';
  private mode: GameMode = 'race';
  private timeOfDay: TimeOfDay = 'noon';
  private weather: WeatherMode = 'clear';
  private isHornActive = false;
  private isHighBeamActive = false;
  private isModalOpen = false;
  private garagePreviewActive = false;

  // Race Timing & Progress
  private countdownTimer = 0;
  private lastCountdownInt = 4;
  private lap = 1;
  private totalProgress = 0;
  private nextCheckpointIdx = 0;
  private lapStartMs = 0;
  private raceElapsedMs = 0;
  private bestLapMs: number | null = null;
  private lapTimesMs: number[] = [];
  private lastSectorDeltaMs: number | null = null;
  private lastZoneId = '';
  private finishResult: RaceFinishResult | null = null;
  private readonly visitedLandmarks = new Set<string>();
  private readonly landmarkCooldowns = new Map<string, number>();

  // Timers / Throttling
  private telemetryAccum = 0;
  private particleAccum = 0;
  private signalPollAccum = 0;
  private radarCooldownSec = 0;
  private collisionSoundCooldown = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialVehicleId: string,
    initialPaintHex: string | undefined,
    initialTimeOfDay: TimeOfDay,
    initialWeather: WeatherMode,
    initialMapSettings: MapSettings,
    initialTrackId: TrackId,
    callbacks: GameEngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.timeOfDay = initialTimeOfDay;
    this.weather = initialWeather;
    this.latestMapSettings = { ...initialMapSettings };
    this.graphicsQuality = initialMapSettings.graphicsQuality;
    this.track = getTrackById(initialTrackId);
    this.vehicleSpec = getVehicleById(initialVehicleId);
    this.activePaintHex = initialPaintHex || this.vehicleSpec.primaryColor;

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Scene & Dynamic Sky-Driven PMREM Environment Reflections
    this.scene = new THREE.Scene();
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();

    this.envScene = new THREE.Scene();
    this.envSky = new Sky();
    this.envSky.scale.setScalar(100);
    // Disable raw 60,000-nit solar disc inside PMREM environment map & match HDR sky gain
    // so PBR materials reflect realistic sky/clouds instead of blowing out in Anatolian Noon!
    const envSkyMat = this.envSky.material as THREE.ShaderMaterial;
    if (envSkyMat.uniforms['showSunDisc']) {
      envSkyMat.uniforms['showSunDisc'].value = 0;
    }
    envSkyMat.uniforms['uSkyGain'] = { value: 0.22 };
    envSkyMat.fragmentShader =
      'uniform float uSkyGain;\n' +
      envSkyMat.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        'gl_FragColor.rgb = min(gl_FragColor.rgb * uSkyGain, vec3(1.8));\n#include <tonemapping_fragment>'
      );
    envSkyMat.needsUpdate = true;
    // On real GPUs reflect the calibrated physical Sky shader; on software WebGL use a fast tinted dome
    this.envSky.visible = !this.isSoftwareGl;
    this.envScene.add(this.envSky);

    this.envNightDomeMat = new THREE.MeshBasicMaterial({
      color: 0x8bc6f2,
      side: THREE.BackSide,
      transparent: true,
      opacity: this.isSoftwareGl ? 1.0 : 0,
    });
    this.envNightDome = new THREE.Mesh(new THREE.SphereGeometry(50, 12, 8), this.envNightDomeMat);
    this.envScene.add(this.envNightDome);
    this.envNightFill = new THREE.HemisphereLight(0x4b74b8, 0x1e293b, 0.35);
    this.envScene.add(this.envNightFill);

    // Camera
    this.cameraController = new CameraController(width / Math.max(1, height));

    // Real Physically-Based Atmospheric Sky Shader (with HDR exposure calibration & solar peak clamp for Bloom)
    this.sky = new Sky();
    this.sky.scale.setScalar(4500);
    const skyMat = this.sky.material as THREE.ShaderMaterial;
    skyMat.uniforms['uSkyGain'] = { value: 0.22 };
    skyMat.fragmentShader =
      'uniform float uSkyGain;\n' +
      skyMat.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        'gl_FragColor.rgb = min(gl_FragColor.rgb * uSkyGain, vec3(2.4));\n#include <tonemapping_fragment>'
      );
    skyMat.needsUpdate = true;
    this.scene.add(this.sky);

    // Night Starfield Dome & Moon
    this.starfield = createNightStarfield();
    this.scene.add(this.starfield.group);

    // Outdoor Warm-Sun / Cool-Sky Lighting Rig with Dynamic Follow Shadow Frustum
    const initialShadowRes = this.graphicsQuality === 'high' ? 2048 : 1024;
    this.sunLight = new THREE.DirectionalLight(0xfff5e2, 2.65);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = initialShadowRes;
    this.sunLight.shadow.mapSize.height = initialShadowRes;
    const shadowBound = 76;
    this.sunLight.shadow.camera.left = -shadowBound;
    this.sunLight.shadow.camera.right = shadowBound;
    this.sunLight.shadow.camera.top = shadowBound;
    this.sunLight.shadow.camera.bottom = -shadowBound;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 460;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.028;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x8bc6f2, 0x6f5f49, 0.82);
    this.scene.add(this.hemiLight);

    // Subtle Cinematic Post-Processing (RenderPass -> UnrealBloomPass -> OutputPass)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.cameraController.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.24,
        0.36,
        0.94
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } else {
      this.composer = null;
      this.bloomPass = null;
    }

    // World Generation (Track -> Spline -> Satellite Tiles -> Terrain -> Road -> Signs -> Props)
    this.spline = new RoadSpline(this.track.controlPoints, 720, this.track.townFlattenCenter);
    this.satelliteManager = new SatelliteTileManager(
      maxAniso,
      () => {
        if (!this.disposed) {
          this.callbacks.onSatelliteTilesUpdated();
        }
      },
      this.track.originLat,
      this.track.originLon,
      this.track.id
    );

    this.terrain = buildSatelliteTerrain(this.spline, this.satelliteManager, maxAniso);
    this.roadNet = buildRoadNetwork(this.spline, maxAniso, this.track);
    this.signs = buildTurkishRoadSigns(this.spline, maxAniso, this.track);
    this.envProps = buildEnvironmentProps(this.spline, maxAniso, this.track);
    this.particles = new ParticleSystem();
    this.weatherSystem = new WeatherPrecipitationSystem();

    this.scene.add(
      this.terrain.group,
      this.roadNet.group,
      this.signs.group,
      this.envProps.group,
      this.particles.group,
      this.weatherSystem.group
    );

    // Player Car & Physics
    this.playerPhysics = new VehiclePhysics(this.vehicleSpec.physics);
    this.playerRig = createCarMesh(this.vehicleSpec, maxAniso, { primary: this.activePaintHex });
    this.scene.add(this.playerRig.root);

    // Real forward headlight illumination for Night Drive, Rain/Snow & High-Beam Flash (Selektör)
    this.playerHeadlight = new THREE.SpotLight(0xfff4d8, 0, 145, 0.66, 0.66, 1.15);
    this.playerHeadlight.castShadow = false;
    this.playerHeadlightTarget = new THREE.Object3D();
    this.scene.add(this.playerHeadlight, this.playerHeadlightTarget);
    this.playerHeadlight.target = this.playerHeadlightTarget;

    // 3 Named Kütahya AI Rivals (dynamically switches to Aslanapa Traktör Kupası when driving Tractor!)
    const initialRivals = getRivalsForPlayerVehicle(this.vehicleSpec.id);
    for (const rivalSpec of initialRivals) {
      const ai = new AIRacerController(rivalSpec, maxAniso);
      this.scene.add(ai.rig.root);
      this.aiRacers.push(ai);
    }

    // 3 Slow-Moving Rural NPC Tractors (track-aware village/peri-urban names)
    this.tractorTraffic = new TractorTrafficController(maxAniso);
    this.tractorTraffic.setEnabled(initialMapSettings.ruralTractorTraffic);
    this.tractorTraffic.setVisible(false);
    this.tractorTraffic.setTrack(this.track.id, this.spline);
    this.scene.add(this.tractorTraffic.group);

    // Audio & Input
    this.audio = new ProceduralAudioEngine();
    this.audio.setSoundProfile(this.vehicleSpec.soundProfile);
    this.inputManager = new InputManager({
      onCycleCamera: () => {
        if (this.phase === 'playing' || this.phase === 'countdown') {
          this.cycleCamera();
        }
      },
      onCycleWeather: () => {
        const next = this.cycleWeather();
        this.callbacks.onWeatherChanged?.(next);
      },
      onResetToRoad: () => {
        if (this.phase === 'playing') {
          this.resetPlayerToRoad();
        }
      },
      onTogglePause: () => {
        if (this.phase === 'playing' || this.phase === 'countdown') {
          this.setPaused(true);
        } else if (this.phase === 'paused') {
          this.setPaused(false);
        }
      },
      onToggleMute: () => {
        this.toggleMute();
      },
      onTitleStartKey: () => {
        if (this.phase === 'title' && !this.isModalOpen) {
          this.startMode('race');
        }
      },
      onFirstUserGesture: () => {
        this.audio.unlock();
      },
    });

    // Apply initial atmosphere + weather & place vehicles on the Aslanapa starting grid
    this.applyAtmosphereAndWeather();
    this.positionGridForTitle();

    // Stream satellite imagery asynchronously (procedural fallback already active!)
    void this.satelliteManager.loadProvider(initialMapSettings);

    // Pre-warm shaders on real GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraController.camera);
    }

    // Resize & WebGL context listeners
    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.syncBodyState();
    this.emitTelemetry();

    // Start Simulation Loop
    this.loop = new GameLoop(this.renderer, this.isSoftwareGl, this.tick);
    this.loop.start();
  }

  private positionGridForTitle(): void {
    const startPose = this.spline.getInterpolatedPose(0.0015);
    this.playerPhysics.resetPose(
      startPose.position.x,
      startPose.position.y + 0.12,
      startPose.position.z,
      startPose.heading,
      0.0015
    );
    this.syncPlayerMesh(0);

    // Hide AI rivals on Title Showcase so the player's selected car is the unmistakable centerpiece
    const gridSlots = [
      { t: 0.0015, lane: -3.2 },
      { t: 0.999, lane: 3.2 },
      { t: 0.999, lane: -3.2 },
    ];
    this.aiRacers.forEach((ai, idx) => {
      const slot = gridSlots[idx];
      ai.resetToGrid(this.spline, slot.t, slot.lane);
      ai.setVisible(false);
    });

    this.tractorTraffic.setVisible(false);
    this.roadNet.setCheckpointsVisible(false);
    this.cameraController.updateTitleShowcase(this.playerPhysics.state, 0.016);
  }

  public getTrack(): TrackDefinition {
    return this.track;
  }

  /**
   * Switches between Aslanapa GP and Kütahya Merkez GP cleanly in place without recreating WebGLRenderer.
   */
  public selectTrack(trackId: TrackId): void {
    if (trackId === this.track.id || this.disposed) return;

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Remove & dispose previous track's 3D world systems
    this.scene.remove(this.terrain.group, this.roadNet.group, this.signs.group, this.envProps.group);
    this.terrain.dispose();
    this.roadNet.dispose();
    this.signs.dispose();
    this.envProps.dispose();
    this.satelliteManager.dispose();

    // Build new track world systems
    this.track = getTrackById(trackId);
    this.spline = new RoadSpline(this.track.controlPoints, 720, this.track.townFlattenCenter);
    this.satelliteManager = new SatelliteTileManager(
      maxAniso,
      () => {
        if (!this.disposed) {
          this.callbacks.onSatelliteTilesUpdated();
        }
      },
      this.track.originLat,
      this.track.originLon,
      this.track.id
    );

    this.terrain = buildSatelliteTerrain(this.spline, this.satelliteManager, maxAniso);
    this.roadNet = buildRoadNetwork(this.spline, maxAniso, this.track);
    this.signs = buildTurkishRoadSigns(this.spline, maxAniso, this.track);
    this.envProps = buildEnvironmentProps(this.spline, maxAniso, this.track);

    this.scene.add(this.terrain.group, this.roadNet.group, this.signs.group, this.envProps.group);
    this.tractorTraffic.setTrack(this.track.id, this.spline);
    this.particles.clear();
    this.visitedLandmarks.clear();
    this.landmarkCooldowns.clear();
    this.radarCooldownSec = 0;

    this.applyAtmosphereAndWeather();
    void this.satelliteManager.loadProvider(this.latestMapSettings);
    this.callbacks.onSatelliteTilesUpdated();

    if (this.phase === 'title') {
      this.positionGridForTitle();
      this.emitTelemetry();
    } else {
      this.startMode(this.mode);
    }
  }

  public getLandmarkPois(): PlacedLandmarkPOI[] {
    return this.envProps.landmarkPois;
  }

  public startMode(mode: GameMode, skipCountdown = false, startT = 0.0015): void {
    if (!skipCountdown) {
      this.audio.unlock();
    }
    const spawnT = ((startT % 1) + 1) % 1;
    this.mode = mode;
    this.finishResult = null;
    this.lap = 1;
    this.totalProgress = spawnT;
    this.nextCheckpointIdx = 0;
    this.lapStartMs = 0;
    this.raceElapsedMs = 0;
    this.bestLapMs = null;
    this.lapTimesMs = [];
    this.lastSectorDeltaMs = null;
    this.visitedLandmarks.clear();
    this.landmarkCooldowns.clear();
    this.radarCooldownSec = 0;
    this.clearDriverSignals();
    this.particles.clear();
    this.inputManager.clearAll();

    this.syncAIRivalsForPlayerVehicle();

    const startPose = this.spline.getInterpolatedPose(spawnT);
    const playerLane = mode === 'race' ? 3.0 : 0;
    this.playerPhysics.resetPose(
      startPose.position.x + startPose.right.x * playerLane,
      startPose.position.y + 0.12,
      startPose.position.z + startPose.right.z * playerLane,
      startPose.heading,
      spawnT
    );
    this.playerPhysics.state.nitro = 100;
    this.syncPlayerMesh(0);

    const showAI = mode === 'race';
    const gridSlots = [
      { t: 0.0015, lane: -3.0 },
      { t: 0.9972, lane: 3.0 },
      { t: 0.9972, lane: -3.0 },
    ];
    this.aiRacers.forEach((ai, idx) => {
      const slot = gridSlots[idx];
      ai.resetToGrid(this.spline, slot.t, slot.lane);
      ai.setVisible(showAI);
    });

    // Rural NPC tractors cruise in Circuit Race & Free Roam (disabled in solo Time Trial)
    this.tractorTraffic.reset(this.spline);
    this.tractorTraffic.setVisible(mode !== 'timetrial');

    this.roadNet.setCheckpointsVisible(mode !== 'freeroam');
    this.roadNet.highlightCheckpoint(0);

    const startZone = getZoneForT(spawnT, this.track.zones);
    this.lastZoneId = startZone.id;
    this.callbacks.onZoneChanged(startZone.name, startZone.subtitle);

    if (mode === 'freeroam' || skipCountdown) {
      this.phase = 'playing';
      this.countdownTimer = 0;
      this.updateStartGantryLights(0);
    } else {
      this.phase = 'countdown';
      this.countdownTimer = 3.2;
      this.lastCountdownInt = 4;
      this.updateStartGantryLights(3);
    }

    this.audio.setPaused(false);
    this.syncHeadlightConeVisibility();
    this.cameraController.snapToVehicle(this.playerPhysics.state, this.vehicleSpec.physics);
    this.syncBodyState();
    this.callbacks.onPhaseChanged(this.phase);
    this.emitTelemetry();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.finishResult = null;
    this.clearDriverSignals();
    this.inputManager.clearAll();
    this.audio.setPaused(true);
    this.particles.clear();
    this.positionGridForTitle();
    this.syncBodyState();
    this.callbacks.onPhaseChanged(this.phase);
    this.emitTelemetry();
  }

  public setPaused(paused: boolean): void {
    if (paused && (this.phase === 'playing' || this.phase === 'countdown')) {
      this.phase = 'paused';
      this.clearDriverSignals();
      this.audio.setPaused(true);
      this.inputManager.clearAll();
      this.syncBodyState();
      this.callbacks.onPhaseChanged(this.phase);
      this.emitTelemetry();
    } else if (!paused && this.phase === 'paused') {
      this.phase = this.countdownTimer > 0 ? 'countdown' : 'playing';
      this.audio.setPaused(false);
      this.syncBodyState();
      this.callbacks.onPhaseChanged(this.phase);
      this.emitTelemetry();
    }
  }

  public setModalOpen(open: boolean): void {
    this.isModalOpen = open;
    this.inputManager.setContextState(this.phase === 'title', open, this.phase === 'paused');
  }

  public setGaragePreviewMode(active: boolean): void {
    if (active && !this.garagePreviewActive) {
      this.cameraController.resetGarageTurntable();
    }
    this.garagePreviewActive = active;
  }

  public selectVehicle(vehicleId: string, paintHex?: string): void {
    const nextSpec = getVehicleById(vehicleId);
    const targetPaint = paintHex || nextSpec.primaryColor;

    if (nextSpec.id === this.vehicleSpec.id) {
      this.setVehiclePaint(targetPaint);
      return;
    }

    this.vehicleSpec = nextSpec;
    this.activePaintHex = targetPaint;
    this.playerPhysics.setConfig(nextSpec.physics);
    this.audio.setSoundProfile(nextSpec.soundProfile);

    // Swap 3D car mesh seamlessly without resetting position
    const wasHeadlightsOn = this.areLowBeamHeadlightsOn();
    this.scene.remove(this.playerRig.root);
    this.playerRig.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.playerRig = createCarMesh(this.vehicleSpec, maxAniso, { primary: this.activePaintHex });
    this.playerRig.setHeadlights(wasHeadlightsOn);
    this.playerRig.setHighBeamFlash?.(this.isHighBeamActive);
    this.syncHeadlightConeVisibility();
    this.scene.add(this.playerRig.root);
    this.syncAIRivalsForPlayerVehicle();
    this.syncPlayerMesh(0);
    this.emitTelemetry();
  }

  private isTractorCupActive(): boolean {
    return this.vehicleSpec.archetype === 'anadolu_tractor';
  }

  private areLowBeamHeadlightsOn(): boolean {
    return this.timeOfDay === 'night' || this.weather !== 'clear';
  }

  private syncAIRivalsForPlayerVehicle(): void {
    const targetRivals = getRivalsForPlayerVehicle(this.vehicleSpec.id);
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const headlightsOn = this.areLowBeamHeadlightsOn();
    this.aiRacers.forEach((ai, idx) => {
      const nextSpec = targetRivals[idx] ?? targetRivals[0];
      if (nextSpec) {
        ai.applyRivalSpec(nextSpec, this.scene, maxAniso, headlightsOn);
      }
    });
  }

  public setVehiclePaint(paintHex: string): void {
    this.activePaintHex = paintHex;
    this.playerRig.setPaintColor(paintHex);
  }

  private rebuildSkyEnvironmentMap(preset: AtmospherePreset, sunDir: THREE.Vector3): void {
    if (this.isSoftwareGl) {
      // Fast sky-tinted reflection dome on CPU software WebGL
      this.envNightDomeMat.color.setHex(preset.isNight ? 0x1d355d : preset.hemiSky);
      this.envNightDomeMat.opacity = 1.0;
      this.envNightDome.visible = true;
    } else {
      const envUniforms = this.envSky.material.uniforms;
      envUniforms['turbidity'].value = preset.turbidity;
      envUniforms['rayleigh'].value = preset.rayleigh;
      envUniforms['mieCoefficient'].value = preset.mieCoefficient;
      envUniforms['mieDirectionalG'].value = preset.mieDirectionalG;
      envUniforms['sunPosition'].value.copy(sunDir);
      if (envUniforms['uSkyGain']) {
        envUniforms['uSkyGain'].value = preset.skyGain;
      }

      this.envNightDomeMat.color.setHex(0x1d355d);
      this.envNightDomeMat.opacity = preset.isNight ? 0.52 : 0;
      this.envNightDome.visible = preset.isNight;
    }

    const nextTarget = this.pmremGenerator.fromScene(this.envScene, 0.04);
    this.scene.environment = nextTarget.texture;
    this.scene.environmentIntensity = preset.envIntensity;

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
    }
    this.envRenderTarget = nextTarget;
  }

  private computeEffectiveAtmosphere(): AtmospherePreset {
    const base = ATMOSPHERE_PRESETS[this.timeOfDay];
    if (this.weather === 'clear') {
      return base;
    }

    if (this.weather === 'rain') {
      return {
        ...base,
        turbidity: Math.max(base.turbidity, 9.5),
        rayleigh: base.isNight ? 0.35 : 0.95,
        mieCoefficient: 0.012,
        mieDirectionalG: 0.84,
        horizonHex:
          this.timeOfDay === 'noon'
            ? 0x617387
            : this.timeOfDay === 'sunset'
              ? 0x726167
              : 0x09101f,
        fogHex:
          this.timeOfDay === 'noon'
            ? 0x67798d
            : this.timeOfDay === 'sunset'
              ? 0x76666b
              : 0x0a1120,
        fogDensity: base.fogDensity * 2.05,
        sunIntensity: base.sunIntensity * 0.54,
        hemiSky: base.isNight ? 0x1c3054 : 0x7d92a8,
        hemiIntensity: base.hemiIntensity * 1.12,
        envIntensity: base.envIntensity * 0.92,
        starOpacity: 0,
        skyGain: base.isNight ? 0.85 : 0.17,
      };
    }

    // 'snow' — 1000m Aslanapa Highland Winter
    return {
      ...base,
      turbidity: Math.max(base.turbidity, 8.2),
      rayleigh: base.isNight ? 0.42 : 0.85,
      mieCoefficient: 0.014,
      mieDirectionalG: 0.82,
      horizonHex:
        this.timeOfDay === 'noon'
          ? 0xc7d6e8
          : this.timeOfDay === 'sunset'
            ? 0xc6a19a
            : 0x111c30,
      fogHex:
        this.timeOfDay === 'noon'
          ? 0xcddceb
          : this.timeOfDay === 'sunset'
            ? 0xc8a59d
            : 0x121e33,
      fogDensity: base.fogDensity * 2.3,
      sunIntensity: base.sunIntensity * 0.68,
      hemiSky: base.isNight ? 0x2a436e : 0xb8cde2,
      hemiGround: base.isNight ? 0x1c2636 : 0x9aa9ba,
      hemiIntensity: base.hemiIntensity * 1.15,
      exposure: this.timeOfDay === 'noon' ? 0.86 : base.exposure * 0.96,
      starOpacity: 0,
      skyGain: base.isNight ? 0.88 : 0.16,
    };
  }

  private updatePlayerHeadlightIntensity(): void {
    if (this.isHighBeamActive) {
      this.playerHeadlight.intensity = 118;
      this.playerHeadlight.distance = 175;
      return;
    }
    this.playerHeadlight.distance = 135;
    this.playerHeadlight.intensity =
      this.timeOfDay === 'night'
        ? 54
        : this.weather !== 'clear'
          ? 24
          : this.timeOfDay === 'sunset'
            ? 10
            : 0;
  }

  private applyAtmosphereAndWeather(): void {
    const preset = this.computeEffectiveAtmosphere();
    const sunDir = computeSunVector(preset.elevationDeg, preset.azimuthDeg, 1);

    // Update Physical Sky Shader
    const uniforms = this.sky.material.uniforms;
    uniforms['turbidity'].value = preset.turbidity;
    uniforms['rayleigh'].value = preset.rayleigh;
    uniforms['mieCoefficient'].value = preset.mieCoefficient;
    uniforms['mieDirectionalG'].value = preset.mieDirectionalG;
    uniforms['sunPosition'].value.copy(sunDir);
    if (uniforms['uSkyGain']) {
      uniforms['uSkyGain'].value = preset.skyGain;
    }

    // Update Starfield & Moon visibility (occluded during rain/snow cloud cover)
    this.starfield.starMat.opacity = preset.starOpacity;
    this.starfield.moonMat.opacity = preset.isNight && this.weather === 'clear' ? 0.9 : 0;
    this.starfield.group.visible = preset.starOpacity > 0.01;

    // Horizon-matched atmospheric distance haze (FogExp2)
    this.scene.background = new THREE.Color(preset.horizonHex);
    this.scene.fog = new THREE.FogExp2(preset.fogHex, preset.fogDensity);

    // Direct Sun / Moon Light & Hemisphere Sky/Ground Fill
    if (preset.lightDirOverride) {
      this.activeSunOffset.set(...preset.lightDirOverride);
    } else {
      this.activeSunOffset.copy(sunDir).multiplyScalar(270);
      this.activeSunOffset.y = Math.max(46, this.activeSunOffset.y);
    }
    this.sunLight.color.setHex(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;
    this.renderer.toneMappingExposure = preset.exposure;

    // Update selective bloom tuning
    if (this.bloomPass) {
      this.bloomPass.threshold = preset.bloomThreshold;
      this.bloomPass.strength = preset.bloomStrength;
      this.bloomPass.radius = preset.bloomRadius;
    }

    // Regenerate PBR sky environment reflections so car clearcoat & glass reflect the real sky
    this.rebuildSkyEnvironmentMap(preset, sunDir);

    // Sync world surface shaders & precipitation particles
    this.weatherSystem.setWeather(this.weather);
    this.terrain.setWeatherMode(this.weather);
    this.roadNet.setWeatherMode(this.weather);
    this.envProps.setWeatherMode(this.weather);

    const headlightsOn = this.areLowBeamHeadlightsOn();
    this.updatePlayerHeadlightIntensity();
    this.syncHeadlightConeVisibility();
    for (const ai of this.aiRacers) {
      ai.setHeadlights(headlightsOn);
    }
    this.tractorTraffic.setHeadlights(headlightsOn);
    this.roadNet.setNightMode(preset.isNight);
    this.signs.setNightMode(this.timeOfDay !== 'noon' || this.weather !== 'clear');
    this.envProps.setLightingMode(this.timeOfDay);
    this.emitTelemetry();
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    this.applyAtmosphereAndWeather();
  }

  public cycleTimeOfDay(): TimeOfDay {
    const order: TimeOfDay[] = ['noon', 'sunset', 'night'];
    const next = order[(order.indexOf(this.timeOfDay) + 1) % order.length];
    this.setTimeOfDay(next);
    return next;
  }

  public setWeather(weather: WeatherMode): void {
    this.weather = weather;
    this.applyAtmosphereAndWeather();
  }

  public cycleWeather(): WeatherMode {
    const order: WeatherMode[] = ['clear', 'rain', 'snow'];
    const next = order[(order.indexOf(this.weather) + 1) % order.length];
    this.setWeather(next);
    return next;
  }

  private syncHeadlightConeVisibility(): void {
    const lowBeamsOn = this.areLowBeamHeadlightsOn();
    const isFirstPersonCam =
      (this.phase === 'playing' || this.phase === 'countdown') &&
      (this.cameraController.mode === 'hood' || this.cameraController.mode === 'bumper');
    this.playerRig.setHeadlights(lowBeamsOn);
    this.playerRig.setHighBeamFlash?.(this.isHighBeamActive);
    if ((lowBeamsOn || this.isHighBeamActive) && isFirstPersonCam) {
      // Keep emissive headlight lenses on, hide volumetric cone meshes so they never obstruct first-person view
      this.playerRig.headlightConeLeft.visible = false;
      this.playerRig.headlightConeRight.visible = false;
    }
  }

  private clearDriverSignals(): void {
    if (this.isHornActive) {
      this.isHornActive = false;
      this.audio.setHornActive(false);
    }
    if (this.isHighBeamActive) {
      this.isHighBeamActive = false;
      this.playerRig.setHighBeamFlash?.(false);
      this.updatePlayerHeadlightIntensity();
      this.syncHeadlightConeVisibility();
    }
    this.signalPollAccum = 0;
  }

  private updateDriverSignals(dt: number, canYieldTraffic: boolean): void {
    const wantHorn = this.inputManager.isHornPressed();
    const wantFlash = this.inputManager.isHighBeamFlashPressed();
    let risingEdge = false;

    if (wantHorn !== this.isHornActive) {
      this.isHornActive = wantHorn;
      this.audio.setHornActive(wantHorn);
      if (wantHorn) risingEdge = true;
    }

    if (wantFlash !== this.isHighBeamActive) {
      this.isHighBeamActive = wantFlash;
      if (wantFlash) {
        this.audio.playHighBeamClick();
        risingEdge = true;
      }
      this.playerRig.setHighBeamFlash?.(wantFlash);
      this.updatePlayerHeadlightIntensity();
      this.syncHeadlightConeVisibility();
    }

    if (canYieldTraffic && (wantHorn || wantFlash)) {
      this.signalPollAccum += dt;
      if (risingEdge || this.signalPollAccum >= 0.22) {
        this.signalPollAccum = 0;
        const pState = this.playerPhysics.state;
        const yieldedLabel = this.tractorTraffic.notifyPlayerSignal(pState.x, pState.z, this.spline);
        if (yieldedLabel) {
          this.audio.playTractorYieldHonk();
          this.callbacks.onDriverToast?.({
            id: `yield-${Math.round(this.raceElapsedMs)}`,
            kind: 'tractor_yield',
            title: `${yieldedLabel} Yol Verdi!`,
            subtitle: 'Korna / selektör üzerine sağ bankete yanaştı',
          });
        }
      }
    } else {
      this.signalPollAccum = 0;
    }
  }

  public cycleCamera(): CameraMode {
    const next = this.cameraController.cycleMode();
    this.syncHeadlightConeVisibility();
    this.emitTelemetry();
    return next;
  }

  public finishTimeTrialSession(): void {
    if (this.mode !== 'timetrial' || this.bestLapMs === null) return;
    this.clearDriverSignals();
    this.finishResult = this.buildFinishResult();
    this.phase = 'finished';
    this.audio.updateTelemetry(950, 8000, 0, 0, false, false);
    this.syncBodyState();
    this.callbacks.onPhaseChanged(this.phase);
    this.emitTelemetry();
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.emitTelemetry();
    return next;
  }

  public resetPlayerToRoad(): void {
    const proj = this.spline.projectPoint(this.playerPhysics.state.x, this.playerPhysics.state.z);
    const pose = this.spline.getInterpolatedPose(proj.t);
    this.playerPhysics.resetPose(pose.position.x, pose.position.y + 0.14, pose.position.z, pose.heading, proj.t);
    this.totalProgress = (this.lap - 1) + proj.t;
    this.syncPlayerMesh(0);
    this.cameraController.snapToVehicle(this.playerPhysics.state, this.vehicleSpec.physics);
    this.emitTelemetry();
  }

  public applyMapSettings(settings: MapSettings): void {
    this.latestMapSettings = { ...settings };
    this.tractorTraffic.setEnabled(settings.ruralTractorTraffic);
    this.applyGraphicsQuality(settings.graphicsQuality);
    void this.satelliteManager.loadProvider(settings);
    this.emitTelemetry();
  }

  private applyGraphicsQuality(quality: 'high' | 'performance'): void {
    if (this.graphicsQuality === quality) return;
    this.graphicsQuality = quality;

    const pixelRatio = this.isSoftwareGl
      ? 1
      : quality === 'high'
        ? Math.min(window.devicePixelRatio, 2)
        : Math.min(window.devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(pixelRatio);
    this.composer?.setPixelRatio(pixelRatio);

    if (!this.isSoftwareGl) {
      const targetShadowSize = quality === 'high' ? 2048 : 1024;
      if (this.sunLight.shadow.mapSize.width !== targetShadowSize) {
        this.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
    }
  }

  private renderScene(): void {
    if (this.composer && this.graphicsQuality === 'high') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.cameraController.camera);
    }
  }

  public setTouchControl<K extends keyof TouchInputState>(key: K, pressed: boolean): void {
    this.inputManager.setTouchControl(key, pressed);
  }

  private syncBodyState(): void {
    this.inputManager.setContextState(this.phase === 'title', this.isModalOpen, this.phase === 'paused');
    const mapped =
      this.phase === 'title'
        ? 'title'
        : this.phase === 'paused'
          ? 'paused'
          : this.phase === 'finished'
            ? 'gameover'
            : 'playing';
    document.body.dataset.state = mapped;
  }

  private updateStartGantryLights(countdownInt: number): void {
    const lights = this.roadNet.startGantryLights;
    if (countdownInt <= 0) {
      // Green GO lights!
      for (const m of lights) {
        m.emissive.setHex(0x22c55e);
        m.emissiveIntensity = 2.5;
      }
      return;
    }
    const litCount = Math.max(0, Math.min(4, 4 - countdownInt));
    lights.forEach((m, idx) => {
      m.emissive.setHex(0xef4444);
      m.emissiveIntensity = idx <= litCount ? 2.4 : 0.15;
    });
  }

  private syncPlayerMesh(elapsed: number): void {
    const s = this.playerPhysics.state;
    this.playerRig.root.position.set(s.x, s.y, s.z);
    this.playerRig.root.rotation.y = s.heading;
    this.playerRig.bodyGroup.rotation.z = s.bodyRoll;
    this.playerRig.bodyGroup.rotation.x = s.bodyPitch;
    this.playerRig.setBrakeLight(s.isBraking);
    this.playerRig.setNitroFlames(s.isNitroActive ? 1.0 : 0.0, elapsed);
    this.playerRig.updateBeacon(elapsed);

    for (const pivot of this.playerRig.frontSteerPivots) {
      pivot.rotation.y = s.steerAngle;
    }
    for (const wheel of this.playerRig.frontWheels) {
      wheel.rotation.x = s.wheelSpinRad;
    }
    for (const wheel of this.playerRig.rearWheels) {
      wheel.rotation.x = s.rearWheelSpinRad;
    }
  }

  private computeRacePosition(): number {
    if (this.mode !== 'race') return 1;
    let rank = 1;
    for (const ai of this.aiRacers) {
      if (ai.totalProgress > this.totalProgress) {
        rank++;
      }
    }
    return rank;
  }

  private buildFinishResult(): RaceFinishResult {
    const standings: RaceFinishResult['standings'] = [];

    standings.push({
      position: 0,
      name: 'You',
      plate: this.vehicleSpec.plate,
      vehicleName: this.vehicleSpec.name,
      totalTimeMs: Math.round(this.raceElapsedMs),
      isPlayer: true,
    });

    if (this.mode === 'race') {
      for (const ai of this.aiRacers) {
        // Estimate remaining finish time cleanly if AI hasn't crossed line yet
        let aiTime = ai.finishTimeMs;
        if (!ai.finished) {
          const remainingLaps = Math.max(0.01, TOTAL_RACE_LAPS - ai.totalProgress);
          const avgSpeedMs = Math.max(30, ai.speedMs || 42);
          aiTime = this.raceElapsedMs + ((remainingLaps * this.spline.totalLength) / avgSpeedMs) * 1000;
        }
        standings.push({
          position: 0,
          name: ai.spec.name,
          plate: ai.spec.plate,
          vehicleName: ai.vehicleSpec.name,
          totalTimeMs: Math.round(aiTime),
          isPlayer: false,
        });
      }
    }

    standings.sort((a, b) => a.totalTimeMs - b.totalTimeMs);
    standings.forEach((row, idx) => {
      row.position = idx + 1;
    });

    const playerRow = standings.find((r) => r.isPlayer)!;
    const bestLap = this.bestLapMs ?? Math.round(this.raceElapsedMs);
    const effectiveTotalMs =
      this.mode === 'timetrial' ? Math.round(bestLap) : Math.round(this.raceElapsedMs);
    if (this.mode === 'timetrial') {
      playerRow.totalTimeMs = effectiveTotalMs;
    }

    return {
      mode: this.mode,
      trackId: this.track.id,
      isTractorCup: this.isTractorCupActive(),
      vehicleId: this.vehicleSpec.id,
      vehicleName: this.vehicleSpec.name,
      position: playerRow.position,
      totalRacers: standings.length,
      totalTimeMs: effectiveTotalMs,
      bestLapMs: Math.round(bestLap),
      lapTimesMs: this.lapTimesMs.map((t) => Math.round(t)),
      standings,
    };
  }

  private tick = (dt: number, elapsed: number): void => {
    if (this.disposed) return;

    this.envProps.update(elapsed);
    this.roadNet.updateRadarFlash(dt);

    if (this.phase === 'title') {
      this.playerRig.updateBeacon(elapsed);
      if (this.garagePreviewActive) {
        this.cameraController.updateGarageTurntable(this.playerPhysics.state, dt);
      } else {
        this.cameraController.updateTitleShowcase(this.playerPhysics.state, dt);
      }
      this.weatherSystem.update(dt, elapsed, this.cameraController.camera.position);
      this.updateDynamicSunAndSky();
      this.renderScene();
      return;
    }

    if (this.phase === 'paused') {
      if (this.garagePreviewActive) {
        this.playerRig.updateBeacon(elapsed);
        this.cameraController.updateGarageTurntable(this.playerPhysics.state, dt);
        this.weatherSystem.update(dt, elapsed, this.cameraController.camera.position);
        this.updateDynamicSunAndSky();
      }
      this.renderScene();
      return;
    }

    if (this.phase === 'finished') {
      // Slow gentle victory camera orbit around player car
      this.cameraController.updateTitleShowcase(this.playerPhysics.state, dt * 0.75);
      this.particles.update(dt, this.cameraController.camera.quaternion);
      this.weatherSystem.update(dt, elapsed, this.cameraController.camera.position);
      this.updateDynamicSunAndSky();
      this.renderScene();
      return;
    }

    // Countdown Phase
    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const ceilVal = Math.max(0, Math.ceil(this.countdownTimer));
      if (ceilVal !== this.lastCountdownInt && ceilVal <= 3) {
        this.lastCountdownInt = ceilVal;
        this.updateStartGantryLights(ceilVal);
        this.audio.playCountdownBeep(ceilVal === 0);
      }

      // Allow revving engine, honking horn & flashing high beams on grid during countdown!
      this.updateDriverSignals(dt, false);
      const gridInput = this.inputManager.getVehicleInput(dt);
      const targetRev = gridInput.throttle > 0.1 ? 3800 + gridInput.throttle * 2600 : 1050;
      this.playerPhysics.state.rpm += (targetRev - this.playerPhysics.state.rpm) * Math.min(1, 10 * dt);
      this.audio.updateTelemetry(
        this.playerPhysics.state.rpm,
        this.vehicleSpec.physics.maxRpm,
        gridInput.throttle,
        0,
        false,
        true
      );

      if (this.countdownTimer <= 0) {
        this.phase = 'playing';
        this.updateStartGantryLights(0);
        this.syncBodyState();
        this.callbacks.onPhaseChanged(this.phase);
      }

      this.cameraController.updateDriving(this.playerPhysics.state, dt, this.vehicleSpec.physics);
      this.weatherSystem.update(dt, elapsed, this.cameraController.camera.position);
      this.updateDynamicSunAndSky();
      this.renderScene();

      this.telemetryAccum += dt;
      if (this.telemetryAccum >= 0.06) {
        this.telemetryAccum = 0;
        this.emitTelemetry();
      }
      return;
    }

    // --- Active Driving ('playing') ---
    this.raceElapsedMs += dt * 1000;
    const prevT = this.playerPhysics.state.roadT;

    const input = this.inputManager.getVehicleInput(dt);
    this.playerPhysics.step(input, dt, this.spline, this.weather, this.track.slipperyZoneRange);
    const pState = this.playerPhysics.state;

    // Horn (H), High-Beam Flash / Selektör (F), and yielding village tractors
    this.updateDriverSignals(dt, this.mode !== 'timetrial');

    // Wrapped forward progress along circuit
    const deltaT = RoadSpline.computeWrappedDelta(prevT, pState.roadT);
    this.totalProgress += deltaT;

    // D-240 Highway Electronic Speed Radar Trap (right after 'RADAR KONTROL' sign at t=0.465)
    this.radarCooldownSec = Math.max(0, this.radarCooldownSec - dt);
    const radarT = this.roadNet.radarTrapT;
    if (
      this.radarCooldownSec <= 0 &&
      deltaT > 0 &&
      deltaT < 0.08 &&
      prevT < radarT &&
      pState.roadT >= radarT
    ) {
      this.radarCooldownSec = 4.0;
      const speedKmh = Math.max(1, Math.round(pState.speedKmh));
      const limitKmh = 110;
      const isOverLimit = speedKmh > limitKmh;
      let prevBest = 0;
      try {
        prevBest = Number(window.localStorage.getItem(this.track.radarStorageKey) || '0') || 0;
      } catch {
        // ignore storage restrictions
      }
      const isNewRecord = speedKmh > prevBest;
      const bestSpeedKmh = Math.max(prevBest, speedKmh);
      if (isNewRecord) {
        try {
          window.localStorage.setItem(this.track.radarStorageKey, String(bestSpeedKmh));
        } catch {
          // ignore storage restrictions
        }
      }
      this.audio.playRadarShutter(isOverLimit);
      if (isOverLimit) {
        this.roadNet.triggerRadarFlash();
      }
      this.callbacks.onRadarTrap?.({
        speedKmh,
        limitKmh,
        isOverLimit,
        isNewRecord,
        bestSpeedKmh,
        highwayLabel: this.track.radarHighwayLabel,
      });
    }

    // Zone detection banner trigger
    const zone = getZoneForT(pState.roadT, this.track.zones);
    if (zone.id !== this.lastZoneId) {
      this.lastZoneId = zone.id;
      this.callbacks.onZoneChanged(zone.name, zone.subtitle);
    }

    // Landmark proximity toast trigger (Aslanapa businesses & MEB schools)
    for (const poi of this.envProps.landmarkPois) {
      const dist = Math.hypot(pState.x - poi.x, pState.z - poi.z);
      if (dist <= 44) {
        if (this.mode === 'freeroam') {
          const lastTriggered = this.landmarkCooldowns.get(poi.id) ?? -99999;
          if (this.raceElapsedMs - lastTriggered >= 16000) {
            this.landmarkCooldowns.set(poi.id, this.raceElapsedMs);
            this.callbacks.onLandmarkPassed?.(poi);
          }
        } else if (!this.visitedLandmarks.has(poi.id)) {
          this.visitedLandmarks.add(poi.id);
          this.callbacks.onLandmarkPassed?.(poi);
        }
      }
    }

    // Checkpoints & Lap Counting (Circuit Race & Time Trial)
    if (this.mode !== 'freeroam') {
      const cps = this.roadNet.checkpoints;
      if (this.nextCheckpointIdx < cps.length) {
        const targetCp = cps[this.nextCheckpointIdx];
        const distToCp = Math.hypot(pState.x - targetCp.position.x, pState.z - targetCp.position.z);
        if (distToCp < 18 || (deltaT > 0 && prevT < targetCp.t && pState.roadT >= targetCp.t)) {
          this.nextCheckpointIdx++;
          this.roadNet.highlightCheckpoint(this.nextCheckpointIdx);
          this.audio.playCheckpointChime(false);
        }
      }

      // Crossed Start/Finish line after hitting at least 75% of checkpoints
      if (prevT > 0.85 && pState.roadT < 0.15 && this.nextCheckpointIdx >= Math.floor(cps.length * 0.75)) {
        const lapTime = this.raceElapsedMs - this.lapStartMs;
        this.lapTimesMs.push(lapTime);
        if (this.bestLapMs === null || lapTime < this.bestLapMs) {
          this.lastSectorDeltaMs = this.bestLapMs === null ? 0 : lapTime - this.bestLapMs;
          this.bestLapMs = lapTime;
        } else {
          this.lastSectorDeltaMs = lapTime - this.bestLapMs;
        }

        this.lapStartMs = this.raceElapsedMs;
        this.nextCheckpointIdx = 0;
        this.roadNet.highlightCheckpoint(0);
        this.audio.playCheckpointChime(true);

        if (this.mode === 'race' && this.lap >= TOTAL_RACE_LAPS) {
          this.clearDriverSignals();
          this.finishResult = this.buildFinishResult();
          this.phase = 'finished';
          this.audio.updateTelemetry(950, 8000, 0, 0, false, false);
          this.syncBodyState();
          this.callbacks.onPhaseChanged(this.phase);
          this.emitTelemetry();
          this.renderScene();
          return;
        } else {
          this.lap++;
        }
      }
    }

    // Gear-shift exhaust burble for Tofaş Doğan SLX & Şahin
    if (pState.justShifted) {
      this.audio.playShiftBurble();
    }

    // Update AI Rivals & Rural NPC Tractor Traffic
    if (this.mode !== 'timetrial') {
      this.tractorTraffic.update(dt, elapsed, this.spline, this.particles, pState.x, pState.z);
    }

    const tractorCollidables = this.mode !== 'timetrial' ? this.tractorTraffic.getCollidables() : [];
    if (this.mode === 'race') {
      for (const ai of this.aiRacers) {
        ai.update(
          dt,
          this.spline,
          this.totalProgress,
          pState.x,
          pState.z,
          tractorCollidables,
          TOTAL_RACE_LAPS,
          this.raceElapsedMs,
          true,
          elapsed
        );
      }
    }

    // Resolve Vehicle-to-Vehicle & Rural Tractor Collisions
    if (this.mode === 'race' || tractorCollidables.length > 0) {
      const playerMass = this.vehicleSpec.physics.isDieselTractor ? 4.8 : 1.0;
      const collidables: CollidableCar[] = [
        {
          id: 'player',
          x: pState.x,
          z: pState.z,
          vx: pState.vx,
          vz: pState.vz,
          radius: this.vehicleSpec.physics.isDieselTractor ? 1.72 : 1.55,
          mass: playerMass,
        },
        ...(this.mode === 'race'
          ? this.aiRacers.map((ai) => ({
              id: ai.spec.id,
              x: ai.x,
              z: ai.z,
              vx: ai.vx,
              vz: ai.vz,
              radius: ai.vehicleSpec.physics.isDieselTractor ? 1.72 : 1.55,
              mass: ai.vehicleSpec.physics.isDieselTractor ? 4.8 : 1.0,
            }))
          : []),
        ...tractorCollidables,
      ];

      const events = resolveCarCollisions(collidables);
      pState.x = collidables[0].x;
      pState.z = collidables[0].z;
      pState.vx = collidables[0].vx;
      pState.vz = collidables[0].vz;

      if (this.mode === 'race') {
        for (let i = 0; i < this.aiRacers.length; i++) {
          const resolved = collidables[i + 1];
          this.aiRacers[i].applyCollisionResolution(
            resolved.x,
            resolved.z,
            resolved.vx,
            resolved.vz,
            this.spline
          );
        }
      }

      this.collisionSoundCooldown = Math.max(0, this.collisionSoundCooldown - dt);
      for (const ev of events) {
        if ((ev.aId === 'player' || ev.bId === 'player') && this.collisionSoundCooldown <= 0) {
          this.collisionSoundCooldown = 0.28;
          this.cameraController.addShake(Math.min(0.85, ev.impactSpeed / 22 + 0.2));
          this.audio.playCollisionThud(ev.impactSpeed);
        }
      }
    }

    // Particles: tire drift smoke + skid marks, off-road dust, diesel exhaust puffs, nitro trails
    this.particleAccum += dt;
    if (this.particleAccum >= 0.032) {
      this.particleAccum = 0;
      const fwdX = Math.sin(pState.heading);
      const fwdZ = Math.cos(pState.heading);
      const rightX = Math.cos(pState.heading);
      const rightZ = -Math.sin(pState.heading);
      const rearDist = this.vehicleSpec.physics.wheelBase * 0.5;
      const halfTrack = this.vehicleSpec.physics.trackWidth * 0.48;

      const rearLX = pState.x - fwdX * rearDist - rightX * halfTrack;
      const rearLZ = pState.z - fwdZ * rearDist - rightZ * halfTrack;
      const rearRX = pState.x - fwdX * rearDist + rightX * halfTrack;
      const rearRZ = pState.z - fwdZ * rearDist + rightZ * halfTrack;

      if (this.weather === 'snow') {
        if ((pState.isOffRoad && pState.speedKmh > 20) || pState.isDrifting || pState.speedKmh > 46) {
          this.particles.emit('snow_spray', rearLX, pState.y, rearLZ, -pState.vx * 0.14, 1.15, -pState.vz * 0.14);
          this.particles.emit('snow_spray', rearRX, pState.y, rearRZ, -pState.vx * 0.14, 1.15, -pState.vz * 0.14);
        }
        if (pState.isDrifting) {
          this.particles.addSkidMark(rearLX, pState.y, rearLZ, pState.heading);
          this.particles.addSkidMark(rearRX, pState.y, rearRZ, pState.heading);
        }
      } else if (this.weather === 'rain') {
        if (pState.speedKmh > 36 || pState.isDrifting) {
          this.particles.emit('rain_spray', rearLX, pState.y, rearLZ, -pState.vx * 0.15, 0.95, -pState.vz * 0.15);
          this.particles.emit('rain_spray', rearRX, pState.y, rearRZ, -pState.vx * 0.15, 0.95, -pState.vz * 0.15);
        }
        if (pState.isDrifting) {
          this.particles.addSkidMark(rearLX, pState.y, rearLZ, pState.heading);
          this.particles.addSkidMark(rearRX, pState.y, rearRZ, pState.heading);
        }
      } else if (pState.isOffRoad && pState.speedKmh > 25) {
        this.particles.emit('dust', rearLX, pState.y, rearLZ, -pState.vx * 0.12, 1.3, -pState.vz * 0.12);
        this.particles.emit('dust', rearRX, pState.y, rearRZ, -pState.vx * 0.12, 1.3, -pState.vz * 0.12);
      } else if (pState.isDrifting) {
        this.particles.emit('smoke', rearLX, pState.y, rearLZ, 0, 0.9, 0);
        this.particles.emit('smoke', rearRX, pState.y, rearRZ, 0, 0.9, 0);
        this.particles.addSkidMark(rearLX, pState.y, rearLZ, pState.heading);
        this.particles.addSkidMark(rearRX, pState.y, rearRZ, pState.heading);
      }

      // Dark diesel smoke puffs rising from Anadolu Traktör 43 vertical exhaust stack
      if (this.playerRig.exhaustStackLocalPos && (input.throttle > 0.15 || pState.isNitroActive)) {
        this.exhaustWorldPos.copy(this.playerRig.exhaustStackLocalPos);
        this.playerRig.root.localToWorld(this.exhaustWorldPos);
        this.particles.emit(
          'diesel',
          this.exhaustWorldPos.x,
          this.exhaustWorldPos.y,
          this.exhaustWorldPos.z,
          pState.vx * 0.2,
          pState.isNitroActive ? 3.8 : 2.4,
          pState.vz * 0.2
        );
      }

      if (pState.isNitroActive) {
        const exX = pState.x - fwdX * (rearDist + 0.9);
        const exZ = pState.z - fwdZ * (rearDist + 0.9);
        this.particles.emit('nitro', exX, pState.y + 0.35, exZ, -fwdX * 8, 0.3, -fwdZ * 8);
      }
    }

    // Camera & Sun shadow follow
    this.cameraController.updateDriving(pState, dt, this.vehicleSpec.physics);
    this.particles.update(dt, this.cameraController.camera.quaternion);
    this.weatherSystem.update(dt, elapsed, this.cameraController.camera.position);
    this.syncPlayerMesh(elapsed);

    // Update procedural audio smoothly
    this.audio.updateTelemetry(
      pState.rpm,
      this.vehicleSpec.physics.maxRpm,
      input.throttle,
      pState.isOffRoad ? 0 : pState.driftIntensity,
      pState.isNitroActive,
      true
    );

    this.updateDynamicSunAndSky();

    this.renderScene();

    // Push throttled telemetry snapshot (~16 Hz) to React HUD (zero 60 FPS setState thrashing!)
    this.telemetryAccum += dt;
    if (this.telemetryAccum >= 0.06) {
      this.telemetryAccum = 0;
      this.emitTelemetry();
    }
  };

  private updateDynamicSunAndSky(): void {
    const p = this.playerPhysics.state;

    // Keep shadow frustum tightly centered on the player's car for crisp shadows everywhere along the 5.5km track
    this.sunLight.position.set(
      p.x + this.activeSunOffset.x,
      p.y + this.activeSunOffset.y,
      p.z + this.activeSunOffset.z
    );
    this.sunLight.target.position.set(p.x, p.y, p.z);
    this.sunLight.target.updateMatrixWorld();

    // Update forward headlight SpotLight beam along car heading
    if (this.playerHeadlight.intensity > 0) {
      const fwdX = Math.sin(p.heading);
      const fwdZ = Math.cos(p.heading);
      const lampH = this.vehicleSpec.physics.isDieselTractor ? 1.35 : 0.88;
      this.playerHeadlight.position.set(p.x + fwdX * 1.9, p.y + lampH, p.z + fwdZ * 1.9);
      this.playerHeadlightTarget.position.set(p.x + fwdX * 36, p.y + 0.15, p.z + fwdZ * 36);
      this.playerHeadlightTarget.updateMatrixWorld();
    }

    this.sky.position.set(p.x, 0, p.z);
    this.starfield.group.position.set(p.x, 0, p.z);
  }

  private emitTelemetry(): void {
    const p = this.playerPhysics.state;
    const gps = worldToLatLon(p.x, p.z, this.track.originLat, this.track.originLon);
    const zone = getZoneForT(p.roadT, this.track.zones);

    const actors: MinimapActor[] = [
      {
        id: 'player',
        name: 'You',
        plate: this.vehicleSpec.plate,
        x: p.x,
        z: p.z,
        heading: p.heading,
        isPlayer: true,
        color: '#f59e0b',
        kind: 'player',
      },
    ];

    if (this.mode === 'race' || this.phase === 'title') {
      for (const ai of this.aiRacers) {
        actors.push({
          id: ai.spec.id,
          name: ai.spec.name,
          plate: ai.spec.plate,
          x: ai.x,
          z: ai.z,
          heading: ai.heading,
          isPlayer: false,
          color: ai.spec.primaryColor,
          kind: 'ai',
        });
      }
    }

    if (this.mode !== 'timetrial' && this.phase !== 'title') {
      actors.push(...this.tractorTraffic.getMinimapActors());
    }

    this.callbacks.onTelemetry({
      phase: this.phase,
      mode: this.mode,
      trackId: this.track.id,
      speedKmh: Math.round(p.speedKmh),
      rpm: Math.round(p.rpm),
      maxRpm: this.vehicleSpec.physics.maxRpm,
      gear: p.gear,
      nitro: Math.round(p.nitro),
      isNitroActive: p.isNitroActive,
      isDrifting: p.isDrifting,
      isOffRoad: p.isOffRoad,
      wrongWay: p.wrongWay,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      position: this.computeRacePosition(),
      totalRacers: this.mode === 'race' ? this.aiRacers.length + 1 : 1,
      lap: this.mode === 'race' ? Math.min(this.lap, TOTAL_RACE_LAPS) : this.lap,
      totalLaps: this.mode === 'race' ? TOTAL_RACE_LAPS : 0,
      currentLapMs: Math.max(0, Math.round(this.raceElapsedMs - this.lapStartMs)),
      bestLapMs: this.bestLapMs !== null ? Math.round(this.bestLapMs) : null,
      totalRaceMs: Math.round(this.raceElapsedMs),
      lastSectorDeltaMs: this.lastSectorDeltaMs !== null ? Math.round(this.lastSectorDeltaMs) : null,
      currentZone: zone,
      gpsLat: gps.lat,
      gpsLon: gps.lon,
      elevationM: worldYToElevationM(p.y, this.track.baseElevationM),
      cameraMode: this.cameraController.mode,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      isTractorCup: this.isTractorCupActive(),
      isSlipperyZone: p.isSlipperyZone,
      isHornActive: this.isHornActive,
      isHighBeamActive: this.isHighBeamActive,
      muted: this.audio.isMuted(),
      vehicleId: this.vehicleSpec.id,
      actors,
      finishResult: this.finishResult,
    });
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.cameraController.setAspect(w / Math.max(1, h));
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.bloomPass?.setSize(w, h);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.loop.stop();
  };

  private handleContextRestored = (): void => {
    this.loop.start();
  };

  public dispose(): void {
    this.disposed = true;
    this.loop.stop();
    this.inputManager.dispose();
    this.audio.dispose();

    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.terrain.dispose();
    this.roadNet.dispose();
    this.signs.dispose();
    this.envProps.dispose();
    this.particles.dispose();
    this.weatherSystem.dispose();
    this.satelliteManager.dispose();
    this.playerRig.dispose();
    for (const ai of this.aiRacers) ai.dispose();
    this.tractorTraffic.dispose();

    this.sky.geometry.dispose();
    (this.sky.material as THREE.Material).dispose();
    this.envSky.geometry.dispose();
    (this.envSky.material as THREE.Material).dispose();
    this.envNightDome.geometry.dispose();
    this.envNightDomeMat.dispose();
    this.starfield.dispose();
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    this.pmremGenerator.dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
