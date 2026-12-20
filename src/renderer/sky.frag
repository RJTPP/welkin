#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;

uniform sampler2D master;
uniform sampler2D original;
uniform int season;
uniform sampler2D daylight;
uniform sampler2D regions;
uniform vec2 sun;
uniform vec2 moon;
uniform float phase;
uniform float altitude;
uniform float cycle;
uniform vec4 cloudOrigins;
uniform float day;
uniform float night;
uniform int eventKind;
uniform float flight;
uniform float morning;
uniform float lamps;

const vec2 aspect = vec2(1.5, 1.);
const vec2 size = vec2(1536., 1024.);
const vec2 paintedSun = vec2(1017.5, 587.5) / size;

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
    // Whole harmonics keep the endpoints identical, including the derivative.
    float twinkle = .87 + .13 * sin((41. + floor(n * 16.)) * cycle + n * 120.);
    return smoothstep(.62, .99, n) * exp(-radius * radius * 900.) * twinkle;
}

float disc(float d, float radius, float pixelHeight) {
    float aa = max(.0004, pixelHeight * .6);
    return 1. - smoothstep(radius - aa, radius + aa, d);
}

// Keep the brushwork, but lift the disc and its hot spot out of the paint.
// At the original sunset position this returns the full painted color.
vec3 cleanSky(vec3 ink) {
    float oldDisc = length((uv - paintedSun) * aspect);
    vec3 neighbor = textureLod(master, uv - vec2(.022, .002),0.).rgb;
    return mix(neighbor, ink, smoothstep(.014, .020, oldDisc));
}

vec3 horizon(vec3 base) {
    float hot = exp(-length((uv - paintedSun) * vec2(10., 17.)));
    float rim = smoothstep(.12, .61, uv.y);
    float facing = exp(-pow(abs(uv.x - sun.x) * 3.7, 2.));
    float alignment = 1. - smoothstep(.0, .048, abs(sun.x - paintedSun.x));
    vec3 evening = base - (1. - alignment) * hot * vec3(.25,.058,-.07);

    // Pale mint above a band of rose and apricot. Blue pigment carries cloud
    // detail even where the sun baked warm color into the original horizon.
    float tone = dot(base, vec3(.22,.53,.25));
    vec3 dawn = mix(vec3(.21,.51,.79), vec3(.83,.72,.85), rim);
    dawn += 1.10 * (tone - mix(.46,.62,rim) - .056 * hot);
    dawn += vec3(.18,.06,-.05) * max(0., base.r - base.g);
    dawn += vec3(.16,.10,-.085) * facing * rim;
    vec3 sky = mix(evening, dawn, morning);
    float twilight = 1. - smoothstep(-6., 1., altitude);
    vec3 blueHour = vec3(.016,.068,.27) + (tone - .035 * hot) * vec3(.38,.50,.78)
                  + rim * facing * vec3(.57,.19,.015);
    return mix(sky, blueHour, twilight);
}

// A fixed pattern of broad seas and smaller relief. The illumination moves
// over the painting, while detail smaller than a screen pixel fades away.
float lunarSurface(vec2 q, float side, float edge) {
    vec2 z = q + .036*sin(13.*q.yx + 2.*sin(7.*q.xy)) + .017*sin(29.*q.xy + q.yx*5.);
    float basin = length((z-vec2(-.32,-.29))*vec2(.96,1.14)) - .38;
    basin = min(basin, length((z-vec2(-.60,.08))*vec2(1.,.75)) - .21);
    basin = min(basin, length(z-vec2(.22,-.27)) - .235);
    basin = min(basin, length((z-vec2(.43,-.035))*vec2(.8,1.)) - .20);
    basin = min(basin, length(z-vec2(.69,-.31)) - .117);
    basin = min(basin, length((z-vec2(-.25,.34))*vec2(1.,1.3)) - .18);
    float sea = 1. - smoothstep(-.12,.065,basin);
    float markings = 1.36 * (sea*.22 + .024*sin(8.*z.y+3.*z.x)*cos(9.*z.x));
    const vec3 pits[10] = vec3[10](
        vec3(-.17,.53,.126), vec3(-.26,.03,.095), vec3(.35,.35,.113),
        vec3(.06,.42,.054), vec3(.11,-.6,.073), vec3(-.63,-.17,.066),
        vec3(.46,.59,.064), vec3(-.39,.62,.072), vec3(-.51,.28,.049), vec3(.56,-.17,.045));
    float relief = 0.;
    for (int k = 0; k < 10; k++) {
        vec2 u = (q-pits[k].xy)/pits[k].z;
        float d = length(u);
        float ring = exp(-15.*(d-.88)*(d-.88));
        float detail = smoothstep(.38,1.6,pits[k].z/(edge*1.8));
        relief += detail * (ring*(.16+.22*u.x*side) - .20*(1.-smoothstep(.25,.85,d)));
    }
    relief += .043*sin(48.*z.x+z.y*5.)*cos(41.*z.y)*(1.-smoothstep(.036,.08,edge));
    return mix(1., clamp(1.-markings+relief,.45,1.23), .60);
}

// Integrate two scatter widths over the illuminated part of each slice.
// Normalize against a full disk so a crescent lights only its bright limb.
vec2 lunarExposure(vec2 point, float fraction) {
    vec2 sum = vec2(0.), total = vec2(0.);
    const vec2 falloff = vec2(3.4,.63);
    for (int i = 0; i < 12; i++) {
        float y = (float(i)+.5)/6.-1.;
        float halfWidth = sqrt(1.-y*y);
        for (int j = 0; j < 6; j++) {
            float x = (float(j)+.5)/3.-1.;
            vec2 d = point - vec2(halfWidth*x,y);
            vec2 l = point - vec2(halfWidth*(1.-fraction+fraction*x),y);
            total += halfWidth * exp(-dot(d,d)*falloff);
            sum += halfWidth * fraction * exp(-dot(l,l)*falloff);
        }
    }
    return clamp(sum / max(total,vec2(1e-16)),0.,1.);
}

float moonFraction() {
    return .5 - .5*cos(phase*6.2831853);
}

vec3 moonLight(vec3 sky, float pixelHeight) {
    const float radius = .0264;
    vec2 q = (uv-moon)*aspect/radius;
    float r = length(q);
    float edge = max(.035, pixelHeight/radius*.55);
    float coverage = disc(r*radius,radius,pixelHeight);
    float fraction = moonFraction();
    float visible = (1.-smoothstep(.555,.594,moon.y)) * (1.-.85*day);
    if (visible == 0. || fraction <= 0. || r >= 14.) return sky;

    float side = sin(phase*6.2831853);
    vec2 exposure = vec2(1.);
    // Past six radii the directional terms contribute less than 0.07
    // of one 8-bit level. Keep only the broad scatter out to 14 radii.
    if (r >= 6.) {
        exposure = vec2(0.);
    } else if (fraction < .99999 && day < 1.) {
        exposure = lunarExposure(vec2(side < 0. ? -q.x : q.x, q.y),fraction);
    }
    float haze = .32*exp(-2.6*max(0.,r-.85))*exposure.x
               + .19*exp(-.17*r*r)*exposure.y + .08*exp(-.034*r*r)*fraction;
    vec3 halo = vec3(.69,.79,1.) * haze * visible * (1.-day) * .65;
    if (coverage == 0.) return sky + halo;

    float depth = sqrt(max(0.,1.-dot(q,q)));
    float incidence = q.x*side - depth*cos(phase*6.2831853);
    float light = smoothstep(-edge,edge,incidence);
    float height = clamp((.56-moon.y)/.33,0.,1.);
    vec3 tint = mix(vec3(.83,.86,.91),vec3(.955,.969,1.),height);
    float tone = .69 + .22*sqrt(depth) + .09*smoothstep(0.,.57,incidence);
    float surface = lunarSurface(q,side,edge);
    vec3 earth = mix(sky,vec3(.23,.30,.44),.45*sqrt(fraction)*(1.-fraction)*(1.-day));
    vec3 disk = mix(earth * mix(1.,surface,.58), tint*tone*surface, light);
    return mix(sky+halo, disk, coverage*visible*smoothstep(0.,.001,fraction));
}

// Moonlight follows the same sky sample and ten-minute ripple clock.
// Only water receives a moving reflection. Cool pigments catch diffuse
// light on the roofs, leaving warm panes and the bridge silhouette intact.
void reflectedMoon(vec3 ink, float sky, float water, inout vec3 outside, inout vec3 lit) {
    if (uv.y <= .592 || uv.y >= .8 || night <= 0. || moon.y >= .594) return;
    float elevation = clamp((.594-moon.y)/.46,0.,1.);
    float flux = .56 * night * pow(moonFraction(),1.35) * smoothstep(0.,.125,elevation)
               * (.55+.45*sqrt(elevation));
    float dx = uv.x - moon.x;
    float reach = exp(-dx*dx*8.);
    vec3 silver = vec3(.72,.83,1.) * flux;
    if (water > 0.) {
        float depth = smoothstep(.642,.766,uv.y);
        float a = sin(uv.y*594.+uv.x*41.+cycle*47.);
        float b = sin(uv.y*988.-uv.x*93.-cycle*73.+a);
        float broken = .55+.45*sin(uv.x*225.+uv.y*420.+cycle*19.);
        float path = (dx+(.005+.009*depth)*a)/(.011+.025*depth);
        float streak = exp(-path*path)*(.105+.58*smoothstep(.25,.97,b)*(.32+.68*broken));
        float mist = .105*exp(-dx*dx*85.)+.035*reach;
        outside += silver * water * (mist+streak);
    }
    float cool = smoothstep(-.04,.085,ink.b-ink.r);
    float planes = cool*smoothstep(.18,.55,ink.g)*smoothstep(.624,.70,uv.y);
    float rim = smoothstep(.01,.18,ink.g-textureLod(master,uv-vec2(0.,2.)/size,0.).g);
    float bridge = (1.-smoothstep(.006,.015,abs(uv.y-.666)))
                 * smoothstep(.51,.55,uv.x)*(1.-smoothstep(.71,.73,uv.x));
    outside += silver*(1.-sky)*(1.-water)*(1.-bridge)*planes*(.36+.64*reach)*(.115+.12*rim);
    float sill = smoothstep(.791,.797,uv.y)*(1.-smoothstep(.797,.800,uv.y));
    lit += silver*sill*reach*.075*smoothstep(.17,.41,ink.g);
}

vec3 skyLight(vec3 ink, float pixelHeight) {
    // Keep the horizon brushwork in place at twilight. Only the translucent
    // highlights of the upper clouds drift over it.
    vec3 clouds = textureLod(daylight, cloudOrigins.xy + uv * vec2(.84, 1.43),0.).rgb;
    vec3 wisps = textureLod(daylight, cloudOrigins.zw + uv * vec2(.76, 1.36),0.).rgb;
    float veil = smoothstep(.48, .96, wisps.r);
    vec3 blue = mix(clouds, wisps, veil * .19);
    vec3 lowSun = horizon(ink) + veil * vec3(.045,.034,.030) * (1. - smoothstep(.24,.57,uv.y));
    vec3 sky = mix(lowSun, blue, day);
    vec3 dark = vec3(.017,.030,.097) + ink.b * vec3(.045,.065,.139)
              + vec3(.064,.067,.11) * smoothstep(.21,.64,uv.y);
    sky = mix(sky, dark, night);
    sky += starField(uv) * night * (1. - smoothstep(.48, .61, uv.y));

    float d = length((uv - sun) * aspect);
    float direct = smoothstep(-1.7,.3, altitude);
    vec3 sunlight = mix(vec3(1.,.91,.74), vec3(1.,1.,.96), day);
    sky += sunlight * direct * (.29 * exp(-30. * d) + .074 * exp(-7. * d));
    sky = mix(sky, sunlight, disc(d, .013, pixelHeight) * direct);

    return moonLight(sky,pixelHeight);
}

// Keep high-frequency ripples while removing the broad painted shaft.
// Move only the warm glints. The water surface, banks and bridge stay put.
vec3 river(vec3 ink) {
    // In the brightest glints the red channel clips. Compress the glints
    // toward the surrounding water value while keeping their small ripples.
    float glints = smoothstep(-.065,.21,ink.r - ink.b);
    float ripple = mix(dot(ink, vec3(.20,.17,.63)), .66 + .105 * (ink.g - .68), glints);
    vec3 water = mix(vec3(.37,.40,.65), vec3(.49,.68,.86), day)
               + (ripple - .665) * 1.23;
    water += vec3(.22,.14,.11) * (1. - day);
    float dusk = (1. - day) * (1. - morning) * smoothstep(-6.,.5,altitude);
    float offsetX = uv.x - sun.x;
    vec3 glint = textureLod(master, vec2(paintedSun.x + clamp(offsetX,-.05,.05), uv.y),0.).rgb;
    float shine = smoothstep(.02,.39,glint.r - glint.b)
                * (1. - smoothstep(.015,.05,abs(offsetX)));
    water = mix(water, vec3(1.,.73,.56) + .8 * (glint.g - .71), dusk * shine);
    float reach = exp(-abs(offsetX) * 49.);
    water += reach * smoothstep(-2.,1.,altitude) * (.50 + ripple) *
             mix(vec3(.17,.11,.046),vec3(.055,.047,.03),day);
    // Short horizontal glints travel across the existing ripples. Keep the
    // banks, bridge and reflection axis fixed, even at the loop boundary.
    float swell = sin(uv.y * 383. + uv.x * 63. + cycle * 47.);
    float wave = sin(uv.y * 673. - uv.x * 118. - cycle * 73. + 1.3 * swell);
    float shimmer = smoothstep(.16, 1., wave) * (.65 + .35 * swell) - .22;
    water += shimmer * (.022 + .084 * reach + .046 * shine) * vec3(1.,.94,.82);
    float dim = 1. - smoothstep(-12.,2.,altitude);
    return water * mix(vec3(1.),vec3(.16,.22,.39),dim);
}

vec3 skyline(vec3 ink) {
    // Pink pigment in the distant mountain pass belongs to the ridge.
    // Treat it as haze rather than cutting holes for moving sky or lights.
    float haze = (1. - smoothstep(.614,.627,uv.y)) * smoothstep(.45,.65,ink.r);
    ink = mix(ink, vec3(.32,.37,.57) + .28 * (ink.b - .6), haze);
    // Isolate warm windows before lighting the walls. Distant hills fade
    // into cool air, while nearer rooftops keep dark ink outlines.
    float panes = smoothstep(.32,.63,ink.r) * smoothstep(-.08,.13,ink.r - ink.b);
    float distanceHaze = 1. - smoothstep(.597,.731,uv.y);
    vec3 city = mix(ink, vec3(.25,.31,.44) + .13 * ink.g, panes);
    vec3 sunny = city * vec3(1.15,1.18,1.08) + vec3(.064,.08,.064);
    sunny += distanceHaze * vec3(.094,.126,.11);
    vec3 morningFog = vec3(.12,.12,.094) * morning * (1. - night) * (.35 + distanceHaze);
    city = mix(city + morningFog, sunny, day);
    city *= mix(vec3(1.), vec3(.315,.385,.595), lamps);
    city *= 1. - night * .25;
    // Neighbouring panes share a schedule. The painted address alone
    // determines its fade, so revisiting any instant gives the same lights.
    float group = hash(floor(uv * size / vec2(34.,19.)));
    float start = group * .58;
    float lit = smoothstep(start, start + .42, lamps) * smoothstep(.606,.638,uv.y);
    // Light on the bridge and far bank is reflected sun, not window light.
    float bridge = (1. - smoothstep(.032,.066, abs(uv.x - paintedSun.x)))
                 * smoothstep(.631,.64,uv.y) * (1. - smoothstep(.689,.704,uv.y));
    return mix(city, ink * vec3(1.14,1.02,.91), panes * lit * (1. - bridge));
}

// Project the cup onto the bare wood away from the sun. At high noon
// the long diagonal collapses to a short contact shadow under its foot.
float cupShadow(vec2 point) {
    vec2 delta = point - vec2(472.,908.);
    vec2 axis = vec2((.5 - sun.x) * 730., 29. - day * 16.);
    vec2 scale = vec2(.021,.081);
    float t = clamp(dot(delta * scale,axis * scale) / dot(axis * scale,axis * scale),0.,1.);
    float d = length((delta - t * axis) * scale);
    return 1. - smoothstep(.81,1.09 + t * .13,d);
}

vec3 interior(vec3 ink, float wood) {
    vec2 p = uv * size;
    // Borrow grain from the next sunlit strip to lift the fixed shadow
    // under the cup. Only the bare desk can receive this patch.
    vec2 foot = p - vec2(531.,913.);
    foot.y -= .12 * foot.x;
    float patchWeight = 1. - smoothstep(.87,1.32,length(foot / vec2(82.,23.)));
    vec2 grainUV = uv + vec2(89.,-39.) / size;
    vec3 grainSample = textureLod(master,grainUV,0.).rgb;
    ink = mix(ink,grainSample,wood * patchWeight);
    float warm = smoothstep(.02,.44,ink.r - ink.b);
    vec3 neutral = mix(ink, ink.g * vec3(1.06,1.,.98), warm * (season == 0 ? .81 : .81 - .41 * smoothstep(-3., 15., altitude)));
    // The blue channel preserves grain under the copper light on the desk.
    float relief = (ink.g - .5 * (textureOffset(master,uv,ivec2(0,-4)).g
                                   + textureOffset(master,uv,ivec2(0,4)).g)) * (1. - patchWeight);
    vec3 grain = vec3(.32,.205,.148) + (ink.b - .24) * .5 + (ink.g - .26) * .21
               + .44 * clamp(relief,-.10,.10);
    neutral = mix(neutral,grain,wood * .85);

    float side = (sun.x - .5) / .165;
    float band = uv.y - .89 + side * (uv.x - .37) * .23 + .035 * relief;
    float beam = 1. - smoothstep(.031,.063,abs(band));
    beam += .37 * (1. - smoothstep(.003,.011,abs(band - .073)));
    beam *= 1. + clamp(relief * 2.,-.26,.26);
    float evening = (1. - morning) * (1. - day) * smoothstep(-3.,1.,altitude);
    neutral = mix(neutral,ink,wood * evening * .82);
    float visible = smoothstep(-3.,3.,altitude);
    float shadow = cupShadow(p) * wood;
    vec3 light = mix(vec3(.98,.50,.21),vec3(1.,.81,.61),morning);
    vec3 room = neutral * mix(vec3(.78,.85,1.),vec3(1.22,1.24,1.24),day);
    room = mix(room,ink,visible * evening * (1. - wood) * .89);
    float shaft = mix(.045 + .16 * neutral.r, .38 - .19 * evening, wood);
    room += visible * light * beam * (1. - day) * shaft;
    room *= 1. - visible * shadow * .51;
    room += day * (.029 + wood * .058);
    room *= mix(vec3(1.), vec3(.27,.34,.51), lamps);

    vec2 local = p - vec2(253.,625.);
    float opening = length(vec2(local.x / 66.,(local.y + .313 * local.x) / 17.));
    float bulb = (1. - smoothstep(.87,1.10,opening)) * smoothstep(.34,.82,ink.r);
    float pool = 1. - smoothstep(.06,.355,length((uv - vec2(.159,.824)) * aspect));
    float bounce = pool * smoothstep(.638,.811,uv.y);
    float glow = smoothstep(.0, 1., lamps);
    room += glow * bounce * (ink * vec3(.81,.56,.32) + vec3(.083,.045,.018));
    room += glow * vec3(.23,.112,.041) * exp(-length(local * vec2(.013,.041)));
    return mix(room,ink * mix(vec3(.66,.74,.80),vec3(1.),glow),bulb);
}

// Restrict the flock to the band above the skyline. The room mask
// places the birds behind the vine and the window frame.
vec3 flock(vec3 background) {
    vec2 p = uv * size - vec2(85. + 1340. * flight, 434. - 129. * sin(flight * 2.8));
    if (p.x < -180. || p.x > 18. || abs(p.y) > 65.) return background;
    const float offsets[5] = float[5](0.,23.,-17.,34.,-35.);
    for (int i = 0; i < 5; ++i) {
        float j = float(i);
        vec2 local = (p - vec2(-39. * j, offsets[i] + 6. * sin(13. * flight + j))) / (1. - .066 * j);
        float span = abs(local.x) / 15.;
        if (span > 1.) continue;
        float beat = sin(6.283185 * (flight * 28. + j * .28));
        float tip = beat * 8. * (.62 + .38 * cos(19. * flight)) - 3.;
        float wing = mix(1., tip, span) - 3. * sin(span * 3.14);
        float coverage = 1. - smoothstep(.0, 1.6, abs(local.y - wing) - (1. - span));
        float fade = smoothstep(0., .11, flight) * smoothstep(0., .13, 1. - flight);
        background = mix(background, vec3(.14,.13,.22), coverage * fade);
    }
    return background;
}

// Roll highlights into the available range while retaining channel ratios.
vec3 shoulder(vec3 rgb) {
    float peak = max(rgb.r,max(rgb.g,rgb.b));
    float excess = max(peak - .70, 0.);
    float mapped = .70 + .29 * (1. - exp(-excess/.29));
    return peak > .70 ? rgb * (mapped/peak) : rgb;
}

vec3 passingDetail(vec3 background) {
    if (eventKind == 1) return flock(background);
    float t = flight;
    float fade = smoothstep(0.,.1,t) * smoothstep(0.,.14,1.-t);
    vec2 p = uv * size;
    if (eventKind == 3) {
        vec2 q = p-vec2(846.+249.*t,685.-10.*t+7.*t*t);
        if (abs(q.x)>18. || abs(q.y)>12.) return background;
        float head = .55*exp(-dot(q,q)/35.) + .60*(1.-smoothstep(1.,3.4,length(q)));
        float tail = 1.-smoothstep(1.,3.,length(q+vec2(8.,0.)));
        return background + fade*(vec3(1.,.78,.37)*head + vec3(.82,.22,.08)*tail);
    }
    vec2 q = p - vec2(1098.-478.*t,94.+245.*t);
    vec2 trail = normalize(vec2(478.,-245.));
    float along = dot(q, trail);
    float across = abs(dot(q,vec2(-trail.y,trail.x)));
    float line = (1.-smoothstep(.2,2.,across)) * step(0.,along)
               * (1.-smoothstep(0.,max(1.,min(1.,4.*t)*(1.-t)*190.),along));
    return background + vec3(.95,.94,1.) * fade * (line + .8*exp(-dot(q,q)/12.));
}

void main() {
    vec3 ink = texture(master, uv).rgb;
    // The ridge and the river are separated by a clear band in the
    // artwork. Split their shared channel inside it, away from AA edges.
    vec2 packedMask = texture(regions, uv).rg;
    float lower = step(.63,uv.y);
    vec3 mask = vec3(packedMask.r*(1.-lower), packedMask.r*lower, packedMask.g);
    // Fine leaves and stems use the original pigment as a matte. Keep the
    // test local so that violet clouds elsewhere never turn into foliage.
    float vine = step(mix(.816,.906,smoothstep(.16,.20,uv.y)),uv.x) * (1. - step(.565,uv.y));
    float foliage = max(1. - smoothstep(.24,.43,ink.b), smoothstep(.105,.17,ink.g - ink.b));
    float leaves = vine * foliage;
    float plant = (1. - step(.155,uv.x)) * step(.544,uv.y) *
                  max(1. - smoothstep(.19,.34,ink.b),smoothstep(-.023,.025,ink.g - ink.b));
    float room = max(mask.b,max(leaves,plant));
    float wood = step(.8,uv.y) * mask.g;
    float water = mask.g - wood;
    // Dark roof details may occlude the aperture. Nothing below the
    // traced ridge can become a second opening into the sky.
    float edge = smoothstep(.54,.58,uv.y) * smoothstep(.46,.61,uv.x);
    float sky = mask.r * mix(1.,smoothstep(.31,.48,ink.r),edge);
    // Compute derivatives before the material branches. At a filtered
    // boundary, evaluate both sides so the painted edges remain smooth.
    float pixelHeight = fwidth(uv.y);
    vec3 outside = vec3(0.);
    if (sky < 1. && room < 1.) {
        if (water < 1.) outside = skyline(ink);
        if (water > 0.) outside = mix(outside,river(ink),water);
    }
    if (sky > 0. && room < 1.) outside = mix(outside,skyLight(cleanSky(ink),pixelHeight),sky);
    vec3 lit = room > 0. ? interior(ink,wood) : vec3(0.);
    bool seasonal = season == 1 || season == 3;
    bool autumn = season == 3;
    // Only daylight and twilight. At night take the original path.
    if (season != 0 && altitude > -3.) {
        lit = mix(lit, shoulder(lit), smoothstep(-3.,8.,altitude));
        float activeLight = smoothstep(-3., 2., altitude);
        // Keep green pigment out of the room's sunset-neutralization pass.
        float green = smoothstep(.035,.19,ink.g-ink.b);
        float leafMask = max(leaves,plant) * green * (1.-mask.b);
        vec3 leaf = ink * vec3(.69, .83, .78) + vec3(.012,.018,.035);
        leaf *= mix(vec3(.83,.88,1.),vec3(1.08,1.11,1.06),day);
        leaf += vec3(.028,.032,.023)*day;
        lit = mix(lit,shoulder(leaf),activeLight*leafMask);
        // Pink petals have more blue relative to green than amber panes.
        // Keep the existing skyline for windows, walls and the river.
        float pink = smoothstep(.018,.145,ink.r-ink.g)
                   * smoothstep(-.094,.002,ink.b-ink.g)
                   * smoothstep(.30,.62,ink.r);
        float garden = smoothstep(.022,.09,ink.g-ink.b)
                     * smoothstep(-.01,.045,ink.g-ink.r)
                     * smoothstep(.26,.46,ink.g);
        float vegetation = max(pink,garden) * (1.-water) * (1.-sky)
                         * smoothstep(.60,.625,uv.y);
        vec3 foliageColor = mix(ink,ink*vec3(1.02,1.09,1.10)+vec3(.035,.045,.05),day);
        foliageColor *= mix(vec3(.83,.82,.90),vec3(1.),day);
        foliageColor += vec3(.012,.045,.085)*morning*(1.-day);
        float distant = 1.-smoothstep(.61,.78,uv.y);
        foliageColor = mix(foliageColor,vec3(.55,.63,.76),distant*.29);
        outside = mix(outside,shoulder(foliageColor),activeLight*vegetation);
    }
    // Treat clusters of warm seasonal pigment separately from isolated panes.
    if (seasonal && uv.y>.60 && uv.y<.8 && room==0. && sky==0. && water==0.) {
        float coverage=0.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) {
            vec3 p=textureLod(master,uv+vec2(x,y)*vec2(6./1536.,5./1024.),0.).rgb;
            coverage+=smoothstep(.06,.21,p.r-p.g)*smoothstep(.23,.49,p.r);
        }
        float clusterWeight=smoothstep(1.5,5.5,coverage);
        float tint=smoothstep(.045,.17,ink.r-ink.g)*smoothstep(.24,.47,ink.r);
        vec3 ref=textureLod(original,uv,0.).rgb;
        float pane=smoothstep(.32,.52,ref.r)*smoothstep(-.08,.06,ref.r-ref.b);
        float canopy=clusterWeight*tint*(1.-pane)*smoothstep(.60,.631,uv.y);
        if(autumn) {
            vec3 pigment=ink*vec3(1.04,1.14,1.04)+vec3(.03,.04,.018);
            pigment*=mix(vec3(.80,.78,.86),vec3(1.),day);
            pigment+=vec3(.012,.03,.06)*morning*(1.-day);
            pigment=mix(pigment,vec3(.54,.58,.72),.32*(1.-smoothstep(.61,.78,uv.y)));
            outside=mix(outside,shoulder(pigment),.77*canopy*smoothstep(-3.,4.,altitude));
        }
        float hot=smoothstep(.23,.68,max(outside.r,outside.g));
        outside*=1.-.19*night*hot*canopy;
    }
    reflectedMoon(ink,sky,water,outside,lit);
    if (eventKind != 0) outside = passingDetail(outside);
    color = vec4(mix(outside,lit,room),1.);
}
