# Gera as ilustrações das naves do Space Trader no Blender (modelagem procedural).
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P art/blender/naves.py -- [nome ...]
#
# Cada nave é desenhada a partir do inseto que lhe dá nome, com peças simples
# (elipsoides, placas, motores) e o mesmo jogo de luzes, para que as 15 pareçam
# da mesma família. As figuras do jogo de Palm têm direitos de outro autor
# (Alexander Lawrence), por isso nada aqui as reproduz: são desenhos novos.
# Saída: assets/images/ships/<nome>.png, 512x512 com fundo transparente.

import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SAIDA = os.path.join(RAIZ, 'assets', 'images', 'ships')
TAM = int(os.environ.get('TAM', '512'))


# ---------------------------------------------------------------- cena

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
    cena.render.image_settings.file_format = 'PNG'
    cena.render.image_settings.color_mode = 'RGBA'
    try:
        cena.eevee.taa_render_samples = 64
    except AttributeError:
        pass
    try:
        cena.view_settings.view_transform = 'AgX'
        cena.view_settings.look = 'AgX - Punchy'
    except TypeError:
        cena.view_settings.view_transform = 'Filmic'
    mundo = bpy.data.worlds.new('mundo')
    cena.world = mundo
    mundo.use_nodes = True
    fundo = mundo.node_tree.nodes['Background']
    fundo.inputs[0].default_value = (0.02, 0.03, 0.07, 1)
    fundo.inputs[1].default_value = 0.6
    return cena


_mats = {}


def mat(nome, cor, metal=0.6, rug=0.35, emis=None, forca=0.0, alpha=1.0, coat=0.0):
    chave = (nome, cor, metal, rug, emis, forca, alpha, coat)
    if chave in _mats:
        return _mats[chave]
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*cor, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rug
    if emis:
        p.inputs['Emission Color'].default_value = (*emis, 1)
        p.inputs['Emission Strength'].default_value = forca
    if coat:
        p.inputs['Coat Weight'].default_value = coat
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except AttributeError:
            m.blend_method = 'BLEND'
    _mats[chave] = m
    return m


def hexrgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    # sRGB -> linear, para a cor sair como no tema do app
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


CIANO = hexrgb('#00F0FF')
LARANJA = hexrgb('#FF6B35')
OURO = hexrgb('#FFD700')
VERDE = hexrgb('#39FF14')
ROXO = hexrgb('#BF40FF')
VERMELHO = hexrgb('#FF1744')


def base_mats(casco, detalhe, brilho):
    return {
        'casco': mat('casco', casco, metal=0.55, rug=0.32, coat=0.6),
        'escuro': mat('escuro', (0.035, 0.04, 0.055), metal=0.8, rug=0.45),
        'detalhe': mat('detalhe', detalhe, metal=0.4, rug=0.3, coat=0.4),
        'vidro': mat('vidro', (0.02, 0.06, 0.09), metal=0.0, rug=0.05, emis=CIANO, forca=0.6, coat=1.0),
        'brilho': mat('brilho', brilho, metal=0, rug=0.5, emis=brilho, forca=12),
        'luz': mat('luz', CIANO, metal=0, rug=0.5, emis=CIANO, forca=6),
    }


# ---------------------------------------------------------------- peças

def _fim(ob, m, liso=True, bevel=0.0, sub=0):
    ob.data.materials.append(m)
    if bevel:
        b = ob.modifiers.new('bevel', 'BEVEL')
        b.width = bevel
        b.segments = 3
        b.limit_method = 'ANGLE'
    if sub:
        s = ob.modifiers.new('sub', 'SUBSURF')
        s.levels = sub
        s.render_levels = sub
    if liso:
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob


def elip(loc, esc, m, rot=(0, 0, 0), seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.scale = esc
    return _fim(ob, m)


def caixa(loc, esc, m, rot=(0, 0, 0), bevel=0.04):
    bpy.ops.mesh.primitive_cube_add(location=loc, rotation=rot)
    ob = bpy.context.object
    ob.scale = esc
    bpy.ops.object.transform_apply(scale=True)
    return _fim(ob, m, liso=False, bevel=bevel)


def cil(loc, raio, comp, m, rot=(math.pi / 2, 0, 0), seg=40, raio2=None):
    if raio2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=raio, depth=comp, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=raio, radius2=raio2, depth=comp, location=loc, rotation=rot)
    ob = bpy.context.object
    _fim(ob, m, liso=True, bevel=min(raio, comp) * 0.15)
    return ob


def toro(loc, r1, r2, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r1, minor_radius=r2, location=loc, rotation=rot,
                                     major_segments=48, minor_segments=16)
    return _fim(bpy.context.object, m)


def placa(pontos, esp, m, z=0.0, espelhar=True, rot=(0, 0, 0), loc=(0, 0, 0), bevel=0.03):
    """Asa/aleta: polígono no plano XY (x>=0), extrudado em Z e espelhado em X."""
    malha = bpy.data.meshes.new('placa')
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z - esp / 2)) for x, y in pontos]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in r['geom']:
        if isinstance(v, bmesh.types.BMVert):
            v.co.z += esp
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(malha)
    bm.free()
    ob = bpy.data.objects.new('placa', malha)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = rot
    _fim(ob, m, liso=False, bevel=bevel)
    if espelhar:
        e = ob.modifiers.new('espelho', 'MIRROR')
        e.use_axis[0] = True
        ob.modifiers.move(len(ob.modifiers) - 1, 0)
    return ob


def motor(loc, raio, comp, M, cor=None):
    """Bocal de motor apontando para -Y, com disco de brilho na saída."""
    x, y, z = loc
    cil((x, y, z), raio, comp, M['escuro'])
    cil((x, y - comp / 2 - raio * 0.15, z), raio * 1.12, raio * 0.35, M['detalhe'])
    brilho = M['brilho'] if cor is None else mat('brilho2', cor, metal=0, emis=cor, forca=12)
    cil((x, y - comp / 2 - raio * 0.36, z), raio * 0.82, raio * 0.08, brilho)


def espelho(fn, x, *a, **k):
    fn((x, *a[0][1:]), *a[1:], **k)
    fn((-x, *a[0][1:]), *a[1:], **k)


# ---------------------------------------------------------------- naves
# Convenção: nariz para +Y, topo +Z. Escala ~ comprimento 2 a 4 unidades.

def flea(M):
    # cápsula de fuga: ovo pequeno com uma janela e um motorzinho
    elip((0, 0, 0), (0.55, 0.75, 0.5), M['casco'])
    elip((0, 0.42, 0.12), (0.3, 0.3, 0.22), M['vidro'])
    toro((0, -0.1, 0), 0.55, 0.05, M['detalhe'], rot=(math.pi / 2, 0, 0))
    motor((0, -0.8, -0.05), 0.18, 0.3, M)
    for a in (0, 2.1, 4.2):
        x, z = 0.5 * math.cos(a), 0.45 * math.sin(a)
        cil((x * 1.05, -0.55, z * 1.05), 0.03, 0.5, M['escuro'], rot=(math.pi / 2 - 0.5, 0, a))


def gnat(M):
    # dardo pequeno: corpo de gota, asinhas em delta, um canhão
    elip((0, 0.1, 0), (0.38, 1.2, 0.3), M['casco'])
    elip((0, 0.55, 0.18), (0.2, 0.45, 0.16), M['vidro'])
    placa([(0.2, 0.4), (1.1, -0.6), (1.1, -0.8), (0.2, -0.7)], 0.07, M['detalhe'])
    motor((0, -1.1, 0), 0.22, 0.35, M)
    cil((0, 1.35, -0.12), 0.04, 0.5, M['escuro'])


def firefly(M):
    # corpo fino com abdome luminoso atrás (o vaga-lume)
    elip((0, 0.6, 0), (0.35, 0.9, 0.3), M['casco'])
    elip((0, 0.95, 0.16), (0.2, 0.4, 0.15), M['vidro'])
    elip((0, -0.75, -0.02), (0.42, 0.65, 0.36), mat('lanterna', OURO, metal=0, rug=0.3, emis=OURO, forca=5))
    toro((0, -0.15, 0), 0.36, 0.06, M['escuro'], rot=(math.pi / 2, 0, 0))
    placa([(0.25, 0.7), (1.3, 0.1), (1.35, -0.1), (0.25, 0.05)], 0.05, mat('asa', (0.5, 0.8, 0.9), metal=0, rug=0.1, alpha=0.55), z=0.18)
    espelho(motor, 0.32, (0.32, -1.25, -0.05), 0.12, 0.3, M)


def mosquito(M):
    # agulha longa na frente, corpo fino, asas compridas e estreitas
    elip((0, 0, 0), (0.3, 1.0, 0.28), M['casco'])
    cil((0, 1.7, 0), 0.07, 1.6, M['escuro'], raio2=0.01)
    elip((0, 0.45, 0.17), (0.17, 0.35, 0.13), M['vidro'])
    placa([(0.2, 0.3), (1.8, 0.05), (1.85, -0.12), (0.2, -0.2)], 0.04, mat('asa', (0.5, 0.8, 0.9), metal=0, rug=0.1, alpha=0.55), z=0.15)
    espelho(cil, 0.45, (0.45, 0.4, -0.15), 0.05, 0.9, M['detalhe'])
    motor((0, -1.1, 0), 0.2, 0.35, M)


def bumblebee(M):
    # gordinha, listrada de preto e amarelo, asas curtas
    elip((0, 0, 0), (0.8, 1.15, 0.72), mat('amarelo', OURO, metal=0.35, rug=0.35, coat=0.6))
    for y in (-0.55, -0.1, 0.35):
        largura = 0.8 * math.sqrt(max(0.0, 1 - (y / 1.15) ** 2)) + 0.02
        elip((0, y, 0), (largura, 0.2, largura * 0.9), M['escuro'])
    elip((0, 0.85, 0.2), (0.4, 0.35, 0.3), M['vidro'])
    asa = mat('asa', (0.5, 0.85, 1.0), metal=0, rug=0.05, alpha=0.45, emis=CIANO, forca=0.3)
    for lado in (1, -1):
        elip((0.95 * lado, -0.05, 0.75), (0.75, 0.38, 0.03), asa, rot=(0, -0.45 * lado, 0.35 * lado))
        elip((0.75 * lado, -0.45, 0.6), (0.5, 0.25, 0.03), asa, rot=(0, -0.3 * lado, -0.2 * lado))
    espelho(motor, 0.35, (0.35, -1.2, 0), 0.18, 0.35, M)


def beetle(M):
    # cargueiro largo, carapaça dividida em duas, porão embaixo
    elip((0, 0, 0.05), (1.05, 1.35, 0.55), M['casco'])
    caixa((0, 0, 0.42), (0.03, 1.2, 0.18), M['escuro'], bevel=0.02)
    caixa((0, -0.1, -0.35), (0.85, 1.0, 0.25), M['detalhe'])
    elip((0, 1.25, 0.05), (0.45, 0.35, 0.3), M['vidro'])
    for x in (-0.7, 0.7):
        for y in (-0.5, 0.2):
            cil((x * 1.2, y, -0.45), 0.05, 0.6, M['escuro'], rot=(0, math.pi / 2 + (0.6 if x > 0 else -0.6), 0))
    espelho(motor, 0.5, (0.5, -1.35, -0.05), 0.24, 0.4, M)


def hornet(M):
    # caça agressivo: listras laranja, asas em flecha, três canhões
    elip((0, 0.3, 0), (0.42, 1.3, 0.35), M['casco'])
    for y in (-0.3, 0.1):
        elip((0, y, 0), (0.43, 0.1, 0.36), mat('listra', LARANJA, metal=0.2, rug=0.4, emis=LARANJA, forca=0.6))
    elip((0, 0.95, 0.2), (0.22, 0.45, 0.17), M['vidro'])
    placa([(0.3, 0.5), (1.6, -0.6), (1.7, -1.0), (1.1, -0.85), (0.3, -0.5)], 0.08, M['detalhe'])
    espelho(cil, 1.55, (1.55, -0.3, 0), 0.05, 1.1, M['escuro'])
    cil((0, 1.75, -0.1), 0.05, 0.7, M['escuro'])
    espelho(motor, 0.28, (0.28, -1.1, 0), 0.2, 0.4, M)


def grasshopper(M):
    # comprido, com "pernas" traseiras que são suportes dos motores
    elip((0, 0.3, 0.05), (0.38, 1.55, 0.36), M['casco'])
    elip((0, 1.3, 0.22), (0.22, 0.45, 0.18), M['vidro'])
    placa([(0.25, 0.6), (1.0, -0.2), (1.05, -0.5), (0.25, -0.3)], 0.05, M['detalhe'], z=0.25)
    for lado in (1, -1):
        cil((0.55 * lado, -0.4, 0.35), 0.06, 1.3, M['escuro'], rot=(math.pi / 2 + 0.5, 0, 0.3 * lado))
        cil((0.8 * lado, -0.95, -0.15), 0.06, 1.0, M['escuro'], rot=(math.pi / 2 - 0.7, 0, 0))
        motor((0.85 * lado, -1.25, -0.4), 0.2, 0.45, M)
    motor((0, -1.3, 0.05), 0.18, 0.3, M)


def termite(M):
    # cargueiro pesado: cabeça blindada, módulos de carga em fila
    elip((0, 1.45, 0), (0.6, 0.55, 0.5), M['casco'])
    elip((0, 1.75, 0.15), (0.32, 0.25, 0.2), M['vidro'])
    for i, y in enumerate((0.75, 0.15, -0.45, -1.05)):
        caixa((0, y, 0), (0.62, 0.27, 0.5), M['detalhe'] if i % 2 else M['casco'], bevel=0.08)
    caixa((0, -0.15, 0.55), (0.12, 1.2, 0.06), M['escuro'])
    caixa((0, -0.15, -0.55), (0.12, 1.2, 0.06), M['escuro'])
    for x in (-0.38, 0.38):
        for z in (-0.25, 0.25):
            motor((x, -1.55, z), 0.17, 0.4, M)


def wasp(M):
    # vespa: cintura fina entre tórax e abdome, belonave elegante
    elip((0, 0.9, 0), (0.45, 0.8, 0.38), M['casco'])
    cil((0, 0.05, 0), 0.14, 0.4, M['escuro'])
    elip((0, -0.85, 0), (0.5, 0.95, 0.42), mat('abdome', OURO, metal=0.4, rug=0.3, coat=0.6))
    for y in (-0.55, -1.0):
        largura = 0.5 * math.sqrt(max(0.0, 1 - ((y + 0.85) / 0.95) ** 2)) + 0.02
        elip((0, y, 0), (largura, 0.1, largura * 0.85), M['escuro'])
    elip((0, 1.45, 0.17), (0.22, 0.35, 0.16), M['vidro'])
    placa([(0.35, 1.0), (1.9, 0.5), (2.0, 0.2), (0.35, 0.6)], 0.04, mat('asa', (0.5, 0.8, 0.9), metal=0, rug=0.1, alpha=0.5), z=0.3, rot=(0, 0.12, 0))
    espelho(cil, 0.5, (0.5, 1.4, -0.15), 0.05, 0.9, M['escuro'])
    cil((0, -1.95, 0), 0.08, 0.5, M['escuro'], rot=(-math.pi / 2, 0, 0), raio2=0.0)
    espelho(motor, 0.3, (0.3, -0.2, -0.3), 0.14, 0.35, M)


def space_monster(M):
    # criatura: corpo orgânico, olho brilhante, tentáculos curvos
    pele = mat('pele', hexrgb('#5B1A6E'), metal=0.0, rug=0.55, coat=0.3)
    elip((0, 0, 0), (1.2, 1.3, 1.0), pele)
    elip((0, 1.05, 0.25), (0.45, 0.3, 0.45), mat('olho', VERDE, metal=0, emis=VERDE, forca=6))
    elip((0, 1.25, 0.25), (0.15, 0.1, 0.25), M['escuro'])
    for i in range(7):
        a = i / 7 * 2 * math.pi
        for k in range(5):
            t = k / 5
            r = 0.9 + t * 1.2
            ang = a + t * 0.9
            elip((r * math.cos(ang), -0.7 - t * 1.4, r * math.sin(ang) * 0.8),
                 (0.28 * (1 - t * 0.7),) * 3, pele, seg=24)
    for i in range(10):
        a = i / 10 * 2 * math.pi
        elip((1.05 * math.cos(a), 0.2, 0.9 * math.sin(a)), (0.12, 0.12, 0.12),
             mat('pustula', ROXO, metal=0, emis=ROXO, forca=3), seg=16)


def dragonfly(M):
    # libélula: corpo muito longo e fino, quatro asas transparentes
    elip((0, 1.2, 0), (0.35, 0.5, 0.3), M['casco'])
    elip((0, 1.45, 0.12), (0.25, 0.25, 0.2), M['vidro'])
    for i in range(9):
        elip((0, 0.65 - i * 0.32, 0), (0.17 - i * 0.008, 0.18, 0.15 - i * 0.007), M['casco'] if i % 2 == 0 else M['detalhe'], seg=24)
    asa = mat('asa', (0.4, 0.95, 1.0), metal=0, rug=0.05, alpha=0.4, emis=CIANO, forca=0.4)
    placa([(0.2, 0.15), (2.2, 0.35), (2.3, 0.05), (0.2, -0.1)], 0.03, asa, loc=(0, 1.0, 0.2))
    placa([(0.2, 0.1), (2.0, -0.2), (2.05, -0.45), (0.2, -0.15)], 0.03, asa, loc=(0, 0.6, 0.2))
    motor((0, -2.25, 0), 0.08, 0.2, M)


def mantis(M):
    # louva-a-deus: cabeça triangular alienígena, braços em foice
    verde = mat('verde', hexrgb('#2F8F3A'), metal=0.3, rug=0.4, coat=0.5)
    elip((0, 0, 0), (0.42, 1.1, 0.38), verde)
    elip((0, -1.25, -0.05), (0.5, 0.8, 0.42), verde)
    cil((0, 1.05, 0.1), 0.12, 0.5, verde)
    elip((0, 1.45, 0.15), (0.5, 0.3, 0.28), verde)
    elip((0, 1.72, 0.05), (0.18, 0.25, 0.15), verde)
    espelho(elip, 0.42, (0.42, 1.5, 0.22), (0.17, 0.2, 0.2), mat('olhos', VERMELHO, metal=0, emis=VERMELHO, forca=8))
    lamina = mat('lamina', hexrgb('#C8FFD0'), metal=0.9, rug=0.15)
    for lado in (1, -1):
        # braço raptorial dobrado: úmero para a frente, antebraço em foice para baixo
        cil((0.35 * lado, 1.25, -0.2), 0.08, 0.8, verde, rot=(math.pi / 2 + 0.6, 0, -0.25 * lado))
        cil((0.45 * lado, 1.55, -0.55), 0.07, 0.6, M['escuro'], rot=(-0.3, 0, 0))
        cil((0.45 * lado, 1.35, -0.9), 0.05, 0.6, lamina, rot=(math.pi / 2 + 0.9, 0, 0), raio2=0.0)
        for k in range(3):
            cil((0.35 * lado, -0.2 - k * 0.5, -0.4), 0.035, 0.9, M['escuro'], rot=(0, math.pi / 2 - 0.5 * lado, 0))
    asa = mat('asa', (0.4, 0.9, 0.5), metal=0, rug=0.1, alpha=0.45)
    placa([(0.2, 0.2), (1.2, -1.3), (0.9, -1.8), (0.15, -0.9)], 0.03, asa, z=0.35)


def scarab(M):
    # escaravelho: domo metálico iridescente, couraça pesada
    domo = mat('domo', hexrgb('#1E7F8C'), metal=0.9, rug=0.2, coat=1.0)
    elip((0, 0, 0.1), (1.0, 1.25, 0.7), domo)
    caixa((0, 0, 0.75), (0.04, 1.1, 0.06), M['escuro'], bevel=0.02)
    elip((0, 1.2, 0.0), (0.5, 0.35, 0.35), M['escuro'])
    espelho(cil, 0.3, (0.3, 1.55, -0.05), 0.07, 0.5, mat('chifre', OURO, metal=1.0, rug=0.2), raio2=0.01)
    elip((0, 0, -0.35), (0.9, 1.1, 0.25), M['escuro'])
    for i in range(3):
        y = 0.6 - i * 0.6
        cil((0, y, -0.45), 0.04, 2.2, M['escuro'], rot=(0, math.pi / 2, 0.15 * (i - 1)))
    espelho(elip, 0.55, (0.55, 0.75, 0.45), (0.12, 0.12, 0.08), mat('runas', CIANO, metal=0, emis=CIANO, forca=4))


def bottle(M):
    # garrafa flutuando no espaço (a do tônico de habilidade)
    vidro = mat('garrafa', (0.15, 0.6, 0.35), metal=0, rug=0.05, alpha=0.55, coat=1.0)
    cil((0, 0, 0), 0.45, 1.2, vidro, rot=(0, 0, 0))
    elip((0, 0, 0.6), (0.45, 0.45, 0.3), vidro)
    cil((0, 0, 1.0), 0.16, 0.5, vidro, rot=(0, 0, 0))
    cil((0, 0, 1.3), 0.17, 0.18, mat('rolha', hexrgb('#8B5A2B'), metal=0, rug=0.8), rot=(0, 0, 0))
    cil((0, 0, -0.15), 0.38, 0.9, mat('liquido', VERDE, metal=0, emis=VERDE, forca=2.5), rot=(0, 0, 0))
    caixa((0, -0.46, 0.0), (0.3, 0.01, 0.25), mat('rotulo', (0.9, 0.85, 0.7), metal=0, rug=0.7), bevel=0)


NAVES = {
    'flea': (flea, '#8C9BB5', '#4A90D9', CIANO),
    'gnat': (gnat, '#B8C4D8', '#4A90D9', CIANO),
    'firefly': (firefly, '#3C4A66', '#8892A8', OURO),
    'mosquito': (mosquito, '#7E8A9E', '#FF1744', LARANJA),
    'bumblebee': (bumblebee, '#FFD700', '#1A2340', OURO),
    'beetle': (beetle, '#5A7A3A', '#8C6B3A', LARANJA),
    'hornet': (hornet, '#26324D', '#FF6B35', LARANJA),
    'grasshopper': (grasshopper, '#5FA84A', '#2A5A8C', VERDE),
    'termite': (termite, '#A08060', '#5C4A3A', LARANJA),
    'wasp': (wasp, '#202838', '#FFD700', OURO),
    'space_monster': (space_monster, '#5B1A6E', '#5B1A6E', ROXO),
    'dragonfly': (dragonfly, '#1FA0B0', '#BF40FF', CIANO),
    'mantis': (mantis, '#2F8F3A', '#2F8F3A', VERMELHO),
    'scarab': (scarab, '#1E7F8C', '#FFD700', CIANO),
    'bottle': (bottle, '#2F8F3A', '#2F8F3A', VERDE),
}


# ---------------------------------------------------------------- luz e câmera

def luz(nome, tipo, loc, energia, cor, tam=1.0):
    d = bpy.data.lights.new(nome, tipo)
    d.energy = energia
    d.color = cor
    if tipo == 'AREA':
        d.size = tam
    ob = bpy.data.objects.new(nome, d)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    alvo = Vector((0, 0, 0)) - Vector(loc)
    ob.rotation_euler = alvo.to_track_quat('-Z', 'Y').to_euler()
    return ob


def enquadrar(cena, vista):
    # caixa envolvente de todas as malhas, já com modificadores
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for ob in cena.objects:
        if ob.type != 'MESH':
            continue
        ev = ob.evaluated_get(dg)
        pts += [ev.matrix_world @ Vector(c) for c in ev.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    centro = (lo + hi) / 2
    raio = max((p - centro).length for p in pts)

    cam_d = bpy.data.cameras.new('cam')
    cam_d.lens = 70
    cam = bpy.data.objects.new('cam', cam_d)
    cena.collection.objects.link(cam)
    cena.camera = cam
    direcao = Vector(vista).normalized()
    meia = math.atan(cam_d.sensor_width / 2 / cam_d.lens)
    dist = raio / math.sin(meia) * 0.97
    cam.location = centro + direcao * dist
    cam.rotation_euler = (centro - cam.location).to_track_quat('-Z', 'Y').to_euler()
    return centro, raio


def render(nome, vista=(1.0, 1.25, 0.85)):
    fn, casco, detalhe, brilho = NAVES[nome]
    cena = limpar()
    _mats.clear()
    M = base_mats(hexrgb(casco), hexrgb(detalhe), brilho)
    fn(M)
    centro, raio = enquadrar(cena, vista)
    # luz principal quente por cima, contraluz ciano e laranja para o tom neon do app
    luz('chave', 'AREA', (4 * raio, 3 * raio, 6 * raio), 900 * raio * raio, (1.0, 0.95, 0.9), tam=4 * raio)
    luz('ciano', 'AREA', (-5 * raio, -2 * raio, 2 * raio), 700 * raio * raio, CIANO, tam=3 * raio)
    luz('laranja', 'AREA', (3 * raio, -5 * raio, -1 * raio), 500 * raio * raio, LARANJA, tam=3 * raio)
    luz('preenche', 'AREA', (0, 6 * raio, -3 * raio), 120 * raio * raio, (0.6, 0.7, 1.0), tam=4 * raio)
    cena.render.filepath = os.path.join(SAIDA, nome + '.png')
    bpy.ops.render.render(write_still=True)
    print('OK', nome)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    os.makedirs(SAIDA, exist_ok=True)
    for n in (args or list(NAVES)):
        render(n)
