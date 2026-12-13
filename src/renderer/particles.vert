#version 300 es
uniform int season;
uniform float seconds;
uniform float vapor;
uniform float lamps;
uniform float night;
out vec2 uv;
out vec2 local;
flat out float opacity;
flat out float tint;

float seed(float i) {
    return fract(sin(i * 41.27 + 8.57) * 4387.39);
}

void main() {
    if (vapor >= 0.) {
        vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
        uv = (vec2(409.,688.) + corner * vec2(124.,123.)) / vec2(1536.,1024.);
        gl_Position = vec4(uv.x * 2. - 1., 1. - uv.y * 2., 0., 1.);
        local = corner;
        opacity = tint = 0.;
        return;
    }
    // One small quad per particle. Only the vertex stage computes its path.
    float i = float(gl_InstanceID + 1);
    float a = seed(i);
    float b = seed(i + 157.);
    float depth = .4 + .6 * seed(i + 317.);
    tint = seed(i + 493.);
    float t = seconds * (.55 + .65 * depth);
    float u = fract(b + t / (season == 4 ? 18. : 13.));
    vec2 center = vec2(75. + a * 1360. + 32. * sin(t * .85 + i) + 86. * (u - .5),
                       5. + u * 821. + 4. * sin(t * 1.5 + i));
    opacity = min(1., 10. * min(u, 1. - u)) * (.54 + .43 * depth) * (1. - night * .55);
    vec2 radius = vec2(12., 13.);
    float angle = 0.;
    if (season == 2) {
        center = vec2(242. + 1050. * a + 27. * cos(t * .76 + i),
                      658. + 98. * b + 21. * sin(t * .95 + i));
        float pulse = .5 + .5 * sin(t * 1.6 + i * 8.);
        opacity = lamps * (.08 + .91 * pulse * pulse);
        radius = vec2(17.);
    } else if (season == 4) {
        // Separate the flurries with intervals of clear air.
        opacity *= .86 * smoothstep(-.67,.42,cos(seconds * .083));
        radius = vec2(6.);
    } else {
        if (season == 3) radius = vec2(17.);
        angle = sin(t * .93 + i) * 1.5 + t * .5;
        radius.x *= .26 + .74 * abs(cos(t * 1.4 + i));
    }
    local = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.;
    vec2 corner = mat2(cos(angle),sin(angle),-sin(angle),cos(angle)) * local * radius * depth;
    uv = (center + corner) / vec2(1536.,1024.);
    gl_Position = vec4(uv.x * 2. - 1., 1. - uv.y * 2., 0., 1.);
}
