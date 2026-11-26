import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './App.css';

function App() {
  const mountRef = useRef(null);

  useEffect(() => {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 0, 5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    mountRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enablePan = false; 
    controls.minDistance = 2;   
    controls.maxDistance = 8;
    controls.autoRotate = false;

    const loader = new GLTFLoader();
    loader.load('/terminator.glb', (gltf) => {
      const model = gltf.scene;
      model.updateMatrixWorld(true);

      let allPoints = [];

      model.traverse((child) => {
        if (child.isMesh) {
          const posAttr = child.geometry.attributes.position;
          const step = 2; 
          for (let i = 0; i < posAttr.count; i += step) {
            const vec = new THREE.Vector3(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
            vec.applyMatrix4(child.matrixWorld);
            allPoints.push(vec.x, vec.y, vec.z);
          }
        }
      });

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
      const scale = 3.5 / maxDim;

      const mat = new THREE.PointsMaterial({
        color: 0x00ff44,
        size: 0.015,
        transparent: true,
        opacity: 0.8,            
        depthWrite: true,
        depthTest: true,
      });

      const particlesMesh = new THREE.Points(geom, mat);
      particlesMesh.scale.setScalar(scale);
      
      // === СТОИТ В ПРОФИЛЬ (НЕ ТРОГАЕМ) ===
      particlesMesh.rotation.y = -0.6; 
      particlesMesh.rotation.x = -0.1; 

      scene.add(particlesMesh);

      let animId;
      const clock = new THREE.Clock();

      const animate = () => {
        animId = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();

        // Пульсация
        const p = scale * (1 + Math.sin(t * 2) * 0.02);
        particlesMesh.scale.set(p, p, p);

        controls.update();
        renderer.render(scene, camera);
      };
      animate();

      return () => cancelAnimationFrame(animId);
    }, undefined, (err) => {
        console.error("ОШИБКА ЗАГРУЗКИ:", err);
    });

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', background: 'black', overflow: 'hidden' }}>
      
      <div ref={mountRef} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />

      {/* HUD ИНТЕРФЕЙС */}
      <div className="hud-overlay">
        
        {/* Верхняя панель (расширена) */}
        <div className="hud-top">
          <span className="blink">SYS.ONLINE</span>
          <span>T-800 // CPU: 99% // MEM: 64TB</span>
          <span className="blink">TARGET: ACQUIRED</span>
        </div>

        {/* Прицел в центре */}
        <div className="hud-crosshair">
          <div className="corner tl"></div>
          <div className="corner tr"></div>
          <div className="corner bl"></div>
          <div className="corner br"></div>
          <div className="scan-line"></div>
          {/* Новые линии прицела */}
          <div className="crosshair-line-h"></div>
          <div className="crosshair-line-v"></div>
        </div>

        {/* Нижняя панель (расширена) */}
        <div className="hud-bottom">
          <p>&gt; INITIATING SCAN...</p>
          <p>&gt; ANALYZING BIOMETRIC DATA...</p>
          <p>&gt; MATCH FOUND: MARCUS WRIGHT</p>
          <p>&gt; DIRECTIVE: EXTERMINATE</p>
          <p className="blink">&gt; SYSTEM OVERRIDE INITIATED_</p>
        </div>

        {/* Левая панель (расширена) */}
        <div className="hud-left">
          <div>ERR: 0x00</div>
          <div>MEM: 64TB</div>
          <div>SEC: 100%</div>
          <div>NET: CONNECTED</div>
          <div className="blink">UPLINK: ACTIVE</div>
          <div>LATENCY: 12ms</div>
        </div>

        {/* Правая панель (расширена) */}
        <div className="hud-right">
          <div>LAT: 34.05</div>
          <div>LON: -118.24</div>
          <div>SIG: STRONG</div>
          <div>PWR: 98.4%</div>
          <div className="blink">OVERRIDE: ON</div>
          <div>TEMP: 42°C</div>
        </div>

        {/* НОВЫЕ ИНЖЕНЕРНЫЕ БЛОКИ */}

        {/* Блок с процентами загрузки ЦП */}
        <div className="hud-progress-left">
          <div className="label">CPU LOAD</div>
          <div className="bar-bg"><div className="bar-fill" style={{ width: '87%' }}></div></div>
          <div className="percent">87%</div>
        </div>

        {/* Блок с процентами загрузки памяти */}
        <div className="hud-progress-right">
          <div className="label">RAM USAGE</div>
          <div className="bar-bg"><div className="bar-fill" style={{ width: '64%' }}></div></div>
          <div className="percent">64%</div>
        </div>

        {/* Бегущие цифры внизу экрана */}
        <div className="hud-matrix-text">
          <div>01001000 01100101 01101100 01101100 01101111 00100000 01001101 01100001 01110010 01100011 01110101 01110011</div>
          <div className="blink">SCANNING_DNA_SEQUENCE... [OK]</div>
        </div>

      </div>
    </div>
  );
}

export default App;