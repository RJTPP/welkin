#version 300 es
uniform vec4 rect;
out vec2 uv;

void main() {
    // Triangle strip, with both the artwork and the layout measured from top left.
    uv = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
    vec2 p = rect.xy + uv * rect.zw;
    gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}
