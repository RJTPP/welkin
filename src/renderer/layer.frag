#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D artwork;
uniform sampler2D mask;
uniform bool hasMask;
uniform float offsetX;
uniform float day;
uniform float warmth;
out vec4 color;

void main() {
    vec2 point = uv - vec2(offsetX, 0.0);
    vec4 ink = texture(artwork, point);
    vec3 light = mix(vec3(0.20, 0.30, 0.52), vec3(1.0), day);
    light = mix(light, vec3(1.10, 0.72, 0.49), warmth * 0.7);
    vec3 rgb = ink.rgb * light;
    if (hasMask) {
        float lit = texture(mask, point).r * (1.0 - smoothstep(0.12, 0.75, day));
        rgb = mix(rgb, vec3(1.0, 0.76, 0.38) * ink.a, lit);
    }
    // Both the texture and the output are premultiplied.
    color = vec4(min(rgb, vec3(ink.a)), ink.a);
}
