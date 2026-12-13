#version 300 es
precision highp float;
uniform sampler2D detail;
uniform float night;
in vec2 uv;
out vec4 color;
void main() {
    color = texture(detail, uv);
    // Preserve emissive highlights as the surrounding room cools.
    float shade = 1. - smoothstep(.42, .90, color.r);
    color.rgb *= mix(vec3(1.), vec3(.62, .62, .80), night * shade);
}
