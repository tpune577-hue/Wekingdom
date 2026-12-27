"""Wintertime: the numbers that the 3D model, the placing of the sprites and the map share. ../make.py wintertime/town builds it."""
import os
WORK = os.environ.get('ISO_WORK', 'work'); MOODS = ['morning', 'sunset', 'night']
ORG, w, h = (-20, 8), 42, 27             # the map in tiles: tile (tx, ty) has its middle at x = -20 + tx + .5, y = 8 - ty - .5
NAME = 'Wintertime'
W, H = 1200, 880
CX, CY = -4.0, 4.0
YARD, TER, LOW = 0.0, .85, -.75          # town, castle terrace, water

GATE = -5.5                              # x of the castle gate
WALL = (-11.5, 7.0, .3, 15.0)            # the front court: x0, y0, x1, y1
HALL = (-9.4, 11.0, -1.8, 16.0)          # the tall hall behind it
TOWERS = [(-11.5, 7.0, 1.45, 6.6), (.3, 7.0, 1.45, 6.6), (.3, 15.6, 1.45, 7.4)]      # x, y, radius, height
ACADEMY = (-15.6, -3.6, 1.9, 6.0)
INN = (11.8, 4.6, 16.8, 9.2)
SMITHY = (13.6, -6.2, 17.2, -2.6)
LAMPS = [(-8.6, 3.6, YARD), (-2.2, 3.6, YARD), (-8.9, -5.4, YARD), (1.1, -4.2, YARD), (9.6, -1.0, YARD), (10.6, 3.4, YARD), (9.9, -9.0, YARD), (-5.0, -12.2, YARD)]
CRYSTALS = [(-12.6, -5.4), (-13.0, -1.0), (-17.4, -7.0)]
FIELDS = [(-9.5, -10.5), (-9.5, -12.5), (-11.5, -10.5)]      # the middle of each plot

CAMP = (10.4, -4.6)
WORLDGATE, FURNACE, BENCH, POT = (-1.5, -10.5), (17.5, -7.5), (12.5, -6.5), (11.5, -4.5)
SIGNS = [(-7.5, -8.5), (18.5, -2.5), (-3.5, 2.5)]


def heights():
    """height of the ground every 25 cm, for people: from the walk map, blocked places take their neighbour's"""
    import numpy as np
    from scipy import ndimage as ndi
    a = np.load(os.path.join(WORK, 'ground.npy')); i = ndi.distance_transform_edt(~np.isfinite(a), return_distances=False, return_indices=True)
    return .25, a[i[0], i[1]]

# the river, from the front to the back: left of it the town, right of it the other bank
YARD_EDGE = [(2.2, -40), (2.6, -22), (1.8, -17), (2.9, -13), (2.3, -10), (3.3, -7), (3.4, -4.4), (3.4, 1), (4.0, 4), (3.6, 8), (4.4, 12), (4.0, 18), (5, 40)]
BANK_EDGE = [(60, -41), (8.4, -40), (7.4, -22), (8.0, -17), (6.9, -13.5), (7.6, -10), (7.0, -7), (7.2, -4.4), (7.2, 1), (7.9, 4), (7.3, 8), (8.2, 13), (7.6, 18), (8.4, 40)]
