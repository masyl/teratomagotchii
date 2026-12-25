/**
 * The loops over the lights of the pixel picture, for both engines: what stands in the place of three.js's `lights_fragment_begin`, with its names. `room/shade.js` puts
 * the furniture between its lines.
 */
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
