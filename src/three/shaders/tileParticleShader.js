import * as THREE from 'three';

export function createTileParticleMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.45, 0.85, 0.25).normalize() },
    },
    vertexShader: `
      attribute vec3 instanceColor;
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vColor = instanceColor;
        mat3 nMat = mat3(modelMatrix * instanceMatrix);
        vNormalW = normalize(nMat * normal);
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vPosW = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform float uTime;
      uniform vec3 uLightDir;
      varying vec3 vColor;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 l = normalize(uLightDir);
        float ndl = max(dot(n, l), 0.0);
        float fresnel = pow(1.0 - max(dot(n, vec3(0.0, 0.0, 1.0)), 0.0), 2.2);
        float marble = 0.5 + 0.5 * sin(vPosW.x * 2.8 + vPosW.z * 2.1 + uTime * 0.35);
        vec3 base = mix(vColor * 0.82, vColor * 1.17, marble * 0.35);
        vec3 lit = base * (0.42 + ndl * 0.78);
        lit += vec3(0.1, 0.12, 0.14) * fresnel;
        gl_FragColor = vec4(lit, 1.0);
      }
    `,
    transparent: false,
    depthWrite: true,
    depthTest: true,
  });
}

