/**
 * JHUMUR HUT - VIRTUAL TRY-ON ENGINE
 * WebXR Lipstick/Shade Preview using MediaPipe Face Mesh + WebGL Shaders
 * Works on iOS Safari, Chrome Android, WebView, PWA
 */
(function() {
  'use strict';

  // ============================================================
  // CONFIGURATION
  // ============================================================
  const CONFIG = {
    // MediaPipe Face Mesh settings
    faceMesh: {
      maxFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.7
    },
    // Lipstick shader uniforms
    lipstick: {
      defaultColor: [0.8, 0.2, 0.3, 1.0], // RGBA
      defaultOpacity: 0.85,
      glossiness: 0.3,
      metallicFactor: 0.1
    },
    // Supported products
    supportedCategories: ['Makeup'],
    supportedTypes: ['Lipstick', 'Lip Tint', 'Lip Gloss', 'Lip Liner']
  };

  // ============================================================
  // STATE
  // ============================================================
  const state = {
    // MediaPipe
    faceMesh: null,
    camera: null,
    canvas: null,
    ctx: null,
    video: null,
    landmarks: null,

    // WebGL
    gl: null,
    shaderProgram: null,
    buffers: {},

    // UI
    isActive: false,
    currentProduct: null,
    currentShade: null,
    availableShades: [],
    isSupported: false,
    isLoading: false,

    // Shades for products
    productShades: new Map(),

    // Callbacks
    onShadeChange: null,
    onAddToBag: null
  };

  // ============================================================
  // LIPSTICK SHADE DATABASE
  // ============================================================
  const SHADE_LIBRARY = {
    // Format: productId -> [shade objects]
    // Each shade: { id, name, color: [r,g,b,a], finish: 'matte|satin|gloss|metallic', hex }
    6: [ // Rom&nd Juicy Lasting Lip Tint
      { id: 'figfig', name: 'Figfig', color: [0.85, 0.35, 0.45, 1.0], finish: 'gloss', hex: '#D95A73' },
      { id: 'peach', name: 'Peach', color: [0.95, 0.55, 0.45, 1.0], finish: 'gloss', hex: '#F28C73' },
      { id: 'rose', name: 'Rose', color: [0.88, 0.30, 0.50, 1.0], finish: 'gloss', hex: '#E14D80' },
      { id: 'coral', name: 'Coral', color: [0.95, 0.50, 0.40, 1.0], finish: 'gloss', hex: '#F28066' },
      { id: 'red', name: 'Red', color: [0.85, 0.15, 0.25, 1.0], finish: 'gloss', hex: '#D92640' }
    ],
    7: [ // Maybelline Mascara - not applicable for lip try-on
    ],
    8: [ // MAC Matte Lipstick - Velvet Teddy
      { id: 'velvet-teddy', name: 'Velvet Teddy', color: [0.72, 0.55, 0.50, 1.0], finish: 'matte', hex: '#B88C80' },
      { id: 'ruby-woo', name: 'Ruby Woo', color: [0.75, 0.12, 0.22, 1.0], finish: 'matte', hex: '#C01F38' },
      { id: 'chili', name: 'Chili', color: [0.78, 0.35, 0.25, 1.0], finish: 'matte', hex: '#C75940' },
      { id: 'russian-red', name: 'Russian Red', color: [0.72, 0.18, 0.22, 1.0], finish: 'matte', hex: '#B82E38' },
      { id: 'mehr', name: 'Mehr', color: [0.70, 0.45, 0.48, 1.0], finish: 'matte', hex: '#B3737B' }
    ]
  };

  // ============================================================
  // WEBGL SHADERS
  // ============================================================
  const VERTEX_SHADER_SOURCE = `
    attribute vec2 a_position;
    attribute vec2 a_texCoord;
    varying vec2 v_texCoord;
    void main() {
      gl_Position = vec4(a_position, 0.0, 1.0);
      v_texCoord = a_texCoord;
    }
  `;

  const FRAGMENT_SHADER_SOURCE = `
    precision highp float;

    varying vec2 v_texCoord;
    uniform sampler2D u_videoTexture;
    uniform sampler2D u_lipMask;
    uniform vec4 u_lipColor;
    uniform float u_opacity;
    uniform float u_glossiness;
    uniform float u_metallic;
    uniform int u_finish; // 0=matte, 1=satin, 2=gloss, 3=metallic

    void main() {
      vec4 videoColor = texture2D(u_videoTexture, v_texCoord);
      float lipMask = texture2D(u_lipMask, v_texCoord).r;

      if (lipMask < 0.1) {
        gl_FragColor = videoColor;
        return;
      }

      vec3 lipColor = u_lipColor.rgb;
      float alpha = lipMask * u_opacity;

      // Finish-specific shading
      vec3 finalColor = lipColor;

      if (u_finish == 1) { // satin
        finalColor = mix(videoColor.rgb, lipColor, alpha * 0.8);
      } else if (u_finish == 2) { // gloss
        // Add highlight
        float highlight = smoothstep(0.7, 1.0, v_texCoord.y) * 0.3 * u_glossiness;
        finalColor = mix(videoColor.rgb, lipColor + vec3(highlight), alpha);
      } else if (u_finish == 3) { // metallic
        float metallic = sin(v_texCoord.x * 20.0 + u_time * 2.0) * 0.1 * u_metallic;
        finalColor = mix(videoColor.rgb, lipColor + vec3(metallic), alpha);
      } else { // matte (0)
        finalColor = mix(videoColor.rgb, lipColor, alpha);
      }

      gl_FragColor = vec4(finalColor, videoColor.a);
    }
  `;

  // ============================================================
  // UTILITY FUNCTIONS
  // ============================================================
  function hexToRgba(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? [
      parseInt(result[1], 16) / 255,
      parseInt(result[2], 16) / 255,
      parseInt(result[3], 16) / 255,
      1.0
    ] : [0.8, 0.2, 0.3, 1.0];
  }

  function rgbaToHex(rgba) {
    const r = Math.round(rgba[0] * 255);
    const g = Math.round(rgba[1] * 255);
    const b = Math.round(rgba[2] * 255);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  // ============================================================
  // MEDIAPIPE FACE MESH INITIALIZATION
  // ============================================================
  async function initFaceMesh() {
    if (typeof FaceMesh === 'undefined') {
      // Load MediaPipe Face Mesh dynamically
      await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/face_mesh.min.js');
    }

    state.faceMesh = new FaceMesh({
      locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4.1633559619/${file}`;
      }
    });

    state.faceMesh.setOptions({
      maxNumFaces: CONFIG.faceMesh.maxFaces,
      refineLandmarks: CONFIG.faceMesh.refineLandmarks,
      minDetectionConfidence: CONFIG.faceMesh.minDetectionConfidence,
      minTrackingConfidence: CONFIG.faceMesh.minTrackingConfidence
    });

    state.faceMesh.onResults(onFaceMeshResults);

    console.log('[VirtualTryOn] FaceMesh initialized');
  }

  function onFaceMeshResults(results) {
    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
      state.landmarks = results.multiFaceLandmarks[0];
      renderLipMask();
    } else {
      state.landmarks = null;
      clearLipMask();
    }
  }

  // ============================================================
  // LIP MASK GENERATION
  // ============================================================
  const LIP_INDICES = [
    // Outer lips (upper + lower)
    61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 308,
    // Inner lips
    78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191
  ];

  function renderLipMask() {
    if (!state.landmarks || !state.canvas || !state.ctx) return;

    const ctx = state.ctx;
    const canvas = state.canvas;
    const video = state.video;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!state.landmarks) return;

    // Draw lip polygon
    ctx.beginPath();
    ctx.fillStyle = 'white';

    const lips = LIP_INDICES.map(i => state.landmarks[i]);

    ctx.moveTo(lips[0].x * canvas.width, lips[0].y * canvas.height);
    for (let i = 1; i < lips.length; i++) {
      ctx.lineTo(lips[i].x * canvas.width, lips[i].y * canvas.height);
    }
    ctx.closePath();
    ctx.fill();

    // Update WebGL texture
    if (state.gl && state.lipMaskTexture) {
      state.gl.bindTexture(state.gl.TEXTURE_2D, state.lipMaskTexture);
      state.gl.texImage2D(state.gl.TEXTURE_2D, 0, state.gl.RGBA, state.gl.RGBA, state.gl.UNSIGNED_BYTE, canvas);
    }
  }

  function clearLipMask() {
    if (state.ctx && state.canvas) {
      state.ctx.clearRect(0, 0, state.canvas.width, state.canvas.height);
    }
  }

  // ============================================================
  // WEBGL INITIALIZATION
  // ============================================================
  function initWebGL(canvas) {
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      console.warn('[VirtualTryOn] WebGL not supported');
      return false;
    }

    state.gl = gl;

    // Compile shaders
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE.replace('u_time', '0.0'));

    if (!vs || !fs) return false;

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('[VirtualTryOn] Shader link error:', gl.getProgramInfoLog(program));
      return false;
    }

    state.shaderProgram = program;

    // Get attribute/uniform locations
    state.attribs = {
      position: gl.getAttribLocation(program, 'a_position'),
      texCoord: gl.getAttribLocation(program, 'a_texCoord')
    };

    state.uniforms = {
      videoTexture: gl.getUniformLocation(program, 'u_videoTexture'),
      lipMask: gl.getUniformLocation(program, 'u_lipMask'),
      lipColor: gl.getUniformLocation(program, 'u_lipColor'),
      opacity: gl.getUniformLocation(program, 'u_opacity'),
      glossiness: gl.getUniformLocation(program, 'u_glossiness'),
      metallic: gl.getUniformLocation(program, 'u_metallic'),
      finish: gl.getUniformLocation(program, 'u_finish')
    };

    // Create buffers
    const positions = new Float32Array([
      -1, -1,  1, -1,  -1, 1,
      -1, 1,   1, -1,   1, 1
    ]);
    const texCoords = new Float32Array([
      0, 1,  1, 1,  0, 0,
      0, 0,   1, 1,   1, 0
    ]);

    state.buffers.position = createBuffer(gl, positions);
    state.buffers.texCoord = createBuffer(gl, texCoords);

    // Create textures
    state.videoTexture = gl.createTexture();
    state.lipMaskTexture = gl.createTexture();

    [state.videoTexture, state.lipMaskTexture].forEach(tex => {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    });

    return true;
  }

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('[VirtualTryOn] Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function createBuffer(gl, data) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return buffer;
  }

  // ============================================================
  // RENDER LOOP
  // ============================================================
  let lastFrameTime = 0;

  function renderFrame(time) {
    if (!state.isActive || !state.gl || !state.video) return;

    const gl = state.gl;
    const video = state.video;

    // Update video texture
    gl.bindTexture(gl.TEXTURE_2D, state.videoTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);

    // Clear
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Use shader
    gl.useProgram(state.shaderProgram);

    // Bind attributes
    gl.bindBuffer(gl.ARRAY_BUFFER, state.buffers.position);
    gl.enableVertexAttribArray(state.attribs.position);
    gl.vertexAttribPointer(state.attribs.position, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, state.buffers.texCoord);
    gl.enableVertexAttribArray(state.attribs.texCoord);
    gl.vertexAttribPointer(state.attribs.texCoord, 2, gl.FLOAT, false, 0, 0);

    // Bind textures
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, state.videoTexture);
    gl.uniform1i(state.uniforms.videoTexture, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, state.lipMaskTexture);
    gl.uniform1i(state.uniforms.lipMask, 1);

    // Set uniforms
    const color = state.currentShade?.color || CONFIG.lipstick.defaultColor;
    gl.uniform4fv(state.uniforms.lipColor, color);
    gl.uniform1f(state.uniforms.opacity, state.currentShade?.opacity || CONFIG.lipstick.defaultOpacity);
    gl.uniform1f(state.uniforms.glossiness, CONFIG.lipstick.glossiness);
    gl.uniform1f(state.uniforms.metallic, CONFIG.lipstick.metallicFactor);

    const finishMap = { 'matte': 0, 'satin': 1, 'gloss': 2, 'metallic': 3 };
    gl.uniform1i(state.uniforms.finish, finishMap[state.currentShade?.finish] || 0);

    // Draw
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    requestAnimationFrame(renderFrame);
  }

  // ============================================================
  // CAMERA HANDLING
  // ============================================================
  async function startCamera(videoElement, facingMode = 'user') {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      videoElement.srcObject = stream;
      await videoElement.play();

      return stream;
    } catch (error) {
      console.error('[VirtualTryOn] Camera access denied:', error);
      throw error;
    }
  }

  function stopCamera() {
    if (state.video?.srcObject) {
      const tracks = state.video.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      state.video.srcObject = null;
    }
  }

  // ============================================================
  // SHADE MANAGEMENT
  // ============================================================
  function loadProductShades(productId) {
    const shades = SHADE_LIBRARY[productId] || [];
    state.availableShades = shades.map(s => ({
      ...s,
      color: s.color,
      finish: s.finish
    }));
    state.productShades.set(productId, state.availableShades);
    return state.availableShades;
  }

  function setShade(shade) {
    state.currentShade = shade;
    if (state.onShadeChange) {
      state.onShadeChange(shade);
    }
  }

  function getAvailableShades(productId) {
    if (!state.productShades.has(productId)) {
      loadProductShades(productId);
    }
    return state.productShades.get(productId) || [];
  }

  // ============================================================
  // UI CREATION
  // ============================================================
  function createTryOnUI(container, product) {
    state.currentProduct = product;
    loadProductShades(product.id);

    const shades = state.availableShades;

    const ui = document.createElement('div');
    ui.className = 'virtual-tryon-container';
    ui.innerHTML = `
      <div class="tryon-header">
        <h3 class="font-serif text-title-lg font-bold text-pinkshade-950 dark:text-pinkshade-200">Virtual Try-On</h3>
        <button class="tryon-close" aria-label="Close try-on"><i class="fa-solid fa-xmark"></i></button>
      </div>

      <div class="tryon-main">
        <div class="tryon-camera-container">
          <video id="tryonVideo" class="tryon-video" autoplay muted playsinline></video>
          <canvas id="tryonCanvas" class="tryon-canvas" aria-hidden="true"></canvas>
          <canvas id="tryonGL" class="tryon-gl" aria-hidden="true"></canvas>

          <div class="tryon-shade-picker" id="shadePicker">
            <label class="text-caption font-semibold text-slate-700 dark:text-slate-300 mb-2">Choose Shade</label>
            <div class="shade-swatch-container" id="shadeSwatches"></div>
          </div>

          <div class="tryon-controls">
            <button id="tryonSwitchCamera" class="btn-magnetic bg-white/80 dark:bg-gray-900/80 border border-pinkshade-200 dark:border-pinkshade-800 p-3 rounded-full hover:bg-pinkshade-50 dark:hover:bg-gray-800 transition-colors" aria-label="Switch camera">
              <i class="fa-solid fa-camera-rotate text-pinkshade-700 dark:text-pinkshade-300"></i>
            </button>
            <button id="tryonCapture" class="btn-magnetic bg-gradient-to-r from-pinkshade-700 to-pinkshade-950 text-white font-bold p-3 rounded-full shadow-luxury hover:shadow-glow-rose transition-all" aria-label="Capture photo">
              <i class="fa-solid fa-camera text-sm"></i>
            </button>
          </div>
        </div>

        <div class="tryon-actions">
          <button id="tryonAddToBag" class="btn-magnetic bg-gradient-to-r from-pinkshade-700 to-pinkshade-950 text-white font-bold py-3.5 px-8 rounded-xl shadow-luxury hover:shadow-glow-rose transition-all duration-300 flex items-center justify-center gap-2 w-full sm:w-auto">
            <span>Add to Bag</span>
            <i class="fa-solid fa-bag-shopping text-sm"></i>
          </button>
          <button id="tryonShare" class="bg-white/80 dark:bg-gray-900/80 border border-pinkshade-200 dark:border-pinkshade-800 text-pinkshade-800 dark:text-pinkshade-200 font-bold py-3.5 px-8 rounded-xl hover:bg-pinkshade-50 dark:hover:bg-gray-800 transition-colors flex items-center justify-center gap-2 w-full sm:w-auto">
            <i class="fa-solid fa-share text-sm"></i>
            <span>Share Look</span>
          </button>
        </div>
      </div>
    `;

    container.innerHTML = '';
    container.appendChild(ui);

    // Initialize components
    initTryOnComponents(product);

    return ui;
  }

  function initTryOnComponents(product) {
    const video = document.getElementById('tryonVideo');
    const canvas = document.getElementById('tryonCanvas');
    const glCanvas = document.getElementById('tryonGL');
    const shadeContainer = document.getElementById('shadeSwatches');

    if (!video || !canvas || !glCanvas) {
      console.error('[VirtualTryOn] Required elements not found');
      return;
    }

    state.video = video;
    state.canvas = canvas;
    state.glCanvas = glCanvas;

    // Setup canvas sizes
    function resizeCanvases() {
      const rect = video.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
      glCanvas.width = rect.width;
      glCanvas.height = rect.height;
    }

    // Initialize WebGL
    if (!initWebGL(glCanvas)) {
      console.warn('[VirtualTryOn] WebGL init failed, falling back to 2D canvas');
      glCanvas.style.display = 'none';
    }

    // Render shade swatches
    renderShadeSwatches();

    // Start camera
    startCamera(video).then(stream => {
      state.isActive = true;
      state.isSupported = true;
      resizeCanvases();
      requestAnimationFrame(renderFrame);

      // Initialize FaceMesh
      initFaceMesh().then(() => {
        state.faceMesh.send({ image: video });
      });
    }).catch(error => {
      showError('Camera access required for Virtual Try-On');
    });

    // Event listeners
    setupEventListeners();

    window.addEventListener('resize', resizeCanvases);
  }

  function renderShadeSwatches() {
    const container = document.getElementById('shadeSwatches');
    if (!container) return;

    const shades = state.availableShades;
    if (!shades.length) {
      container.innerHTML = '<p class="text-caption text-slate-500 dark:text-slate-400">No shades available for try-on</p>';
      return;
    }

    container.innerHTML = shades.map((shade, idx) => `
      <button class="shade-swatch ${idx === 0 ? 'active' : ''}"
              data-shade-id="${shade.id}"
              style="--shade-color: ${shade.hex}"
              aria-label="${shade.name}"
              title="${shade.name} (${shade.finish})">
        <span class="shade-color" style="background: ${shade.hex}"></span>
        <span class="shade-name">${shade.name}</span>
        <span class="shade-finish">${shade.finish}</span>
      </button>
    `).join('');

    // Add click handlers
    container.querySelectorAll('.shade-swatch').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.shade-swatch').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const shadeId = btn.dataset.shadeId;
        const shade = state.availableShades.find(s => s.id === shadeId);
        if (shade) setShade(shade);
      });
    });

    // Set first shade as active
    if (state.availableShades.length > 0) {
      setShade(state.availableShades[0]);
    }
  }

  function setupEventListeners() {
    // Close button
    const closeBtn = document.querySelector('.tryon-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeTryOn);
    }

    // Switch camera
    const switchBtn = document.getElementById('tryonSwitchCamera');
    if (switchBtn) {
      switchBtn.addEventListener('click', switchCamera);
    }

    // Capture photo
    const captureBtn = document.getElementById('tryonCapture');
    if (captureBtn) {
      captureBtn.addEventListener('click', capturePhoto);
    }

    // Add to bag
    const addToBagBtn = document.getElementById('tryonAddToBag');
    if (addToBagBtn) {
      addToBagBtn.addEventListener('click', () => {
        if (state.onAddToBag && state.currentProduct && state.currentShade) {
          state.onAddToBag(state.currentProduct.id, state.currentShade);
        }
      });
    }

    // Share
    const shareBtn = document.getElementById('tryonShare');
    if (shareBtn) {
      shareBtn.addEventListener('click', shareLook);
    }
  }

  async function switchCamera() {
    if (!state.video?.srcObject) return;

    const currentFacing = state.videoStream?.getVideoTracks()[0]?.getSettings()?.facingMode || 'user';
    const newFacing = currentFacing === 'user' ? 'environment' : 'user';

    stopCamera();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: newFacingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });

      state.video.srcObject = stream;
      await state.video.play();
      state.videoStream = stream;

      if (state.faceMesh) {
        state.faceMesh.send({ image: state.video });
      }
    } catch (error) {
      console.error('[VirtualTryOn] Camera switch failed:', error);
    }
  }

  function capturePhoto() {
    if (!state.video || !state.glCanvas) return;

    const canvas = document.createElement('canvas');
    canvas.width = state.glCanvas.width;
    canvas.height = state.glCanvas.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(state.glCanvas, 0, 0);

    // Convert to blob and download/share
    canvas.toBlob(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jhumur-tryon-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(url);

      if (window.haptic) window.haptic('success');
    }, 'image/png');
  }

  function shareLook() {
    if (!state.glCanvas) return;

    state.glCanvas.toBlob(async blob => {
      const file = new File([blob], `jhumur-tryon-${Date.now()}.png`, { type: 'image/png' });

      if (navigator.share && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: 'My Jhumur Hut Look',
            text: `Trying on ${state.currentShade?.name} from ${state.currentProduct?.name}!`,
            files: [file]
          });
        } catch (err) {
          console.log('Share cancelled');
        }
      } else {
        navigator.clipboard.writeText(window.location.href);
        alert('Look link copied to clipboard! 📋');
      }
    }, 'image/png');
  }

  function showError(message) {
    const container = document.querySelector('.virtual-tryon-container');
    if (container) {
      container.innerHTML = `
        <div class="text-center py-12 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-2xl">
          <i class="fa-solid fa-circle-exclamation text-4xl text-rose-500 mb-4"></i>
          <h3 class="font-serif text-title-lg font-bold text-rose-800 dark:text-rose-200 mb-2">Camera Required</h3>
          <p class="text-body-md text-slate-600 dark:text-slate-400 mb-6 max-w-md mx-auto">${message}</p>
          <button onclick="this.closest('.virtual-tryon-container').remove()" class="bg-white/80 dark:bg-gray-900/80 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold py-3 px-6 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors">Close</button>
        </div>
      `;
    }
  }

  function closeTryOn() {
    state.isActive = false;
    stopCamera();

    const container = document.querySelector('.virtual-tryon-container');
    if (container) {
      container.remove();
    }
  }

  // ============================================================
  // HELPER: LOAD SCRIPT
  // ============================================================
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  // ============================================================
  // PUBLIC API
  // ============================================================
  window.VirtualTryOn = {
    init: (container, product) => createTryOnUI(container, product),
    createTryOnUI,
    loadProductShades,
    getAvailableShades,
    setShade,
    setCallbacks: (callbacks) => {
      Object.assign(state, callbacks);
    },
    close: closeTryOn,
    isSupported: () => {
      // Check for WebGL2, camera, MediaPipe support
      const hasWebGL2 = !!document.createElement('canvas').getContext('webgl2');
      const hasCamera = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
      const hasWebAssembly = typeof WebAssembly !== 'undefined';
      return hasWebGL2 && hasCamera && hasWebAssembly;
    },
    SHADE_LIBRARY,
    CONFIG
  };

  // Auto-detect support
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.VirtualTryOn.isSupported = window.VirtualTryOn.isSupported();
    });
  } else {
    window.VirtualTryOn.isSupported = window.VirtualTryOn.isSupported();
  }
})();