#version 300 es
uniform vec4 rect;
out vec2 uv;
void main() {
    uv = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
    vec2 pos = (rect.xy + rect.zw * uv) / vec2(1536., 1024.);
    gl_Position = vec4(pos.x * 2. - 1., 1. - pos.y * 2., 0., 1.);
}
