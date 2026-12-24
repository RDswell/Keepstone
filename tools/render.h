// A small ray marcher for making Keepstone's sprites. Models are built from simple solids (render.h does the
// light, shadow and materials; models.c holds the models). Units are map tiles: x right, y towards the viewer, z up.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } V;
static inline V v(float x, float y, float z) { return (V){x, y, z}; }
static inline V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float s) { return v(a.x * s, a.y * s, a.z * s); }
static inline V had(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline V norm(V a) { return mul(a, 1 / (len(a) + 1e-9f)); }
static inline V cross(V a, V b) { return v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float mx(float a, float b) { return a > b ? a : b; }
static inline float mn(float a, float b) { return a < b ? a : b; }
static inline float fr(float x) { return x - floorf(x); }
static inline float ss(float a, float b, float x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
static inline float hash(int x, int y, int z) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; return (h & 0xffffff) / 16777216.f; }
static float noise(V p) {
  int x = floorf(p.x), y = floorf(p.y), z = floorf(p.z); float a = p.x - x, b = p.y - y, c = p.z - z; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
#define L(a, b, t) ((a) + ((b) - (a)) * (t))
#define H(i, j, k) hash(x + i, y + j, z + k)
  return L(L(L(H(0,0,0), H(1,0,0), a), L(H(0,1,0), H(1,1,0), a), b), L(L(H(0,0,1), H(1,0,1), a), L(H(0,1,1), H(1,1,1), a), b), c);
}
static float fbm(V p) { return noise(p) * .55f + noise(mul(p, 2.1f)) * .28f + noise(mul(p, 4.3f)) * .17f; }

enum { BOX, CYL, SPH, CAPS, CONV };
enum { PLAIN, STONE, TILES, THATCH, PLANKV, PLANKH, PLASTER, LEAF, ROCK, CLOTH, SKIN, METAL, SOIL, GLOW, BARK, STRIPE, COBBLE, NEEDLE };
typedef struct { int type, mat, np; V c, h, ax[3], a, b; float r, r1, bump, bf; V col; V pn[18]; float pd[18]; V bc; float br; } P;
#define MAXP 6000
static P ps[MAXP]; static int np;
static V O, AX[3]; static float SC = 1;             // current placement: offset, axes, scale
static V COL = {1, 1, 1}; static int MAT; static float BUMP, BF; // current material
static void reset(void) { np = 0; O = v(0, 0, 0); AX[0] = v(1, 0, 0); AX[1] = v(0, 1, 0); AX[2] = v(0, 0, 1); SC = 1; BUMP = 0; }
static V hex(unsigned h) { float r = (h >> 16 & 255) / 255.f, g = (h >> 8 & 255) / 255.f, b = (h & 255) / 255.f; return v(powf(r, 2.2f), powf(g, 2.2f), powf(b, 2.2f)); }
static void mat(int m, unsigned c) { MAT = m; COL = hex(c); BUMP = 0; }
static void bump(float a, float f) { BUMP = a; BF = f; }
static V W(V p) { p = mul(p, SC); return add(O, add(mul(AX[0], p.x), add(mul(AX[1], p.y), mul(AX[2], p.z)))); }
static V D(V p) { return add(mul(AX[0], p.x), add(mul(AX[1], p.y), mul(AX[2], p.z))); }
typedef struct { V o, a[3]; float s; } Frame;
static Frame push(void) { return (Frame){O, {AX[0], AX[1], AX[2]}, SC}; }
static void pop(Frame f) { O = f.o; memcpy(AX, f.a, sizeof AX); SC = f.s; }
static void at(float x, float y, float z) { O = W(v(x, y, z)); }
static void turn(int axis, float deg) { float a = deg * .0174533f, c = cosf(a), s = sinf(a); int i = (axis + 1) % 3, j = (axis + 2) % 3; V p = AX[i], q = AX[j]; AX[i] = add(mul(p, c), mul(q, s)); AX[j] = sub(mul(q, c), mul(p, s)); }
static P *newp(int t) { if (np >= MAXP) { fprintf(stderr, "too many parts\n"); exit(1); } P *p = &ps[np++]; memset(p, 0, sizeof *p); p->type = t; p->mat = MAT; p->col = COL; memcpy(p->ax, AX, sizeof AX); p->bump = BUMP; p->bf = BF; return p; }
static void box(float x0, float y0, float z0, float x1, float y1, float z1, float r) { P *p = newp(BOX); p->c = W(v((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); p->r = r * SC; p->h = v(fabsf(x1 - x0) / 2 * SC - p->r, fabsf(y1 - y0) / 2 * SC - p->r, fabsf(z1 - z0) / 2 * SC - p->r); }
static void cyl(float x, float y, float z0, float z1, float r0, float r1) { P *p = newp(CYL); p->c = W(v(x, y, (z0 + z1) / 2)); p->h.z = (z1 - z0) / 2 * SC; p->r = r0 * SC; p->r1 = r1 * SC; }
static void ell(float x, float y, float z, float a, float b, float c) { P *p = newp(SPH); p->c = W(v(x, y, z)); p->h = mul(v(a, b, c), SC); }
static void sph(float x, float y, float z, float r) { ell(x, y, z, r, r, r); }
static void caps(V a, V b, float r0, float r1) { P *p = newp(CAPS); p->a = W(a); p->b = W(b); p->r = r0 * SC; p->r1 = r1 * SC; p->c = mul(add(p->a, p->b), .5f); }
static P *conv(void) { return newp(CONV); }
static void plane(P *p, V n, V on) { n = norm(D(n)); p->pn[p->np] = n; p->pd[p->np++] = dot(n, W(on)); }
static void hull(P *p, float x0, float y0, float z0, float x1, float y1, float z1) { p->c = W(v((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); }

static float prim(const P *p, V q) {
  float d;
  switch (p->type) {
    case BOX: { V l = sub(q, p->c), a = v(fabsf(dot(l, p->ax[0])) - p->h.x, fabsf(dot(l, p->ax[1])) - p->h.y, fabsf(dot(l, p->ax[2])) - p->h.z); d = len(v(mx(a.x, 0), mx(a.y, 0), mx(a.z, 0))) + mn(mx(a.x, mx(a.y, a.z)), 0) - p->r; break; }
    case CYL: { V l = sub(q, p->c); float z = dot(l, p->ax[2]), x = dot(l, p->ax[0]), y = dot(l, p->ax[1]), r = sqrtf(x * x + y * y), h = p->h.z, k = p->r1 - p->r;
      float ax = r - mn(r, z < 0 ? p->r : p->r1), ay = fabsf(z) - h, t = cl(((p->r1 - r) * k + (h - z) * 2 * h) / (k * k + 4 * h * h), 0, 1), bx = r - p->r1 + k * t, by = z - h + 2 * h * t;
      d = (bx < 0 && ay < 0 ? -1 : 1) * sqrtf(mn(ax * ax + ay * ay, bx * bx + by * by)); break; }
    case SPH: { V l = sub(q, p->c); l = v(dot(l, p->ax[0]), dot(l, p->ax[1]), dot(l, p->ax[2])); float k0 = len(v(l.x / p->h.x, l.y / p->h.y, l.z / p->h.z)), k1 = len(v(l.x / (p->h.x * p->h.x), l.y / (p->h.y * p->h.y), l.z / (p->h.z * p->h.z))); float m = mn(p->h.x, mn(p->h.y, p->h.z)); d = k1 < 1e-6f ? -m : k0 * (k0 - 1) / k1; if (k0 < 1) d = mx(d, -m); break; }
    case CAPS: { V pa = sub(q, p->a), ba = sub(p->b, p->a); float h = cl(dot(pa, ba) / (dot(ba, ba) + 1e-9f), 0, 1); d = len(sub(pa, mul(ba, h))) - (p->r + (p->r1 - p->r) * h); break; }
    default: d = -1e9f; for (int i = 0; i < p->np; i++) d = mx(d, dot(q, p->pn[i]) - p->pd[i]);
  }
  if (p->bump && d < p->bump * 2) d += (noise(mul(q, p->bf)) - .5f) * p->bump * 1.4f + (noise(mul(q, p->bf * 2.3f)) - .5f) * p->bump * .7f;
  return d;
}
// Each cell of a grid lists only the parts that can be nearest somewhere inside it
#define GN 40
static int *cell[GN][GN][GN], ncell[GN][GN][GN]; static V g0, g1, gs;
static void grid(V lo, V hi) {
  g0 = lo; g1 = hi; gs = v((hi.x - lo.x) / GN, (hi.y - lo.y) / GN, (hi.z - lo.z) / GN); float r = len(gs) / 2 + .01f; static float d[MAXP]; static int l[MAXP];
  for (int z = 0; z < GN; z++) for (int y = 0; y < GN; y++) for (int x = 0; x < GN; x++) {
    V c = v(lo.x + (x + .5f) * gs.x, lo.y + (y + .5f) * gs.y, lo.z + (z + .5f) * gs.z); float m = 1e9f; for (int i = 0; i < np; i++) { d[i] = prim(&ps[i], c); m = mn(m, d[i] + ps[i].bump); }
    int n = 0; for (int i = 0; i < np; i++) if (d[i] - r - ps[i].bump * 2 <= m + r) l[n++] = i;
    free(cell[z][y][x]); cell[z][y][x] = malloc(n * sizeof(int) + 4); memcpy(cell[z][y][x], l, n * sizeof(int)); ncell[z][y][x] = n;
  }
}
static float map(V q, int *hit) {
  float ex = mx(mx(g0.x - q.x, q.x - g1.x), mx(mx(g0.y - q.y, q.y - g1.y), mx(g0.z - q.z, q.z - g1.z))); if (ex > 0) return ex + 1.f;
  int x = cl((q.x - g0.x) / gs.x, 0, GN - 1), y = cl((q.y - g0.y) / gs.y, 0, GN - 1), z = cl((q.z - g0.z) / gs.z, 0, GN - 1), n = ncell[z][y][x], *l = cell[z][y][x]; float d = 1e9f;
  for (int i = 0; i < n; i++) { float e = prim(&ps[l[i]], q); if (e < d) { d = e; if (hit) *hit = l[i]; } } return d;
}
static V SUN; 
static float shadow(V p, float reach) { float s = 1, t = .02f; for (int i = 0; i < 200 && t < reach; i++) { float d = map(add(p, mul(SUN, t)), 0); if (d < .0015f) return 0; s = mn(s, 8 * d / t); if (d >= 1) break; t += cl(d * .45f, .01f, .12f); } return ss(0, 1, s); }
static float occl(V p, V n) { float o = 0, w = 1; for (int i = 1; i <= 6; i++) { float h = .025f * i * i * .8f + .01f, d = map(add(p, mul(n, h)), 0); o += mx(0, h - d) / h * w * .3f; w *= .86f; } return cl(1 - o, 0, 1); }

// Colour and small surface relief for each material
static V surface(const P *p, V q, V *n, float *shine) {
  V c = p->col, m = *n; *shine = 0; float up = fabsf(m.z), u, w;
  if (p->type == CYL && p->ax[2].z > .9f && up < .8f) { V l = sub(q, p->c); u = atan2f(l.y, l.x) * mx(p->r, p->r1); } else u = fabsf(m.x) > fabsf(m.y) ? q.y : q.x;
  w = q.z;
  if (up > .85f) { u = q.x; w = q.y; }
  switch (p->mat) {
    case STONE: { float rh = .125f, row = floorf(w / rh), bw = .27f, x = u / bw + hash(row, 3, 1) , col = floorf(x), fx = fr(x), fy = fr(w / rh), h = hash(col, row, 7);
      if (h > .72f) { fx = fr(fx * 2); h = hash(col * 2 + (fx > .5f), row, 9); } float e = mn(mn(fx, 1 - fx) * bw * (hash(col, row, 7) > .72f ? .5f : 1), mn(fy, 1 - fy) * rh), g = ss(.002f, .013f, e);
      c = mul(c, (.8f + .34f * h) * (.93f + .16f * fbm(mul(q, 14)))); V warm = v(1.05f, .99f, .9f), cool = v(.93f, .99f, 1.08f); c = had(c, hash(col, row, 21) > .5f ? warm : cool); c = mul(c, .52f + .48f * g);
      float moss = ss(.62f, .8f, fbm(mul(add(q, v(9, 4, 2)), 3.1f)) + mx(0, .22f - q.z) * .7f); c = add(mul(c, 1 - moss * .45f), mul(v(.13f, .2f, .07f), moss * .45f)); m = add(m, mul(v(noise(mul(q, 40)) - .5f, noise(mul(q, 43)) - .5f, .5f - fy), .22f * g)); break; }
    case TILES: { float t = p->type == CYL ? q.z / .8f : q.z * 1.15f, rh = .085f, row = floorf(t / rh), bw = .095f, x = u / bw + (((int)row) & 1) * .5f, col = floorf(x), fx = fr(x) - .5f, fy = fr(t / rh), h = hash(col, row, 5);
      if (p->type == CYL) { V l = sub(q, p->c); float a = atan2f(l.y, l.x) / 6.2832f, k = 26; x = a * k + (((int)row) & 1) * .5f; col = floorf(x); fx = fr(x) - .5f; h = hash(col, row, 5); }
      float lip = fy - fx * fx * 1.3f; c = mul(c, .74f + .42f * h); c = mul(c, .58f + .42f * ss(.0f, .3f, lip) + .12f * ss(.5f, 1, fy)); c = mul(c, 1 - .3f * ss(.42f, .5f, fabsf(fx))); c = mul(c, .9f + .2f * noise(mul(q, 9))); m = add(m, v(fx * .35f, .16f * (1 - fy), .1f)); *shine = .12f; break; }
    case THATCH: { float s = noise(v(u * 55, q.z * 7, 1)), t = noise(v(u * 24, q.z * 4, 4)), lay = fr(q.z / .17f + noise(v(u * 7, 0, 2)) * .25f); c = mul(c, (.55f + .5f * s + .3f * t) * (.72f + .32f * ss(0, .35f, lay))); m = add(m, v((s - .5f) * .8f, 0, 0)); break; }
    case PLANKV: case PLANKH: { float a = p->mat == PLANKV ? u : w, b = p->mat == PLANKV ? w : u, pw = .092f, k = floorf(a / pw), f = fr(a / pw), g = noise(v(a * 60, b * 5, k)); c = mul(c, (.72f + .4f * hash(k, 4, 4)) * (.8f + .32f * g)); c = mul(c, .42f + .58f * ss(0, .1f, mn(f, 1 - f))); m = add(m, mul(v(1, 0, 0), (f - .5f) * .2f)); break; }
    case PLASTER: c = mul(c, .84f + .26f * fbm(mul(q, 6))); c = mul(c, .8f + .2f * ss(0, .22f, q.z)); break;
    case LEAF: { float a = noise(mul(q, 26)), b = noise(mul(q, 9)); c = mul(c, .5f + .62f * a + .3f * b); c = add(c, mul(v(.09f, .1f, .0f), ss(.55f, .9f, a) * .8f)); m = add(m, mul(v(noise(mul(q, 31)) - .5f, noise(mul(q, 33)) - .5f, noise(mul(q, 35)) - .5f), 1.5f)); break; }
    case NEEDLE: { float a = noise(v(atan2f(q.y - p->c.y, q.x - p->c.x) * 13, q.z * 16, 2)), b = noise(mul(q, 11)); c = mul(c, .5f + .7f * a + .25f * b); m = add(m, mul(v(noise(mul(q, 31)) - .5f, noise(mul(q, 33)) - .5f, noise(mul(q, 35)) - .3f), 1.1f)); break; }
    case ROCK: { float a = fbm(mul(q, 7)); c = mul(c, .72f + .5f * a); float k = ss(.62f, .72f, noise(v(q.x * 5 + q.z * 9, q.y * 5, 3))); c = mul(c, 1 - .2f * k); float moss = ss(.55f, .7f, noise(mul(q, 5))) * ss(.5f, .95f, m.z); c = add(mul(c, 1 - moss * .5f), mul(v(.15f, .23f, .07f), moss * .5f)); m = add(m, mul(v(noise(mul(q, 27)) - .5f, noise(mul(q, 29)) - .5f, noise(mul(q, 23)) - .5f), .35f)); break; }
    case CLOTH: c = mul(c, .86f + .22f * noise(v(q.x * 70, q.y * 70, q.z * 70))); m = add(m, mul(v(sinf(u * 26), 0, 0), .1f)); break;
    case SKIN: c = mul(c, .96f + .08f * noise(mul(q, 20))); break;
    case METAL: *shine = 1; c = mul(c, .8f + .3f * noise(mul(q, 24))); break;
    case SOIL: { float a = fbm(mul(q, 11)); c = mul(c, .6f + .75f * a); m = add(m, mul(v(noise(mul(q, 37)) - .5f, noise(mul(q, 33)) - .5f, 0), .7f)); break; }
    case BARK: { float a = noise(v(u * 40, q.z * 8, 1)); c = mul(c, .55f + .7f * a); m = add(m, v((a - .5f), 0, 0)); break; }
    case STRIPE: { int k = floorf(q.x / .135f); if (k & 1) c = hex(0xf4ead2); c = mul(c, .9f + .14f * noise(mul(q, 50))); break; }
    case COBBLE: { V k = mul(v(q.x, q.y, 0), 8.5f); float d1 = 9, d2 = 9; int id = 0; for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { int a = floorf(k.x) + i, b = floorf(k.y) + j; float dx = a + .15f + .7f * hash(a, b, 1) - k.x, dy = b + .15f + .7f * hash(a, b, 2) - k.y, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; id = a * 31 + b; } else if (d < d2) d2 = d; } float e = ss(.03f, .22f, sqrtf(d2) - sqrtf(d1)); c = mul(c, (.7f + .45f * hash(id, 2, 3)) * (.5f + .5f * e)); break; }
  }
  *n = norm(m); return c;
}
static float srgb(float x) { x = cl(x, 0, 1); return powf(x, 1 / 2.2f); }
static V grade(V c) { c = mul(c, 1.0f); c = v(c.x / (1 + c.x * .28f), c.y / (1 + c.y * .28f), c.z / (1 + c.z * .28f)); c = mul(c, 1.13f); float l = c.x * .3f + c.y * .59f + c.z * .11f; return add(v(l, l, l), mul(sub(c, v(l, l, l)), .96f)); }

// Picture of x0..x1, y0..y1 in screen tiles. gy and gz: how much depth and height show on screen.
static void render(const char *name, float x0, float y0, float x1, float y1, float ppt, float gy, float gz, float top, int aa, int ground) {
  int w = ceilf((x1 - x0) * ppt), h = ceilf((y1 - y0) * ppt); float *im = calloc(w * h * 6, 4); V dir = norm(v(0, -gz, -gy)); SUN = norm(v(-.62f, .42f, 1.05f));
  V lo = v(1e9f, 1e9f, 0), hi = v(-1e9f, -1e9f, top); lo.x = x0 - .5f; hi.x = x1 + .5f; lo.y = -2.5f; hi.y = y1 / gy + 2.f; lo.z = -.02f; grid(lo, hi);
  #pragma omp parallel for schedule(dynamic, 4)
  for (int j = 0; j < h; j++) for (int i = 0; i < w; i++) {
    float r = 0, g = 0, b = 0, a = 0, e = 0, sd = 0; // sd: shadow on the ground, kept apart so it never falls on top of other things
    for (int s = 0; s < aa * aa; s++) {
      float sx = x0 + (i + (s % aa + .5f) / aa) / ppt, sy = y0 + (j + (s / aa + .5f) / aa) / ppt;
      V o = v(sx, (sy + top * gz) / gy, top); float t = 0, end = top / (-dir.z); int hit = -1, ok = 0;
      for (int k = 0; k < 170 && t < end; k++) { float d = map(add(o, mul(dir, t)), &hit); if (d < .0022f) { ok = 1; break; } t += d * .82f; }
      if (ok) {
        V q = add(o, mul(dir, t)); const P *p = &ps[hit]; float ep = .003f; V n = norm(v(map(add(q, v(ep, 0, 0)), 0) - map(sub(q, v(ep, 0, 0)), 0), map(add(q, v(0, ep, 0)), 0) - map(sub(q, v(0, ep, 0)), 0), map(add(q, v(0, 0, ep)), 0) - map(sub(q, v(0, 0, ep)), 0)));
        V gn = n; float sh; V c = surface(p, q, &n, &sh); float nl = mx(0, dot(n, SUN)); float lit = nl > 0 ? shadow(add(q, mul(gn, .012f)), 6) : 0, ao = occl(q, gn);
        if (p->mat == LEAF || p->mat == NEEDLE) nl = nl * .8f + .2f * lit;
        V k = add(mul(v(2.05f, 1.78f, 1.36f), nl * lit), add(mul(v(.44f, .56f, .78f), (.55f + .45f * n.z) * ao), mul(v(.3f, .29f, .16f), (.5f - .5f * n.z) * ao)));
        k = add(k, mul(v(.2f, .19f, .2f), mx(0, n.y) * ao)); V out = had(c, k);
        if (sh > 0) { V hv = norm(sub(SUN, dir)); out = add(out, mul(v(1, .95f, .82f), sh * powf(mx(0, dot(n, hv)), 28) * lit * .55f)); if (sh > .5f) out = add(out, mul(c, .22f * mx(0, n.z))); }
        if (p->mat == GLOW) { out = add(mul(c, .62f), mul(out, .25f)); e += 1; }
        out = grade(out); r += srgb(out.x); g += srgb(out.y); b += srgb(out.z); a += 1;
      } else if (ground) { V q = add(o, mul(dir, end)); q.z = .004f; float s1 = 1 - shadow(q, 5), s2 = 1 - occl(q, v(0, 0, 1)), k = cl(s1 * .46f + s2 * .42f, 0, .7f), m = mn(mn(sx - x0, x1 - sx), mn(sy - y0, y1 - sy)); sd += k * ss(0, .3f, m); }
    }
    float *o = im + (j * w + i) * 6; float n = aa * aa; if (a > 0) { o[0] = r / a; o[1] = g / a; o[2] = b / a; } o[3] = a / n; o[4] = e / n; o[5] = a < n ? sd / (n - a) : .5f;
  }
  char f[300]; snprintf(f, 300, "%s/%s.raw", getenv("OUT") ? getenv("OUT") : "/tmp/bake", name); FILE *F = fopen(f, "wb"); int hd[2] = {w, h}; float m[3] = {x0, y0, ppt}; fwrite(hd, 4, 2, F); fwrite(m, 4, 3, F); fwrite(im, 4, w * h * 6, F); fclose(F); free(im);
  fprintf(stderr, "%s %dx%d, %d parts\n", name, w, h, np);
}
