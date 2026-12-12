#version 300 es
precision highp float;
in vec2 uv;
uniform vec2 sun;
uniform float aspect;
uniform float day;
uniform float warmth;
out vec4 color;

void main() {
    vec3 zenith = mix(vec3(0.030, 0.055, 0.155), vec3(0.125, 0.510, 0.835), day);
    vec3 horizon = mix(vec3(0.165, 0.220, 0.400), vec3(0.850, 0.930, 0.990), day);
    float height = smoothstep(0.0, 0.69, uv.y);
    vec3 sky = mix(zenith, horizon, height);

    // A cooler upper sky, a band of coral and a narrow amber horizon.
    vec3 dusk = mix(vec3(0.250, 0.285, 0.555), vec3(0.980, 0.450, 0.420), height);
    dusk = mix(dusk, vec3(1.0, 0.740, 0.350), smoothstep(0.47, 0.65, uv.y));
    sky = mix(sky, dusk, warmth);

    float distanceToSun = length((uv - sun) * vec2(aspect, 1.0));
    float edge = fwidth(distanceToSun) * 0.5;
    float disk = 1.0 - smoothstep(0.032 - edge, 0.032 + edge, distanceToSun);
    float halo = 0.65 * exp(-distanceToSun * 17.0) + 0.24 * exp(-distanceToSun * 5.0);
    float visible = 1.0 - smoothstep(0.645, 0.705, sun.y);
    sky += halo * visible * mix(vec3(0.6, 0.85, 1.0), vec3(1.0, 0.55, 0.18), warmth);
    color = vec4(mix(sky, vec3(1.0, 0.99, 0.86), disk * visible), 1.0);
}
