import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const _color = new THREE.Color();
const _way = new THREE.Vector3();
const _up = new THREE.Vector3();

/**
 * What lights give at a point of the world, worked out as three.js does in the materials: the mean of a white surface that looks up and
 * of one that looks to `eye`. `lights`: hemisphere and point lights; `past(light, point, way, far)`: how much of a point light gets by the
 * furniture. → { strength (linear), color, from }
 */
export function lightAt(lights, point, eye, past = () => 1) {
  const sum = new THREE.Color(0, 0, 0);
  const from = new THREE.Vector3();
  const add = (color, share, way) => {
    sum.add(_color.copy(color).multiplyScalar(share / Math.PI));
    from.addScaledVector(way, (share * (color.r + color.g + color.b)) / 3);
  };
  for (const light of lights) {
    if (!light.intensity) continue;
    if (light.isHemisphereLight) {
      // For three.js the sky of a hemisphere light is on the side where the light is in the world, and the room moves with the place.
      light.getWorldPosition(_way).normalize();
      const up = 0.5 + (_way.dot(_up.copy(UP).add(eye)) * 0.5) / 2;
      _way.copy(UP);
      add(light.color, light.intensity * up, _way);
      add(light.groundColor, light.intensity * (1 - up), _way);
      continue;
    }
    light.getWorldPosition(_way).sub(point);
    const far = _way.length();
    _way.divideScalar(far);
    const ends = light.distance ? THREE.MathUtils.clamp(1 - (far / light.distance) ** 4, 0, 1) ** 2 : 1;
    const seen = past(light, point, _way, far);
    add(light.color, (light.intensity * seen * ends * far ** -light.decay * (Math.max(0, _way.y) + Math.max(0, _way.dot(eye)))) / 2, _way);
  }
  return { strength: 0.2126 * sum.r + 0.7152 * sum.g + 0.0722 * sum.b, color: sum, from: from.lengthSq() ? from.normalize() : from.copy(UP) };
}
