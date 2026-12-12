#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;

uniform sampler2D master;
uniform sampler2D daylight;
uniform sampler2D regions;
uniform vec2 sun;
uniform vec2 moon;
uniform float phase;
uniform float altitude;
uniform float seconds;

float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float starField(vec2 p) {
    vec2 grid = p * vec2(36., 24.);
    vec2 cell = floor(grid);
    float n = hash(cell);
    vec2 center = vec2(hash(cell + 18.), hash(cell - 19.)) * .8 + .1;
    float radius = length(fract(grid) - center);
    float twinkle = .82 + .18 * sin(1.2 * seconds + n * 120.);
    return smoothstep(.62, .99, n) * exp(-radius * radius * 900.) * twinkle;
}

float disc(float d, float radius) {
    float aa = max(.0004, fwidth(uv.y) * .6);
    return 1. - smoothstep(radius - aa, radius + aa, d);
}

vec3 skyLight(vec3 base, float noon, float night) {
    // Replace the small painted disc with nearby sky so there is only one sun.
    float original = length((uv - vec2(.6624, .573)) * vec2(1.5, 1.));
    base = mix(base, texture(master, uv - vec2(.022, 0.)).rgb,
               1. - smoothstep(.014, .021, original));
    // Two speeds at different depths, with room for motion beyond the aperture.
    float travel = sin(seconds * .012);
    vec2 cloudUV = vec2(.08 + uv.x * .84, uv.y * 1.47);
    vec3 clouds = texture(daylight, cloudUV + vec2(.068 * travel, 0.)).rgb;
    vec3 wisps = texture(daylight, cloudUV + vec2(.036 * travel + .16, .12)).rgb;
    float vapor = smoothstep(.48, .96, wisps.r);
    vec3 daySky = mix(clouds, wisps, vapor * .19);
    float morning = 1. - smoothstep(.35,.65,sun.x);
    float bakedGlow = exp(-length((uv - vec2(.66,.573)) * vec2(8.,18.)));
    vec3 sunset = base + vec3(.045, .02, .005) * vapor;
    sunset -= morning * bakedGlow * vec3(.32,.15,.015);
    sunset += morning * vec3(.26,.09,.01) * exp(-length((uv - sun) * vec2(6.,14.)));
    // Twilight turns from warm coral to cobalt before the stars come out.
    float blueHour = smoothstep(0., 1., 1. - abs(altitude + 5.) / 6.);
    vec3 evening = mix(sunset, sunset * vec3(.45,.52,.90) + vec3(.01,.02,.10), blueHour);
    vec3 sky = mix(evening, daySky, noon);
    vec3 midnight = vec3(.012,.024,.078) + base * vec3(.085,.14,.28)
                  + vec3(.05,.042,.095) * smoothstep(.14,.62,uv.y);
    sky = mix(sky, midnight, night);
    sky += starField(uv) * night * (1. - smoothstep(.36, .59, uv.y)) * vec3(.89,.93,1.);

    vec2 scale = vec2(1.5, 1.);
    float d = length((uv - sun) * scale);
    float direct = smoothstep(-2., .5, altitude);
    vec3 sunlight = mix(vec3(1.,.91,.74), vec3(1.,1.,.96), noon);
    sky += sunlight * direct * (.32 * exp(-30. * d) + .085 * exp(-7. * d));
    sky = mix(sky, sunlight, disc(d, .013) * direct);

    // The lighting vector sweeps across the lunar sphere once per lunation.
    vec2 p = (uv - moon) * scale / .022;
    vec3 normal = vec3(p.x, -p.y, sqrt(max(0., 1. - dot(p, p))));
    float angle = phase * 6.2831853;
    float illuminated = smoothstep(-.045, .045, dot(normal, vec3(sin(angle), 0., -cos(angle))));
    float visible = (1. - smoothstep(.555, .61, moon.y)) * (1. - .85 * noon);
    vec3 lunar = vec3(.96,.96,.91) * (.91 + .09 * normal.z);
    return mix(sky, lunar, visible * illuminated * disc(length(p) * .022, .022));
}

void main() {
    vec3 ink = texture(master, uv).rgb;
    vec3 mask = texture(regions, uv).rgb;
    float night = 1. - smoothstep(-15., -2., altitude);
    float noon = smoothstep(3., 24., altitude);
    float twilight = 1. - smoothstep(-6., 1., altitude);
    float dusk = 1. - max(noon, twilight);

    // Exclude the vine, its stems and the lamp from the open sky. Their
    // dark ink and leaf green contrast with the blue and pink background.
    float plantZone = step(.81, uv.x) * (1. - step(.51, uv.y));
    float foliage = max(1. - smoothstep(.23, .46, ink.b),
                        smoothstep(-.055, .045, ink.g - ink.b));
    float skyMask = mask.r * (1. - plantZone * foliage);
    vec3 sky = skyLight(ink, noon, night);

    float room = max(smoothstep(.788,.81,uv.y), 1. - smoothstep(.012,.018,min(uv.x,1.-uv.x)));
    room = max(room, 1. - smoothstep(.012, .018, uv.y));
    room = max(room, plantZone * foliage);
    float desk = smoothstep(.801,.846,uv.y);
    float lamp = (1. - smoothstep(.051, .10, length((uv - vec2(.165,.605))*vec2(1.5,1.))))
               * smoothstep(.41, .87, ink.r);
    float water = mask.g;
    float span = smoothstep(.12,.16,uv.x) * (1. - smoothstep(.83,.86,uv.x));
    float bank = 1. - (1. - smoothstep(.038,.064,abs(uv.x - .66))) * step(.67, uv.y);
    float city = span * bank * (1. - water) * smoothstep(.6, .65, uv.y)
               * (1. - smoothstep(.775, .787, uv.y));
    float windows = city * smoothstep(.42, .76, ink.r) * smoothstep(.05, .22, ink.r - ink.b);
    // Neutralize baked-in warm highlights by day and retain their texture.
    float warmth = smoothstep(.04,.36,ink.r - ink.b);
    vec3 neutral = mix(ink, ink.ggg * vec3(1.02,1.,1.08), warmth * .76);
    float streak = exp(-abs(uv.x - .66) * 34.) * water;
    neutral = mix(neutral, ink.b * vec3(.62,.82,1.), streak);
    vec3 midday = neutral * vec3(1.18,1.19,1.06) + vec3(.021,.026,.036);
    midday += city * vec3(.085,.09,.08) - windows * vec3(.36,.32,.24);
    midday += room * vec3(.04,.032,.015);
    vec3 shade = mix(vec3(.32,.37,.55), vec3(.17,.23,.41), night);
    vec3 afterDark = neutral * shade;
    float leaf = (1. - smoothstep(.095,.15,uv.x)) * smoothstep(.55,.70,uv.y);
    float pool = mask.b * max(desk,leaf);
    afterDark += pool * (ink * vec3(.80,.52,.22) + vec3(.065,.022,.004));
    afterDark += mask.b * warmth * vec3(.16,.09,.035);
    afterDark += windows * vec3(.84,.57,.28) * (.80 + .20 * hash(floor(uv * vec2(152.,92.))));
    vec3 paint = mix(mix(ink, midday, noon), afterDark, twilight);
    // A traveling reflection and a falloff on the wood link the layers.
    float reflection = exp(-abs(uv.x - sun.x) * 38.) * water;
    paint = mix(paint, neutral, dusk * streak * (1. - smoothstep(.32,.6,sun.x)));
    paint += reflection * vec3(.17,.118,.056) * (dusk + noon * .55);
    paint += desk * dusk * vec3(.086,.042,.016) * (1. - abs(uv.x - sun.x));
    paint = mix(paint, ink, lamp * .95);
    paint += twilight * vec3(.19,.11,.04) * exp(-length((uv - vec2(.158,.61))*vec2(31.,24.)));
    color = vec4(mix(paint, sky, skyMask), 1.);
}
