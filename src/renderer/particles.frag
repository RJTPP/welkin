#version 300 es
precision highp float;
uniform float vapor;
uniform sampler2D master;
uniform sampler2D regions;
uniform highp int season;
in vec2 uv;
in vec2 local;
flat in float opacity;
flat in float tint;
out vec4 color;

void main() {
    if (vapor >= 0.) {
        float t = vapor;
        float fade = smoothstep(0.,.1,t) * smoothstep(0.,.14,1.-t);
        vec2 p = uv * vec2(1536.,1024.);
        // Wisps thin and curl as they rise from the opening of the mug.
        float u = (811. - p.y) / 123.;
        float steam = 0.;
        for (int i=0; i<3; ++i) {
            float j = float(i);
            float x = 456. + j*15. + u*(12.*sin(u*8.+13.*t+j)+14.);
            float d = (p.x-x)/(3.+5.*u);
            steam += exp(-d*d) * (.13+.07*sin(12.*u-22.*t+j));
        }
        color = vec4(1.,.95,.87,fade*sin(3.14159*u)*steam);
        return;
    }
    float alpha = opacity * (1. - texture(regions,uv).b);
    vec3 ink = texture(master,uv).rgb;
    // Match the vine and potted plant masks in the lighting pass.
    if (uv.x >= mix(.816,.906,smoothstep(.16,.20,uv.y)) && uv.y < .565)
        alpha *= min(smoothstep(.24,.43,ink.b),1. - smoothstep(.105,.17,ink.g - ink.b));
    if (uv.x < .155 && uv.y >= .544)
        alpha *= min(smoothstep(.19,.34,ink.b),1. - smoothstep(-.023,.025,ink.g - ink.b));

    float r = length(local);
    vec3 rgb;
    if (season == 2) {
        rgb = mix(vec3(1.,.68,.18),vec3(1.,1.,.76),1.-smoothstep(.1,.32,r));
        alpha *= .54 * exp(-5. * r * r) + .46 * (1.-smoothstep(.1,.31,r));
    } else if (season == 4) {
        rgb = vec3(.92,.96,1.);
        alpha *= 1. - smoothstep(.24,.78,r);
    } else if (season == 1) {
        float width = .60 - .22 * local.y;
        float edge = length(vec2(local.x / width,local.y * 1.16));
        edge += .29 * smoothstep(.25,.62,-local.y) * (1. - smoothstep(0.,.22,abs(local.x)));
        rgb = mix(vec3(1.,.69,.76),vec3(1.,.94,.93),smoothstep(-.3,.25,local.x));
        alpha *= 1. - smoothstep(.78,1.,edge);
    } else {
        float a = atan(local.x,-local.y);
        float edge = .57 + .17 * cos(7. * a) - .17 * local.y;
        rgb = mix(vec3(.72,.24,.14),vec3(.94,.56,.19),tint);
        float vein = (1. - smoothstep(.01,.08,abs(local.x))) * smoothstep(-.5,.1,local.y);
        alpha *= max(vein,1. - smoothstep(edge-.09,edge+.05,r));
    }
    color = vec4(rgb,alpha);
}
