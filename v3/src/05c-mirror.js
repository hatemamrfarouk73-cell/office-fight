/* ---------- the polished floor: a true mirror image ----------
   The room is drawn a second time from under the floor, clipped at floor level. The marble shader picks its own pixel out of that
   picture, blurred by the stone's own roughness, bent by its own bumps, and as strong as the viewing angle makes it. */
const Mirror = {
  on: true, rt: null, cam: new THREE.PerspectiveCamera(), u: { mirrorMap: { value: null }, mirrorMat: { value: new THREE.Matrix4() }, mirrorOn: { value: 0 }, mirrorLod: { value: 5 } }, box: new THREE.Box3(new THREE.Vector3(-22, -.01, 8), new THREE.Vector3(22, .01, 15)), f: new THREE.Frustum(), n: 0,
  patch(m) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mirrorMat; varying vec4 vMirror; varying vec3 vFloorAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvFloorAt = ( modelMatrix * vec4( transformed, 1. ) ).xyz; vMirror = mirrorMat * vec4( vFloorAt, 1. );');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mirrorMap; uniform float mirrorOn, mirrorLod; varying vec4 vMirror; varying vec3 vFloorAt;').replace('#include <opaque_fragment>', `
        if ( mirrorOn > 0. && vFloorAt.y < .03 ) {
          vec3 mN = inverseTransformDirection( normal, viewMatrix );
          vec2 mUv = vMirror.xy / vMirror.w + mN.xz * vec2( .035, .05 );
          float mL = clamp( roughnessFactor, 0., 1. ) * mirrorLod;
          vec3 mC = textureLod( mirrorMap, mUv, mL ).rgb * .4;
          float mS = exp2( mL ) * .0011;
          mC += .15 * ( textureLod( mirrorMap, mUv + vec2( mS, mS ), mL ).rgb + textureLod( mirrorMap, mUv + vec2( -mS, mS ), mL ).rgb + textureLod( mirrorMap, mUv + vec2( mS, -mS ), mL ).rgb + textureLod( mirrorMap, mUv - vec2( mS, mS ), mL ).rgb );
          float mV = saturate( dot( normalize( vViewPosition ), normal ) );
          float mF = .055 + .945 * pow( 1. - mV, 5. );
          float mK = mirrorOn * ( 1. - smoothstep( .45, .9, roughnessFactor ) );
          outgoingLight = mix( outgoingLight, outgoingLight - reflectedLight.indirectSpecular + mC * mF, mK );
        }
        #include <opaque_fragment>`);
    }; m.customProgramCacheKey = () => 'mirror'; m.needsUpdate = true;
  },
  init(M) { this.M = M; this.patch(M.marble); this.patch(M.slab); this.rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 0 }); this.u.mirrorMap.value = this.rt.texture; this.cam.matrixAutoUpdate = false; },
  render() {
    const u = this.u, c = camera; if (!this.on || c.position.y < .05) { u.mirrorOn.value = 0; return; } c.updateMatrixWorld(); this.f.setFromProjectionMatrix(_m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); if (!this.f.intersectsBox(this.box)) return;
    const hi = quality == 'high', k = hi ? .5 : TOUCH ? .3 : .36; if (!hi && this.n++ % 2 && u.mirrorOn.value) return; const w = Math.max(64, Math.round(renderer.domElement.width * k)), h = Math.max(64, Math.round(renderer.domElement.height * k)); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h); u.mirrorLod.value = hi ? 5.5 : 4.5;
    const m = this.cam, e = c.matrixWorld.elements, ps = _a.set(e[12], -e[13], e[14]), look = _b.set(e[12] - e[8], -(e[13] - e[9]), e[14] - e[10]); m.position.copy(ps); m.up.set(e[4], e[5], e[6]).reflect(AY); m.updateMatrix(); m.updateMatrixWorld(true); m.lookAt(look); m.updateMatrix(); m.matrixWorld.copy(m.matrix); m.matrixWorldInverse.copy(m.matrix).invert(); m.projectionMatrix.copy(c.projectionMatrix);
    u.mirrorMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // near plane laid along the floor, so nothing under it can get in the way
    const pl = this.pl ||= new THREE.Plane(), q = this.q4 ||= new THREE.Vector4(), cp = this.cp ||= new THREE.Vector4(), pe = m.projectionMatrix.elements; pl.set(AY, -.004).applyMatrix4(m.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); q.set((Math.sign(cp.x) + pe[8]) / pe[0], (Math.sign(cp.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14]); cp.multiplyScalar(2 / cp.dot(q)); pe[2] = cp.x; pe[6] = cp.y; pe[10] = cp.z + 1; pe[14] = cp.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    const hid = []; scene.traverseVisible(o => { if (o.isSprite || o.userData.floor) hid.push(o); }); for (const o of hid) o.visible = false; u.mirrorOn.value = 0; const T = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, m); renderer.setRenderTarget(T); for (const o of hid) o.visible = true; u.mirrorOn.value = 1;
  },
};
