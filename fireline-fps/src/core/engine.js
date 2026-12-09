/* ==========================================================================
   FIRELINE · core/engine.js
   渲染器 / 自研后处理（HDR → Bloom → ACES → 色阶 → 暗角 → 颗粒 → 色散）
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  const VS = `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `;

  // 亮度提取 + 降采样
  const BRIGHT_FS = `
    uniform sampler2D tDiffuse; uniform float uThreshold; uniform float uSoft;
    varying vec2 vUv;
    void main(){
      vec3 c = vec3(0.0);
      c += texture2D(tDiffuse, vUv + vec2(-0.5,-0.5)/512.0).rgb;
      c += texture2D(tDiffuse, vUv + vec2( 0.5,-0.5)/512.0).rgb;
      c += texture2D(tDiffuse, vUv + vec2(-0.5, 0.5)/512.0).rgb;
      c += texture2D(tDiffuse, vUv + vec2( 0.5, 0.5)/512.0).rgb;
      c *= 0.25;
      float l = max(c.r, max(c.g, c.b));
      float k = smoothstep(uThreshold, uThreshold + uSoft, l);
      gl_FragColor = vec4(c * k, 1.0);
    }
  `;

  // 可分离高斯模糊（9 tap）
  const BLUR_FS = `
    uniform sampler2D tDiffuse; uniform vec2 uDir; uniform vec2 uTexel;
    varying vec2 vUv;
    void main(){
      vec2 o = uDir * uTexel;
      vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227027;
      c += texture2D(tDiffuse, vUv + o * 1.3846153).rgb * 0.3162162;
      c += texture2D(tDiffuse, vUv - o * 1.3846153).rgb * 0.3162162;
      c += texture2D(tDiffuse, vUv + o * 3.2307692).rgb * 0.0702702;
      c += texture2D(tDiffuse, vUv - o * 3.2307692).rgb * 0.0702702;
      gl_FragColor = vec4(c, 1.0);
    }
  `;

  const COMPOSITE_FS = `
    uniform sampler2D tScene, tBloom, tBloom2;
    uniform vec2 uResolution;
    uniform float uTime, uExposure, uBloom, uBloom2, uGrain, uVignette, uCA, uFlash;
    uniform float uSat, uContrast, uRadial, uRadialStrength, uDamage, uAberr;
    varying vec2 vUv;

    vec3 aces(vec3 x){
      const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
      return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0);
    }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

    void main(){
      vec2 uv = vUv;
      vec2 d = uv - 0.5;
      float r2 = dot(d, d);

      // 色散（边缘更强）
      float ca = uCA * (0.4 + r2 * 2.2);
      vec3 col;
      col.r = texture2D(tScene, uv + d * ca * 0.0035).r;
      col.g = texture2D(tScene, uv).g;
      col.b = texture2D(tScene, uv - d * ca * 0.0035).b;

      // 径向模糊（速度感 / 受击）
      if (uRadialStrength > 0.001) {
        vec3 acc = vec3(0.0);
        const int N = 6;
        for (int i = 0; i < N; i++) {
          float s = 1.0 - float(i) / float(N) * uRadialStrength * 0.12;
          acc += texture2D(tScene, 0.5 + d * s).rgb;
        }
        acc /= float(N);
        col = mix(col, acc, uRadialStrength);
      }

      // 泛光
      vec3 bloom = texture2D(tBloom, uv).rgb * uBloom + texture2D(tBloom2, uv).rgb * uBloom2;
      col += bloom;

      // 曝光 + ACES 色调映射
      col *= uExposure;
      col = aces(col);

      // 对比 / 饱和
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);

      // 冷暗部 + 暖高光（电影感色阶）
      col = mix(col, col * vec3(0.94, 0.99, 1.08), (1.0 - l) * 0.55);
      col = mix(col, col * vec3(1.06, 1.0, 0.94), l * 0.35);

      // 暗角
      float vig = smoothstep(0.95, 0.18, r2 * 1.22);
      col *= mix(1.0, vig, uVignette);

      // 颗粒
      float g = hash(uv * uResolution + fract(uTime) * 91.7);
      col += (g - 0.5) * uGrain * 0.055;

      // 受击红晕
      col = mix(col, vec3(0.42, 0.02, 0.04), uDamage * smoothstep(0.06, 0.5, r2) * 0.75);

      // 闪光弹 / 白屏
      col = mix(col, vec3(1.0), uFlash);

      // gamma
      gl_FragColor = vec4(pow(max(col, vec3(0.0)), vec3(1.0/2.2)), 1.0);
    }
  `;

  const Engine = {
    canvas: null, renderer: null, scene: null, camera: null,
    quality: 2, fov: 90, renderScale: 1,
    sceneRT: null, brightRT: null, bloomA: null, bloomB: null, bloomC: null, bloomD: null,
    quadScene: null, quadCam: null, brightMat: null, blurMat: null, compMat: null,
    stats: { fps: 60, ms: 16, frames: 0, acc: 0, accFrames: 0, lowStreak: 0 },
    unlocked: false, pixelRatio: 1,

    init(canvas) {
      this.canvas = canvas;
      const renderer = new THREE.WebGLRenderer({
        canvas, antialias: false, powerPreference: 'high-performance',
        stencil: false, depth: true, alpha: false, preserveDrawingBuffer: true
      });
      renderer.setClearColor(0x05070a, 1);
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // 手动做 gamma
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.info.autoReset = true;
      renderer.autoClear = false; // 手动管理清屏（手持武器需要单独清深度）
      this.renderer = renderer;
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(this.fov, 1, 0.05, 900);

      // 后处理资源
      const rtOpt = {
        type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false
      };
      this.sceneRT = new THREE.WebGLRenderTarget(2, 2, rtOpt);
      const rtNoDepth = Object.assign({}, rtOpt, { depthBuffer: false });
      this.brightRT = new THREE.WebGLRenderTarget(2, 2, rtNoDepth);
      this.bloomA = new THREE.WebGLRenderTarget(2, 2, rtNoDepth);
      this.bloomB = new THREE.WebGLRenderTarget(2, 2, rtNoDepth);
      this.bloomC = new THREE.WebGLRenderTarget(2, 2, rtNoDepth);
      this.bloomD = new THREE.WebGLRenderTarget(2, 2, rtNoDepth);

      this.quadScene = new THREE.Scene();
      this.quadCam = new THREE.Camera();
      const geo = new THREE.PlaneGeometry(2, 2);
      this.brightMat = new THREE.ShaderMaterial({
        uniforms: { tDiffuse: { value: null }, uThreshold: { value: 1.02 }, uSoft: { value: 0.55 } },
        vertexShader: VS, fragmentShader: BRIGHT_FS, depthTest: false, depthWrite: false
      });
      this.blurMat = new THREE.ShaderMaterial({
        uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) } },
        vertexShader: VS, fragmentShader: BLUR_FS, depthTest: false, depthWrite: false
      });
      this.compMat = new THREE.ShaderMaterial({
        uniforms: {
          tScene: { value: null }, tBloom: { value: null }, tBloom2: { value: null },
          uResolution: { value: new THREE.Vector2(1280, 720) },
          uTime: { value: 0 }, uExposure: { value: 1.02 }, uBloom: { value: 0.55 }, uBloom2: { value: 0.42 },
          uGrain: { value: 1 }, uVignette: { value: 0.9 }, uCA: { value: 1 }, uFlash: { value: 0 },
          uSat: { value: 1.06 }, uContrast: { value: 1.03 },
          uRadial: { value: 0 }, uRadialStrength: { value: 0 }, uDamage: { value: 0 }, uAberr: { value: 1 }
        },
        vertexShader: VS, fragmentShader: COMPOSITE_FS, depthTest: false, depthWrite: false
      });
      this.quad = new THREE.Mesh(geo, this.compMat);
      this.quad.frustumCulled = false;
      this.quadScene.add(this.quad);

      this.setQuality(this.quality);
      this.resize();
      window.addEventListener('resize', () => this.resize());
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); console.warn('WebGL 上下文丢失'); });

      return this;
    },

    setQuality(q) {
      this.quality = U.clamp(q === undefined ? this.quality : q, 0, 3);
      const r = this.renderer; if (!r) return;
      const cfg = [
        { scale: 0.72, shadow: 0, bloom: 0 },
        { scale: 0.86, shadow: 1024, bloom: 1 },
        { scale: 1.0, shadow: 2048, bloom: 2 },
        { scale: 1.0, shadow: 3072, bloom: 2 }
      ][this.quality];
      this.qualityCfg = cfg;
      this.renderScale = cfg.scale;
      r.shadowMap.enabled = cfg.shadow > 0;
      if (this.compMat) {
        this.compMat.uniforms.uBloom.value = cfg.bloom > 0 ? 0.55 : 0;
        this.compMat.uniforms.uBloom2.value = cfg.bloom > 1 ? 0.42 : 0;
        this.compMat.uniforms.uGrain.value = cfg.bloom > 0 ? 1 : 0.4;
      }
      this.resize();
    },

    setShadowSize(n) {
      // 由地图按需设置平行光阴影贴图
      return n;
    },

    setFov(fov) {
      this.fov = fov;
      if (this.camera) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    },

    setRenderScale(s) {
      this.renderScale = U.clamp(s, 0.5, 1);
      this.resize();
    },

    resize() {
      if (!this.renderer) return;
      const w = window.innerWidth, h = window.innerHeight;
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(pr);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      const scale = this.renderScale || 1;
      const bw = Math.max(2, Math.floor(w * pr * scale));
      const bh = Math.max(2, Math.floor(h * pr * scale));
      this.sceneRT.setSize(bw, bh);
      const h2w = Math.max(2, Math.floor(bw / 2)), h2h = Math.max(2, Math.floor(bh / 2));
      const h4w = Math.max(2, Math.floor(bw / 4)), h4h = Math.max(2, Math.floor(bh / 4));
      this.brightRT.setSize(h2w, h2h);
      this.bloomA.setSize(h2w, h2h);
      this.bloomB.setSize(h2w, h2h);
      this.bloomC.setSize(h4w, h4h);
      this.bloomD.setSize(h4w, h4h);
      this.blurMat.uniforms.uTexel.value.set(1 / h2w, 1 / h2h);
      this.compMat.uniforms.uResolution.value.set(bw, bh);
      this.bufSize = { w: bw, h: bh, h2w, h2h, h4w, h4h };
    },

    _pass(mat, target) {
      this.quad.material = mat;
      this.renderer.setRenderTarget(target || null);
      this.renderer.clear(true, true, true);
      this.renderer.render(this.quadScene, this.quadCam);
    },

    /** 主渲染：scene → 后处理链 → 屏幕 */
    render(dt, opt) {
      opt = opt || {};
      const r = this.renderer, q = this.qualityCfg || { bloom: 2 };
      r.info.reset();
      r.setRenderTarget(this.sceneRT);
      r.clear(true, true, true);
      r.render(this.scene, this.camera);

      // 手持武器：清深度后叠加渲染（避免穿墙）
      if (opt.vm && opt.vm.scene && opt.vm.camera) {
        r.clearDepth();
        r.render(opt.vm.scene, opt.vm.camera);
      }

      const u = this.compMat.uniforms;
      u.tScene.value = this.sceneRT.texture;
      u.uTime.value += dt || 0.016;
      u.uRadialStrength.value = opt.radialBlur || 0;
      u.uDamage.value = opt.damage || 0;
      u.uFlash.value = opt.flash || 0;
      u.uVignette.value = (opt.grain === false ? 0.75 : 0.9);
      u.uGrain.value = (opt.grain === false ? 0 : 1) * (q.bloom > 0 ? 1 : 0.35);
      u.uCA.value = opt.chroma === false ? 0 : 1;

      if (q.bloom > 0) {
        // 亮度提取
        this.brightMat.uniforms.tDiffuse.value = this.sceneRT.texture;
        this._pass(this.brightMat, this.brightRT);
        // 第 1 级模糊
        this.blurMat.uniforms.tDiffuse.value = this.brightRT.texture;
        this.blurMat.uniforms.uDir.value.set(1, 0);
        this.blurMat.uniforms.uTexel.value.set(1 / this.bufSize.h2w, 1 / this.bufSize.h2h);
        this._pass(this.blurMat, this.bloomA);
        this.blurMat.uniforms.tDiffuse.value = this.bloomA.texture;
        this.blurMat.uniforms.uDir.value.set(0, 1);
        this._pass(this.blurMat, this.bloomB);
        u.tBloom.value = this.bloomB.texture;
        if (q.bloom > 1) {
          this.blurMat.uniforms.tDiffuse.value = this.bloomB.texture;
          this.blurMat.uniforms.uDir.value.set(1, 0);
          this.blurMat.uniforms.uTexel.value.set(1 / this.bufSize.h4w, 1 / this.bufSize.h4h);
          this._pass(this.blurMat, this.bloomC);
          this.blurMat.uniforms.tDiffuse.value = this.bloomC.texture;
          this.blurMat.uniforms.uDir.value.set(0, 1);
          this._pass(this.blurMat, this.bloomD);
          u.tBloom2.value = this.bloomD.texture;
        } else {
          u.tBloom2.value = this.bloomB.texture;
        }
      } else {
        u.uBloom.value = 0; u.uBloom2.value = 0;
        u.tBloom.value = this.sceneRT.texture;
        u.tBloom2.value = this.sceneRT.texture;
      }

      this._pass(this.compMat, null);

      // 帧率统计
      const s = this.stats;
      s.acc += dt; s.accFrames++; s.frames++;
      if (s.acc >= 0.5) {
        s.fps = s.accFrames / s.acc;
        s.ms = (s.acc / s.accFrames) * 1000;
        s.acc = 0; s.accFrames = 0;
      }
    },

    setExposure(v) { this.compMat.uniforms.uExposure.value = v; },
    setGrade(sat, contrast) {
      this.compMat.uniforms.uSat.value = sat;
      this.compMat.uniforms.uContrast.value = contrast;
    },

    /** 自动降档：连续低帧则降低渲染分辨率 */
    autoLod(dt, enabled) {
      if (!enabled) return false;
      const s = this.stats;
      if (s.fps > 0 && s.fps < 44) s.lowStreak += dt; else s.lowStreak = Math.max(0, s.lowStreak - dt * 0.5);
      if (s.lowStreak > 2.5 && this.renderScale > 0.62) {
        s.lowStreak = 0;
        this.setRenderScale(this.renderScale - 0.12);
        return true;
      }
      return false;
    }
  };

  window.Engine = Engine;
})();
