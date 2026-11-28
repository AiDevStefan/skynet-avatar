import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './App.css';

function ModelViewer({ modelPath, isRotating, onAssemblyComplete }) {
  const mountRef = useRef(null);
  const isRotatingRef = useRef(isRotating);
  const hasAssembledRef = useRef(false); // Флаг, чтобы сборка сработала только 1 раз

  useEffect(() => {
    isRotatingRef.current = isRotating;
  }, [isRotating]);

  useEffect(() => {
    if (!mountRef.current) return;
    hasAssembledRef.current = false;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 0, 5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    
    mountRef.current.innerHTML = '';
    mountRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enablePan = false; 
    controls.minDistance = 2;   
    controls.maxDistance = 8;
    controls.autoRotate = false;

    let currentMesh = null;
    let animId = null;
    const clock = new THREE.Clock();
    const loader = new GLTFLoader();

    loader.load(modelPath, (gltf) => {
      const model = gltf.scene;
      model.updateMatrixWorld(true);

      let allPoints = [];
      model.traverse((child) => {
        if (child.isMesh) {
          const posAttr = child.geometry.attributes.position;
          const step = 1; 
          for (let i = 0; i < posAttr.count; i += step) {
            const vec = new THREE.Vector3(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
            vec.applyMatrix4(child.matrixWorld);
            allPoints.push(vec.x, vec.y, vec.z);
          }
        }
      });

      if (allPoints.length === 0) return;

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.Float32BufferAttribute(allPoints, 3));
      
      geom.computeBoundingBox();
      const box = geom.boundingBox;
      const center = new THREE.Vector3();
      box.getCenter(center);
      geom.translate(-center.x, -center.y, -center.z);
      
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z);
      const scale = 2.5 / maxDim;

      const mat = new THREE.PointsMaterial({
        color: 0x00ff44,
        size: 0.004,           
        transparent: true,
        opacity: 0.8,            
        depthWrite: true,
        depthTest: true,
      });

      currentMesh = new THREE.Points(geom, mat);
      currentMesh.scale.setScalar(scale);
      currentMesh.rotation.y = -0.6; 
      currentMesh.rotation.x = -0.1; 

      currentMesh.userData.scaleValue = scale;

      const originalPositions = geom.attributes.position.array.slice();
      const positions = geom.attributes.position.array;

      // Разбрасываем для эффекта сборки
      for (let i = 0; i < positions.length; i += 3) {
        positions[i] = originalPositions[i] + (Math.random() - 0.5) * 2;
        positions[i+1] = originalPositions[i+1] + (Math.random() - 0.5) * 2;
        positions[i+2] = originalPositions[i+2] + (Math.random() - 0.5) * 2;
      }
      geom.attributes.position.needsUpdate = true;

      scene.add(currentMesh);

      let isAssembling = true;
      let assemblyTimer = 0;

      const animate = () => {
        animId = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();

        if (isRotatingRef.current && currentMesh && !isAssembling) {
          currentMesh.rotation.y += 0.01; 
        }

        if (currentMesh) {
          const p = currentMesh.userData.scaleValue * (1 + Math.sin(t * 2) * 0.02);
          currentMesh.scale.set(p, p, p);

          if (!isAssembling && Math.random() > 0.95) {
            currentMesh.position.x = (Math.random() - 0.5) * 0.04;
            currentMesh.position.y = (Math.random() - 0.5) * 0.04;
          } else {
            currentMesh.position.x *= 0.9;
            currentMesh.position.y *= 0.9;
          }

          const positions = geom.attributes.position.array;

          if (isAssembling) {
            assemblyTimer += 0.016;

            for (let i = 0; i < positions.length; i += 3) {
              positions[i] += (originalPositions[i] - positions[i]) * 0.05;
              positions[i+1] += (originalPositions[i+1] - positions[i+1]) * 0.05;
              positions[i+2] += (originalPositions[i+2] - positions[i+2]) * 0.05;
            }
            geom.attributes.position.needsUpdate = true;

            if (assemblyTimer > 1.5) {
              isAssembling = false;
              for (let i = 0; i < positions.length; i++) {
                positions[i] = originalPositions[i];
              }
              geom.attributes.position.needsUpdate = true;
              
              mat.size = 0.006;
              mat.opacity = 1;
              
              // Вызываем коллбэк только 1 раз
              if (onAssemblyComplete && !hasAssembledRef.current) {
                hasAssembledRef.current = true;
                onAssemblyComplete();
              }
            }
          }
        }

        controls.update();
        renderer.render(scene, camera);
      };
      animate();
    }, undefined, (err) => {
        console.error("ОШИБКА ЗАГРУЗКИ МОДЕЛИ:", modelPath, err);
    });

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animId) cancelAnimationFrame(animId);
      if (currentMesh) {
        scene.remove(currentMesh);
        currentMesh.geometry.dispose();
        currentMesh.material.dispose();
      }
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [modelPath]);

  return <div ref={mountRef} style={{ width: '100%', height: '100%' }} />;
}

function App() {
  const [isRotating, setIsRotating] = useState(false);
  const [modelIndex, setModelIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isGlitching, setIsGlitching] = useState(false);
  const [showProgressBar, setShowProgressBar] = useState(false);

  const models = [
    '/terminator.glb', 
    '/alien.glb', 
    '/hum.glb',
    '/robo.glb',
    '/not.glb',
    '/ghost.glb'
  ]; 

  const handleNextModel = () => {
    if (isLoading) return; 
    
    setIsLoading(true);
    setIsGlitching(true);
    setShowProgressBar(true);

    setTimeout(() => {
      setModelIndex((prev) => (prev + 1) % models.length);
      setIsLoading(false);
      setTimeout(() => setIsGlitching(false), 500);
    }, 300);
  };

  const handleAssemblyComplete = () => {
    setShowProgressBar(false);
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', background: 'black', overflow: 'hidden' }}>
      
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
        <ModelViewer 
          modelPath={models[modelIndex]} 
          isRotating={isRotating} 
          onAssemblyComplete={handleAssemblyComplete}
        />
      </div>

      <div className={`hud-overlay ${isGlitching ? 'glitch-effect' : ''}`}>
        
        <div className="hud-top">
          <span className="blink">SYS.ONLINE</span>
          <span>T-800 // CPU: 99% // MEM: 64TB</span>
          <span className="blink">TARGET: ACQUIRED</span>
        </div>

        <div className="hud-crosshair">
          <div className="corner tl"></div>
          <div className="corner tr"></div>
          <div className="corner bl"></div>
          <div className="corner br"></div>
          <div className="scan-line"></div>
          <div className="crosshair-line-h"></div>
          <div className="crosshair-line-v"></div>
        </div>

        <div className="hud-bottom">
          <p>&gt; INITIATING SCAN...</p>
          <p>&gt; ANALYZING BIOMETRIC DATA...</p>
          <p>&gt; MATCH FOUND: MARCUS WRIGHT</p>
          <p>&gt; DIRECTIVE: EXTERMINATE</p>
          <p className="blink">&gt; SYSTEM OVERRIDE INITIATED_</p>
        </div>

        <div className="hud-left">
          <div>ERR: 0x00</div>
          <div>MEM: 64TB</div>
          <div>SEC: 100%</div>
          <div>NET: CONNECTED</div>
          <div className="blink">UPLINK: ACTIVE</div>
          <div>LATENCY: 12ms</div>
        </div>

        <div className="hud-right">
          <div>LAT: 34.05</div>
          <div>LON: -118.24</div>
          <div>SIG: STRONG</div>
          <div>PWR: 98.4%</div>
          <div className="blink">OVERRIDE: ON</div>
          <div>TEMP: 42°C</div>
        </div>

        <div className="hud-progress-left">
          <div className="label">CPU LOAD</div>
          <div className="bar-bg"><div className="bar-fill" style={{ width: '87%' }}></div></div>
          <div className="percent">87%</div>
        </div>

        <div className="hud-progress-right">
          <div className="label">RAM USAGE</div>
          <div className="bar-bg"><div className="bar-fill" style={{ width: '64%' }}></div></div>
          <div className="percent">64%</div>
        </div>

        <div className="hud-matrix-text">
          <div>01001000 01100101 01101100 01101100 01101111 00100000 01001101 01100001 01110010 01100011 01110101 01110011</div>
          <div className="blink">SCANNING_DNA_SEQUENCE... [OK]</div>
        </div>

        {showProgressBar && (
          <div className="hud-load-progress">
            <div className="load-label blink">ASSEMBLING...</div>
            <div className="load-bar-bg">
              <div className="load-bar-fill" style={{ width: '100%', animation: 'loadPulse 0.5s infinite alternate' }}></div>
            </div>
          </div>
        )}

        <div className="hud-controls">
          <button 
            className={`hud-btn ${isRotating ? 'active' : ''}`}
            onClick={() => setIsRotating(!isRotating)}
          >
            {isRotating ? '[ STOP ROTATION ]' : '[ START ROTATION ]'}
          </button>

          <button 
            className="hud-btn next-model-btn"
            onClick={handleNextModel}
            disabled={isLoading}
            style={{ opacity: isLoading ? 0.5 : 1 }}
          >
            {isLoading ? '[ LOADING... ]' : '[ NEXT MODEL ]'}
          </button>
        </div>

      </div>
    </div>
  );
}

export default App;