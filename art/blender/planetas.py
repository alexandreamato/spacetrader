# Gera os planetas do Space Trader no Blender: um por recurso especial do sistema
# (a ordem segue specialResourceNames em src/engine/data/index.ts).
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P art/blender/planetas.py -- [indice ...]
#
# Superfície por textura procedural (ruído + rampa de cores), atmosfera como casca
# emissiva com fresnel e, em alguns, anel ou luas. Saída: assets/images/planets/<i>.png.

import bpy
import math
import os
import sys
from mathutils import Vector

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SAIDA = os.path.join(RAIZ, 'assets', 'images', 'planets')
TAM = int(os.environ.get('TAM', '512'))


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1,)


# (nome, cores da rampa, escala do ruído, detalhe, atmosfera, anel, luas, rugosidade, brilho noturno)
PLANETAS = [
    ('nothing_special', ['#1F4E8C', '#2E7D4F', '#7A8C5A', '#D9D2C0'], 3.0, 6, '#6FB7FF', False, 1, 0.6, None),
    ('mineral_rich', ['#3A2A3F', '#7A4E8C', '#B8860B', '#E8E0FF'], 6.0, 10, '#C38BFF', False, 2, 0.35, None),
    ('mineral_poor', ['#4A4A4A', '#6E6A64', '#8A857C', '#A8A39A'], 5.0, 8, None, False, 0, 0.9, None),
    ('desert', ['#8C4A1F', '#C9853A', '#E8B86B', '#F5DDA8'], 2.5, 5, '#FFB36B', False, 0, 0.8, None),
    ('lots_of_water', ['#05204F', '#0B3D91', '#1B6FD1', '#E8F4FF'], 2.0, 4, '#7FD4FF', False, 1, 0.2, None),
    ('rich_soil', ['#2A5A1E', '#3F8C2A', '#6B4A2A', '#9CCB5A'], 3.5, 6, '#8CFFB0', False, 0, 0.7, None),
    ('poor_soil', ['#5C4A3A', '#7A6650', '#8C7A5A', '#A89878'], 3.0, 6, '#C8B89A', False, 0, 0.85, None),
    ('rich_fauna', ['#0E5A3A', '#1F8C4A', '#4FBF5A', '#1B6FD1'], 4.0, 8, '#6BFFB0', False, 2, 0.6, None),
    ('lifeless', ['#2A2A30', '#4A4A55', '#6A6A75', '#9090A0'], 8.0, 12, None, False, 0, 0.95, None),
    ('weird_mushrooms', ['#3A0E4F', '#8C1F8C', '#FF4FD8', '#39FF14'], 4.0, 7, '#FF6BF0', False, 1, 0.5, None),
    ('lots_of_herbs', ['#1E4A1E', '#2F7A2F', '#7AB84A', '#C8E86B'], 5.0, 9, '#B8FF6B', False, 0, 0.7, None),
    ('artistic', ['#1B2A6F', '#BF40FF', '#FF6B35', '#FFD700'], 2.5, 3, '#FFD27A', True, 0, 0.4, None),
    ('warlike', ['#2A0A0A', '#6B1A12', '#B8321A', '#2A2A2A'], 4.0, 8, '#FF4A2A', False, 1, 0.75, '#FF6B1A'),
]


def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    cena = bpy.context.scene
    for motor in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try:
            cena.render.engine = motor
            break
        except TypeError:
            continue
    cena.render.resolution_x = TAM
    cena.render.resolution_y = TAM
    cena.render.film_transparent = True
    cena.render.image_settings.color_mode = 'RGBA'
    cena.eevee.taa_render_samples = 64
    cena.view_settings.view_transform = 'AgX'
    cena.view_settings.look = 'AgX - Punchy'
    mundo = bpy.data.worlds.new('mundo')
    cena.world = mundo
    mundo.use_nodes = True
    mundo.node_tree.nodes['Background'].inputs[1].default_value = 0.02
    return cena


def superficie(cores, escala, detalhe, rug, noite, semente):
    m = bpy.data.materials.new('superficie')
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    coord = nt.nodes.new('ShaderNodeTexCoord')
    mapa = nt.nodes.new('ShaderNodeMapping')
    mapa.inputs['Location'].default_value = (semente * 3.1, semente * 1.7, 0)
    ruido = nt.nodes.new('ShaderNodeTexNoise')
    ruido.inputs['Scale'].default_value = escala
    ruido.inputs['Detail'].default_value = detalhe
    ruido.inputs['Roughness'].default_value = 0.6
    rampa = nt.nodes.new('ShaderNodeValToRGB')
    el = rampa.color_ramp.elements
    el[0].position, el[0].color = 0.3, lin(cores[0])
    el[1].position, el[1].color = 0.7, lin(cores[-1])
    for i, c in enumerate(cores[1:-1]):
        e = el.new(0.3 + 0.4 * (i + 1) / (len(cores) - 1))
        e.color = lin(c)
    nt.links.new(coord.outputs['Object'], mapa.inputs['Vector'])
    nt.links.new(mapa.outputs['Vector'], ruido.inputs['Vector'])
    nt.links.new(ruido.outputs['Fac'], rampa.inputs['Fac'])
    nt.links.new(rampa.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rug
    # relevo
    relevo = nt.nodes.new('ShaderNodeBump')
    relevo.inputs['Strength'].default_value = 0.35
    nt.links.new(ruido.outputs['Fac'], relevo.inputs['Height'])
    nt.links.new(relevo.outputs['Normal'], p.inputs['Normal'])
    if noite:
        # rachaduras incandescentes (planeta em guerra)
        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs['Scale'].default_value = 7
        nt.links.new(mapa.outputs['Vector'], vor.inputs['Vector'])
        r2 = nt.nodes.new('ShaderNodeValToRGB')
        r2.color_ramp.elements[0].position = 0.0
        r2.color_ramp.elements[0].color = lin(noite)
        r2.color_ramp.elements[1].position = 0.035
        r2.color_ramp.elements[1].color = (0, 0, 0, 1)
        nt.links.new(vor.outputs['Distance'], r2.inputs['Fac'])
        nt.links.new(r2.outputs['Color'], p.inputs['Emission Color'])
        p.inputs['Emission Strength'].default_value = 3
    return m


def halo(cor):
    m = bpy.data.materials.new('halo')
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    saida = nt.nodes.new('ShaderNodeOutputMaterial')
    coord = nt.nodes.new('ShaderNodeTexCoord')
    grad = nt.nodes.new('ShaderNodeTexGradient')
    grad.gradient_type = 'SPHERICAL'
    rampa = nt.nodes.new('ShaderNodeValToRGB')
    e = rampa.color_ramp.elements
    # disco de raio 1 escalado a 1.3: a borda do planeta fica em fac = 1 - 1/1.3 = 0.23
    e[0].position, e[0].color = 0.0, (0, 0, 0, 1)
    e[1].position, e[1].color = 0.25, (1, 1, 1, 1)
    meio = e.new(0.1)
    meio.color = (0.18, 0.18, 0.18, 1)
    emis = nt.nodes.new('ShaderNodeEmission')
    emis.inputs['Color'].default_value = lin(cor)
    emis.inputs['Strength'].default_value = 2.5
    transp = nt.nodes.new('ShaderNodeBsdfTransparent')
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(coord.outputs['Object'], grad.inputs['Vector'])
    nt.links.new(grad.outputs['Fac'], rampa.inputs['Fac'])
    nt.links.new(rampa.outputs['Color'], mix.inputs['Fac'])
    nt.links.new(transp.outputs[0], mix.inputs[1])
    nt.links.new(emis.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], saida.inputs['Surface'])
    try:
        m.surface_render_method = 'BLENDED'
    except AttributeError:
        m.blend_method = 'BLEND'
    return m


def esfera(loc, raio, m, seg=96):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=raio, location=loc)
    ob = bpy.context.object
    ob.data.materials.append(m)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob


def render(i):
    nome, cores, escala, detalhe, atm, anel, luas, rug, noite = PLANETAS[i]
    cena = limpar()
    planeta = esfera((0, 0, 0), 1.0, superficie(cores, escala, detalhe, rug, noite, i))
    planeta.rotation_euler = (0.3, 0.2, i * 0.7)
    if atm:
        # disco virado para a câmera, logo atrás do planeta; raio 1.3 => halo de 0.3
        bpy.ops.mesh.primitive_circle_add(vertices=96, radius=1.0, fill_type='NGON',
                                          location=(0, 0.5, 0), rotation=(math.pi / 2, 0, 0))
        d = bpy.context.object
        d.scale = (1.3, 1.3, 1.3)
        d.data.materials.append(halo(atm))
    raio_quadro = 1.85
    if anel:
        bpy.ops.mesh.primitive_circle_add(vertices=128, radius=1.45, fill_type='NOTHING')
        ob = bpy.context.object
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.extrude_region_shrink_fatten(TRANSFORM_OT_shrink_fatten={'value': 0.3})
        bpy.ops.object.mode_set(mode='OBJECT')
        m = bpy.data.materials.new('anel')
        m.use_nodes = True
        pr = m.node_tree.nodes['Principled BSDF']
        pr.inputs['Base Color'].default_value = lin('#FFD27A')
        pr.inputs['Emission Color'].default_value = lin('#FFB36B')
        pr.inputs['Emission Strength'].default_value = 0.6
        pr.inputs['Alpha'].default_value = 0.75
        try:
            m.surface_render_method = 'BLENDED'
        except AttributeError:
            pass
        ob.data.materials.append(m)
        ob.rotation_euler = (0.3, 0.22, 0)
        raio_quadro = 1.85
    for k in range(luas):
        a = 0.8 + k * 2.4
        esfera((1.55 * math.cos(a), -0.6, 1.0 * math.sin(a) * 0.7), 0.13 + 0.05 * k,
               superficie(['#5A5A66', '#9A9AA8'], 9, 6, 0.9, None, k + 7), seg=48)

    cam_d = bpy.data.cameras.new('cam')
    cam_d.type = 'ORTHO'
    cam_d.ortho_scale = raio_quadro * 2.05
    cam = bpy.data.objects.new('cam', cam_d)
    cena.collection.objects.link(cam)
    cena.camera = cam
    cam.location = (0, -10, 0)
    cam.rotation_euler = (math.pi / 2, 0, 0)

    sol = bpy.data.lights.new('sol', 'SUN')
    sol.energy = 4.5
    sol.angle = 0.05
    ob = bpy.data.objects.new('sol', sol)
    cena.collection.objects.link(ob)
    ob.rotation_euler = (Vector((-1.0, 1.0, -0.6))).to_track_quat('-Z', 'Y').to_euler()
    ob.rotation_euler = (Vector((0, 0, 0)) - Vector((-4, -3, 2.5))).to_track_quat('-Z', 'Y').to_euler()
    contra = bpy.data.lights.new('contra', 'SUN')
    contra.energy = 0.6
    contra.color = (0.3, 0.8, 1.0)
    ob2 = bpy.data.objects.new('contra', contra)
    cena.collection.objects.link(ob2)
    ob2.rotation_euler = (Vector((0, 0, 0)) - Vector((4, 3, -1))).to_track_quat('-Z', 'Y').to_euler()

    cena.render.filepath = os.path.join(SAIDA, f'{i}.png')
    bpy.ops.render.render(write_still=True)
    print('OK', i, nome)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    os.makedirs(SAIDA, exist_ok=True)
    for i in ([int(a) for a in args] or range(len(PLANETAS))):
        render(i)
