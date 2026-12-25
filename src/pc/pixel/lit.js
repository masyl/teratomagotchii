/**
 * The light of the pixel picture in GLSL of our own, for both engines: a Lambert surface under point, spot and hemisphere lights (the
 * only ones the room has) and the directional light of a close-up; no shadow maps. The names and the `#include <…>` marks are
 * those that the patches of the game's materials lean on (stable/texels.js, room/glass.js, room/shade.js, objects/figures.js), so
 * each of them is written once and holds in three.js and here.
 */

/** What stands for three's `lights_fragment_begin`: `room/shade.js` puts the furniture between its lines. */
export const LIGHTS = /* glsl */ `
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
IncidentLight directLight;
#if NUM_POINT_LIGHTS > 0
PointLight pointLight;
#pragma unroll_loop_start
for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
	pointLight = pointLights[ i ];
	getPointLightInfo( pointLight, geometryPosition, directLight );
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
}
#pragma unroll_loop_end
#endif
#if NUM_SPOT_LIGHTS > 0
SpotLight spotLight;
vec4 spotColor;
vec3 spotLightCoord;
#pragma unroll_loop_start
for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
	spotLight = spotLights[ i ];
	getSpotLightInfo( spotLight, geometryPosition, directLight );
	#if UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_MAPS
	spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
	spotColor = texture2D( spotLightMap[ i ], spotLightCoord.xy );
	if ( all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) ) ) directLight.color *= spotColor.rgb;
	#endif
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
}
#pragma unroll_loop_end
#endif
#if NUM_DIR_LIGHTS > 0
DirectionalLight directionalLight;
#pragma unroll_loop_start
for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
	directionalLight = directionalLights[ i ];
	directLight.color = directionalLight.color;
	directLight.direction = directionalLight.direction;
	directLight.visible = true;
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
}
#pragma unroll_loop_end
#endif
vec3 iblIrradiance = vec3( 0.0 );
vec3 irradiance = ambientLightColor;
#if NUM_HEMI_LIGHTS > 0
#pragma unroll_loop_start
for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
	irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
}
#pragma unroll_loop_end
#endif
`;

const LIGHT_KINDS = /* glsl */ `
#define RECIPROCAL_PI 0.3183098861837907
#define saturate( a ) clamp( a, 0.0, 1.0 )
struct IncidentLight { vec3 color; vec3 direction; bool visible; };
struct ReflectedLight { vec3 directDiffuse; vec3 indirectDiffuse; };
struct LambertMaterial { vec3 diffuseColor; };
uniform vec3 ambientLightColor;
float pow2( const in float x ) { return x * x; }
float pow4( const in float x ) { float x2 = x * x; return x2 * x2; }
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float falloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) falloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	return falloff;
}
#if NUM_POINT_LIGHTS > 0
struct PointLight { vec3 position; vec3 color; float distance; float decay; };
uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
	vec3 way = pointLight.position - geometryPosition;
	light.direction = normalize( way );
	light.color = pointLight.color;
	light.color *= getDistanceAttenuation( length( way ), pointLight.distance, pointLight.decay );
	light.visible = light.color != vec3( 0.0 );
}
#endif
#if NUM_SPOT_LIGHTS > 0
struct SpotLight { vec3 position; vec3 direction; vec3 color; float distance; float decay; float coneCos; float penumbraCos; };
uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
	vec3 way = spotLight.position - geometryPosition;
	light.direction = normalize( way );
	float inCone = smoothstep( spotLight.coneCos, spotLight.penumbraCos, dot( light.direction, spotLight.direction ) );
	light.color = vec3( 0.0 );
	if ( inCone > 0.0 ) {
		light.color = spotLight.color * inCone;
		light.color *= getDistanceAttenuation( length( way ), spotLight.distance, spotLight.decay );
	}
	light.visible = light.color != vec3( 0.0 );
}
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_MAPS ];
#endif
#if NUM_DIR_LIGHTS > 0
struct DirectionalLight { vec3 direction; vec3 color; };
uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };
uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
	return mix( hemiLight.groundColor, hemiLight.skyColor, 0.5 * dot( normal, hemiLight.direction ) + 0.5 );
}
#endif
void RE_Direct( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = saturate( dot( geometryNormal, directLight.direction ) ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * ( RECIPROCAL_PI * material.diffuseColor );
}
`;

/** What the marks stand for, after the patches. */
export const CHUNKS = {
  begin_vertex: 'vec3 transformed = vec3( position );',
  project_vertex: 'vec4 mvPosition = vec4( transformed, 1.0 );\nmvPosition = modelViewMatrix * mvPosition;\ngl_Position = projectionMatrix * mvPosition;',
  map_fragment: '#ifdef USE_MAP\ndiffuseColor *= texture2D( map, vMapUv );\n#endif',
  color_fragment: '#ifdef USE_COLOR\ndiffuseColor.rgb *= vColor;\n#endif',
  emissivemap_fragment: '#ifdef USE_EMISSIVEMAP\ntotalEmissiveRadiance *= texture2D( emissiveMap, vEmissiveMapUv ).rgb;\n#endif',
  normal_fragment_begin: `float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
vec3 normal = normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) );
#else
vec3 normal = normalize( vNormal );
#ifdef DOUBLE_SIDED
normal *= faceDirection;
#endif
#endif
vec3 nonPerturbedNormal = normal;`,
  lights_fragment_begin: LIGHTS,
  opaque_fragment: '#ifdef OPAQUE\ndiffuseColor.a = 1.0;\n#endif\ngl_FragColor = vec4( outgoingLight, diffuseColor.a );',
};

const VARYINGS = /* glsl */ `
#ifdef USE_MAP
varying vec2 vMapUv;
#endif
#ifdef USE_EMISSIVEMAP
varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_COLOR
varying vec3 vColor;
#endif
`;

const VERTEX = (lit) => /* glsl */ `
${VARYINGS}
#ifdef USE_MAP
uniform mat3 mapTransform;
#endif
#ifdef USE_EMISSIVEMAP
uniform mat3 emissiveMapTransform;
#endif
${lit ? `varying vec3 vViewPosition;
#ifndef FLAT_SHADED
varying vec3 vNormal;
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_MAPS ];
varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_MAPS ];
#endif` : ''}
void main() {
	#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( uv, 1 ) ).xy;
	#endif
	#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( uv, 1 ) ).xy;
	#endif
	#ifdef USE_COLOR
	vColor = color;
	#endif
	#include <begin_vertex>
	#include <project_vertex>
	${lit ? `vViewPosition = - mvPosition.xyz;
	#ifndef FLAT_SHADED
	vNormal = normalize( normalMatrix * normal );
	#endif
	#if NUM_SPOT_LIGHT_MAPS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_MAPS; i ++ ) {
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * ( modelMatrix * vec4( transformed, 1.0 ) );
	}
	#pragma unroll_loop_end
	#endif` : ''}
}`;

const FRAGMENT = (lit) => /* glsl */ `
uniform vec3 diffuse;
uniform float opacity;
${lit ? 'uniform vec3 emissive;\nvarying vec3 vViewPosition;\n#ifndef FLAT_SHADED\nvarying vec3 vNormal;\n#endif' : ''}
${VARYINGS}
#ifdef USE_MAP
uniform sampler2D map;
#endif
#ifdef USE_EMISSIVEMAP
uniform sampler2D emissiveMap;
#endif
#ifdef USE_ALPHATEST
uniform float alphaTest;
#endif
${lit ? LIGHT_KINDS : ''}
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <map_fragment>
	#include <color_fragment>
	#ifdef USE_ALPHATEST
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
	${lit ? `ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <normal_fragment_begin>
	#include <emissivemap_fragment>
	LambertMaterial material;
	material.diffuseColor = diffuseColor.rgb;
	#include <lights_fragment_begin>
	reflectedLight.indirectDiffuse += irradiance * ( RECIPROCAL_PI * material.diffuseColor );
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;` : 'vec3 outgoingLight = diffuseColor.rgb;'}
	#include <opaque_fragment>
}`;

/** The two shaders the game's own materials start from. */
export const LIT = { vertexShader: VERTEX(true), fragmentShader: FRAGMENT(true) };
export const UNLIT = { vertexShader: VERTEX(false), fragmentShader: FRAGMENT(false) };
