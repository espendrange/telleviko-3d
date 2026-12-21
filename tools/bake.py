# Bakes the flat's light into lightmaps with Cycles, from bake/scene.json (tools/bake-export.mjs).
#   blender -b -P tools/bake.py -- sky|lamps [samples]
# Writes bake/<pass>.png: the light on each baked surface (no surface colour), square-root encoded over a maximum
# kept in bake/<pass>.json, so the dark corners keep their precision in 8 bits. The page decodes it (engine/baked.js).
#   sky:   the sky's light through the windows and doors, and all its bounces; no sun (the page keeps the sun live)
#   lamps: the lamps' light (as white) and its bounces, the sky dark
import bpy, json, math, os, sys
import numpy as np

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PASS, SAMPLES = (args + ['sky'])[0], int((args + ['', '512'])[1])
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = json.load(open(os.path.join(ROOT, 'bake', 'scene.json')))
SIZE = S['size']

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# three.js (x right, y up, z towards you) -> Blender (x, -z, y)
def B(x, y, z): return (x, -z, y)

def colour_material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 1.0
    if 'Specular IOR Level' in bsdf.inputs: bsdf.inputs['Specular IOR Level'].default_value = 0.0
    return m

def mesh(name, P, C, U=None, orient=False):
    n = len(P) // 9; verts = [B(*P[i * 3:i * 3 + 3]) for i in range(n * 3)]; faces = [(i * 3, i * 3 + 1, i * 3 + 2) for i in range(n)]
    if orient:
        # a baked face must face into its room: floors up, ceilings down (they are drawn double-sided in the page)
        for i, f in enumerate(faces):
            a, b, c = (np.array(verts[k]) for k in f); nz = np.cross(b - a, c - a)
            nz = nz / (np.linalg.norm(nz) + 1e-12)
            if abs(nz[2]) > .9 and ((a[2] > 1.2) == (nz[2] > 0)): faces[i] = (f[0], f[2], f[1])
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for i, poly in enumerate(me.polygons):
        c = C[i]
        for li in poly.loop_indices: col.data[li].color = (c[0], c[1], c[2], 1)
    if U:
        uv = me.uv_layers.new(name='LM')
        for i, poly in enumerate(me.polygons):
            f = faces[i]
            for li, vi in zip(poly.loop_indices, f): uv.data[li].uv = (U[vi * 2], U[vi * 2 + 1])
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); ob.data.materials.append(colour_material(name + 'M'))
    return ob

# receivers: one object; occluders: one object (the lamps' own glowing parts left out: they would wrap the bulbs)
R = {'P': [], 'U': [], 'C': []}
for r in S['receivers']: R['P'] += r['P']; R['U'] += r['U']; R['C'] += r['C']
rec = mesh('receivers', R['P'], R['C'], R['U'], orient=True)
O = {'P': [], 'C': []}
for o in S['occluders']:
    if o.get('glow'): continue
    O['P'] += o['P']; O['C'] += o['C']
mesh('occluders', O['P'], O['C'])

# world: a sky above and a darker ground below the horizon, or nothing
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
if PASS == 'sky':
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    ramp.color_ramp.elements[0].position = .45; ramp.color_ramp.elements[0].color = (.16, .16, .13, 1)   # ground: grass, roads, the fjord
    ramp.color_ramp.elements[1].position = .55; ramp.color_ramp.elements[1].color = (.62, .72, .85, 1)   # sky
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 1.0
else:
    bg.inputs['Color'].default_value = (0, 0, 0, 1)

def kelvin(k):
    t = k / 100
    r = 255 if t <= 66 else 329.698727446 * (t - 60) ** -.1332047592
    g = 99.4708025861 * math.log(t) - 161.1195681661 if t <= 66 else 288.1221695283 * (t - 60) ** -.0755148492
    b = 255 if t >= 66 else 0 if t <= 19 else 138.5177312231 * math.log(t - 10) - 305.0447927307
    srgb = [min(255, max(0, v)) / 255 for v in (r, g, b)]
    return tuple(((c + .055) / 1.055) ** 2.4 if c > .04045 else c / 12.92 for c in srgb)

if PASS == 'lamps':
    for i, e in enumerate(S['lights']):
        spot = e['kind'] == 'spot'; L = bpy.data.lights.new(f'L{i}', 'SPOT' if spot else 'POINT')
        # white: the page tints the lamps' light with the eye's white balance at the hour
        L.energy = e['lm'] / 683 * 4 * math.pi * (1 if not spot else .5); L.color = (1, 1, 1); L.shadow_soft_size = .04 if spot else .1
        if spot: L.spot_size = e['angle'] or 1.2; L.spot_blend = .6
        ob = bpy.data.objects.new(f'L{i}', L); ob.location = B(e['x'], e['y'] - (.02 if spot else 0), e['z']); sc.collection.objects.link(ob)   # spots point down by default

# bake the receivers' light, no colour, into a float image on their LM layout
img = bpy.data.images.new('lm', SIZE, SIZE, float_buffer=True, alpha=True); img.generated_color = (0, 0, 0, 0)   # alpha marks the baked texels
for m in rec.data.materials:
    tn = m.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = img; m.node_tree.nodes.active = tn
rec.data.uv_layers.active = rec.data.uv_layers['LM']
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for dev in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = dev; prefs.get_devices(); gpus = [d for d in prefs.devices if d.type == dev]
        if gpus:
            for d in prefs.devices: d.use = d.type == dev
            sc.cycles.device = 'GPU'; print('device', dev, [d.name for d in gpus]); break
    except Exception as ex: print('no', dev, ex)
# every texel gets every sample: adaptive sampling stopped early in the dim corners and left them mottled
sc.cycles.samples = SAMPLES; sc.cycles.use_adaptive_sampling = False; sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 5
bk = sc.render.bake; bk.use_pass_direct = True; bk.use_pass_indirect = True; bk.use_pass_color = False; bk.margin = 3; bk.margin_type = 'EXTEND'
for o in sc.objects: o.select_set(o == rec)
bpy.context.view_layer.objects.active = rec
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=3)

raw = np.array(img.pixels[:], dtype=np.float32).reshape(SIZE, SIZE, 4); px, a = raw[..., :3], (raw[..., 3:] > .5).astype(np.float32)
# The noise left in the dim corners reads as a mottled wall at 1.4 cm a texel. A small blur over the baked texels only
# (a normalised convolution: empty texels between charts count for nothing) takes it out; shadows are soft anyway.
def blur(x, r=4, sigma=1.6):
    k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * sigma * sigma)); k /= k.sum(); out = x.copy()
    for ax in (0, 1):
        acc = np.zeros_like(out)
        for i, w in enumerate(k): acc += w * np.roll(out, i - r, axis=ax)
        out = acc
    return out
px = np.where(a > 0, blur(px * a) / np.maximum(blur(a), 1e-6), 0)
mx = float(np.percentile(px[px > 0], 99.7)) if (px > 0).any() else 1.0
enc = np.sqrt(np.clip(px / mx, 0, 1))
out = bpy.data.images.new('out', SIZE, SIZE, alpha=False); out.colorspace_settings.name = 'Non-Color'
out.pixels[:] = np.concatenate([enc, np.ones((SIZE, SIZE, 1), np.float32)], axis=2).ravel()
out.filepath_raw = os.path.join(ROOT, 'bake', PASS + '.png'); out.file_format = 'PNG'; out.save()
json.dump({'max': mx, 'check': S['check'], 'samples': SAMPLES}, open(os.path.join(ROOT, 'bake', PASS + '.json'), 'w'))
print('baked', PASS, 'max', mx)
